import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase, supabaseAdmin } from '../supabase';
import { Mail, Lock, User, GraduationCap, Phone, Building2 } from 'lucide-react';

const SignUp = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    branch: '',
    phone: '',
    employeeId: '',
    department: '',
    post: '',
  });
  const [userType, setUserType] = useState('student');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setError('');
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      setError('Please enter your name');
      return false;
    }
    if (!formData.email.trim()) {
      setError('Please enter your email address');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError('Please enter a valid email address');
      return false;
    }
    if (!formData.password) {
      setError('Please enter a password');
      return false;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return false;
    }
    if (userType === 'student' && !formData.branch.trim()) {
      setError('Please enter your branch');
      return false;
    }
    if (userType === 'faculty' && !formData.department.trim()) {
      setError('Please enter your department');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      // Step 1: Sign up with Supabase Auth (this will send verification email)
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email.toLowerCase(),
        password: formData.password,
        options: {
          data: {
            name: formData.name,
            user_type: userType,
            branch: userType === 'student' ? formData.branch : null,
            department: userType === 'faculty' ? formData.department : null,
            post: userType === 'faculty' ? formData.post : null,
            phone: formData.phone || null,
            employee_id: userType === 'faculty' ? formData.employeeId : null,
          },
          emailRedirectTo: `${window.location.origin}/verify-email`,
        },
      });

      if (authError) {
        throw new Error(authError.message);
      }

      // Check if user was created in Auth
      if (!authData?.user) {
        throw new Error('Failed to create user account. Please try again.');
      }

      // Step 2: Create user in appropriate table (unverified, will be activated after email verification)
      // Use supabaseAdmin to bypass RLS policies during signup
      let dbInsertSuccess = false;
      let insertedRecord = null;
      
      if (userType === 'faculty') {
        // Check if user already exists
        const { data: existingUser, error: checkError } = await supabaseAdmin
          .from('faculty')
          .select('id')
          .eq('email', formData.email.toLowerCase())
          .maybeSingle();

        if (checkError) {
          console.error('Check existing user error:', checkError);
          throw new Error(`Failed to check existing user: ${checkError.message}`);
        }

        if (existingUser) {
          // User exists, update instead of insert
          console.log('User exists, updating...', existingUser);
          const { data: updatedData, error: updateError } = await supabaseAdmin
            .from('faculty')
            .update({
              name: formData.name,
              password: formData.password,
              employee_id: formData.employeeId || null,
              department: formData.department,
              post: formData.post || 'Professor',
              phone: formData.phone || null,
            })
            .eq('id', existingUser.id)
            .select();

          if (updateError) {
            console.error('Update error:', updateError);
            throw new Error(`Failed to update user: ${updateError.message}`);
          }
          
          if (!updatedData || updatedData.length === 0) {
            throw new Error('Failed to update faculty record. Please try again.');
          }
          
          insertedRecord = updatedData[0];
          dbInsertSuccess = true;
          console.log('User updated successfully:', insertedRecord);
        } else {
          // Insert new user
          console.log('Inserting new faculty user...');
          const insertPayload = {
            name: formData.name,
            email: formData.email.toLowerCase(),
            password: formData.password, // In production, this should be hashed
            employee_id: formData.employeeId || null,
            department: formData.department,
            post: formData.post || 'Professor',
            phone: formData.phone || null,
          };

          // Only add email_verified if column exists (handle gracefully if it doesn't)
          try {
            const { data: insertedData, error: dbError } = await supabaseAdmin
              .from('faculty')
              .insert({
                ...insertPayload,
                email_verified: false, // Will be set to true after verification
              })
              .select();

            if (dbError) {
              // If error is about email_verified column, try without it
              if (dbError.message && dbError.message.includes('email_verified')) {
                console.warn('email_verified column not found, inserting without it');
                const { data: retryData, error: retryError } = await supabaseAdmin
                  .from('faculty')
                  .insert(insertPayload)
                  .select();

                if (retryError) {
                  console.error('Database insert error (retry):', retryError);
                  throw new Error(`Failed to create faculty record: ${retryError.message}`);
                }
                
                if (!retryData || retryData.length === 0) {
                  throw new Error('Failed to create faculty record. Please try again.');
                }
                
                insertedRecord = retryData[0];
              } else {
                console.error('Database insert error:', dbError);
                throw new Error(`Failed to create faculty record: ${dbError.message}`);
              }
            } else {
              if (!insertedData || insertedData.length === 0) {
                throw new Error('Failed to create faculty record. Please try again.');
              }
              
              insertedRecord = insertedData[0];
            }
          } catch (err) {
            console.error('Insert exception:', err);
            throw err;
          }
          
          dbInsertSuccess = true;
          console.log('Faculty user created successfully:', insertedRecord);
        }
      } else {
        // Check if user already exists
        const { data: existingUser, error: checkError } = await supabaseAdmin
          .from('students')
          .select('id')
          .eq('email', formData.email.toLowerCase())
          .maybeSingle();

        if (checkError) {
          console.error('Check existing user error:', checkError);
          throw new Error(`Failed to check existing user: ${checkError.message}`);
        }

        if (existingUser) {
          // User exists, update instead of insert
          console.log('User exists, updating...', existingUser);
          const { data: updatedData, error: updateError } = await supabaseAdmin
            .from('students')
            .update({
              name: formData.name,
              password: formData.password,
              branch: formData.branch,
              phone: formData.phone || null,
            })
            .eq('id', existingUser.id)
            .select();

          if (updateError) {
            console.error('Update error:', updateError);
            throw new Error(`Failed to update user: ${updateError.message}`);
          }
          
          if (!updatedData || updatedData.length === 0) {
            throw new Error('Failed to update student record. Please try again.');
          }
          
          insertedRecord = updatedData[0];
          dbInsertSuccess = true;
          console.log('User updated successfully:', insertedRecord);
        } else {
          // Insert new user
          console.log('Inserting new student user...');
          const insertPayload = {
            name: formData.name,
            email: formData.email.toLowerCase(),
            password: formData.password, // In production, this should be hashed
            branch: formData.branch,
            phone: formData.phone || null,
          };

          // Only add email_verified if column exists (handle gracefully if it doesn't)
          try {
            const { data: insertedData, error: dbError } = await supabaseAdmin
              .from('students')
              .insert({
                ...insertPayload,
                email_verified: false, // Will be set to true after verification
              })
              .select();

            if (dbError) {
              // If error is about email_verified column, try without it
              if (dbError.message && dbError.message.includes('email_verified')) {
                console.warn('email_verified column not found, inserting without it');
                const { data: retryData, error: retryError } = await supabaseAdmin
                  .from('students')
                  .insert(insertPayload)
                  .select();

                if (retryError) {
                  console.error('Database insert error (retry):', retryError);
                  throw new Error(`Failed to create student record: ${retryError.message}`);
                }
                
                if (!retryData || retryData.length === 0) {
                  throw new Error('Failed to create student record. Please try again.');
                }
                
                insertedRecord = retryData[0];
              } else {
                console.error('Database insert error:', dbError);
                throw new Error(`Failed to create student record: ${dbError.message}`);
              }
            } else {
              if (!insertedData || insertedData.length === 0) {
                throw new Error('Failed to create student record. Please try again.');
              }
              
              insertedRecord = insertedData[0];
            }
          } catch (err) {
            console.error('Insert exception:', err);
            throw err;
          }
          
          dbInsertSuccess = true;
          console.log('Student user created successfully:', insertedRecord);
        }
      }

      if (!dbInsertSuccess || !insertedRecord) {
        throw new Error('Failed to create user record in database. Please try again.');
      }

      // Verify the record was actually created by querying it back
      const verifyTable = userType === 'faculty' ? 'faculty' : 'students';
      const { data: verifyData, error: verifyError } = await supabaseAdmin
        .from(verifyTable)
        .select('id, name, email')
        .eq('email', formData.email.toLowerCase())
        .single();

      if (verifyError || !verifyData) {
        console.error('Verification error:', verifyError);
        throw new Error('User was created but could not be verified. Please contact support.');
      }

      console.log('User verified in database:', verifyData);

      setSuccess(true);
      setMessage(
        `Registration successful! Please check your email (${formData.email}) for a verification link. Click the link to verify your account and then you can login.`
      );
    } catch (err) {
      console.error('Signup error:', err);
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 px-4">
        <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-md">
          <div className="text-center">
            <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
              <Mail className="h-8 w-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Check Your Email!</h2>
            <p className="text-gray-600 mb-6">{message}</p>
            <div className="space-y-3">
              <Link
                to="/login"
                className="block w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
              >
                Go to Login
              </Link>
              <button
                onClick={() => {
                  setSuccess(false);
                  setFormData({
                    name: '',
                    email: '',
                    password: '',
                    confirmPassword: '',
                    branch: '',
                    phone: '',
                    employeeId: '',
                    department: '',
                    post: '',
                  });
                }}
                className="block w-full bg-gray-200 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-300 transition-colors"
              >
                Sign Up Another Account
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 px-4 py-8">
      <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Account</h1>
          <p className="text-gray-600">Sign up to access the College ERP System</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* User Type Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              I AM A:-
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setUserType('faculty')}
                className={`p-3 rounded-md border-2 text-sm font-medium transition-colors ${
                  userType === 'faculty'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                👨‍🏫 Faculty
              </button>
              <button
                type="button"
                onClick={() => setUserType('student')}
                className={`p-3 rounded-md border-2 text-sm font-medium transition-colors ${
                  userType === 'student'
                    ? 'border-green-500 bg-green-50 text-green-700'
                    : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                👨‍🎓 Student
              </button>
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <User size={16} className="inline mr-1" />
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your full name"
              required
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Mail size={16} className="inline mr-1" />
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your email address"
              required
            />
          </div>

          {/* Password */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Lock size={16} className="inline mr-1" />
                Password <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter password (min 6 characters)"
                minLength={6}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Confirm password"
                minLength={6}
                required
              />
            </div>
          </div>

          {/* Phone (Optional) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Phone size={16} className="inline mr-1" />
              Phone Number (Optional)
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your phone number"
            />
          </div>

          {/* Student-specific fields */}
          {userType === 'student' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <GraduationCap size={16} className="inline mr-1" />
                Branch <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="branch"
                value={formData.branch}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., Computer Science, Electronics, etc."
                required
              />
            </div>
          )}

          {/* Faculty-specific fields */}
          {userType === 'faculty' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <Building2 size={16} className="inline mr-1" />
                    Department <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Computer Science"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Post/Position
                  </label>
                  <input
                    type="text"
                    name="post"
                    value={formData.post}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Professor, Assistant Professor"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Employee ID (Optional)
                </label>
                <input
                  type="text"
                  name="employeeId"
                  value={formData.employeeId}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter employee ID"
                />
              </div>
            </>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className={`w-full text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 ${
              userType === 'faculty'
                ? 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'
                : 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
            }`}
          >
            {loading ? 'Creating Account...' : 'Sign Up'}
          </button>

          {/* Login Link */}
          <div className="text-center mt-4">
            <p className="text-sm text-gray-600">
              Already have an account?{' '}
              <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium">
                Sign In
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SignUp;

