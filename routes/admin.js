import express from 'express';
import { body, validationResult } from 'express-validator';
import bcrypt from 'bcryptjs';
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

// Get all students (Admin only)
router.get('/students', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { branch, search } = req.query;

    let query = supabaseAdmin
      .from('students')
      .select('*')
      .order('name', { ascending: true });

    if (branch) {
      query = query.eq('branch', branch);
    }

    if (search) {
      query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,roll_number.ilike.%${search}%`);
    }

    const { data: students, error } = await query;

    if (error) {
      console.error('Get students error:', error);
      return res.status(500).json({ error: 'Failed to fetch students' });
    }

    res.json({
      success: true,
      students: students || []
    });
  } catch (error) {
    console.error('Get students error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all faculty (Admin only)
router.get('/faculty', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { department, search } = req.query;

    let query = supabaseAdmin
      .from('faculty')
      .select('*')
      .order('name', { ascending: true });

    if (department) {
      query = query.eq('department', department);
    }

    if (search) {
      query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,employee_id.ilike.%${search}%`);
    }

    const { data: faculty, error } = await query;

    if (error) {
      console.error('Get faculty error:', error);
      return res.status(500).json({ error: 'Failed to fetch faculty' });
    }

    res.json({
      success: true,
      faculty: faculty || []
    });
  } catch (error) {
    console.error('Get faculty error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all materials (Admin only)
router.get('/materials', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { subject, department } = req.query;

    let query = supabaseAdmin
      .from('materials')
      .select('*');

    if (subject) {
      query = query.eq('subject', subject);
    }

    if (department) {
      query = query.eq('department', department);
    }

    const { data: materials, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Get materials error:', error);
      return res.status(500).json({ error: 'Failed to fetch materials' });
    }

    res.json({
      success: true,
      materials: materials || []
    });
  } catch (error) {
    console.error('Get materials error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all timetable entries (Admin only)
router.get('/timetable', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { day, department } = req.query;

    let query = supabaseAdmin
      .from('timetable')
      .select('*');

    if (day) {
      query = query.eq('day', day);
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

// Update student (Admin only)
router.put('/students/:id', authenticateToken, requireRole(['admin']), [
  body('name').optional().notEmpty().trim(),
  body('email').optional().isEmail().normalizeEmail(),
  body('branch').optional().notEmpty().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { name, email, branch, roll_number, phone, password } = req.body;

    const { data: existingStudent } = await supabaseAdmin
      .from('students')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (!existingStudent) {
      return res.status(404).json({ error: 'Student not found' });
    }

    if (email) {
      const { data: emailCheck } = await supabaseAdmin
        .from('students')
        .select('id')
        .eq('email', email.toLowerCase())
        .neq('id', id)
        .maybeSingle();

      if (emailCheck) {
        return res.status(400).json({ error: 'Email already exists!' });
      }
    }

    const updateData = { updated_at: new Date().toISOString() };
    if (name) updateData.name = name.trim();
    if (email) updateData.email = email.toLowerCase();
    if (branch) updateData.branch = branch.trim();
    if (roll_number !== undefined) updateData.roll_number = roll_number;
    if (phone !== undefined) updateData.phone = phone;
    if (password) {
      updateData.password = password.startsWith('$2') ? password : await bcrypt.hash(password, 10);
    }

    const { data: student, error } = await supabaseAdmin
      .from('students')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Update student error:', error);
      return res.status(500).json({ error: 'Failed to update student' });
    }

    res.json({ success: true, student });
  } catch (error) {
    console.error('Update student error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete student (Admin only)
router.delete('/students/:id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { id } = req.params;

    // Check if student exists first
    const { data: student, error: checkError } = await supabaseAdmin
      .from('students')
      .select('id, name, email')
      .eq('id', id)
      .maybeSingle();

    if (checkError) {
      console.error('Check student error:', checkError);
      return res.status(500).json({ error: 'Failed to check student' });
    }

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Delete the student
    const { error } = await supabaseAdmin
      .from('students')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Delete student error:', error);
      return res.status(500).json({ error: 'Failed to delete student' });
    }

    res.json({
      success: true,
      message: `Student ${student.name} (${student.email}) deleted successfully`
    });
  } catch (error) {
    console.error('Delete student error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update faculty (Admin only)
router.put('/faculty/:id', authenticateToken, requireRole(['admin']), [
  body('name').optional({ checkFalsy: true }).notEmpty().trim(),
  body('email').optional({ checkFalsy: true }).isEmail().normalizeEmail(),
  body('department').optional({ checkFalsy: true }).notEmpty().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { name, email, department, post, phone, employee_id, password } = req.body;

    const { data: existingFaculty } = await supabaseAdmin
      .from('faculty')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (!existingFaculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    if (email) {
      const { data: emailCheck } = await supabaseAdmin
        .from('faculty')
        .select('id')
        .eq('email', email.toLowerCase())
        .neq('id', id)
        .maybeSingle();

      if (emailCheck) {
        return res.status(400).json({ error: 'Email already exists!' });
      }
    }

    const updateData = { updated_at: new Date().toISOString() };
    if (name && name.trim()) updateData.name = name.trim();
    if (email) updateData.email = email.toLowerCase();
    if (department && department.trim()) updateData.department = department.trim();
    if (post !== undefined) updateData.post = post;
    if (phone !== undefined) updateData.phone = phone;
    if (employee_id !== undefined) updateData.employee_id = employee_id;
    if (password) {
      updateData.password = password.startsWith('$2') ? password : await bcrypt.hash(password, 10);
    }

    const { data: facultyMember, error } = await supabaseAdmin
      .from('faculty')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Update faculty error:', error);
      return res.status(500).json({ error: 'Failed to update faculty' });
    }

    res.json({ success: true, faculty: facultyMember });
  } catch (error) {
    console.error('Update faculty error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete faculty (Admin only)
router.delete('/faculty/:id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { id } = req.params;

    // Check if faculty exists first
    const { data: facultyMember, error: checkError } = await supabaseAdmin
      .from('faculty')
      .select('id, name, email')
      .eq('id', id)
      .maybeSingle();

    if (checkError) {
      console.error('Check faculty error:', checkError);
      return res.status(500).json({ error: 'Failed to check faculty' });
    }

    if (!facultyMember) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    // Delete the faculty
    const { error } = await supabaseAdmin
      .from('faculty')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Delete faculty error:', error);
      return res.status(500).json({ error: 'Failed to delete faculty' });
    }

    res.json({
      success: true,
      message: `Faculty ${facultyMember.name} (${facultyMember.email}) deleted successfully`
    });
  } catch (error) {
    console.error('Delete faculty error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update material (Admin only)
router.put('/materials/:id', authenticateToken, requireRole(['admin']), [
  body('title').optional().notEmpty().trim(),
  body('subject').optional().trim(),
  body('department').optional().trim(),
  body('description').optional().trim(),
  body('is_public').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { title, description, subject, department, is_public } = req.body;

    const { data: existingMaterial } = await supabaseAdmin
      .from('materials')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (!existingMaterial) {
      return res.status(404).json({ error: 'Material not found' });
    }

    const updateData = {};
    if (title) updateData.title = title.trim();
    if (description !== undefined) updateData.description = description?.trim() || null;
    if (subject !== undefined) updateData.subject = subject?.trim() || null;
    if (department !== undefined) updateData.department = department?.trim() || null;
    if (is_public !== undefined) updateData.is_public = is_public === 'true' || is_public === true;

    const { data: material, error } = await supabaseAdmin
      .from('materials')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Update material error:', error);
      return res.status(500).json({ error: 'Failed to update material' });
    }

    res.json({ success: true, material });
  } catch (error) {
    console.error('Update material error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete material (Admin only)
router.delete('/materials/:id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { id } = req.params;

    // Get material to find file URL
    const { data: material, error: fetchError } = await supabaseAdmin
      .from('materials')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !material) {
      return res.status(404).json({ error: 'Material not found' });
    }

    // Delete file from storage if exists
    if (material.file_url) {
      const pathParts = material.file_url.split('/materials/');
      if (pathParts.length > 1) {
        const storagePath = `materials/${pathParts[1]}`;
        const { createClient } = await import('@supabase/supabase-js');
        const dotenv = await import('dotenv');
        dotenv.config();
        
        const supabaseUrl = process.env.SUPABASE_URL;
        const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
          auth: {
            autoRefreshToken: false,
            persistSession: false
          }
        });

        const { error: storageError } = await supabase.storage
          .from('materials')
          .remove([storagePath]);

        if (storageError) {
          console.error('Storage delete error:', storageError);
        }
      }
    }

    // Delete from database
    const { error: deleteError } = await supabaseAdmin
      .from('materials')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('Delete material error:', deleteError);
      return res.status(500).json({ error: 'Failed to delete material' });
    }

    res.json({
      success: true,
      message: 'Material deleted successfully'
    });
  } catch (error) {
    console.error('Delete material error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update timetable entry (Admin only)
router.put('/timetable/:id', authenticateToken, requireRole(['admin']), [
  body('day').optional({ checkFalsy: true }).notEmpty().trim(),
  body('department').optional({ checkFalsy: true }).notEmpty().trim(),
  body('time_slot_id').optional(),
  body('timeSlotId').optional(),
  body('subject').optional({ checkFalsy: true }).notEmpty().trim(),
  body('classroom').optional({ checkFalsy: true }).notEmpty().trim(),
  body('faculty_name').optional({ checkFalsy: true }).trim(),
  body('faculty').optional({ checkFalsy: true }).trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { day, department, time_slot_id, timeSlotId, subject, classroom, faculty_name, faculty } = req.body;

    const { data: existingEntry } = await supabaseAdmin
      .from('timetable')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (!existingEntry) {
      return res.status(404).json({ error: 'Timetable entry not found' });
    }

    const updateData = {};
    if (day && day.trim()) {
      const normalized = normalizeDay(day);
      if (!normalized) {
        return res.status(400).json({ error: `Invalid day "${day}". Allowed: ${ALLOWED_DAYS.join(', ')}` });
      }
      updateData.day = normalized;
    }
    if (department && department.trim()) updateData.department = department.trim();
    const slotId = time_slot_id ?? timeSlotId;
    if (slotId !== undefined) updateData.time_slot_id = slotId;
    if (subject && subject.trim()) updateData.subject = subject.trim();
    if (classroom && classroom.trim()) updateData.classroom = classroom.trim();
    const facultyVal = faculty ?? faculty_name;
    if (facultyVal !== undefined && facultyVal !== null) {
      // Timetable table uses faculty_name (Dashboard inserts use this)
      updateData.faculty_name = String(facultyVal).trim();
    }

    // Must have at least one field to update
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    const { data: timetableEntry, error } = await supabaseAdmin
      .from('timetable')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Update timetable error:', error);
      return res.status(500).json({
        error: 'Failed to update timetable entry',
        hint: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }

    res.json({ success: true, timetable: timetableEntry });
  } catch (error) {
    console.error('Update timetable error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete timetable entry (Admin only)
router.delete('/timetable/:id', authenticateToken, requireRole(['admin']), async (req, res) => {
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

// Get statistics (Admin only)
router.get('/stats', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    // Get counts
    const [studentsResult, facultyResult, materialsResult, timetableResult] = await Promise.all([
      supabaseAdmin.from('students').select('id', { count: 'exact', head: true }),
      supabaseAdmin.from('faculty').select('id', { count: 'exact', head: true }),
      supabaseAdmin.from('materials').select('id', { count: 'exact', head: true }),
      supabaseAdmin.from('timetable').select('id', { count: 'exact', head: true })
    ]);

    res.json({
      success: true,
      stats: {
        students: studentsResult.count || 0,
        faculty: facultyResult.count || 0,
        materials: materialsResult.count || 0,
        timetableEntries: timetableResult.count || 0
      }
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
