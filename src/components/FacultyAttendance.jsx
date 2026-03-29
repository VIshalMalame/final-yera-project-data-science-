import React, { useState, useEffect } from "react";
import QRCode from "qrcode";
import { supabase, supabaseAdmin } from "../supabase";
import { useAuth } from "../contexts/AuthContext";
import ExcelJS from "exceljs";

const FacultyAttendance = () => {
  const { user } = useAuth();
  const [subject, setSubject] = useState("");
  const [qrUrl, setQrUrl] = useState("");
  const [sessionId, setSessionId] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [countdown, setCountdown] = useState("");
  const [status, setStatus] = useState("");

  // Cleanup subscription on unmount or session change
  useEffect(() => {
    if (!sessionId) return;

    // Set up real-time subscription for attendance updates using Supabase
    const channel = supabase
      .channel(`attendance-${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'attendees',
          filter: `session_id=eq.${sessionId}`,
        },
        () => {
          loadAttendance(sessionId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  // ✅ Generate a new QR session
  const generateQR = async () => {
    if (!subject.trim()) {
      alert("Please enter a subject name!");
      return;
    }

    if (!user || !user.id) {
      alert("User not found. Please log in again.");
      return;
    }

    const newId = Date.now().toString(36);
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

    // Get current location for QR session
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const facultyLat = pos.coords.latitude;
          const facultyLon = pos.coords.longitude;
          const facultyAccuracy = pos.coords.accuracy || 0;
          
          console.log('Faculty location for session:', {
            lat: facultyLat,
            lon: facultyLon,
            accuracy: facultyAccuracy
          });
          
          // Use Supabase instead of Firebase
          // Insert session into Supabase 'sessions' table
          const { data, error } = await supabaseAdmin
            .from('sessions')
            .insert({
              id: newId,
              subject: subject.trim(),
              expires_at: new Date(expiresAt).toISOString(),
              latitude: facultyLat,
              longitude: facultyLon,
              faculty_id: user.id,
              is_active: true,
              created_at: new Date().toISOString(),
            })
            .select();

          if (error) {
            console.error("Database insert error:", error);
            throw error;
          }

          if (!data || data.length === 0) {
            throw new Error("Failed to create session");
          }

          // Generate QR code
          const url = await QRCode.toDataURL(newId);
          setQrUrl(url);
          setSessionId(newId);
          setStatus(`QR active for ${subject}`);
          startCountdown(expiresAt);
          loadAttendance(newId);
        } catch (err) {
          console.error("Error creating session:", err);
          alert(`Failed to create QR session: ${err.message || 'Please try again.'}`);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        let errorMessage = "Location access required for QR generation.";
        if (error.code === error.PERMISSION_DENIED) {
          errorMessage = "Location permission denied. Please allow location access in your browser settings.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          errorMessage = "Location information unavailable. Please check your device settings.";
        } else if (error.code === error.TIMEOUT) {
          errorMessage = "Location request timed out. Please try again.";
        }
        alert(errorMessage);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // ✅ Timer to auto-expire QR
  const startCountdown = (expiresAt) => {
    const timer = setInterval(() => {
      const diff = expiresAt - Date.now();
      if (diff <= 0) {
        clearInterval(timer);
        setStatus("QR expired!");
        setQrUrl("");
        setCountdown("");
      } else {
        const m = Math.floor(diff / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        setCountdown(`${m}m ${s}s left`);
      }
    }, 1000);
  };

  // ✅ Listen for real-time attendance using Supabase
  const loadAttendance = async (id) => {
    try {
      // Fetch attendance from Supabase 'attendees' table
      const { data, error } = await supabaseAdmin
        .from('attendees')
        .select('*')
        .eq('session_id', id)
        .order('timestamp', { ascending: false });

      if (error) {
        console.error("Error fetching attendance:", error);
        return;
      }

      // Remove duplicates - keep only one entry per student (same logic as export)
      const uniqueAttendees = new Map();
      
      (data || []).forEach(attendee => {
        // Use student_id as primary key if available
        const key = attendee.student_id 
          ? `student_${attendee.student_id}` 
          : `roll_${attendee.roll}`;
        
        // If this student hasn't been added yet, or this entry is newer, add/update it
        if (!uniqueAttendees.has(key)) {
          uniqueAttendees.set(key, attendee);
        } else {
          // If duplicate exists, keep the one with the latest timestamp
          const existing = uniqueAttendees.get(key);
          if (attendee.timestamp > existing.timestamp) {
            uniqueAttendees.set(key, attendee);
          }
        }
      });

      // Convert map to array and set attendance list
      setAttendance(Array.from(uniqueAttendees.values()));
    } catch (err) {
      console.error("Error loading attendance:", err);
      setAttendance([]);
    }
  };

  // ✅ Updated Export Function — Always gets latest data from Supabase and removes duplicates
  const exportToExcel = async () => {
    try {
      if (!sessionId) {
        alert("⚠️ Please generate a QR session first!");
        return;
      }

      // Always fetch the latest attendance before exporting from Supabase
      const { data, error } = await supabaseAdmin
        .from('attendees')
        .select('*')
        .eq('session_id', sessionId)
        .order('timestamp', { ascending: false });

      if (error) {
        console.error("Export fetch error:", error);
        throw error;
      }

      if (!data || data.length === 0) {
        alert("⚠️ No attendance data found for this session!");
        return;
      }

      // Remove duplicates - keep only one entry per student
      // Priority: student_id > roll number > name
      const uniqueAttendees = new Map();
      
      data.forEach(attendee => {
        // Use student_id as primary key if available
        const key = attendee.student_id 
          ? `student_${attendee.student_id}` 
          : `roll_${attendee.roll}`;
        
        // If this student hasn't been added yet, or this entry is newer, add/update it
        if (!uniqueAttendees.has(key)) {
          uniqueAttendees.set(key, attendee);
        } else {
          // If duplicate exists, keep the one with the latest timestamp
          const existing = uniqueAttendees.get(key);
          if (attendee.timestamp > existing.timestamp) {
            uniqueAttendees.set(key, attendee);
          }
        }
      });

      // Convert map to array and format for Excel
      const excelData = Array.from(uniqueAttendees.values())
        .map(attendee => ({
          Name: attendee.name,
          Roll: attendee.roll,
          Time: attendee.time,
          Timestamp: new Date(attendee.timestamp).toLocaleString(),
        }))
        .sort((a, b) => a.Name.localeCompare(b.Name)); // Sort alphabetically by name

      // Create a new workbook and worksheet using exceljs
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Attendance");

      // Add headers
      worksheet.columns = [
        { header: "Name", key: "Name", width: 20 },
        { header: "Roll", key: "Roll", width: 15 },
        { header: "Time", key: "Time", width: 15 },
        { header: "Timestamp", key: "Timestamp", width: 25 },
      ];

      // Style the header row
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" },
      };

      // Add data rows
      worksheet.addRows(excelData);

      // Generate file buffer and download
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${subject || "attendance"}_${new Date().toLocaleDateString()}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      alert(`✅ Excel exported successfully! ${excelData.length} unique student(s) included.`);
    } catch (error) {
      console.error("Export failed:", error);
      alert("❌ Failed to export Excel. Please try again.");
    }
  };

  return (
    <div style={styles.container}>
      <h2 style={styles.header}>Attendance Management</h2>

      <input
        style={styles.input}
        placeholder="Enter Subject"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
      />
      <button style={styles.btn} onClick={generateQR}>
        Generate QR Code
      </button>

      {qrUrl && (
        <div style={styles.qrContainer}>
          <img src={qrUrl} alt="QR" width="200" />
          <p style={{ color: "green" }}>{status}</p>
          <p>{countdown}</p>
        </div>
      )}

      <div style={{ marginTop: "25px" }}>
        <h3 style={styles.subTitle}>Attendance List</h3>
        {attendance.length === 0 ? (
          <p style={{ color: "#777" }}>No student has marked attendance yet.</p>
        ) : (
          <ul style={styles.list}>
            {attendance.map((a, i) => (
              <li key={a.id || i} style={styles.listItem}>
                <strong>{a.name}</strong> ({a.roll}) — <em>{a.time}</em>
              </li>
            ))}
          </ul>
        )}

        {/* ✅ Always show export button */}
        <button style={styles.exportBtn} onClick={exportToExcel}>
          📥 Export to Excel
        </button>
      </div>
    </div>
  );
};

const styles = {
  container: {
    textAlign: "center",
    background: "white",
    padding: "30px",
    borderRadius: "20px",
    width: "90%",
    maxWidth: "550px",
    margin: "50px auto",
    boxShadow: "0 8px 25px rgba(0,0,0,0.1)",
    fontFamily: "Poppins, sans-serif",
  },
  header: {
    fontSize: "1.8rem",
    color: "#333",
  },
  input: {
    padding: "10px",
    width: "80%",
    marginBottom: "15px",
    border: "1px solid #ccc",
    borderRadius: "8px",
  },
  btn: {
    background: "#4f46e5",
    color: "white",
    padding: "10px 20px",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
  qrContainer: {
    marginTop: "20px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
  },
  subTitle: {
    marginBottom: "10px",
    color: "#333",
  },
  list: {
    listStyle: "none",
    padding: 0,
    textAlign: "left",
  },
  listItem: {
    background: "#f8f9fa",
    margin: "6px 0",
    padding: "10px",
    borderRadius: "8px",
  },
  exportBtn: {
    marginTop: "15px",
    background: "#16a34a",
    color: "white",
    padding: "10px 20px",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
  backBtn: {
    marginTop: "20px",
    background: "#6c757d",
    color: "white",
    border: "none",
    padding: "8px 15px",
    borderRadius: "8px",
    cursor: "pointer",
  },
};

export default FacultyAttendance;
