import express from 'express';
import bcrypt from 'bcryptjs';
import { body, validationResult } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Get faculty profile
router.get('/profile', authenticateToken, requireRole(['faculty']), async (req, res) => {
  try {
    const { data: faculty, error } = await supabaseAdmin
      .from('faculty')
      .select('*')
      .eq('id', req.user.id)
      .single();

    if (error || !faculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    res.json({
      success: true,
      faculty: {
        id: faculty.id,
        name: faculty.name,
        email: faculty.email,
        department: faculty.department || faculty.dep,
        post: faculty.post,
        phone: faculty.phone,
        employee_id: faculty.employee_id
      }
    });
  } catch (error) {
    console.error('Get faculty profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update faculty profile
router.put('/profile', authenticateToken, requireRole(['faculty']), [
  body('name').optional().notEmpty().trim(),
  body('email').optional().isEmail().normalizeEmail(),
  body('department').optional().notEmpty().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, department, post, phone, employee_id, password } = req.body;

    // Check email uniqueness if email is being updated
    if (email) {
      const { data: emailCheck } = await supabaseAdmin
        .from('faculty')
        .select('id')
        .eq('email', email.toLowerCase())
        .neq('id', req.user.id)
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
    if (department) updateData.department = department.trim();
    if (post) updateData.post = post;
    if (phone !== undefined) updateData.phone = phone;
    if (employee_id !== undefined) updateData.employee_id = employee_id;
    if (password) updateData.password = password; // In production, hash this

    const { data: faculty, error } = await supabaseAdmin
      .from('faculty')
      .update(updateData)
      .eq('id', req.user.id)
      .select()
      .single();

    if (error) {
      console.error('Update faculty error:', error);
      return res.status(500).json({ error: 'Failed to update profile' });
    }

    res.json({
      success: true,
      faculty: {
        id: faculty.id,
        name: faculty.name,
        email: faculty.email,
        department: faculty.department || faculty.dep,
        post: faculty.post,
        phone: faculty.phone,
        employee_id: faculty.employee_id
      }
    });
  } catch (error) {
    console.error('Update faculty profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update any faculty by ID (Admin only - same pattern as students)
router.put('/:id', authenticateToken, requireRole(['admin']), [
  body('name').optional().notEmpty().trim(),
  body('email').optional().isEmail().normalizeEmail(),
  body('department').optional().notEmpty().trim()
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
    if (name) updateData.name = name.trim();
    if (email) updateData.email = email.toLowerCase();
    if (department) updateData.department = department.trim();
    if (post !== undefined) updateData.post = post;
    if (phone !== undefined) updateData.phone = phone;
    if (employee_id !== undefined) updateData.employee_id = employee_id;
    if (password) {
      updateData.password = password.startsWith('$2') ? password : await bcrypt.hash(password, 10);
    }

    const { data: faculty, error } = await supabaseAdmin
      .from('faculty')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Update faculty error:', error);
      return res.status(500).json({ error: 'Failed to update faculty' });
    }

    res.json({
      success: true,
      faculty: {
        id: faculty.id,
        name: faculty.name,
        email: faculty.email,
        department: faculty.department || faculty.dep,
        post: faculty.post,
        phone: faculty.phone,
        employee_id: faculty.employee_id
      }
    });
  } catch (error) {
    console.error('Update faculty error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Change password
router.post('/change-password', authenticateToken, requireRole(['faculty']), [
  body('oldPassword').notEmpty(),
  body('newPassword').isLength({ min: 6 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { oldPassword, newPassword } = req.body;

    // Get current faculty data
    const { data: faculty, error: fetchError } = await supabaseAdmin
      .from('faculty')
      .select('password')
      .eq('id', req.user.id)
      .single();

    if (fetchError || !faculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    // Verify old password
    if (faculty.password !== oldPassword) {
      return res.status(401).json({ error: 'Invalid old password' });
    }

    // Update password
    const { error: updateError } = await supabaseAdmin
      .from('faculty')
      .update({ password: newPassword }) // In production, hash this
      .eq('id', req.user.id);

    if (updateError) {
      console.error('Change password error:', updateError);
      return res.status(500).json({ error: 'Failed to change password' });
    }

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

