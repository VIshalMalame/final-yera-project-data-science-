import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://thlodpksabhcpavbzqze.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRobG9kcGtzYWJoY3BhdmJ6cXplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMwNzg5OTAsImV4cCI6MjA3ODY1NDk5MH0.8LUpspKVwOApOg5PADh5rxkhhIEeS-q1Mqj0ygmKnXs';
const supabaseServiceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRobG9kcGtzYWJoY3BhdmJ6cXplIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzA3ODk5MCwiZXhwIjoyMDc4NjU0OTkwfQ.3h5GQRzD_ENWXAj0LIBdLdUdLD0q1h6Lqim-TqhNxzM';

// Client for regular operations (uses anon key)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Admin client for server-side operations (uses service role key)
// Note: Only use this for operations that require admin privileges
// In production, this should only be used on the server side
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

