import express from 'express';
import { body, validationResult } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Create attendance session (Faculty only)
router.post('/sessions', authenticateToken, requireRole(['faculty']), [
  body('subject').notEmpty().trim(),
  body('latitude').isFloat(),
  body('longitude').isFloat()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { subject, latitude, longitude } = req.body;
    const sessionId = Date.now().toString(36);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    const { data, error } = await supabaseAdmin
      .from('sessions')
      .insert({
        id: sessionId,
        subject: subject.trim(),
        expires_at: expiresAt.toISOString(),
        latitude,
        longitude,
        faculty_id: req.user.id,
        is_active: true,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) {
      console.error('Session creation error:', error);
      return res.status(500).json({ error: 'Failed to create session' });
    }

    res.status(201).json({
      success: true,
      session: {
        id: sessionId,
        subject: data.subject,
        expiresAt: data.expires_at,
        qrCode: sessionId // Frontend will generate QR from this
      }
    });
  } catch (error) {
    console.error('Create session error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get session details
router.get('/sessions/:sessionId', authenticateToken, async (req, res) => {
  try {
    const { sessionId } = req.params;

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (error || !session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    // Check if expired
    const now = new Date();
    const expiresAt = new Date(session.expires_at);
    if (now > expiresAt) {
      return res.json({
        ...session,
        isExpired: true
      });
    }

    res.json(session);
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark attendance (Student only)
router.post('/mark', authenticateToken, requireRole(['student']), [
  body('sessionId').notEmpty(),
  body('name').notEmpty().trim(),
  body('roll').notEmpty().trim(),
  body('latitude').isFloat(),
  body('longitude').isFloat()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { sessionId, name, roll, latitude, longitude } = req.body;

    // Verify session exists and is active
    const { data: session, error: sessionError } = await supabaseAdmin
      .from('sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (sessionError || !session) {
      return res.status(404).json({ error: 'Invalid QR code! Session not found.' });
    }

    if (!session.is_active) {
      return res.status(400).json({ error: 'This QR session is no longer active!' });
    }

    // Check expiration
    const now = new Date();
    const expiresAt = new Date(session.expires_at);
    if (now > expiresAt) {
      return res.status(400).json({ error: 'QR code expired! Please ask your faculty for a new QR code.' });
    }

    // Calculate distance
    const distance = calculateDistance(
      latitude,
      longitude,
      session.latitude,
      session.longitude
    );

    const MAX_DISTANCE = 100; // meters
    if (distance > MAX_DISTANCE) {
      return res.status(400).json({ 
        error: `You are approximately ${Math.round(distance)}m away (max ${MAX_DISTANCE}m allowed). Please move closer.` 
      });
    }

    // Get student ID
    let studentId = req.user.id;
    
    // Try to find by roll number if different
    if (roll) {
      const { data: studentByRoll } = await supabaseAdmin
        .from('students')
        .select('id')
        .eq('roll_number', roll.trim())
        .maybeSingle();
      
      if (studentByRoll) {
        studentId = studentByRoll.id;
      }
    }

    // Check if already marked
    const { data: existing } = await supabaseAdmin
      .from('attendees')
      .select('*')
      .eq('session_id', sessionId)
      .eq('student_id', studentId)
      .maybeSingle();

    if (existing) {
      return res.status(400).json({ error: 'Already marked for this session!' });
    }

    // Record attendance
    const nowTime = new Date().toLocaleTimeString();
    const { data: attendance, error: insertError } = await supabaseAdmin
      .from('attendees')
      .insert({
        session_id: sessionId,
        student_id: studentId,
        name: name.trim(),
        roll: roll.trim(),
        time: nowTime,
        timestamp: Date.now(),
        latitude,
        longitude,
        distance_meters: Math.round(distance)
      })
      .select()
      .single();

    if (insertError) {
      console.error('Insert attendance error:', insertError);
      return res.status(500).json({ error: 'Failed to record attendance' });
    }

    res.status(201).json({
      success: true,
      message: `Success! ${name} (${roll}) marked at ${nowTime}`,
      attendance
    });
  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get attendance for a session (Faculty only)
router.get('/sessions/:sessionId/attendees', authenticateToken, requireRole(['faculty']), async (req, res) => {
  try {
    const { sessionId } = req.params;

    const { data: attendees, error } = await supabaseAdmin
      .from('attendees')
      .select('*')
      .eq('session_id', sessionId)
      .order('timestamp', { ascending: false });

    if (error) {
      console.error('Get attendees error:', error);
      return res.status(500).json({ error: 'Failed to fetch attendance' });
    }

    // Remove duplicates - keep only one entry per student
    const uniqueAttendees = new Map();
    (attendees || []).forEach(attendee => {
      const key = attendee.student_id 
        ? `student_${attendee.student_id}` 
        : `roll_${attendee.roll}`;
      
      if (!uniqueAttendees.has(key)) {
        uniqueAttendees.set(key, attendee);
      } else {
        const existing = uniqueAttendees.get(key);
        if (attendee.timestamp > existing.timestamp) {
          uniqueAttendees.set(key, attendee);
        }
      }
    });

    res.json({
      success: true,
      attendees: Array.from(uniqueAttendees.values())
    });
  } catch (error) {
    console.error('Get attendees error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all sessions for a faculty
router.get('/faculty/sessions', authenticateToken, requireRole(['faculty']), async (req, res) => {
  try {
    const { data: sessions, error } = await supabaseAdmin
      .from('sessions')
      .select('*')
      .eq('faculty_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Get sessions error:', error);
      return res.status(500).json({ error: 'Failed to fetch sessions' });
    }

    res.json({
      success: true,
      sessions: sessions || []
    });
  } catch (error) {
    console.error('Get faculty sessions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to calculate distance
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(Δφ / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default router;

