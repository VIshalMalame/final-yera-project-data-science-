import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import StudentAttendance from './StudentAttendance';
import StudentMaterials from './StudentMaterials';
import WeeklyChartView from './WeeklyChartView';
import TimetableGrid from './TimetableGrid';
import StudentTests from './StudentTests';
import Blogging from './Blogging';
import StudentAchievements from './StudentAchievements';
import { days } from '../constants/schedule';
import { 
  User, 
  Calendar, 
  BookOpen, 
  Bell, 
  CheckCircle,
  FileText,
  Trophy,
  LogOut,
  Mail,
  Phone,
  BadgeCheck,
  Lock,
  GraduationCap,
  Menu,
  X
} from 'lucide-react';

const resolveApiBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }

  if (import.meta.env.DEV) {
    return "http://localhost:3000";
  }

  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  return "";
};

const StudentDashboard = () => {
  const { user, logout } = useAuth();
  const [activePage, setActivePage] = useState('profile');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordState, setPasswordState] = useState({
    loading: false,
    error: "",
    success: "",
  });
  const [timetable, setTimetable] = useState([]);
  const [timetableLoading, setTimetableLoading] = useState(false);
  const [chartView, setChartView] = useState(false);
  const [activeDay, setActiveDay] = useState("Monday");

  const API_BASE_URL = useMemo(() => resolveApiBaseUrl(), []);

  const handleLogout = () => {
    logout();
  };

  // Fetch timetable for student - fetch ALL departments like faculty
  const fetchTimetable = useCallback(async () => {
    console.log("Starting timetable fetch...");
    setTimetableLoading(true);
    setTimetable([]); // Reset timetable
    
    try {
      // Helper function to map database fields to component format
      const mapTimetableData = (data) => {
        if (!data || !Array.isArray(data)) return [];
        return data.map(item => ({
          day: item.day,
          department: item.department,
          timeSlotId: item.time_slot_id || item.timeSlotId,
          subject: item.subject,
          classroom: item.classroom,
          faculty: item.faculty_name || item.faculty || 'N/A',
        }));
      };

      let timetableData = [];
      let success = false;

      // Try backend API first if token exists
      const token = localStorage.getItem("token");
      if (token) {
        try {
          console.log("Trying API fetch...");
          const response = await fetch(`${API_BASE_URL}/api/timetable`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (response.ok) {
            const result = await response.json();
            timetableData = mapTimetableData(result.timetable || []);
            console.log("Timetable fetched from API:", timetableData.length, "entries");
            if (timetableData.length > 0) {
              setTimetable(timetableData);
              setTimetableLoading(false);
              return;
            }
            success = true; // API worked but no data
          } else {
            const errorText = await response.text();
            console.log("API returned error:", response.status, errorText);
          }
        } catch (apiError) {
          console.log("API fetch failed, trying Supabase:", apiError);
        }
      }

      // Always try Supabase as fallback or primary method
      if (!success) {
        try {
          console.log("Trying Supabase fetch...");
          // Use admin client for better access (bypasses RLS)
          const { supabaseAdmin } = await import("../supabase");
          const { data, error } = await supabaseAdmin
            .from('timetable')
            .select('*')
            .order('day', { ascending: true });
          
          if (error) {
            console.error("Supabase admin error:", error);
            // Try regular client as fallback
            console.log("Trying regular Supabase client...");
            const { supabase } = await import("../supabase");
            const { data: regularData, error: regularError } = await supabase
              .from('timetable')
              .select('*')
              .order('day', { ascending: true });
            
            if (regularError) {
              console.error("Regular Supabase error:", regularError);
              // Still set empty array so UI shows "No Timetable Available"
              timetableData = [];
            } else {
              timetableData = mapTimetableData(regularData || []);
              console.log("Timetable fetched from regular Supabase:", timetableData.length, "entries");
            }
          } else {
            timetableData = mapTimetableData(data || []);
            console.log("Timetable fetched from Supabase admin:", timetableData.length, "entries");
          }
          
          // Always set the timetable (even if empty) so UI renders
          setTimetable(timetableData);
        } catch (supabaseError) {
          console.error("Error fetching from Supabase:", supabaseError);
          // Set empty array so UI shows "No Timetable Available" message
          setTimetable([]);
        }
      } else {
        // API worked but returned no data
        setTimetable([]);
      }
    } catch (error) {
      console.error("Error fetching timetable:", error);
      setTimetable([]);
    } finally {
      setTimetableLoading(false);
      console.log("Timetable fetch completed.");
    }
  }, [API_BASE_URL]);

  // Fetch timetable when timetable page is accessed
  useEffect(() => {
    if (activePage === 'timetable') {
      console.log("Timetable page accessed, fetching timetable...");
      // Always fetch, even if already loaded
      fetchTimetable();
    }
  }, [activePage, fetchTimetable]);

  // Also fetch on mount if timetable page is active
  useEffect(() => {
    if (activePage === 'timetable' && timetable.length === 0 && !timetableLoading) {
      console.log("Initial timetable fetch on mount...");
      fetchTimetable();
    }
  }, []);

  const closePasswordModal = () => {
    setShowPasswordModal(false);
    setPasswordState({ loading: false, error: "", success: "" });
    setPasswordForm({ newPassword: "", confirmPassword: "" });
  };

  const handlePasswordSubmit = async () => {
    if (!passwordForm.newPassword || !passwordForm.confirmPassword) {
      setPasswordState((prev) => ({ ...prev, error: "Please enter the new password twice." }));
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      setPasswordState((prev) => ({ ...prev, error: "New password must be at least 6 characters." }));
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordState((prev) => ({ ...prev, error: "New password and confirm password do not match." }));
      return;
    }

    // Check if user is logged in
    if (!user) {
      setPasswordState((prev) => ({ ...prev, error: "Session expired. Please log in again." }));
      return;
    }

    const token = localStorage.getItem("token");
    setPasswordState({ loading: true, error: "", success: "" });

    try {
      // If token exists, use backend API
      if (token) {
      const response = await fetch(`${API_BASE_URL}/api/auth/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          newPassword: passwordForm.newPassword,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to update password.");
      }

      setPasswordState({ loading: false, error: "", success: "Password updated successfully." });
      setPasswordForm({ newPassword: "", confirmPassword: "" });
      setTimeout(() => {
        closePasswordModal();
      }, 1500);
      } else {
        // No token - update password directly in Supabase
        const { supabaseAdmin } = await import("../supabase");
        const bcrypt = await import("bcryptjs");
        
        const hashedPassword = await bcrypt.default.hash(passwordForm.newPassword, 10);
        
        const tableName = user.role === "faculty" ? "faculty" : "students";
        const { error: updateError } = await supabaseAdmin
          .from(tableName)
          .update({ password: hashedPassword })
          .eq("id", user.id);

        if (updateError) {
          throw new Error(updateError.message || "Failed to update password.");
        }

        setPasswordState({ loading: false, error: "", success: "Password updated successfully." });
        setPasswordForm({ newPassword: "", confirmPassword: "" });
        setTimeout(() => {
          closePasswordModal();
        }, 1500);
      }
    } catch (error) {
      setPasswordState({ loading: false, error: error.message, success: "" });
    }
  };

  const menuItems = [
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'attendance', label: 'Mark Attendance', icon: CheckCircle },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
    { id: 'material', label: 'Study Material', icon: BookOpen },
    { id: 'achievements', label: 'Achievements', icon: Trophy },
    { id: 'blogging', label: 'Blogging', icon: FileText },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  // Timetable Section - same content as faculty but view-only (no generate button)
  const renderTimetable = () => {
    console.log("Rendering timetable - Loading:", timetableLoading, "Data length:", timetable.length);
    
    // Show loading state
    if (timetableLoading) {
      return (
        <div className="bg-white rounded-lg shadow p-4 sm:p-6">
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-green-600 mb-4"></div>
            <p className="text-gray-600 text-lg">Loading timetable...</p>
            <p className="text-gray-400 text-sm mt-2">Please wait while we fetch your schedule</p>
          </div>
        </div>
      );
    }

    // Show empty state if no timetable data
    if (!timetable || timetable.length === 0) {
      return (
        <div className="bg-white rounded-lg shadow p-4 sm:p-6">
          <div className="bg-gray-50 rounded-lg p-8 sm:p-12 text-center">
            <Calendar size={48} className="sm:w-16 sm:h-16 mx-auto text-gray-400 mb-4" />
            <h3 className="text-xl sm:text-2xl font-semibold text-gray-700 mb-3">No Timetable Available</h3>
            <p className="text-base sm:text-lg text-gray-500 mb-4">Your class schedule will be available here once it's created by the faculty.</p>
            <p className="text-sm text-gray-400">Please contact your faculty to create the timetable.</p>
          </div>
        </div>
      );
    }

    // Show timetable - same structure as faculty (no generate button)
    console.log("Rendering timetable with", timetable.length, "entries");
    return (
      <div className="bg-white rounded-lg shadow">
        <div className="p-4 sm:p-6">
          <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-4 sm:mb-6 gap-3">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Class Timetable</h2>
          {/* Always show view buttons (no conditional like faculty) */}
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button
              onClick={() => setChartView(!chartView)}
              className="bg-green-600 text-white px-3 sm:px-4 py-2 rounded-md hover:bg-green-700 text-sm sm:text-base"
            >
              {chartView ? "Separated View" : "Chart View"}
            </button>
            <button
              onClick={() => window.print()}
              className="bg-green-600 text-white px-3 sm:px-4 py-2 rounded-md hover:bg-green-700 text-sm sm:text-base"
            >
              Print / Download PDF
            </button>
          </div>
        </div>

        {/* Same view options as faculty */}
        {chartView ? (
          <WeeklyChartView timetable={timetable} />
        ) : (
          <>
            <div className="flex flex-wrap gap-2 mb-4 overflow-x-auto">
              {days.map((d) => (
                <button
                  key={d}
                  onClick={() => setActiveDay(d)}
                  className={`px-2 sm:px-3 py-1 rounded text-sm sm:text-base whitespace-nowrap ${
                    activeDay === d ? "bg-green-600 text-white" : "bg-gray-200"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            {/* Show all departments like faculty */}
            {["SY", "TY", "BTech"].map((dept) => (
              <div key={dept} className="mb-4 sm:mb-6">
                <h2 className="text-lg sm:text-xl font-bold mb-2">
                  {dept} Department ({activeDay})
                </h2>
                <div className="overflow-x-auto">
                  <TimetableGrid
                    timetable={timetable.filter(
                      (t) => t.day === activeDay && t.department === dept
                    )}
                  />
                </div>
              </div>
            ))}
          </>
        )}
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (activePage) {
      case 'attendance':
        return <StudentAttendance />;
      
      case 'profile':
        // Generate profile image URL
        const profileImage = user?.name 
          ? `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=16a34a&color=fff&size=128`
          : 'https://ui-avatars.com/api/?name=Student&background=16a34a&color=fff&size=128';
        
        return (
          <div className="min-h-screen flex flex-col items-center justify-start py-4 sm:py-10 px-2 sm:px-4 bg-gray-50">
            <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-4 sm:p-8 w-full max-w-3xl">
              {/* Header */}
              <div className="flex flex-col items-center sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
                <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 w-full sm:w-auto">
                  <img
                    src={profileImage}
                    alt="Profile"
                    className="w-20 h-20 sm:w-28 sm:h-28 rounded-full border-4 border-green-600 shadow-md"
                  />
                  <div className="text-center sm:text-left">
                    <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center justify-center sm:justify-start gap-2">
                      Hello, {user?.name || 'Student'} 👋
                      <BadgeCheck className="text-green-600" size={20} />
                    </h2>
                    <p className="text-sm sm:text-base text-gray-500 mt-1">{user?.branch || 'Student'} - Student</p>
                  </div>
                </div>
              </div>

              {/* Info Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 text-gray-700">
                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl">
                  <User className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm text-gray-500">Student ID</p>
                    <p className="font-semibold text-sm sm:text-base truncate">{user?.id || 'N/A'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl">
                  <GraduationCap className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm text-gray-500">Branch</p>
                    <p className="font-semibold text-sm sm:text-base truncate">{user?.branch || 'Not provided'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl">
                  <Phone className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm text-gray-500">Phone</p>
                    <p className="font-semibold text-sm sm:text-base truncate">{user?.phone || 'Not provided'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl">
                  <Calendar className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm text-gray-500">Current Semester</p>
                    <p className="font-semibold text-sm sm:text-base">Semester 6</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl sm:col-span-2">
                  <Mail className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm text-gray-500">Email</p>
                    <p className="font-semibold text-sm sm:text-base truncate">{user?.email || 'Not provided'}</p>
                  </div>
                </div>
              </div>

              {/* Button */}
              <div className="flex justify-center mt-6 sm:mt-8">
                <button
                  onClick={() => setShowPasswordModal(true)}
                  className="bg-green-600 text-white px-4 sm:px-5 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2 transition-all text-sm sm:text-base w-full sm:w-auto justify-center"
                >
                  <Lock size={18} /> Change Password
                </button>
              </div>
            </div>
          </div>
        );

      case 'timetable':
        return (
          <div className="w-full min-h-[400px]">
            {renderTimetable()}
          </div>
        );

      case 'material':
        return <StudentMaterials />;
      case 'achievements':
        return <StudentAchievements />;
      case 'blogging':
        return <Blogging role="student" />;
      case 'notifications':
        return <StudentTests />;

      default:
        // Generate profile image URL for default case
        const defaultProfileImage = user?.name 
          ? `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=16a34a&color=fff&size=128`
          : 'https://ui-avatars.com/api/?name=Student&background=16a34a&color=fff&size=128';
        
        return (
          <div className="min-h-screen flex flex-col items-center justify-start py-4 sm:py-10 px-2 sm:px-4 bg-gray-50">
            <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-4 sm:p-8 w-full max-w-3xl">
              {/* Header */}
              <div className="flex flex-col items-center sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
                <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 w-full sm:w-auto">
                  <img
                    src={defaultProfileImage}
                    alt="Profile"
                    className="w-20 h-20 sm:w-28 sm:h-28 rounded-full border-4 border-green-600 shadow-md"
                  />
                  <div className="text-center sm:text-left">
                    <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center justify-center sm:justify-start gap-2">
                      Hello, {user?.name || 'Student'} 👋
                      <BadgeCheck className="text-green-600" size={20} />
                    </h2>
                    <p className="text-sm sm:text-base text-gray-500 mt-1">{user?.branch || 'Student'} - Student</p>
                  </div>
                </div>
              </div>

              {/* Info Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 text-gray-700">
                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl">
                  <User className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm text-gray-500">Student ID</p>
                    <p className="font-semibold text-sm sm:text-base truncate">{user?.id || 'N/A'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl">
                  <GraduationCap className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm text-gray-500">Branch</p>
                    <p className="font-semibold text-sm sm:text-base truncate">{user?.branch || 'Not provided'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl">
                  <Phone className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm text-gray-500">Phone</p>
                    <p className="font-semibold text-sm sm:text-base truncate">{user?.phone || 'Not provided'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl">
                  <Calendar className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm text-gray-500">Current Semester</p>
                    <p className="font-semibold text-sm sm:text-base">Semester 6</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-green-50 p-3 sm:p-4 rounded-xl sm:col-span-2">
                  <Mail className="text-green-600 flex-shrink-0" size={20} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm text-gray-500">Email</p>
                    <p className="font-semibold text-sm sm:text-base truncate">{user?.email || 'Not provided'}</p>
                  </div>
                </div>
              </div>

              {/* Button */}
              <div className="flex justify-center mt-6 sm:mt-8">
                <button className="bg-green-600 text-white px-4 sm:px-5 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2 transition-all text-sm sm:text-base w-full sm:w-auto justify-center">
                  <Lock size={18} /> Change Password
                </button>
              </div>
            </div>
          </div>
        );
    }
  };

  const handleMenuClick = (pageId) => {
    setActivePage(pageId);
    setSidebarOpen(false); // Close sidebar on mobile after selection
  };

  return (
    <>
    <div className="min-h-screen bg-gray-100 flex relative">
      {/* Mobile Menu Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-green-800 text-white p-5 flex flex-col justify-between transform transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="flex items-center justify-between mb-6 lg:mb-8">
            <h1 className="text-xl sm:text-2xl font-bold text-center flex-1">
              Student Portal
            </h1>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-white hover:text-gray-200"
            >
              <X size={24} />
            </button>
          </div>
          <ul>
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.id}
                  onClick={() => handleMenuClick(item.id)}
                  className={`flex items-center gap-2 p-2 mb-2 rounded cursor-pointer hover:bg-green-600 transition-colors ${
                    activePage === item.id ? "bg-green-600" : ""
                  }`}
                >
                  <Icon size={18} />
                  <span className="text-sm sm:text-base">{item.label}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <button
          onClick={handleLogout}
          className="mt-4 flex items-center gap-2 p-2 bg-red-500 hover:bg-red-600 text-white rounded text-sm justify-center transition-colors"
        >
          <LogOut size={18} /> <span className="text-sm sm:text-base">Logout</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto bg-gray-50 w-full lg:w-auto">
        {/* Mobile Header */}
        <div className="lg:hidden bg-green-800 text-white p-4 flex items-center justify-between sticky top-0 z-30">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-white hover:text-gray-200"
          >
            <Menu size={24} />
          </button>
          <h2 className="text-lg font-semibold">Student Portal</h2>
          <div className="w-6" /> {/* Spacer for centering */}
        </div>

        <div className="p-4 sm:p-6 lg:p-8">
          {renderContent()}
        </div>
      </div>
    </div>

      {/* Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-4 sm:p-6 rounded-lg shadow-lg w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg sm:text-xl font-bold">Change Password</h2>
              <button onClick={closePasswordModal} className="text-gray-500 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="password"
                placeholder="New Password"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                className="w-full p-2 sm:p-3 border rounded text-sm sm:text-base"
              />
              <input
                type="password"
                placeholder="Confirm New Password"
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                className="w-full p-2 sm:p-3 border rounded text-sm sm:text-base"
              />
              {passwordState.error && (
                <p className="text-sm text-red-600">{passwordState.error}</p>
              )}
              {passwordState.success && (
                <p className="text-sm text-green-600">{passwordState.success}</p>
              )}
            </div>
            <div className="flex flex-col sm:flex-row justify-end gap-2 mt-4">
              <button
                onClick={closePasswordModal}
                className="bg-gray-400 text-white px-4 py-2 rounded hover:bg-gray-500 text-sm sm:text-base w-full sm:w-auto"
              >
                Cancel
              </button>
              <button
                onClick={handlePasswordSubmit}
                disabled={passwordState.loading}
                className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-60 text-sm sm:text-base w-full sm:w-auto"
              >
                {passwordState.loading ? "Updating..." : "Update"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default StudentDashboard;
