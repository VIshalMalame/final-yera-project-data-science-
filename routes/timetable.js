import express from 'express';
import { body, validationResult } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

const ALLOWED_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const normalizeDay = (value) => {
  if (value === undefined || value === null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const match = ALLOWED_DAYS.find((d) => d.toLowerCase() === raw.toLowerCase());
  return match || null;
};

// Get timetable
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { day, department } = req.query;

    let query = supabaseAdmin
      .from('timetable')
      .select('*');

    if (day) {
      const normalized = normalizeDay(day);
      if (!normalized) {
        return res.status(400).json({ error: `Invalid day "${day}". Allowed: ${ALLOWED_DAYS.join(', ')}` });
      }
      query = query.eq('day', normalized);
    }

    if (department) {
      query = query.eq('department', department);
    }

    const { data: timetable, error } = await query.order('day', { ascending: true });

    if (error) {
      console.error('Get timetable error:', error);
      return res.status(500).json({ error: 'Failed to fetch timetable' });
    }

    res.json({
      success: true,
      timetable: timetable || []
    });
  } catch (error) {
    console.error('Get timetable error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create/Update timetable entry (Faculty only)
router.post('/', authenticateToken, requireRole(['faculty']), [
  body('day').notEmpty().trim(),
  body('department').notEmpty().trim(),
  body('timeSlotId').notEmpty(),
  body('subject').notEmpty().trim(),
  body('classroom').notEmpty().trim(),
  body('faculty').notEmpty().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { day, department, timeSlotId, subject, classroom, faculty } = req.body;
    const normalizedDay = normalizeDay(day);
    if (!normalizedDay) {
      return res.status(400).json({ error: `Invalid day "${day}". Allowed: ${ALLOWED_DAYS.join(', ')}` });
    }

    const timetableData = {
      day: normalizedDay,
      department: department.trim(),
      time_slot_id: timeSlotId,
      subject: subject.trim(),
      classroom: classroom.trim(),
      faculty: faculty.trim()
    };

    const { data: timetable, error } = await supabaseAdmin
      .from('timetable')
      .insert([timetableData])
      .select()
      .single();

    if (error) {
      console.error('Create timetable error:', error);
      return res.status(500).json({ error: 'Failed to create timetable entry' });
    }

    res.status(201).json({
      success: true,
      timetable
    });
  } catch (error) {
    console.error('Create timetable error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update timetable entry (Faculty and Admin)
router.put('/:id', authenticateToken, requireRole(['faculty', 'admin']), [
  body('day').optional().notEmpty().trim(),
  body('subject').optional().notEmpty().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { day, department, timeSlotId, subject, classroom, faculty } = req.body;

    const updateData = {};
    if (day) {
      const normalizedDay = normalizeDay(day);
      if (!normalizedDay) {
        return res.status(400).json({ error: `Invalid day "${day}". Allowed: ${ALLOWED_DAYS.join(', ')}` });
      }
      updateData.day = normalizedDay;
    }
    if (department) updateData.department = department.trim();
    if (timeSlotId) updateData.time_slot_id = timeSlotId;
    if (subject) updateData.subject = subject.trim();
    if (classroom) updateData.classroom = classroom.trim();
    if (faculty) updateData.faculty = faculty.trim();

    const { data: timetable, error } = await supabaseAdmin
      .from('timetable')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Update timetable error:', error);
      return res.status(500).json({ error: 'Failed to update timetable entry' });
    }

    res.json({
      success: true,
      timetable
    });
  } catch (error) {
    console.error('Update timetable error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete timetable entry (Faculty only)
router.delete('/:id', authenticateToken, requireRole(['faculty']), async (req, res) => {
  try {
    const { id } = req.params;

    const { error } = await supabaseAdmin
      .from('timetable')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Delete timetable error:', error);
      return res.status(500).json({ error: 'Failed to delete timetable entry' });
    }

    res.json({
      success: true,
      message: 'Timetable entry deleted successfully'
    });
  } catch (error) {
    console.error('Delete timetable error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

