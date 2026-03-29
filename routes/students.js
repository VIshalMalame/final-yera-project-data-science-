import express from 'express';
import bcrypt from 'bcryptjs';
import { body, validationResult } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Get all students (Faculty and Admin)
router.get('/', authenticateToken, requireRole(['faculty', 'admin']), async (req, res) => {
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

// Get single student
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const { data: student, error } = await supabaseAdmin
      .from('students')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json({
      success: true,
      student
    });
  } catch (error) {
    console.error('Get student error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create student (Faculty and Admin)
router.post('/', authenticateToken, requireRole(['faculty', 'admin']), [
  body('name').notEmpty().trim(),
  body('email').isEmail().normalizeEmail(),
  body('branch').notEmpty().trim(),
  body('password').isLength({ min: 6 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, branch, password, roll_number, phone } = req.body;

    // Check if email already exists
    const { data: existingStudent } = await supabaseAdmin
      .from('students')
      .select('id')
      .eq('email', email.toLowerCase())
      .maybeSingle();

    if (existingStudent) {
      return res.status(400).json({ error: 'Email already exists!' });
    }

    const studentData = {
      name: name.trim(),
      email: email.toLowerCase(),
      branch: branch.trim(),
      password: password, // In production, hash this
      roll_number: roll_number || null,
      phone: phone || null
    };

    const { data: student, error } = await supabaseAdmin
      .from('students')
      .insert([studentData])
      .select()
      .single();

    if (error) {
      console.error('Create student error:', error);
      return res.status(500).json({ error: 'Failed to create student' });
    }

    res.status(201).json({
      success: true,
      student
    });
  } catch (error) {
    console.error('Create student error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update student (Faculty and Admin)
router.put('/:id', authenticateToken, requireRole(['faculty', 'admin']), [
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

    // Check if student exists
    const { data: existingStudent } = await supabaseAdmin
      .from('students')
      .select('id')
      .eq('id', id)
      .single();

    if (!existingStudent) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Check email uniqueness if email is being updated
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

    const updateData = {
      updated_at: new Date().toISOString()
    };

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

    res.json({
      success: true,
      student
    });
  } catch (error) {
    console.error('Update student error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete student (Faculty and Admin)
router.delete('/:id', authenticateToken, requireRole(['faculty', 'admin']), async (req, res) => {
  try {
    const { id } = req.params;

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
      message: 'Student deleted successfully'
    });
  } catch (error) {
    console.error('Delete student error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

