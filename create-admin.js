import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import supabaseAdmin from './config/supabase.js';

dotenv.config();

/**
 * Script to create an admin user
 * Usage: node create-admin.js <email> <password> <name> [phone]
 * 
 * Example:
 * node create-admin.js admin@example.com admin123 "Admin User" "+1234567890"
 */

async function createAdmin() {
  const args = process.argv.slice(2);
  
  if (args.length < 3) {
    console.error('Usage: node create-admin.js <email> <password> <name> [phone]');
    console.error('Example: node create-admin.js admin@example.com admin123 "Admin User" "+1234567890"');
    process.exit(1);
  }

  const [email, password, name, phone] = args;

  try {
    // Check if admin already exists
    const { data: existingAdmin } = await supabaseAdmin
      .from('admin')
      .select('id')
      .eq('email', email.toLowerCase())
      .maybeSingle();

    if (existingAdmin) {
      console.error('❌ Admin with this email already exists!');
      process.exit(1);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create admin user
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
      console.error('❌ Error creating admin:', insertError);
      process.exit(1);
    }

    if (!insertedData || insertedData.length === 0) {
      console.error('❌ Failed to create admin user');
      process.exit(1);
    }

    const newAdmin = insertedData[0];

    console.log('✅ Admin user created successfully!');
    console.log('📧 Email:', newAdmin.email);
    console.log('👤 Name:', newAdmin.name);
    console.log('🆔 ID:', newAdmin.id);
    console.log('\n💡 You can now login with this admin account at /login');
    console.log('   Select "Admin" as the user type when logging in.');

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

createAdmin();
