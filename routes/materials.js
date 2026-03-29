import express from 'express';
import multer from 'multer';
import { body, validationResult } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { createClient } from '@supabase/supabase-js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

// Configure Supabase client for storage
// Use service role key for storage operations to bypass RLS
const supabaseUrl = process.env.SUPABASE_URL || 'https://thlodpksabhcpavbzqze.supabase.co';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRobG9kcGtzYWJoY3BhdmJ6cXplIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzA3ODk5MCwiZXhwIjoyMDc4NjU0OTkwfQ.3h5GQRzD_ENWXAj0LIBdLdUdLD0q1h6Lqim-TqhNxzM';
// Use service role for storage to bypass RLS
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Configure multer for file uploads (memory storage)
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept all file types
    cb(null, true);
  },
});

// Get all materials (for faculty - their own materials, for admin - all materials)
router.get('/', authenticateToken, requireRole(['faculty', 'admin']), async (req, res) => {
  try {
    const facultyId = req.user.id;
    const isAdmin = req.user.role === 'admin';

    let query = supabaseAdmin
      .from('materials')
      .select('*');

    // Admin can see all materials, faculty only their own
    if (!isAdmin) {
      query = query.eq('faculty_id', facultyId);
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

// Get all materials (for students - shows all materials uploaded by faculty)
router.get('/all', authenticateToken, async (req, res) => {
  try {
    const { subject, department } = req.query;

    // Students can view all materials uploaded by faculty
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
      console.error('Get all materials error:', error);
      return res.status(500).json({ error: 'Failed to fetch materials' });
    }

    res.json({
      success: true,
      materials: materials || []
    });
  } catch (error) {
    console.error('Get all materials error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get public materials (for students - only public materials)
router.get('/public', authenticateToken, async (req, res) => {
  try {
    const { subject, department } = req.query;

    let query = supabaseAdmin
      .from('materials')
      .select('*')
      .eq('is_public', true);

    if (subject) {
      query = query.eq('subject', subject);
    }

    if (department) {
      query = query.eq('department', department);
    }

    const { data: materials, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Get public materials error:', error);
      return res.status(500).json({ error: 'Failed to fetch materials' });
    }

    res.json({
      success: true,
      materials: materials || []
    });
  } catch (error) {
    console.error('Get public materials error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single material by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const { data: material, error } = await supabaseAdmin
      .from('materials')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Get material error:', error);
      return res.status(404).json({ error: 'Material not found' });
    }

    // Check access: faculty can access their own materials, students can access public materials
    if (userRole === 'faculty' && material.faculty_id !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (userRole === 'student' && !material.is_public) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({
      success: true,
      material
    });
  } catch (error) {
    console.error('Get material error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload new material (Faculty only)
router.post('/', 
  authenticateToken, 
  requireRole(['faculty']),
  upload.single('file'),
  [
    body('title').notEmpty().trim().withMessage('Title is required'),
    body('subject').optional().trim(),
    body('department').optional().trim(),
    body('description').optional().trim(),
    body('is_public').optional().isBoolean(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      if (!req.file) {
        return res.status(400).json({ error: 'File is required' });
      }

      const facultyId = req.user.id;
      const { title, description, subject, department, is_public } = req.body;

      // Upload file to Supabase Storage
      const fileExt = req.file.originalname.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `materials/${facultyId}/${fileName}`;

      // Upload to Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('materials')
        .upload(filePath, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false
        });

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        if (uploadError.message?.includes('Bucket not found') || uploadError.message?.includes('not found')) {
          return res.status(500).json({ 
            error: 'Storage bucket "materials" not found. Please create it in your Supabase dashboard under Storage.' 
          });
        }
        return res.status(500).json({ error: 'Failed to upload file: ' + uploadError.message });
      }

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('materials')
        .getPublicUrl(filePath);

      // Save material metadata to database
      const materialData = {
        title: title.trim(),
        description: description?.trim() || null,
        file_url: publicUrl,
        file_name: req.file.originalname,
        file_type: req.file.mimetype || fileExt,
        file_size: req.file.size,
        subject: subject?.trim() || null,
        department: department?.trim() || null,
        faculty_id: facultyId,
        is_public: is_public === 'true' || is_public === true || false,
      };

      console.log('Attempting to insert material with supabaseAdmin (service role)...');
      console.log('Material data:', materialData);
      
      const { data: material, error: dbError } = await supabaseAdmin
        .from('materials')
        .insert([materialData])
        .select()
        .single();

      if (dbError) {
        console.error('Database insert error details:');
        console.error('Error code:', dbError.code);
        console.error('Error message:', dbError.message);
        console.error('Error details:', dbError.details);
        console.error('Error hint:', dbError.hint);
        console.error('Full error object:', JSON.stringify(dbError, null, 2));
        
        // Try to clean up uploaded file if database insert fails
        try {
          await supabase.storage.from('materials').remove([filePath]);
        } catch (cleanupError) {
          console.error('Failed to cleanup uploaded file:', cleanupError);
        }
        
        // Provide more detailed error message
        let errorMessage = 'Failed to save material: ' + dbError.message;
        if (dbError.message?.includes('row-level security') || dbError.message?.includes('RLS') || dbError.code === '42501' || dbError.code === 'PGRST301') {
          errorMessage += '\n\nRLS Error Detected! Even though RLS should be disabled, this error suggests:\n';
          errorMessage += '1. RLS might not be fully disabled - run FINAL_FIX_RLS.sql in Supabase SQL Editor\n';
          errorMessage += '2. There might be database triggers blocking the insert\n';
          errorMessage += '3. Check the Supabase logs for more details';
        }
        
        return res.status(500).json({ error: errorMessage });
      }
      
      console.log('✅ Material inserted successfully:', material);

      res.status(201).json({
        success: true,
        message: 'Material uploaded successfully',
        material
      });
    } catch (error) {
      console.error('Upload material error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Update material (Faculty - their own materials, Admin - any material)
router.put('/:id', 
  authenticateToken, 
  requireRole(['faculty', 'admin']),
  [
    body('title').optional().notEmpty().trim(),
    body('subject').optional().trim(),
    body('department').optional().trim(),
    body('description').optional().trim(),
    body('is_public').optional().isBoolean(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const facultyId = req.user.id;
      const isAdmin = req.user.role === 'admin';
      const { title, description, subject, department, is_public } = req.body;

      // Check if material exists (and belongs to faculty if not admin)
      let checkQuery = supabaseAdmin
        .from('materials')
        .select('*')
        .eq('id', id);

      if (!isAdmin) {
        checkQuery = checkQuery.eq('faculty_id', facultyId);
      }

      const { data: existingMaterial, error: checkError } = await checkQuery.single();

      if (checkError || !existingMaterial) {
        return res.status(404).json({ error: 'Material not found or access denied' });
      }

      // Update material
      const updateData = {};
      if (title) updateData.title = title.trim();
      if (description !== undefined) updateData.description = description?.trim() || null;
      if (subject !== undefined) updateData.subject = subject?.trim() || null;
      if (department !== undefined) updateData.department = department?.trim() || null;
      if (is_public !== undefined) updateData.is_public = is_public === 'true' || is_public === true;

      const { data: material, error: updateError } = await supabaseAdmin
        .from('materials')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (updateError) {
        console.error('Update material error:', updateError);
        return res.status(500).json({ error: 'Failed to update material' });
      }

      res.json({
        success: true,
        message: 'Material updated successfully',
        material
      });
    } catch (error) {
      console.error('Update material error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Delete material (Faculty - their own materials, Admin - any material)
router.delete('/:id', authenticateToken, requireRole(['faculty', 'admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const facultyId = req.user.id;
    const isAdmin = req.user.role === 'admin';

    // Check if material exists
    let query = supabaseAdmin
      .from('materials')
      .select('*')
      .eq('id', id);

    // Faculty can only delete their own materials
    if (!isAdmin) {
      query = query.eq('faculty_id', facultyId);
    }

    const { data: material, error: checkError } = await query.single();

    if (checkError || !material) {
      return res.status(404).json({ error: 'Material not found or access denied' });
    }

    // Delete file from storage
    if (material.file_url) {
      const pathParts = material.file_url.split('/materials/');
      if (pathParts.length > 1) {
        const storagePath = `materials/${pathParts[1]}`;
        const { error: storageError } = await supabase.storage
          .from('materials')
          .remove([storagePath]);

        if (storageError) {
          console.error('Storage delete error:', storageError);
          // Continue with database deletion even if storage deletion fails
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

export default router;

