import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { supabase, supabaseAdmin } from '../supabase';
import { CheckCircle, XCircle, Mail, Loader } from 'lucide-react';

const VerifyEmail = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('verifying'); // verifying, success, error
  const [message, setMessage] = useState('Verifying your email...');

  useEffect(() => {
    verifyEmail();
  }, []);

  const verifyEmail = async () => {
    try {
      // Supabase handles email verification automatically when user clicks the link
      // The token is in the URL hash, Supabase will extract it
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = hashParams.get('access_token');
      const type = hashParams.get('type');

      // Also check query params (some email clients might strip the hash)
      const token = searchParams.get('token') || accessToken;
      const tokenType = searchParams.get('type') || type;

      // Check current session first
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (session && session.user) {
        // User is already verified, update database
        await updateEmailVerifiedStatus(session.user.email);
        setStatus('success');
        setMessage('Email verified successfully! You can now login to your account.');
        return;
      }

      // If we have a token, verify it
      if (token) {
        const { data, error } = await supabase.auth.verifyOtp({
          token_hash: token,
          type: tokenType || 'email',
        });

        if (error) {
          throw error;
        }

        if (data?.user) {
          await updateEmailVerifiedStatus(data.user.email);
          setStatus('success');
          setMessage('Email verified successfully! You can now login to your account.');
          return;
        }
      }

      // If no token, check if we can get session from URL
      // Supabase automatically processes the hash on page load
      setTimeout(async () => {
        const { data: { session: newSession } } = await supabase.auth.getSession();
        if (newSession && newSession.user) {
          await updateEmailVerifiedStatus(newSession.user.email);
          setStatus('success');
          setMessage('Email verified successfully! You can now login to your account.');
        } else {
          setStatus('error');
          setMessage('Verification token is missing. Please check your email link and try again.');
        }
      }, 1000);

    } catch (error) {
      console.error('Verification error:', error);
      setStatus('error');
      
      if (error.message?.includes('expired') || error.message?.includes('expired_token')) {
        setMessage('Verification link has expired. Please sign up again to receive a new verification email.');
      } else if (error.message?.includes('invalid') || error.message?.includes('invalid_token')) {
        setMessage('Invalid verification link. Please check your email and try again.');
      } else {
        setMessage(error.message || 'Email verification failed. Please try again or contact support.');
      }
    }
  };

  const updateEmailVerifiedStatus = async (email) => {
    if (!email) return;

    // Use supabaseAdmin to bypass RLS policies
    // Check if user is faculty or student
    const { data: facultyData } = await supabaseAdmin
      .from('faculty')
      .select('id')
      .eq('email', email.toLowerCase())
      .single();

    if (facultyData) {
      // Update faculty email_verified
      await supabaseAdmin
        .from('faculty')
        .update({ email_verified: true })
        .eq('id', facultyData.id);
    } else {
      // Check if student
      const { data: studentData } = await supabaseAdmin
        .from('students')
        .select('id')
        .eq('email', email.toLowerCase())
        .single();

      if (studentData) {
        // Update student email_verified
        await supabaseAdmin
          .from('students')
          .update({ email_verified: true })
          .eq('id', studentData.id);
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 px-4">
      <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-md">
        <div className="text-center">
          {status === 'verifying' && (
            <>
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-blue-100 mb-4">
                <Loader className="h-8 w-8 text-blue-600 animate-spin" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Verifying Email</h2>
              <p className="text-gray-600">{message}</p>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Email Verified!</h2>
              <p className="text-gray-600 mb-6">{message}</p>
              <Link
                to="/login"
                className="block w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
              >
                Go to Login
              </Link>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-100 mb-4">
                <XCircle className="h-8 w-8 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Verification Failed</h2>
              <p className="text-gray-600 mb-6">{message}</p>
              <div className="space-y-3">
                <Link
                  to="/signup"
                  className="block w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
                >
                  Sign Up Again
                </Link>
                <Link
                  to="/login"
                  className="block w-full bg-gray-200 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-300 transition-colors"
                >
                  Go to Login
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;

