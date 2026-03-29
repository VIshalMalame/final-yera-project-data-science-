import React, { createContext, useContext, useState, useEffect } from 'react';
import bcrypt from 'bcryptjs';
import { supabase, supabaseAdmin } from '../supabase';

const AuthContext = createContext(undefined);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check for existing session on mount
  useEffect(() => {
    // Check localStorage for user session
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const user = JSON.parse(storedUser);
        setUser(user);
      } catch (error) {
        console.error('Error parsing stored user:', error);
        localStorage.removeItem('user');
      }
    }
    setLoading(false);
  }, []);

  // Removed checkSession - using localStorage instead

  const loadUserData = async (email) => {
    try {
      // Check if user is an admin
      const { data: adminData, error: adminError } = await supabaseAdmin
        .from('admin')
        .select('*')
        .eq('email', email.toLowerCase())
        .maybeSingle();

      if (adminData && !adminError) {
        setUser({
          id: adminData.id,
          name: adminData.name,
          email: adminData.email,
          phone: adminData.phone || '',
          role: 'admin'
        });
        return;
      }

      // Check if user is a faculty member
      // Use supabaseAdmin to bypass RLS since we're not using Supabase Auth
      const { data: facultyData, error: facultyError } = await supabaseAdmin
        .from('faculty')
        .select('*')
        .eq('email', email.toLowerCase())
        .maybeSingle();

      if (facultyData && !facultyError) {
        setUser({
          id: facultyData.id,
          name: facultyData.name,
          email: facultyData.email,
          department: facultyData.department || facultyData.dep || 'Computer Science', // Handle both column names
          post: facultyData.post || 'Professor',
          phone: facultyData.phone || '',
          role: 'faculty'
        });
        return;
      }

      // Check if user is a student
      const { data: studentData, error: studentError } = await supabaseAdmin
        .from('students')
        .select('*')
        .eq('email', email.toLowerCase())
        .maybeSingle();

      if (studentData && !studentError) {
        setUser({
          id: studentData.id,
          name: studentData.name,
          email: studentData.email,
          branch: studentData.branch,
          role: 'student'
        });
        return;
      }

      // If not found in any table, don't set user
      setUser(null);
    } catch (error) {
      console.error('Error loading user data:', error);
      setUser(null);
    }
  };

  const login = async (email, password, role) => {
    setLoading(true);
    try {
      const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
      
      // For admin users, backend API is REQUIRED (they need JWT tokens)
      if (role === 'admin') {
        try {
          const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ email, password, role }),
          });

          const result = await response.json();

          if (response.ok && result.success && result.token) {
            // Backend login successful - store token and user
            localStorage.setItem('token', result.token);
            localStorage.setItem('user', JSON.stringify(result.user));
            setUser(result.user);
            setLoading(false);
            return;
          } else {
            // Backend login failed for admin
            throw new Error(result.error || 'Backend login failed. Please ensure the backend server is running on ' + API_BASE_URL);
          }
        } catch (apiError) {
          // Backend is required for admin - don't allow fallback
          console.error('Admin login requires backend API:', apiError.message);
          throw new Error(`Admin login requires the backend server to be running. Please start the server on ${API_BASE_URL} and try again. Error: ${apiError.message}`);
        }
      }
      
      // For faculty and students, try backend API first, then fallback to direct Supabase
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, password, role }),
        });

        const result = await response.json();

        if (response.ok && result.success && result.token) {
          // Backend login successful - store token and user
          localStorage.setItem('token', result.token);
          localStorage.setItem('user', JSON.stringify(result.user));
          setUser(result.user);
          setLoading(false);
          return;
        } else {
          // Backend login failed, fall back to direct Supabase
          console.log('Backend login failed, trying direct Supabase login');
          throw new Error(result.error || 'Backend login failed');
        }
      } catch (apiError) {
        // If backend is not available or fails, fall back to direct Supabase login
        console.log('Backend not available, using direct Supabase login:', apiError.message);
        
        // First, check if user exists in the appropriate table
        // Use supabaseAdmin to bypass RLS since we're not using Supabase Auth
        let userData = null;
        
        if (role === 'admin') {
          console.log('Attempting admin login for:', email.toLowerCase());
          const { data, error } = await supabaseAdmin
            .from('admin')
            .select('*')
            .eq('email', email.toLowerCase())
            .maybeSingle();

          if (error) {
            console.error('Admin lookup error:', error);
            throw new Error(`Database error: ${error.message}`);
          }

          if (!data) {
            console.log('Admin not found in database');
            throw new Error('Admin not found. Please check your email or contact system administrator.');
          }

          console.log('Admin found:', data.name);

          let passwordMatches = false;
          if (data.password?.startsWith('$2')) {
            passwordMatches = await bcrypt.compare(password, data.password);
          } else {
            passwordMatches = data.password === password;
          }

          if (!passwordMatches) {
            console.log('Password mismatch');
            throw new Error('Invalid password. Please check your password and try again.');
          }

          userData = data;
          console.log('Admin login successful');
        } else if (role === 'faculty') {
          console.log('Attempting faculty login for:', email.toLowerCase());
          const { data, error } = await supabaseAdmin
            .from('faculty')
            .select('*')
            .eq('email', email.toLowerCase())
            .maybeSingle();

          if (error) {
            console.error('Faculty lookup error:', error);
            throw new Error(`Database error: ${error.message}`);
          }

          if (!data) {
            console.log('Faculty not found in database');
            throw new Error('Faculty not found. Please check your email or sign up first.');
          }

          console.log('Faculty found:', data.name);

          let passwordMatches = false;
          if (data.password?.startsWith('$2')) {
            passwordMatches = await bcrypt.compare(password, data.password);
          } else {
            passwordMatches = data.password === password;
          }

          if (!passwordMatches) {
            console.log('Password mismatch');
            throw new Error('Invalid password. Please check your password and try again.');
          }

          userData = data;
          console.log('Faculty login successful');
        } else {
          console.log('Attempting student login for:', email.toLowerCase());
          const { data, error } = await supabaseAdmin
            .from('students')
            .select('*')
            .eq('email', email.toLowerCase())
            .maybeSingle();

          if (error) {
            console.error('Student lookup error:', error);
            throw new Error(`Database error: ${error.message}`);
          }

          if (!data) {
            console.log('Student not found in database');
            throw new Error('Student not found. Please check your email or sign up first.');
          }

          console.log('Student found:', data.name);

          let passwordMatches = false;
          if (data.password?.startsWith('$2')) {
            passwordMatches = await bcrypt.compare(password, data.password);
          } else {
            passwordMatches = data.password === password;
          }

          if (!passwordMatches) {
            console.log('Password mismatch');
            throw new Error('Invalid password. Please check your password and try again.');
          }

          userData = data;
          console.log('Student login successful');
        }

        // Set user data
        let userObject;
        if (role === 'admin') {
          userObject = {
            id: userData.id,
            name: userData.name,
            email: userData.email,
            phone: userData.phone || '',
            role: 'admin'
          };
        } else if (role === 'faculty') {
          userObject = {
            id: userData.id,
            name: userData.name,
            email: userData.email,
            department: userData.department || userData.dep || 'Computer Science', // Handle both 'department' and 'dep'
            post: userData.post || 'Professor',
            phone: userData.phone || '',
            role: 'faculty'
          };
        } else {
          userObject = {
            id: userData.id,
            name: userData.name,
            email: userData.email,
            branch: userData.branch,
            role: 'student'
          };
        }
        
        setUser(userObject);
        // Store in localStorage for session persistence
        localStorage.setItem('user', JSON.stringify(userObject));
        // Note: No token stored for direct Supabase login (only for faculty/students fallback)
      }
    } catch (error) {
      console.error('Login error:', error);
      setLoading(false);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
