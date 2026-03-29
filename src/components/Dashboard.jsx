import React, { useMemo, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import FacultyAttendance from "./FacultyAttendance";
import WeeklyChartView from "./WeeklyChartView";
import TimetableGrid from "./TimetableGrid";
import AdminInputForm from "./AdminInputForm";
import StudentManagement from "./StudentManagement";
import Materials from "./Materials";
import TestManager from "./TestManager";
import Blogging from "./Blogging";
import FacultyAchievements from "./FacultyAchievements";
import { days, timeSlots } from "../constants/schedule";
import {
  User,
  Users,
  Calendar,
  Bell,
  BookOpen,
  FileText,
  Trophy,
  HelpCircle,
  CheckCircle,
  LogOut,
  Edit,
  Lock,
  Mail,
  Phone,
  BadgeCheck,
  Menu,
  X,
} from "lucide-react";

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

const Dashboard = () => {
  const { user: currentUser, logout } = useAuth();
  const [activeSection, setActiveSection] = useState("profile");
  const [activeDay, setActiveDay] = useState("Monday");
  const [chartView, setChartView] = useState(false);
  const [editingIndex, setEditingIndex] = useState(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordState, setPasswordState] = useState({
    loading: false,
    error: "",
    success: "",
  });

  const API_BASE_URL = useMemo(() => resolveApiBaseUrl(), []);

  // Dynamic profile data based on logged-in faculty
  const profile = {
    name: currentUser?.name || "Faculty Member",
    empId: currentUser?.id || "N/A",
    phone: currentUser?.phone || "Not provided",
    email: currentUser?.email || "Not provided",
    department: currentUser?.department || "Computer Science",
    post: currentUser?.post || "Professor",
    image: `https://ui-avatars.com/api/?name=${encodeURIComponent(
      currentUser?.name || "Faculty Member"
    )}&background=1d4ed8&color=fff&size=128`,
  };

  // Enhanced Timetable data with automatic generation
  const [timetable, setTimetable] = useState([]);
  const [inputsGiven, setInputsGiven] = useState(false);
  const [isEditingTimetable, setIsEditingTimetable] = useState(false);

  const [editData, setEditData] = useState({
    day: "",
    department: "",
    timeSlotId: "",
    subject: "",
    classroom: "",
    faculty: "",
  });
  const [editStatus, setEditStatus] = useState({
    loading: false,
    error: "",
    success: "",
  });

  const handleLogout = async () => {
    await logout();
  };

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
    if (!currentUser) {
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
        
        const tableName = currentUser.role === "faculty" ? "faculty" : "students";
        const { error: updateError } = await supabaseAdmin
          .from(tableName)
          .update({ password: hashedPassword })
          .eq("id", currentUser.id);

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

  // Enhanced timetable generation function from time pass project
  const rotate = (arr, n) => [...arr.slice(n), ...arr.slice(0, n)];

  const generateTimetable = (inputs) => {
    const generated = [];
    const baseRooms = { SY: 100, TY: 200, BTech: 300 };
    const timeSlots = [
      { id: 1, time: "9:15 - 10:15" },
      { id: 2, time: "10:15 - 11:15" },
      { id: 3, time: "11:15 - 11:30", isBreak: true, label: "Short Break" },
      { id: 4, time: "11:30 - 12:30" },
      { id: 5, time: "12:30 - 1:30" },
      { id: 6, time: "1:30 - 2:15", isBreak: true, label: "Lunch Break" },
      { id: 7, time: "2:15 - 3:15" },
      { id: 8, time: "3:15 - 4:15" }
    ];

    days.forEach((day, dIdx) => {
      ["SY", "TY", "BTech"].forEach((dept) => {
        const { lectureSubjects, practicalSubjects, faculty, labs } =
          inputs[dept];
        const dayLectures = rotate(lectureSubjects, dIdx);
        const dayPracticals = rotate(practicalSubjects, dIdx);

        let practicalSlots = [];
        if (dept === "SY") practicalSlots = [1, 2];
        else if (dept === "TY") practicalSlots = [4, 5];
        else practicalSlots = [7, 8];

        // Add all batch practicals
        for (let batch = 1; batch <= labs; batch++) {
          const subject = dayPracticals[(batch - 1) % dayPracticals.length];
          const fac = faculty[(batch - 1) % faculty.length];
          practicalSlots.forEach((slotId) => {
            generated.push({
              day,
              department: dept,
              timeSlotId: slotId,
              subject,
              classroom: `Batch ${batch}`,
              faculty: fac
            });
          });
        }

        // Lecture slots (non-practical)
        const lectureSlots = timeSlots
          .filter((s) => !s.isBreak && !practicalSlots.includes(s.id))
          .slice(0, 4);
        lectureSlots.forEach((slot, idx) => {
          const subject = dayLectures[idx % dayLectures.length];
          const f = faculty[(idx + dIdx) % faculty.length];
          generated.push({
            day,
            department: dept,
            timeSlotId: slot.id,
            subject,
            classroom: baseRooms[dept] + idx,
            faculty: f
          });
        });
      });
    });

    setTimetable(generated);
    setInputsGiven(true);
    
    // Save timetable to database so students can view it
    saveTimetableToDatabase(generated);
  };

  // Save generated timetable to database
  const saveTimetableToDatabase = async (timetableData) => {
    try {
      console.log("Saving timetable to database...", timetableData.length, "entries");
      const token = localStorage.getItem("token");
      
      // First, clear existing timetable entries
      try {
        const { supabaseAdmin } = await import("../supabase");
        const { error: deleteError } = await supabaseAdmin
          .from('timetable')
          .delete()
          .neq('id', 0); // Delete all entries
        
        if (deleteError) {
          console.log("Note: Could not clear old timetable (might be empty):", deleteError);
        } else {
          console.log("Cleared old timetable entries");
        }
      } catch (error) {
        console.log("Error clearing old timetable:", error);
      }

      // Prepare entries for database
      const entriesToSave = timetableData.map(entry => ({
        day: entry.day,
        department: entry.department,
        time_slot_id: entry.timeSlotId,
        subject: entry.subject,
        classroom: entry.classroom,
        faculty_name: entry.faculty,
      }));

      // Save all entries using Supabase (more reliable)
      const { supabaseAdmin } = await import("../supabase");
      
      // Insert in batches to avoid overwhelming the database
      const batchSize = 20;
      let savedCount = 0;
      let hadError = false;
      
      for (let i = 0; i < entriesToSave.length; i += batchSize) {
        const batch = entriesToSave.slice(i, i + batchSize);
        const { error } = await supabaseAdmin
          .from('timetable')
          .insert(batch);
        
        if (error) {
          hadError = true;
          console.error("Error saving timetable batch:", error);
        } else {
          savedCount += batch.length;
          console.log(`Saved batch ${Math.floor(i/batchSize) + 1}: ${batch.length} entries`);
        }
      }
      
      console.log(`Timetable saved to database successfully: ${savedCount}/${entriesToSave.length} entries`);
      return !hadError;
    } catch (error) {
      console.error("Error saving timetable to database:", error);
      return false;
    }
  };

  // Edit timetable (keep for compatibility)
  const handleEdit = (index) => {
    setEditingIndex(index);
    setEditData({ ...timetable[index] });
    setEditStatus({ loading: false, error: "", success: "" });
  };

  const handleEditFieldChange = (field, value) => {
    setEditData((prev) => ({
      ...prev,
      [field]: field === "timeSlotId" ? Number(value) : value,
    }));
  };

  const handleSave = async () => {
    if (editingIndex === null) return;
    setEditStatus({ loading: true, error: "", success: "" });
    const updated = [...timetable];
    updated[editingIndex] = { ...editData };
    setTimetable(updated);
    const saved = await saveTimetableToDatabase(updated);
    if (saved) {
      setEditStatus({
        loading: false,
        error: "",
        success: "Timetable updated successfully.",
      });
    setEditingIndex(null);
    } else {
      setEditStatus({
        loading: false,
        error: "Unable to save changes. Please try again.",
        success: "",
      });
    }
  };

  const handleCancel = () => {
    setEditingIndex(null);
    setEditStatus({ loading: false, error: "", success: "" });
  };

  const toggleEditMode = () => {
    if (isEditingTimetable) {
      setEditingIndex(null);
      setEditStatus({ loading: false, error: "", success: "" });
    }
    setIsEditingTimetable((prev) => !prev);
  };

  // Sidebar menu
  const menuItems = [
    { id: "profile", label: "Profile", icon: <User size={18} /> },
    { id: "attendance", label: "Attendance", icon: <CheckCircle size={18} /> },
    { id: "timetable", label: "Timetable", icon: <Calendar size={18} /> },
    { id: "students", label: "Students", icon: <Users size={18} /> },
    { id: "materials", label: "Materials", icon: <BookOpen size={18} /> },
    { id: "achievements", label: "Achievements", icon: <Trophy size={18} /> },
    { id: "blogging", label: "Blogging", icon: <FileText size={18} /> },
    { id: "notifications", label: "Notifications", icon: <Bell size={18} /> },
    { id: "help", label: "Help", icon: <HelpCircle size={18} /> },
  ];

  // Enhanced Profile Section
  const renderProfile = () => (
    <div className="min-h-screen flex flex-col items-center justify-start py-4 sm:py-10 px-2 sm:px-4 bg-gray-50">
      <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-4 sm:p-8 w-full max-w-3xl">
        {/* Header */}
        <div className="flex flex-col items-center sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 w-full sm:w-auto">
            <img
              src={profile.image}
              alt="Profile"
              className="w-20 h-20 sm:w-28 sm:h-28 rounded-full border-4 border-blue-600 shadow-md"
            />
            <div className="text-center sm:text-left">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center justify-center sm:justify-start gap-2">
                Hello, {profile.name} 👋
                <BadgeCheck className="text-blue-600" size={20} />
              </h2>
              <p className="text-sm sm:text-base text-gray-500 mt-1">Faculty Member</p>
            </div>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 text-gray-700">
          <div className="flex items-center gap-3 bg-blue-50 p-3 sm:p-4 rounded-xl">
            <User className="text-blue-600 flex-shrink-0" size={20} />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-500">Employee ID</p>
              <p className="font-semibold text-sm sm:text-base truncate">{profile.empId}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-blue-50 p-3 sm:p-4 rounded-xl">
            <HelpCircle className="text-blue-600 flex-shrink-0" size={20} />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-500">Designation</p>
              <p className="font-semibold text-sm sm:text-base truncate">{profile.post}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-blue-50 p-3 sm:p-4 rounded-xl">
            <BookOpen className="text-blue-600 flex-shrink-0" size={20} />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-500">Department</p>
              <p className="font-semibold text-sm sm:text-base truncate">{profile.department}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-blue-50 p-3 sm:p-4 rounded-xl">
            <Phone className="text-blue-600 flex-shrink-0" size={20} />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-500">Phone</p>
              <p className="font-semibold text-sm sm:text-base truncate">{profile.phone}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-blue-50 p-3 sm:p-4 rounded-xl sm:col-span-2">
            <Mail className="text-blue-600 flex-shrink-0" size={20} />
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm text-gray-500">Email</p>
              <p className="font-semibold text-sm sm:text-base truncate">{profile.email}</p>
            </div>
          </div>
        </div>

        {/* Button */}
        <div className="flex justify-center mt-6 sm:mt-8">
          <button
            onClick={() => setShowPasswordModal(true)}
            className="bg-blue-600 text-white px-4 sm:px-5 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-all text-sm sm:text-base w-full sm:w-auto justify-center"
          >
            <Lock size={18} /> Change Password
          </button>
        </div>
      </div>
    </div>
  );

  // Enhanced Timetable Section with AdminInputForm and automatic generation
  const renderTimetable = () => (
    <div className="p-4 sm:p-6 bg-white rounded-lg shadow">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-4 sm:mb-6 gap-3">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Faculty Timetable</h2>
        {inputsGiven && (
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button
              onClick={() => setChartView(!chartView)}
              className="bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-md hover:bg-blue-700 text-sm sm:text-base"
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
        )}
      </div>

      {!inputsGiven ? (
        <AdminInputForm onGenerate={generateTimetable} />
      ) : chartView ? (
        <WeeklyChartView timetable={timetable} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2 mb-4 overflow-x-auto">
            {days.map((d) => (
              <button
                key={d}
                onClick={() => setActiveDay(d)}
                className={`px-2 sm:px-3 py-1 rounded text-sm sm:text-base whitespace-nowrap ${
                  activeDay === d ? "bg-blue-600 text-white" : "bg-gray-200"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {["SY", "TY", "BTech"].map((dept) => (
            <div key={dept} className="mb-4 sm:mb-6">
              <h2 className="text-lg sm:text-xl font-bold mb-2">
                {dept} Department ({activeDay})
              </h2>
              <div className="overflow-x-auto">
                <TimetableGrid
                  timetable={timetable
                    .map((entry, index) => ({ ...entry, originalIndex: index }))
                    .filter((t) => t.day === activeDay && t.department === dept)}
                  isEditable={isEditingTimetable && !chartView}
                  onEditEntry={handleEdit}
                />
              </div>
            </div>
          ))}
          {isEditingTimetable && !chartView && (
            <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-blue-900 mb-3">
                Timetable Editor
              </h3>
              {editingIndex === null ? (
                <p className="text-sm text-blue-800">
                  Select any slot above to start editing.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Day
                      </label>
                      <select
                        value={editData.day}
                        onChange={(e) =>
                          handleEditFieldChange("day", e.target.value)
                        }
                        className="w-full border rounded px-3 py-2"
                      >
                        <option value="">Select Day</option>
                        {days.map((day) => (
                          <option key={day} value={day}>
                            {day}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Department
                      </label>
                      <select
                        value={editData.department}
                        onChange={(e) =>
                          handleEditFieldChange("department", e.target.value)
                        }
                        className="w-full border rounded px-3 py-2"
                      >
                        <option value="">Select Department</option>
                        {["SY", "TY", "BTech"].map((deptOption) => (
                          <option key={deptOption} value={deptOption}>
                            {deptOption}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Time Slot
                      </label>
                      <select
                        value={editData.timeSlotId}
                        onChange={(e) =>
                          handleEditFieldChange("timeSlotId", e.target.value)
                        }
                        className="w-full border rounded px-3 py-2"
                      >
                        <option value="">Select Time Slot</option>
                        {timeSlots
                          .filter((slot) => !slot.isBreak)
                          .map((slot) => (
                            <option key={slot.id} value={slot.id}>
                              {slot.time}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Subject
                      </label>
                      <input
                        type="text"
                        value={editData.subject}
                        onChange={(e) =>
                          handleEditFieldChange("subject", e.target.value)
                        }
                        className="w-full border rounded px-3 py-2"
                        placeholder="Enter subject"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Faculty
                      </label>
                      <input
                        type="text"
                        value={editData.faculty}
                        onChange={(e) =>
                          handleEditFieldChange("faculty", e.target.value)
                        }
                        className="w-full border rounded px-3 py-2"
                        placeholder="Enter faculty name"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Classroom / Batch
                    </label>
                    <input
                      type="text"
                      value={editData.classroom}
                      onChange={(e) =>
                        handleEditFieldChange("classroom", e.target.value)
                      }
                      className="w-full border rounded px-3 py-2"
                      placeholder="Enter classroom or batch info"
                    />
                  </div>
                  {editStatus.error && (
                    <p className="text-sm text-red-600">{editStatus.error}</p>
                  )}
                  {editStatus.success && (
                    <p className="text-sm text-green-600">
                      {editStatus.success}
                    </p>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2 justify-end">
                    <button
                      onClick={handleCancel}
                      className="px-4 py-2 rounded bg-gray-300 text-gray-900 hover:bg-gray-400 text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={editStatus.loading}
                      className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 text-sm"
                    >
                      {editStatus.loading ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );

  // Content switcher
  const renderContent = () => {
    switch (activeSection) {
      case "profile":
        return renderProfile();
      case "attendance":
        return (
          <div className="p-4 sm:p-6">
            <FacultyAttendance />
          </div>
        );
      case "timetable":
        return renderTimetable();
      case "students":
        return <StudentManagement />;
      case "materials":
        return <Materials />;
      case "achievements":
        return (
          <div className="p-0 sm:p-2">
            <FacultyAchievements />
          </div>
        );
      case "blogging":
        return <Blogging role="faculty" />;
      case "notifications":
        return (
          <div className="p-4 sm:p-6">
            <TestManager />
          </div>
        );
      default:
        return (
          <div className="p-4 sm:p-6">
            <h2 className="text-2xl sm:text-3xl font-semibold mb-4 text-gray-900">
              Welcome, {currentUser?.email || "Faculty Member"} 👋
            </h2>
            <p className="text-sm sm:text-base text-gray-700">
              Use the sidebar to manage attendance, profile, and timetable.
            </p>
          </div>
        );
    }
  };

  const handleMenuClick = (sectionId) => {
    setActiveSection(sectionId);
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
          className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-blue-800 text-white p-5 flex flex-col justify-between transform transition-transform duration-300 ease-in-out ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-6 lg:mb-8">
              <h1 className="text-xl sm:text-2xl font-bold text-center flex-1">
                Faculty Portal
              </h1>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden text-white hover:text-gray-200"
              >
                <X size={24} />
              </button>
            </div>
            <ul>
              {menuItems.map((item) => (
                <li
                  key={item.id}
                  onClick={() => handleMenuClick(item.id)}
                  className={`flex items-center gap-2 p-2 mb-2 rounded cursor-pointer hover:bg-blue-600 transition-colors ${
                    activeSection === item.id ? "bg-blue-600" : ""
                  }`}
                >
                  {item.icon}
                  <span className="text-sm sm:text-base">{item.label}</span>
                </li>
              ))}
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
          <div className="lg:hidden bg-blue-800 text-white p-4 flex items-center justify-between sticky top-0 z-30">
            <button
              onClick={() => setSidebarOpen(true)}
              className="text-white hover:text-gray-200"
            >
              <Menu size={24} />
            </button>
            <h2 className="text-lg font-semibold">Faculty Portal</h2>
            <div className="w-6" /> {/* Spacer for centering */}
          </div>

          <div>{renderContent()}</div>
        </div>
      </div>

      {/* Password Change Modal */}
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
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-60 text-sm sm:text-base w-full sm:w-auto"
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

export default Dashboard;