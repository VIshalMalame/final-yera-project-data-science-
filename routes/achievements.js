import express from 'express';
import { body, validationResult } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Student: my achievements (rank order: lower rank = higher priority)
router.get('/mine', authenticateToken, requireRole(['student']), async (req, res) => {
  try {
    const studentId = req.user.id;
    const { data, error } = await supabaseAdmin
      .from('student_achievements')
      .select('*')
      .eq('student_id', studentId)
      .order('rank', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('List my achievements error:', error);
      return res.status(500).json({ error: 'Failed to fetch achievements' });
    }
    return res.json({ success: true, achievements: data || [] });
  } catch (e) {
    console.error('List my achievements error:', e);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Faculty / Admin: all achievements with student info, rank-wise
router.get('/', authenticateToken, requireRole(['faculty', 'admin']), async (req, res) => {
  try {
    const { studentId } = req.query;
    let q = supabaseAdmin.from('student_achievements').select('*');

    if (studentId) q = q.eq('student_id', studentId);

    const { data: rows, error } = await q
      .order('rank', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('List achievements error:', error);
      return res.status(500).json({ error: 'Failed to fetch achievements' });
    }

    const achievements = rows || [];
    const studentIds = [...new Set(achievements.map((a) => a.student_id))];
    let studentMap = {};
    if (studentIds.length) {
      const { data: students, error: sErr } = await supabaseAdmin
        .from('students')
        .select('id, name, email, roll_number, branch')
        .in('id', studentIds);
      if (!sErr && students) {
        studentMap = Object.fromEntries(students.map((s) => [s.id, s]));
      }
    }

    const enriched = achievements.map((a) => ({
      ...a,
      student: studentMap[a.student_id] || null,
    }));

    return res.json({ success: true, achievements: enriched });
  } catch (e) {
    console.error('List achievements error:', e);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post(
  '/',
  authenticateToken,
  requireRole(['faculty', 'admin']),
  [
    body('studentId').isInt({ min: 1 }).toInt(),
    body('title').notEmpty().trim(),
    body('description').optional().trim(),
    body('rank').optional().isInt({ min: 1, max: 9999 }),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const studentId = Number(req.body.studentId);
      const title = String(req.body.title).trim();
      const description = req.body.description != null ? String(req.body.description).trim() : null;
      const rank = req.body.rank != null ? Number(req.body.rank) : 999;

      const { data: student, error: sErr } = await supabaseAdmin
        .from('students')
        .select('id')
        .eq('id', studentId)
        .maybeSingle();
      if (sErr || !student) return res.status(404).json({ error: 'Student not found' });

      const row = {
        student_id: studentId,
        title,
        description: description || null,
        rank,
        faculty_id: req.user.id,
        faculty_name: req.user.name || req.user.email || 'Faculty',
      };

      const { data, error } = await supabaseAdmin
        .from('student_achievements')
        .insert([row])
        .select()
        .single();

      if (error) {
        console.error('Create achievement error:', error);
        return res.status(500).json({ error: 'Failed to create achievement' });
      }
      return res.status(201).json({ success: true, achievement: data });
    } catch (e) {
      console.error('Create achievement error:', e);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

router.put(
  '/:id',
  authenticateToken,
  requireRole(['faculty', 'admin']),
  [
    body('title').optional().notEmpty().trim(),
    body('description').optional().trim(),
    body('rank').optional().isInt({ min: 1, max: 9999 }),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const { id } = req.params;
      const update = {};
      if (req.body.title !== undefined) update.title = String(req.body.title).trim();
      if (req.body.description !== undefined) update.description = req.body.description?.trim() || null;
      if (req.body.rank !== undefined) update.rank = Number(req.body.rank);
      if (Object.keys(update).length === 0) return res.status(400).json({ error: 'No fields to update' });

      const { data, error } = await supabaseAdmin
        .from('student_achievements')
        .update(update)
        .eq('id', id)
        .select()
        .single();
      if (error) {
        console.error('Update achievement error:', error);
        return res.status(500).json({ error: 'Failed to update achievement' });
      }
      return res.json({ success: true, achievement: data });
    } catch (e) {
      console.error('Update achievement error:', e);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

router.delete('/:id', authenticateToken, requireRole(['faculty', 'admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabaseAdmin.from('student_achievements').delete().eq('id', id);
    if (error) {
      console.error('Delete achievement error:', error);
      return res.status(500).json({ error: 'Failed to delete achievement' });
    }
    return res.json({ success: true });
  } catch (e) {
    console.error('Delete achievement error:', e);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
