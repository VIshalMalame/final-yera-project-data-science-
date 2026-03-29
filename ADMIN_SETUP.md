# Admin User Setup Guide

This guide will help you set up admin functionality for the Faculty Dashboard application.

## Prerequisites

1. Access to your Supabase project
2. Node.js installed on your system
3. Backend server running

## Step 1: Create Admin Table in Supabase

You need to create an `admin` table in your Supabase database. Run the following SQL in your Supabase SQL Editor:

```sql
-- Create admin table
CREATE TABLE IF NOT EXISTS admin (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_admin_email ON admin(email);

-- Add RLS (Row Level Security) policies if needed
-- Note: Since we're using service role key, RLS might not be necessary
-- But you can add policies for additional security

-- Enable RLS (optional)
ALTER TABLE admin ENABLE ROW LEVEL SECURITY;

-- Policy to allow service role to access all (if using service role key, this might not be needed)
CREATE POLICY "Service role can access all admin data"
  ON admin FOR ALL
  USING (true)
  WITH CHECK (true);
```

## Step 2: Create Your First Admin User

You can create an admin user in two ways:

### Option A: Using the Script (Recommended)

Run the create-admin script:

```bash
node create-admin.js <email> <password> <name> [phone]
```

Example:
```bash
node create-admin.js admin@college.edu admin123 "System Administrator" "+1234567890"
```

### Option B: Using the API Endpoint (After first admin is created)

Once you have at least one admin user, you can create additional admins through the API:

```bash
POST /api/auth/create-admin
Headers:
  Authorization: Bearer <admin_token>
Body:
{
  "email": "newadmin@college.edu",
  "password": "securepassword123",
  "name": "New Admin",
  "phone": "+1234567890"
}
```

## Step 3: Login as Admin

1. Navigate to the login page
2. Select "Admin" as the user type
3. Enter your admin email and password
4. You will be redirected to the Admin Dashboard

## Admin Dashboard Features

The admin dashboard provides:

1. **Overview**: Statistics about students, faculty, materials, and timetable entries
2. **Students Management**: View all students and delete any student
3. **Faculty Management**: View all faculty members and delete any faculty
4. **Materials Management**: View all materials and delete any material
5. **Timetable Management**: View all timetable entries and delete any entry

## Admin Permissions

- ✅ View all data (students, faculty, materials, timetable)
- ✅ Delete any data (students, faculty, materials, timetable)
- ✅ Access all routes that faculty can access
- ✅ Create new admin users (via API endpoint)

## Security Notes

1. **Password Security**: Admin passwords are hashed using bcrypt
2. **Token-based Authentication**: Admins use JWT tokens for authentication
3. **Service Role Key**: The backend uses Supabase service role key to bypass RLS
4. **Admin-only Routes**: Admin routes are protected and require admin role

## Troubleshooting

### Admin table doesn't exist
- Make sure you've run the SQL script in Step 1
- Check your Supabase dashboard to verify the table was created

### Cannot login as admin
- Verify the admin user was created successfully
- Check that you're selecting "Admin" as the user type on the login page
- Verify the email and password are correct

### Cannot delete data
- Make sure you're logged in as an admin
- Check that your JWT token is valid
- Verify the backend server is running

## API Endpoints for Admin

All admin endpoints are prefixed with `/api/admin`:

- `GET /api/admin/stats` - Get statistics
- `GET /api/admin/students` - Get all students
- `GET /api/admin/faculty` - Get all faculty
- `GET /api/admin/materials` - Get all materials
- `GET /api/admin/timetable` - Get all timetable entries
- `DELETE /api/admin/students/:id` - Delete a student
- `DELETE /api/admin/faculty/:id` - Delete a faculty member
- `DELETE /api/admin/materials/:id` - Delete a material
- `DELETE /api/admin/timetable/:id` - Delete a timetable entry

All endpoints require authentication with a valid admin JWT token.
