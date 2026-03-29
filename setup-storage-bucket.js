import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || 'https://thlodpksabhcpavbzqze.supabase.co';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceRoleKey) {
  console.error('❌ SUPABASE_SERVICE_ROLE_KEY not found in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

async function setupStorageBucket() {
  console.log('🔧 Setting up Supabase Storage Bucket...\n');

  try {
    // Check if bucket already exists
    const { data: buckets, error: listError } = await supabase.storage.listBuckets();

    if (listError) {
      console.error('❌ Error listing buckets:', listError.message);
      console.log('\n📝 Manual Setup Instructions:');
      console.log('1. Go to https://supabase.com/dashboard');
      console.log('2. Select your project');
      console.log('3. Navigate to Storage in the left sidebar');
      console.log('4. Click "New bucket"');
      console.log('5. Name it: materials');
      console.log('6. Make it Public (or configure policies)');
      console.log('7. Click "Create bucket"\n');
      process.exit(1);
    }

    const materialsBucket = buckets?.find(bucket => bucket.name === 'materials');

    if (materialsBucket) {
      console.log('✅ Storage bucket "materials" already exists!');
      console.log(`   Bucket ID: ${materialsBucket.id}`);
      console.log(`   Public: ${materialsBucket.public ? 'Yes' : 'No'}\n`);
      return;
    }

    // Try to create the bucket
    console.log('📦 Creating storage bucket "materials"...');
    
    const { data: newBucket, error: createError } = await supabase.storage.createBucket('materials', {
      public: true,
      fileSizeLimit: 52428800, // 50MB
      allowedMimeTypes: null // Allow all file types
    });

    if (createError) {
      console.error('❌ Error creating bucket:', createError.message);
      console.log('\n📝 Manual Setup Instructions:');
      console.log('1. Go to https://supabase.com/dashboard');
      console.log('2. Select your project');
      console.log('3. Navigate to Storage in the left sidebar');
      console.log('4. Click "New bucket"');
      console.log('5. Name it: materials');
      console.log('6. Make it Public (or configure policies)');
      console.log('7. Click "Create bucket"\n');
      process.exit(1);
    }

    console.log('✅ Storage bucket "materials" created successfully!');
    console.log(`   Bucket ID: ${newBucket.id}\n`);

    // Set up storage policies (optional - you can do this manually in the dashboard)
    console.log('💡 Note: You may need to configure storage policies in the Supabase dashboard:');
    console.log('   1. Go to Storage > Policies');
    console.log('   2. Add policies for the "materials" bucket as needed\n');

  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
    console.log('\n📝 Manual Setup Instructions:');
    console.log('1. Go to https://supabase.com/dashboard');
    console.log('2. Select your project');
    console.log('3. Navigate to Storage in the left sidebar');
    console.log('4. Click "New bucket"');
    console.log('5. Name it: materials');
    console.log('6. Make it Public (or configure policies)');
    console.log('7. Click "Create bucket"\n');
    process.exit(1);
  }
}

setupStorageBucket();

