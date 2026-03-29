import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const supabaseUrl = process.env.SUPABASE_URL || 'https://thlodpksabhcpavbzqze.supabase.co';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceRoleKey) {
  console.error('❌ SUPABASE_SERVICE_ROLE_KEY not found in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

async function setupMaterialsRLS() {
  console.log('🔧 Setting up RLS policies for materials table...\n');

  try {
    // Read the SQL file
    const sqlFile = join(__dirname, 'fix_materials_rls.sql');
    const sql = readFileSync(sqlFile, 'utf-8');

    // Execute the SQL
    const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql });

    if (error) {
      // If exec_sql doesn't exist, provide manual instructions
      if (error.message?.includes('function') || error.message?.includes('does not exist')) {
        console.log('⚠️  Cannot execute SQL automatically. Please run the SQL manually.\n');
        console.log('📝 Instructions:');
        console.log('1. Go to https://supabase.com/dashboard');
        console.log('2. Select your project');
        console.log('3. Navigate to SQL Editor');
        console.log('4. Copy and paste the contents of fix_materials_rls.sql');
        console.log('5. Click Run\n');
        console.log('Or run this SQL directly:\n');
        console.log(sql);
        return;
      }
      throw error;
    }

    console.log('✅ RLS policies for materials table created successfully!\n');
  } catch (error) {
    console.error('❌ Error setting up RLS policies:', error.message);
    console.log('\n📝 Manual Setup Instructions:');
    console.log('1. Go to https://supabase.com/dashboard');
    console.log('2. Select your project');
    console.log('3. Navigate to SQL Editor');
    console.log('4. Copy and paste the contents of fix_materials_rls.sql');
    console.log('5. Click Run\n');
    
    // Show the SQL content
    try {
      const sqlFile = join(__dirname, 'fix_materials_rls.sql');
      const sql = readFileSync(sqlFile, 'utf-8');
      console.log('SQL to run:\n');
      console.log('='.repeat(50));
      console.log(sql);
      console.log('='.repeat(50));
    } catch (readError) {
      console.error('Could not read SQL file:', readError.message);
    }
  }
}

setupMaterialsRLS();

