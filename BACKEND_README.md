# Backend API Documentation

This document describes the Node.js/Express backend API for the Faculty Dashboard application.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the root directory (copy from `.env.example`):
```env
PORT=3000
NODE_ENV=development
SUPABASE_URL=your-supabase-url
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
JWT_SECRET=your-secret-key-change-in-production
```

3. Start the server:
```bash
npm run server
# or for development with auto-reload:
npm run dev:server
```

The server will run on `http://localhost:3000`

## API Endpoints

### Authentication (`/api/auth`)

#### POST `/api/auth/login`
Login user (faculty or student)

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "role": "faculty" // or "student"
}
```

**Response:**
```json
{
  "success": true,
  "token": "jwt-token-here",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "name": "User Name",
    "role": "faculty"
  }
}
```

#### POST `/api/auth/signup`
Register new user

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "User Name",
  "role": "faculty", // or "student"
  "department": "Computer Science", // for faculty
  "branch": "Computer Science" // for student
}
```

#### GET `/api/auth/me`
Get current authenticated user (requires Bearer token)

**Headers:**
```
Authorization: Bearer <token>
```

---

### Blogging (`/api/blog`)

Before using Blogging, run the SQL in `BLOG_SCHEMA.sql` in Supabase.

#### GET `/api/blog/posts`
List blog posts.

**Query params:**
- `status` (optional): `pending` | `approved` | `rejected`
- `mine` (optional): `true` to show only your posts

**Permissions:**
- Students: see all `approved` posts + their own posts
- Faculty/Admin: see all posts

#### POST `/api/blog/posts`
Create a post (Faculty or Student).

**Behavior:**
- Faculty/Admin posts are **auto-approved**
- Student posts are created as **pending** (needs faculty approval)

#### PUT `/api/blog/posts/:id`
Update a post.

**Permissions:**
- Faculty/Admin: edit any post
- Student: edit only own **non-approved** posts

#### DELETE `/api/blog/posts/:id`
Delete a post.

**Permissions:**
- Faculty/Admin: delete any post
- Student: delete only own **non-approved** posts

#### POST `/api/blog/posts/:id/approve`
Approve a post (Faculty/Admin only).

#### GET `/api/blog/posts/:id/comments`
List comments for a post (must have access to view the post).

#### POST `/api/blog/posts/:id/comments`
Add a comment (Faculty/Student).

---

### Attendance (`/api/attendance`)

#### POST `/api/attendance/sessions`
Create new attendance session (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "subject": "Mathematics",
  "latitude": 19.0760,
  "longitude": 72.8777
}
```

**Response:**
```json
{
  "success": true,
  "session": {
    "id": "session-id",
    "subject": "Mathematics",
    "expiresAt": "2024-01-01T12:10:00.000Z",
    "qrCode": "session-id"
  }
}
```

#### GET `/api/attendance/sessions/:sessionId`
Get session details

**Headers:**
```
Authorization: Bearer <token>
```

#### POST `/api/attendance/mark`
Mark attendance (Student only)

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "sessionId": "session-id",
  "name": "Student Name",
  "roll": "12345",
  "latitude": 19.0760,
  "longitude": 72.8777
}
```

#### GET `/api/attendance/sessions/:sessionId/attendees`
Get all attendees for a session (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

#### GET `/api/attendance/faculty/sessions`
Get all sessions created by faculty (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

---

### Students (`/api/students`)

#### GET `/api/students`
Get all students (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `branch` - Filter by branch
- `search` - Search by name, email, or roll number

#### GET `/api/students/:id`
Get single student

**Headers:**
```
Authorization: Bearer <token>
```

#### POST `/api/students`
Create new student (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "name": "Student Name",
  "email": "student@example.com",
  "branch": "Computer Science",
  "password": "password123",
  "roll_number": "12345",
  "phone": "+1234567890"
}
```

#### PUT `/api/students/:id`
Update student (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

#### DELETE `/api/students/:id`
Delete student (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

---

### Faculty (`/api/faculty`)

#### GET `/api/faculty/profile`
Get faculty profile (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

#### PUT `/api/faculty/profile`
Update faculty profile (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "name": "Faculty Name",
  "email": "faculty@example.com",
  "department": "Computer Science",
  "post": "Professor",
  "phone": "+1234567890"
}
```

#### POST `/api/faculty/change-password`
Change password (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "oldPassword": "oldpassword",
  "newPassword": "newpassword123"
}
```

---

### Timetable (`/api/timetable`)

#### GET `/api/timetable`
Get timetable

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `day` - Filter by day (e.g., "Monday")
- `department` - Filter by department

#### POST `/api/timetable`
Create timetable entry (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "day": "Monday",
  "department": "SY",
  "timeSlotId": 1,
  "subject": "Mathematics",
  "classroom": "101",
  "faculty": "Prof. Name"
}
```

#### PUT `/api/timetable/:id`
Update timetable entry (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

#### DELETE `/api/timetable/:id`
Delete timetable entry (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

---

### Materials (`/api/materials`)

#### GET `/api/materials`
Get all materials for the authenticated faculty member (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "materials": [
    {
      "id": 1,
      "title": "Data Analytics Course",
      "description": "Complete course on data analytics",
      "file_url": "https://...",
      "file_name": "course.pdf",
      "file_type": "application/pdf",
      "file_size": 1024000,
      "subject": "Data Analytics",
      "department": "SY",
      "faculty_id": 1,
      "is_public": false,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

#### GET `/api/materials/public`
Get all public materials (Available to all authenticated users)

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `subject` - Filter by subject (optional)
- `department` - Filter by department (optional)

#### GET `/api/materials/:id`
Get a single material by ID

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "material": {
    "id": 1,
    "title": "Data Analytics Course",
    "description": "Complete course on data analytics",
    "file_url": "https://...",
    "file_name": "course.pdf",
    "file_type": "application/pdf",
    "file_size": 1024000,
    "subject": "Data Analytics",
    "department": "SY",
    "faculty_id": 1,
    "is_public": false,
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

#### POST `/api/materials`
Upload a new material (Faculty only)

**Headers:**
```
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

**Request Body (FormData):**
- `file` - The file to upload (required)
- `title` - Material title (required)
- `description` - Material description (optional)
- `subject` - Subject name (optional)
- `department` - Department (SY, TY, BTech) (optional)
- `is_public` - Whether material is public (true/false, default: false)

**Response:**
```json
{
  "success": true,
  "message": "Material uploaded successfully",
  "material": {
    "id": 1,
    "title": "Data Analytics Course",
    "file_url": "https://...",
    ...
  }
}
```

#### PUT `/api/materials/:id`
Update material metadata (Faculty only - their own materials)

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "title": "Updated Title",
  "description": "Updated description",
  "subject": "Updated Subject",
  "department": "TY",
  "is_public": true
}
```

#### DELETE `/api/materials/:id`
Delete a material (Faculty only - their own materials)

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "message": "Material deleted successfully"
}
```

---

## Authentication

All protected endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

Tokens are obtained from the `/api/auth/login` or `/api/auth/signup` endpoints and expire after 7 days.

## Error Responses

All errors follow this format:

```json
{
  "error": "Error message here"
}
```

Common HTTP status codes:
- `200` - Success
- `201` - Created
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (missing or invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `500` - Internal Server Error

## Notes

- Passwords are currently stored in plain text. In production, you should hash them using bcrypt.
- The JWT_SECRET should be changed to a secure random string in production.
- CORS is enabled for all origins. In production, configure it to allow only your frontend domain.

