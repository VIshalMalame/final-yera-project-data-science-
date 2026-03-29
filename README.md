# Faculty Dashboard - React.js Version

A location-based QR code attendance system for educational institutions, converted from TypeScript to plain JavaScript React.

## Features

- **Faculty Dashboard**
  - Generate QR codes for attendance sessions
  - Real-time attendance tracking
  - 10-minute session expiration
  - GPS-based classroom location verification
  - Export attendance to Excel
  - Live attendance updates

- **Student Dashboard**
  - Scan QR codes to mark attendance
  - Location verification (50-meter radius)
  - Real-time feedback
  - Camera-based QR scanning

## Technology Stack

- **Frontend**: React.js (JavaScript)
- **Styling**: Tailwind CSS
- **Build Tool**: Vite
- **Database**: Firebase Realtime Database
- **QR Code**: qrcode library (generation) + html5-qrcode (scanning)
- **Routing**: React Router v6
- **Excel Export**: XLSX library

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn package manager
- Modern web browser with camera and GPS support

## Installation

1. **Extract the project files**
   ```bash
   cd faculty-dashboard-react-js
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```

4. **Open your browser**
   - Navigate to `http://localhost:5173`
   - Or use your local IP: `http://<your-ip>:5173`

## Building for Production

```bash
npm run build
```

The production files will be generated in the `dist/` directory.

## Firebase Configuration

The Firebase configuration is already set up in `src/firebase.js`. If you need to use your own Firebase project:

1. Create a Firebase project at [https://console.firebase.google.com](https://console.firebase.google.com)
2. Enable Realtime Database
3. Update the configuration in `src/firebase.js` with your credentials

## Usage

### Faculty Login
1. Select "Faculty" on the login page
2. Enter any email and password (demo mode)
3. Navigate to "Attendance" from the sidebar
4. Enter subject name and generate QR code
5. Share the QR code with students
6. Monitor real-time attendance
7. Export data to Excel when done

### Student Login
1. Select "Student" on the login page
2. Enter any email and password (demo mode)
3. Click "Mark Attendance"
4. Enter your name and roll number
5. Click "Start Scanning"
6. Allow camera and GPS permissions
7. Scan the QR code displayed by faculty
8. Wait for confirmation

## Project Structure

```
faculty-dashboard-react-js/
├── src/
│   ├── components/
│   │   ├── Dashboard.jsx             # Faculty dashboard
│   │   ├── FacultyAttendance.jsx     # QR generation & tracking
│   │   ├── StudentDashboard.jsx      # Student dashboard
│   │   ├── StudentAttendance.jsx     # QR scanning
│   │   ├── Login.jsx                 # Login page
│   │   ├── ProtectedRoute.jsx        # Route protection
│   │   └── ErrorBoundary.jsx         # Error handling
│   ├── contexts/
│   │   └── AuthContext.jsx           # Authentication context
│   ├── firebase.js                   # Firebase configuration
│   ├── App.jsx                       # Main app component
│   ├── main.jsx                      # Entry point
│   └── index.css                     # Global styles
├── public/                           # Static assets
├── index.html                        # HTML template
├── package.json                      # Dependencies
├── vite.config.js                    # Vite configuration
├── tailwind.config.js                # Tailwind configuration
└── README.md                         # This file
```

## Key Features Explained

### Location-Based Verification
- Faculty generates QR with their GPS coordinates
- Students must be within 50 meters to mark attendance
- Uses Haversine formula for distance calculation

### Session Management
- QR codes expire after 10 minutes
- Countdown timer shows remaining time
- Automatic session cleanup on expiration

### Real-time Updates
- Firebase Realtime Database for live data sync
- Attendance list updates instantly
- No page refresh required

## Troubleshooting

**Camera not working:**
- Ensure HTTPS or localhost (http5-qrcode requirement)
- Grant camera permissions in browser
- Try different browser if issues persist

**GPS not accurate:**
- Enable high accuracy mode in device settings
- Use outdoors or near windows for better signal
- Some browsers may not support geolocation

**Build errors:**
- Delete `node_modules` and run `npm install` again
- Clear npm cache: `npm cache clean --force`
- Ensure Node.js version is 16 or higher

## License

This project is for educational purposes.

## Support

For issues or questions, please check:
- Firebase Console for database connectivity
- Browser console for JavaScript errors
- Network tab for API request failures
