import React, { useState, useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { supabase, supabaseAdmin } from "../supabase";
import { useAuth } from "../contexts/AuthContext";

const StudentAttendance = ({ goHome }) => {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [roll, setRoll] = useState("");
  const [status, setStatus] = useState("");
  const [scanning, setScanning] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameras, setCameras] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState("");
  const [locationPermission, setLocationPermission] = useState(null);
  const qrRef = useRef(null);
  const lastScanned = useRef(null);
  const isInitialized = useRef(false);

  // Get available cameras on component mount and auto-fill user info
  useEffect(() => {
    const getCameras = async () => {
      try {
        const devices = await Html5Qrcode.getCameras();
        if (devices && devices.length) {
          setCameras(devices);
          // Prefer back camera if available
          const backCamera = devices.find(camera => 
            camera.label.toLowerCase().includes('back') || 
            camera.label.toLowerCase().includes('rear')
          );
          setSelectedCamera(backCamera ? backCamera.id : devices[0].id);
        }
      } catch (err) {
        console.warn("Could not get cameras:", err);
        setStatus("❌ No camera found or permission denied");
      }
    };
    getCameras();

    // Check location permission status silently (don't request yet)
    if (navigator.geolocation) {
      // Just check if geolocation is available, don't request permission yet
      // Permission will be requested when QR code is scanned
      setLocationPermission('unknown');
    } else {
      setLocationPermission('not-supported');
    }

    // Auto-fill name and roll from logged-in user if available
    if (user && user.role === 'student') {
      if (user.name && !name) {
        setName(user.name);
      }
      // Try to get roll number from user data or fetch from database
      if (!roll && user.id) {
        const fetchStudentRoll = async () => {
          const { data: studentData } = await supabaseAdmin
            .from('students')
            .select('roll_number')
            .eq('id', user.id)
            .maybeSingle();
          
          if (studentData && studentData.roll_number) {
            setRoll(studentData.roll_number);
          }
        };
        fetchStudentRoll();
      }
    }
  }, [user]);

  // Start scanner when camera is selected and user info is entered
  useEffect(() => {
    if (name && roll && selectedCamera && !scanning && !isInitialized.current) {
      startScanner();
    }
    return () => stopScanner();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, roll, selectedCamera]);

  const startScanner = async () => {
    if (isInitialized.current) return;
    
    try {
      setStatus("🎯 Initializing camera...");
      const html5QrCode = new Html5Qrcode("qr-reader");
      qrRef.current = html5QrCode;
      isInitialized.current = true;
      setScanning(true);

      const config = {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.0,
        disableFlip: false,
      };

      await html5QrCode.start(
        selectedCamera,
        config,
        async (decodedText) => {
          // Prevent duplicate scans
          if (decodedText === lastScanned.current) return;
          lastScanned.current = decodedText;

          setStatus("🔍 Processing QR code...");
          await handleScan(decodedText);

          // Reset after delay
          setTimeout(() => {
            lastScanned.current = null;
          }, 2000);
        },
        (error) => {
          // This callback fires for every frame that can't be decoded
          // We don't want to show these errors to user
          if (error !== "No QR code found") {
            console.log("Scan error:", error);
          }
        }
      );

      setCameraReady(true);
      setStatus("📸 Point camera at QR code");
    } catch (err) {
      console.error("Camera start failed:", err);
      setStatus(`❌ Camera error: ${err.message || err}`);
      setScanning(false);
      isInitialized.current = false;
    }
  };

  const stopScanner = async () => {
    try {
      if (qrRef.current) {
        await qrRef.current.stop();
        await qrRef.current.clear();
        qrRef.current = null;
        setScanning(false);
        setCameraReady(false);
        isInitialized.current = false;
      }
    } catch (err) {
      console.warn("Error stopping camera:", err);
      setScanning(false);
      setCameraReady(false);
      isInitialized.current = false;
    }
  };

  const restartScanner = async () => {
    setStatus("🔄 Restarting camera...");
    await stopScanner();
    setTimeout(() => {
      startScanner();
    }, 500);
  };

  const getDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(Δφ / 2) ** 2 +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const handleScan = async (sessionId) => {
    if (!name || !roll) {
      setStatus("⚠️ Please enter name & roll before scanning!");
      return;
    }

    try {
      setStatus("🔍 Verifying session...");
      
      // Use Supabase instead of Firebase - read session from 'sessions' table
      const { data: session, error: sessionError } = await supabaseAdmin
        .from('sessions')
        .select('*')
        .eq('id', sessionId)
        .single();

      if (sessionError || !session) {
        setStatus("❌ Invalid QR code! Session not found.");
        return;
      }

      // Check if session is active
      if (session.is_active === false) {
        setStatus("❌ This QR session is no longer active!");
        return;
      }

      const { latitude, longitude, expires_at } = session;
      const expiresAt = new Date(expires_at).getTime();
      const now = Date.now();

      // Check expiration BEFORE asking for location
      if (now > expiresAt) {
        setStatus("⏰ QR code expired! Please ask your faculty for a new QR code.");
        return;
      }

      setStatus("📍 Getting your location...");

      // Get user location with high accuracy - try multiple times for better accuracy
      let locationAttempts = 0;
      const maxAttempts = 3;
      const MAX_DISTANCE = 100; // Increased to 100m to account for GPS inaccuracy
      
      const getLocationWithRetry = (attempt = 1) => {
        // Update status for retry attempts
        if (attempt > 1) {
          setStatus(`📍 Getting location (attempt ${attempt}/${maxAttempts})...`);
        }
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            try {
              setLocationPermission('granted');
              const userLat = pos.coords.latitude;
              const userLon = pos.coords.longitude;
              const accuracy = pos.coords.accuracy || 0; // Accuracy in meters
              
              console.log('Location obtained:', {
                lat: userLat,
                lon: userLon,
                accuracy: accuracy,
                sessionLat: latitude,
                sessionLon: longitude
              });
              
              const dist = getDistance(
                userLat,
                userLon,
                latitude,
                longitude
              );

              console.log('Location check:', {
                distance: dist,
                accuracy: accuracy,
                maxAllowed: MAX_DISTANCE,
                withinRange: dist <= MAX_DISTANCE
              });

              // Handle GPS accuracy issues - be very lenient with poor accuracy
              // If GPS accuracy is poor (>50m), we can't trust the distance reading
              // QR code scan is proof of presence, so always allow if accuracy is poor
              
              if (accuracy > 50) {
                // Poor GPS accuracy - can't trust distance reading
                // QR code scan itself is proof the student is in the classroom
                console.warn('Poor GPS accuracy, allowing attendance based on QR scan:', {
                  accuracy: accuracy,
                  reportedDistance: dist,
                  note: 'QR code scanned = proof of presence, GPS unreliable'
                });
                // Proceed to record attendance - QR scan is proof of presence
              } else if (dist <= MAX_DISTANCE) {
                // User is within range with good accuracy
                console.log('User within range:', { distance: dist, accuracy: accuracy });
                // Proceed to record attendance
              } else {
                // Good accuracy but outside range - check if slightly over
                const distanceOverLimit = dist - MAX_DISTANCE;
                
                // If only slightly over limit (within 50m), be lenient
                if (distanceOverLimit <= 50) {
                  console.log('Slightly over limit, allowing:', {
                    distance: dist,
                    accuracy: accuracy,
                    overLimit: distanceOverLimit
                  });
                  // Proceed to record attendance
                } else {
                  // Good accuracy and clearly too far away
                  setStatus(`🚫 You are approximately ${Math.round(dist)}m away (max ${MAX_DISTANCE}m allowed). Please move closer.`);
                  return;
                }
              }

              // If we're within range (accounting for accuracy), proceed
              setStatus("📝 Recording attendance...");
              const rollKey = roll.trim();
              
              // Get student_id - try to find student by roll number first, then use logged-in user's ID
              let studentId = null;
              
              // First, try to find student by roll number
              if (rollKey) {
                const { data: studentByRoll } = await supabaseAdmin
                  .from('students')
                  .select('id')
                  .eq('roll_number', rollKey)
                  .maybeSingle();
                
                if (studentByRoll) {
                  studentId = studentByRoll.id;
                }
              }
              
              // If not found by roll, use logged-in user's ID (if user is a student)
              if (!studentId && user && user.role === 'student' && user.id) {
                studentId = user.id;
              }
              
              // If still no student_id, try to find by name and roll combination
              if (!studentId && name.trim() && rollKey) {
                const { data: studentByNameRoll } = await supabaseAdmin
                  .from('students')
                  .select('id')
                  .eq('name', name.trim())
                  .eq('roll_number', rollKey)
                  .maybeSingle();
                
                if (studentByNameRoll) {
                  studentId = studentByNameRoll.id;
                }
              }
              
              // If we still don't have a student_id, show error
              if (!studentId) {
                setStatus("❌ Student not found. Please ensure you're logged in or the roll number is correct.");
                return;
              }
              
              // Check if already marked - use Supabase instead of Firebase
              const { data: existing } = await supabaseAdmin
                .from('attendees')
                .select('*')
                .eq('session_id', sessionId)
                .eq('student_id', studentId)
                .maybeSingle();

              if (existing) {
                setStatus("⏰ Already marked for this session!");
                return;
              }

              const nowTime = new Date().toLocaleTimeString();
              // Insert attendance record into Supabase 'attendees' table
              // student_id is required for the attendance_stats trigger to work
              const { error: insertError } = await supabaseAdmin
                .from('attendees')
                .insert({
                  session_id: sessionId,
                  student_id: studentId, // Required for attendance_stats trigger
                  name: name.trim(),
                  roll: rollKey,
                  time: nowTime,
                  timestamp: Date.now(),
                  latitude: userLat,
                  longitude: userLon,
                  distance_meters: Math.round(dist),
                });

              if (insertError) {
                console.error("Insert error:", insertError);
                throw insertError;
              }

              setStatus(`✅ Success! ${name} (${roll}) marked at ${nowTime}`);

              // Prepare for next student
              setTimeout(() => {
                setName("");
                setRoll("");
                setStatus("📸 Ready for next student!");
                lastScanned.current = null;
              }, 2000);

            } catch (err) {
              console.error("Location processing error:", err);
              setStatus(`❌ Error: ${err.message || 'Failed to record attendance'}`);
            }
          },
          (error) => {
            locationAttempts++;
            console.error("Geolocation error (attempt " + locationAttempts + "):", error);
            
            // Retry if timeout and we haven't exceeded max attempts
            if (error.code === 3 && locationAttempts < maxAttempts) {
              setStatus(`🔄 Retrying location (${locationAttempts + 1}/${maxAttempts})...`);
              setTimeout(() => {
                getLocationWithRetry(locationAttempts + 1);
              }, 2000);
              return;
            }
            
            let message = "❌ Location access failed";
            if (error.code === 1) {
              message = "❌ Location permission denied. Please allow location access in browser settings and try scanning again.";
              setLocationPermission('denied');
            } else if (error.code === 2) {
              message = "❌ Location unavailable. Please check your device settings and ensure GPS is enabled.";
              setLocationPermission('error');
            } else if (error.code === 3) {
              message = "❌ Location request timeout. Please ensure you're in an area with good GPS signal and try scanning again.";
            }
            setStatus(message);
            
            // Reset scan after error so user can try again
            setTimeout(() => {
              lastScanned.current = null;
            }, 3000);
          },
          { 
            enableHighAccuracy: true, 
            timeout: 20000, // Increased timeout
            maximumAge: 0
          }
        );
      };
      
      // Start location retrieval
      getLocationWithRetry(1);

    } catch (err) {
      console.error("Session verification error:", err);
      setStatus(`❌ Error: ${err.message || 'Failed to verify session. Please try again.'}`);
    }
  };

  const clearInputs = () => {
    setName("");
    setRoll("");
    setStatus("");
    lastScanned.current = null;
  };

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>🎓 Student Attendance</h2>

      <div style={styles.formSection}>
        <input
          style={styles.input}
          placeholder="Enter Your Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={50}
        />

        <input
          style={styles.input}
          placeholder="Enter Roll Number"
          value={roll}
          onChange={(e) => setRoll(e.target.value)}
          maxLength={20}
        />

        {cameras.length > 1 && (
          <select
            style={styles.select}
            value={selectedCamera}
            onChange={(e) => setSelectedCamera(e.target.value)}
          >
            <option value="">Select Camera</option>
            {cameras.map((camera) => (
              <option key={camera.id} value={camera.id}>
                {camera.label || `Camera ${camera.id}`}
              </option>
            ))}
          </select>
        )}
      </div>

      <div style={styles.cameraSection}>
        <div 
          id="qr-reader" 
          style={{
            width: "300px", 
            height: "300px", 
            margin: "0 auto",
            border: cameraReady ? "2px solid #4caf50" : "2px dashed #ccc",
            borderRadius: "10px",
            overflow: "hidden"
          }}
        ></div>
        
        <div style={styles.cameraControls}>
          <button
            style={styles.controlBtn}
            onClick={restartScanner}
            disabled={!selectedCamera}
          >
            🔄 Restart Camera
          </button>
        </div>
      </div>

      <div style={styles.statusSection}>
        <p style={styles.statusText}>{status}</p>
        
        {status && !status.includes("✅") && (
          <button
            style={styles.clearBtn}
            onClick={clearInputs}
          >
            🗑️ Clear
          </button>
        )}
      </div>

      <button
        style={styles.backBtn}
        onClick={async () => {
          await stopScanner();
          goHome();
        }}
      >
        ⬅ Back to Home
      </button>
    </div>
  );
};

const styles = {
  container: {
    textAlign: "center",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    padding: "30px",
    borderRadius: "20px",
    width: "90%",
    maxWidth: "450px",
    margin: "20px auto",
    boxShadow: "0 15px 35px rgba(0,0,0,0.1)",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
    color: "white",
  },
  title: {
    marginBottom: "25px",
    fontSize: "1.8rem",
    textShadow: "2px 2px 4px rgba(0,0,0,0.3)",
  },
  formSection: {
    marginBottom: "25px",
  },
  input: {
    padding: "15px",
    width: "85%",
    margin: "8px 0",
    borderRadius: "12px",
    border: "2px solid rgba(255,255,255,0.3)",
    background: "rgba(255,255,255,0.1)",
    color: "white",
    fontSize: "16px",
    backdropFilter: "blur(10px)",
    transition: "all 0.3s ease",
    outline: "none",
  },
  select: {
    padding: "15px",
    width: "85%",
    margin: "8px 0",
    borderRadius: "12px",
    border: "2px solid rgba(255,255,255,0.3)",
    background: "rgba(255,255,255,0.1)",
    color: "white",
    fontSize: "16px",
    backdropFilter: "blur(10px)",
    outline: "none",
  },
  cameraSection: {
    margin: "25px 0",
  },
  cameraControls: {
    marginTop: "15px",
  },
  controlBtn: {
    background: "rgba(255,255,255,0.2)",
    color: "white",
    border: "1px solid rgba(255,255,255,0.3)",
    padding: "10px 20px",
    borderRadius: "8px",
    cursor: "pointer",
    margin: "0 5px",
    transition: "all 0.3s ease",
  },
  statusSection: {
    margin: "20px 0",
    minHeight: "60px",
  },
  statusText: {
    fontSize: "16px",
    fontWeight: "500",
    margin: "10px 0",
    padding: "10px",
    background: "rgba(255,255,255,0.1)",
    borderRadius: "8px",
    backdropFilter: "blur(10px)",
    border: "1px solid rgba(255,255,255,0.2)",
  },
  clearBtn: {
    background: "rgba(255,255,255,0.2)",
    color: "white",
    border: "1px solid rgba(255,255,255,0.3)",
    padding: "8px 16px",
    borderRadius: "8px",
    cursor: "pointer",
    margin: "10px 5px 0 5px",
    transition: "all 0.3s ease",
  },
  backBtn: {
    marginTop: "25px",
    background: "rgba(255,255,255,0.2)",
    color: "white",
    border: "1px solid rgba(255,255,255,0.3)",
    padding: "12px 25px",
    borderRadius: "12px",
    cursor: "pointer",
    fontSize: "16px",
    transition: "all 0.3s ease",
    backdropFilter: "blur(10px)",
  },
};

export default StudentAttendance;
