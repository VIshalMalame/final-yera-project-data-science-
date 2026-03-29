import express from 'express';
import multer from 'multer';
import { body, validationResult } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024,
  },
});

const NOTIFICATION_BUCKET = 'notifications';

const ensureBucketExists = async () => {
  try {
    const { error } = await supabaseAdmin.storage.createBucket(NOTIFICATION_BUCKET, {
      public: true,
    });
    if (error && !error.message?.includes('already exists')) {
      console.error('Unable to create notifications bucket:', error);
      throw error;
    }
  } catch (bucketError) {
    if (!bucketError.message?.includes('already exists')) {
      throw bucketError;
    }
  }
};

const extractStoragePath = (url) => {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${NOTIFICATION_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.substring(idx + marker.length);
};

router.get('/', authenticateToken, async (req, res) => {
  try {
    let query = supabaseAdmin
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false });

    // In the future we can scope notifications to specific audiences/users
    const { data: notifications, error } = await query;

    if (error) {
      console.error('Get notifications error:', error);
      return res.status(500).json({ error: 'Failed to fetch notifications' });
    }

    res.json({
      success: true,
      notifications: notifications || [],
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post(
  '/',
  authenticateToken,
  requireRole(['faculty']),
  upload.single('file'),
  [body('title').notEmpty().trim().withMessage('Title is required')],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { title, description, link } = req.body;
      let attachmentUrl = null;
      let attachmentMeta = {
        name: null,
        type: null,
        size: null,
      };

      if (req.file) {
        const fileExt = req.file.originalname.split('.').pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${fileExt}`;
        const filePath = `${req.user.id}/${fileName}`;

        const attemptUpload = async () =>
          supabaseAdmin.storage.from(NOTIFICATION_BUCKET).upload(filePath, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: false,
          });

        let { error: uploadError } = await attemptUpload();

        if (uploadError && uploadError.message?.toLowerCase().includes('bucket')) {
          await ensureBucketExists();
          ({ error: uploadError } = await attemptUpload());
        }

        if (uploadError) {
          console.error('Notification upload error:', uploadError);
          return res.status(500).json({ error: uploadError.message || 'Failed to upload attachment' });
        }

        const {
          data: { publicUrl },
        } = supabaseAdmin.storage.from(NOTIFICATION_BUCKET).getPublicUrl(filePath);

        attachmentUrl = publicUrl;
        attachmentMeta = {
          name: req.file.originalname,
          type: req.file.mimetype,
          size: req.file.size,
        };
      }

      const payload = {
        title: title.trim(),
        message: description?.trim() || '',
        type: 'info',
        target_audience: 'students',
        faculty_id: req.user.id,
        link_url: link?.trim() || null,
        attachment_url: attachmentUrl,
        attachment_name: attachmentMeta.name,
        attachment_type: attachmentMeta.type,
        attachment_size: attachmentMeta.size,
      };

      const { data: notification, error: insertError } = await supabaseAdmin
        .from('notifications')
        .insert([payload])
        .select()
        .single();

      if (insertError) {
        console.error('Create notification error:', insertError);
        return res.status(500).json({ error: 'Failed to create notification' });
      }

      res.status(201).json({
        success: true,
        message: 'Notification shared successfully',
        notification,
      });
    } catch (error) {
      console.error('Create notification error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

router.delete(
  '/:id',
  authenticateToken,
  requireRole(['faculty']),
  async (req, res) => {
    try {
      const notificationId = Number(req.params.id);
      if (Number.isNaN(notificationId)) {
        return res.status(400).json({ error: 'Invalid notification id' });
      }

      const { data: notification, error: fetchError } = await supabaseAdmin
        .from('notifications')
        .select('*')
        .eq('id', notificationId)
        .maybeSingle();

      if (fetchError) {
        console.error('Fetch notification error:', fetchError);
        return res.status(500).json({ error: 'Failed to fetch notification' });
      }

      if (!notification) {
        return res.status(404).json({ error: 'Notification not found' });
      }

      if (notification.faculty_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only delete your own notifications' });
      }

      if (notification.attachment_url) {
        const storagePath = extractStoragePath(notification.attachment_url);
        if (storagePath) {
          const { error: removeError } = await supabaseAdmin.storage
            .from(NOTIFICATION_BUCKET)
            .remove([storagePath]);
          if (removeError) {
            console.warn('Failed to remove attachment:', removeError.message);
          }
        }
      }

      const { error: deleteError } = await supabaseAdmin
        .from('notifications')
        .delete()
        .eq('id', notificationId);

      if (deleteError) {
        console.error('Delete notification error:', deleteError);
        return res.status(500).json({ error: 'Failed to delete notification' });
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Delete notification error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;


