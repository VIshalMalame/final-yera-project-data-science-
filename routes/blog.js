import express from 'express';
import { body, validationResult, query } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

const isFacultyLike = (role) => role === 'faculty' || role === 'admin';

const canViewPost = (post, viewer) => {
  if (!post) return false;
  if (post.status === 'approved') return true;
  if (!viewer) return false;
  if (isFacultyLike(viewer.role)) return true;
  return String(post.author_id) === String(viewer.id) && String(post.author_role) === String(viewer.role);
};

// List posts
// - Students: only approved + their own pending/rejected
// - Faculty/Admin: all (optionally filtered)
router.get(
  '/posts',
  authenticateToken,
  [
    query('status').optional().isIn(['pending', 'approved', 'rejected']),
    query('mine').optional().isBoolean().toBoolean(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { status, mine } = req.query;
      const viewer = req.user;

      let q = supabaseAdmin
        .from('blog_posts')
        .select('*')
        .order('created_at', { ascending: false });

      if (mine) q = q.eq('author_id', viewer.id).eq('author_role', viewer.role);

      if (status) {
        q = q.eq('status', status);
      } else if (!isFacultyLike(viewer.role) && !mine) {
        // Students see approved + their own not-approved
        q = q.or(`status.eq.approved,and(author_id.eq.${viewer.id},author_role.eq.${viewer.role})`);
      }

      const { data, error } = await q;
      if (error) {
        console.error('List blog posts error:', error);
        return res.status(500).json({ error: 'Failed to fetch posts' });
      }

      // Extra safety filter (in case query logic changes)
      const posts = (data || []).filter((p) => canViewPost(p, viewer));
      return res.json({ success: true, posts });
    } catch (e) {
      console.error('List blog posts error:', e);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Create post (Faculty/Student)
router.post(
  '/posts',
  authenticateToken,
  requireRole(['faculty', 'student']),
  [body('title').notEmpty().trim(), body('content').notEmpty().trim()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { title, content } = req.body;
      const user = req.user;

      const postData = {
        title: title.trim(),
        content: content.trim(),
        author_id: user.id,
        author_role: user.role,
        author_name: user.name || user.email || 'Unknown',
        status: user.role === 'faculty' || user.role === 'admin' ? 'approved' : 'pending',
        approved_by: user.role === 'faculty' || user.role === 'admin' ? user.id : null,
        approved_at: user.role === 'faculty' || user.role === 'admin' ? new Date().toISOString() : null,
      };

      const { data, error } = await supabaseAdmin
        .from('blog_posts')
        .insert([postData])
        .select()
        .single();

      if (error) {
        console.error('Create blog post error:', error);
        return res.status(500).json({ error: 'Failed to create post' });
      }

      return res.status(201).json({ success: true, post: data });
    } catch (e) {
      console.error('Create blog post error:', e);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Update post
// - Faculty/Admin: any post
// - Student: only own posts (cannot edit approved posts)
router.put(
  '/posts/:id',
  authenticateToken,
  requireRole(['faculty', 'student']),
  [body('title').optional().notEmpty().trim(), body('content').optional().notEmpty().trim()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { id } = req.params;
      const user = req.user;

      const { data: existing, error: fetchError } = await supabaseAdmin
        .from('blog_posts')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (fetchError) {
        console.error('Fetch blog post error:', fetchError);
        return res.status(500).json({ error: 'Failed to fetch post' });
      }
      if (!existing) return res.status(404).json({ error: 'Post not found' });

      const facultyLike = isFacultyLike(user.role);
      const isOwner =
        String(existing.author_id) === String(user.id) && String(existing.author_role) === String(user.role);

      if (!facultyLike) {
        if (!isOwner) return res.status(403).json({ error: 'You can only edit your own posts' });
        if (existing.status === 'approved') {
          return res.status(403).json({ error: 'Approved posts cannot be edited by students' });
        }
      }

      const updateData = {};
      if (req.body.title !== undefined) updateData.title = String(req.body.title).trim();
      if (req.body.content !== undefined) updateData.content = String(req.body.content).trim();

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ error: 'No valid fields to update' });
      }

      const { data, error } = await supabaseAdmin
        .from('blog_posts')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Update blog post error:', error);
        return res.status(500).json({ error: 'Failed to update post' });
      }

      return res.json({ success: true, post: data });
    } catch (e) {
      console.error('Update blog post error:', e);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Delete post
// - Faculty/Admin: any post
// - Student: only own posts (cannot delete approved posts)
router.delete(
  '/posts/:id',
  authenticateToken,
  requireRole(['faculty', 'student']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const user = req.user;

      const { data: existing, error: fetchError } = await supabaseAdmin
        .from('blog_posts')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (fetchError) {
        console.error('Fetch blog post error:', fetchError);
        return res.status(500).json({ error: 'Failed to fetch post' });
      }
      if (!existing) return res.status(404).json({ error: 'Post not found' });

      const facultyLike = isFacultyLike(user.role);
      const isOwner =
        String(existing.author_id) === String(user.id) && String(existing.author_role) === String(user.role);

      if (!facultyLike) {
        if (!isOwner) return res.status(403).json({ error: 'You can only delete your own posts' });
        if (existing.status === 'approved') {
          return res.status(403).json({ error: 'Approved posts cannot be deleted by students' });
        }
      }

      const { error } = await supabaseAdmin.from('blog_posts').delete().eq('id', id);
      if (error) {
        console.error('Delete blog post error:', error);
        return res.status(500).json({ error: 'Failed to delete post' });
      }

      return res.json({ success: true });
    } catch (e) {
      console.error('Delete blog post error:', e);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Approve post (Faculty/Admin only)
router.post(
  '/posts/:id/approve',
  authenticateToken,
  requireRole(['faculty', 'admin']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const user = req.user;

      const { data: existing, error: fetchError } = await supabaseAdmin
        .from('blog_posts')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (fetchError) {
        console.error('Fetch blog post error:', fetchError);
        return res.status(500).json({ error: 'Failed to fetch post' });
      }
      if (!existing) return res.status(404).json({ error: 'Post not found' });

      const { data, error } = await supabaseAdmin
        .from('blog_posts')
        .update({
          status: 'approved',
          approved_by: user.id,
          approved_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Approve blog post error:', error);
        return res.status(500).json({ error: 'Failed to approve post' });
      }

      return res.json({ success: true, post: data });
    } catch (e) {
      console.error('Approve blog post error:', e);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// List comments for a post (must be able to view post)
router.get('/posts/:id/comments', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const viewer = req.user;

    const { data: post, error: postError } = await supabaseAdmin
      .from('blog_posts')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (postError) {
      console.error('Fetch blog post error:', postError);
      return res.status(500).json({ error: 'Failed to fetch post' });
    }
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (!canViewPost(post, viewer)) return res.status(403).json({ error: 'Insufficient permissions' });

    const { data, error } = await supabaseAdmin
      .from('blog_comments')
      .select('*')
      .eq('post_id', id)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('List comments error:', error);
      return res.status(500).json({ error: 'Failed to fetch comments' });
    }

    return res.json({ success: true, comments: data || [] });
  } catch (e) {
    console.error('List comments error:', e);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Add comment (must be able to view post)
router.post(
  '/posts/:id/comments',
  authenticateToken,
  requireRole(['faculty', 'student']),
  [body('content').notEmpty().trim()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { id } = req.params;
      const user = req.user;

      const { data: post, error: postError } = await supabaseAdmin
        .from('blog_posts')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (postError) {
        console.error('Fetch blog post error:', postError);
        return res.status(500).json({ error: 'Failed to fetch post' });
      }
      if (!post) return res.status(404).json({ error: 'Post not found' });
      if (!canViewPost(post, user)) return res.status(403).json({ error: 'Insufficient permissions' });

      const commentData = {
        post_id: Number(id),
        content: String(req.body.content).trim(),
        author_id: user.id,
        author_role: user.role,
        author_name: user.name || user.email || 'Unknown',
      };

      const { data, error } = await supabaseAdmin
        .from('blog_comments')
        .insert([commentData])
        .select()
        .single();

      if (error) {
        console.error('Create comment error:', error);
        return res.status(500).json({ error: 'Failed to add comment' });
      }

      return res.status(201).json({ success: true, comment: data });
    } catch (e) {
      console.error('Create comment error:', e);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;

