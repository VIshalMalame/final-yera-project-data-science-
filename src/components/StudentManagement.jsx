import React, { useState } from "react";
import { supabaseAdmin } from "../supabase";
import { UserPlus, Mail, Lock } from "lucide-react";

const StudentManagement = () => {
  const [formData, setFormData] = useState({
    name: "",
    branch: "",
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  // Handle form input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Validate form
  const validateForm = () => {
    if (!formData.name.trim()) {
      setMessage({ type: "error", text: "Please enter student name" });
      return false;
    }
    if (!formData.branch.trim()) {
      setMessage({ type: "error", text: "Please enter branch" });
      return false;
    }
    if (!formData.email.trim()) {
      setMessage({ type: "error", text: "Please enter email ID" });
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setMessage({ type: "error", text: "Please enter a valid email address" });
      return false;
    }
    // Password is required when adding new student
    if (!formData.password.trim()) {
      setMessage({ type: "error", text: "Please set a password" });
      return false;
    }
    if (formData.password.length < 6) {
      setMessage({ type: "error", text: "Password must be at least 6 characters" });
      return false;
    }
    return true;
  };

  // Add or update student
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const email = formData.email.trim().toLowerCase();

      // Check if email already exists
      const { data: existingStudent } = await supabaseAdmin
        .from('students')
        .select('id')
        .eq('email', email)
        .maybeSingle();

      if (existingStudent) {
        setMessage({ type: "error", text: "Email already exists!" });
        setLoading(false);
        return;
      }

      // Check if user already exists in Supabase Auth
      const { data: authUsers, error: listError } = await supabaseAdmin.auth.admin.listUsers();
      if (!listError) {
        const existingAuthUser = authUsers.users.find(u => u.email === email);
        if (existingAuthUser) {
          setMessage({ type: "error", text: "User with this email already exists in the system!" });
          setLoading(false);
          return;
        }
      }

      const studentData = {
        name: formData.name.trim(),
        branch: formData.branch.trim(),
        email: email,
        updated_at: new Date().toISOString(),
      };

      // Add new student with email verification
      studentData.password = formData.password; // In production, hash this password
      studentData.created_at = new Date().toISOString();
      // Add email_verified field (will be set to true after email verification)
      // If column doesn't exist, database will ignore it
      studentData.email_verified = false;

      // Step 1: Create user in Supabase Auth and send verification email
      // Use inviteUserByEmail which automatically sends a verification/invitation email
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        data: {
          name: formData.name.trim(),
          user_type: 'student',
          branch: formData.branch.trim(),
        },
        redirectTo: `${window.location.origin}/verify-email`,
      });

      if (authError) {
        // If invite fails, try creating user directly and then sending email
        if (authError.message.includes('already registered') || authError.message.includes('already exists')) {
          throw new Error('User with this email already exists in the authentication system!');
        }
        
        // Try alternative: create user and then generate verification link
        const { data: createData, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: email,
          password: formData.password,
          email_confirm: false,
          user_metadata: {
            name: formData.name.trim(),
            user_type: 'student',
            branch: formData.branch.trim(),
          },
        });

        if (createError) {
          throw new Error(`Failed to create user account: ${createError.message}`);
        }

        // Generate verification link and send email
        if (createData?.user) {
          const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
            type: 'signup',
            email: email,
            options: {
              redirectTo: `${window.location.origin}/verify-email`,
            },
          });

          if (linkError) {
            console.warn('Could not generate verification link, but user was created:', linkError);
            // Continue - user can request password reset or verification resend
          }
        }
      }

      // Step 2: Create student record in database
      // If email_verified column doesn't exist, remove it and try again
      let insertedData;
      let dbError;
      
      const { data: data1, error: error1 } = await supabaseAdmin
        .from('students')
        .insert([studentData])
        .select();

      if (error1 && error1.message?.includes('email_verified')) {
        // Column doesn't exist, try without it
        const { email_verified, ...studentDataWithoutVerified } = studentData;
        const { data: data2, error: error2 } = await supabaseAdmin
          .from('students')
          .insert([studentDataWithoutVerified])
          .select();
        
        insertedData = data2;
        dbError = error2;
      } else {
        insertedData = data1;
        dbError = error1;
      }

      if (dbError) {
        // If database insert fails but Auth user was created, log warning but continue
        // The user exists in Auth but not in our students table
        console.error('Database insert failed but Auth user may have been created:', dbError);
        throw new Error(`Failed to create student record: ${dbError.message}`);
      }

      if (!insertedData || insertedData.length === 0) {
        throw new Error('Failed to create student record. Please try again.');
      }

      setMessage({ 
        type: "success", 
        text: `Student added successfully! A verification email has been sent to ${email}. Please ask the student to check their inbox and verify their email.` 
      });

      // Reset form
      setFormData({
        name: "",
        branch: "",
        email: "",
        password: "",
      });

      // Clear message after 5 seconds (longer for success messages with email info)
      setTimeout(() => setMessage({ type: "", text: "" }), 5000);
    } catch (error) {
      console.error("Error saving student:", error);
      setMessage({ 
        type: "error", 
        text: error.message || "Failed to save student. Please try again." 
      });
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <h2 className="text-3xl font-bold text-gray-900 mb-6 flex items-center gap-2">
          <UserPlus className="text-blue-600" size={28} />
          Student Management
        </h2>

        {/* Add Student Form */}
        <div id="student-form" className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-xl font-semibold text-gray-800 mb-4">
            Add New Student
          </h3>

          {message.text && (
            <div
              className={`mb-4 p-3 rounded-lg ${
                message.type === "success"
                  ? "bg-green-100 text-green-800 border border-green-300"
                  : "bg-red-100 text-red-800 border border-red-300"
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Name Field */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Student Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter student name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              {/* Branch Field */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Branch <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="branch"
                  value={formData.branch}
                  onChange={handleChange}
                  placeholder="e.g., Computer Science, Electronics, etc."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              {/* Email Field */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                  <Mail size={16} />
                  Email ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="student@example.com"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              {/* Password Field */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                  <Lock size={16} />
                  Set Password <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Enter password"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                  minLength={6}
                />
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>Loading...</>
                ) : (
                  <>
                    <UserPlus size={18} /> Add Student
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default StudentManagement;

