import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import supabaseAdmin from '../config/supabase.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  body('role').isIn(['faculty', 'student', 'admin'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, role } = req.body;

    // Get user from appropriate table
    let table;
    if (role === 'admin') {
      table = 'admin';
    } else {
      table = role === 'faculty' ? 'faculty' : 'students';
    }

    const { data: userData, error } = await supabaseAdmin
      .from(table)
      .select('*')
      .eq('email', email.toLowerCase())
      .maybeSingle();

    if (error) {
      console.error('Database error:', error);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!userData) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    let isPasswordValid = false;
    if (userData.password?.startsWith('$2')) {
      isPasswordValid = await bcrypt.compare(password, userData.password);
    } else {
      isPasswordValid = userData.password === password;
    }

    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Create user object for token
    const user = {
      id: userData.id,
      email: userData.email,
      name: userData.name,
      role: role,
      ...(role === 'faculty' ? {
        department: userData.department || userData.dep,
        post: userData.post,
        phone: userData.phone
      } : role === 'admin' ? {
        phone: userData.phone || null
      } : {
        branch: userData.branch
      })
    };

    const token = generateToken(user);

    res.json({
      success: true,
      token,
      user
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create admin user (protected endpoint - only existing admins can create new admins)
router.post('/create-admin', authenticateToken, requireRole(['admin']), [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('name').notEmpty().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, name, phone } = req.body;

    // Check if admin already exists
    const { data: existingAdmin } = await supabaseAdmin
      .from('admin')
      .select('id')
      .eq('email', email.toLowerCase())
      .maybeSingle();

    if (existingAdmin) {
      return res.status(400).json({ error: 'Admin with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const adminData = {
      name: name.trim(),
      email: email.toLowerCase(),
      password: hashedPassword,
      phone: phone || null
    };

    const { data: insertedData, error: insertError } = await supabaseAdmin
      .from('admin')
      .insert([adminData])
      .select();

    if (insertError) {
      console.error('Insert error:', insertError);
      return res.status(500).json({ error: 'Failed to create admin user' });
    }

    if (!insertedData || insertedData.length === 0) {
      return res.status(500).json({ error: 'Failed to create admin user' });
    }

    const newAdmin = insertedData[0];

    const user = {
      id: newAdmin.id,
      email: newAdmin.email,
      name: newAdmin.name,
      role: 'admin',
      phone: newAdmin.phone || null
    };

    res.status(201).json({
      success: true,
      message: 'Admin user created successfully',
      user
    });
  } catch (error) {
    console.error('Create admin error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Signup
router.post('/signup', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('name').notEmpty().trim(),
  body('role').isIn(['faculty', 'student'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, name, role, ...otherData } = req.body;

    // Check if user already exists
    const table = role === 'faculty' ? 'faculty' : 'students';
    const { data: existingUser } = await supabaseAdmin
      .from(table)
      .select('id')
      .eq('email', email.toLowerCase())
      .maybeSingle();

    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Prepare user data
    const userData = {
      name: name.trim(),
      email: email.toLowerCase(),
      password: hashedPassword,
      ...(role === 'faculty' ? {
        department: otherData.department,
        post: otherData.post || 'Professor',
        employee_id: otherData.employeeId || null,
        phone: otherData.phone || null
      } : {
        branch: otherData.branch,
        phone: otherData.phone || null,
        roll_number: otherData.rollNumber || null
      })
    };

    // Insert user
    const { data: insertedData, error: insertError } = await supabaseAdmin
      .from(table)
      .insert([userData])
      .select();

    if (insertError) {
      console.error('Insert error:', insertError);
      return res.status(500).json({ error: 'Failed to create user' });
    }

    if (!insertedData || insertedData.length === 0) {
      return res.status(500).json({ error: 'Failed to create user' });
    }

    const newUser = insertedData[0];

    // Create user object for token
    const user = {
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      role: role,
      ...(role === 'faculty' ? {
        department: newUser.department || newUser.dep,
        post: newUser.post
      } : {
        branch: newUser.branch
      })
    };

    const token = generateToken(user);

    res.status(201).json({
      success: true,
      token,
      user
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
router.post('/change-password', [
  body('newPassword').isLength({ min: 6 }),
], authenticateToken, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { newPassword } = req.body;
    const { id, role } = req.user;
    let table;
    if (role === 'admin') {
      table = 'admin';
    } else {
      table = role === 'faculty' ? 'faculty' : 'students';
    }

    const { data: userData, error } = await supabaseAdmin
      .from(table)
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !userData) {
      return res.status(404).json({ error: 'User not found' });
    }

    const newHashedPassword = await bcrypt.hash(newPassword, 10);

    const { error: updateError } = await supabaseAdmin
      .from(table)
      .update({ password: newHashedPassword })
      .eq('id', id);

    if (updateError) {
      console.error('Password update error:', updateError);
      return res.status(500).json({ error: 'Failed to update password' });
    }

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current user
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    let table;
    if (decoded.role === 'admin') {
      table = 'admin';
    } else {
      table = decoded.role === 'faculty' ? 'faculty' : 'students';
    }

    const { data: userData, error } = await supabaseAdmin
      .from(table)
      .select('*')
      .eq('id', decoded.id)
      .single();

    if (error || !userData) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = {
      id: userData.id,
      email: userData.email,
      name: userData.name,
      role: decoded.role,
      ...(decoded.role === 'faculty' ? {
        department: userData.department || userData.dep,
        post: userData.post,
        phone: userData.phone
      } : decoded.role === 'admin' ? {
        phone: userData.phone || null
      } : {
        branch: userData.branch,
        roll_number: userData.roll_number
      })
    };

    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

