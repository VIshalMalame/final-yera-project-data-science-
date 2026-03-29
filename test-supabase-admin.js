// Quick test script to verify supabaseAdmin is working
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://thlodpksabhcpavbzqze.supabase.co';
const supabaseServiceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRobG9kcGtzYWJoY3BhdmJ6cXplIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzA3ODk5MCwiZXhwIjoyMDc4NjU0OTkwfQ.3h5GQRzD_ENWXAj0LIBdLdUdLD0q1h6Lqim-TqhNxzM';

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function testInsert() {
  console.log('Testing supabaseAdmin insert...\n');
  
  try {
    const { data, error } = await supabaseAdmin
      .from('materials')
      .insert({
        title: 'Test Material',
        description: 'This is a test',
        file_url: 'https://example.com/test.pdf',
        file_name: 'test.pdf',
        file_type: 'application/pdf',
        file_size: 1024,
        faculty_id: 'test-id',
        is_public: false,
      })
      .select()
      .single();

    if (error) {
      console.error('❌ Error:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      console.error('Error details:', error.details);
      console.error('Error hint:', error.hint);
    } else {
      console.log('✅ Success! Inserted:', data);
      
      // Clean up test data
      await supabaseAdmin
        .from('materials')
        .delete()
        .eq('id', data.id);
      console.log('🧹 Test data cleaned up');
    }
  } catch (err) {
    console.error('❌ Exception:', err);
  }
}

testInsert();

