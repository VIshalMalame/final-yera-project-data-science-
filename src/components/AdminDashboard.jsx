import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Users, User, BookOpen, Calendar, Trash2, LogOut, Menu, X, BarChart3, Edit2, FileText, Trophy } from 'lucide-react';
import { days } from '../constants/schedule';
import Blogging from './Blogging';
import FacultyAchievements from './FacultyAchievements';

const resolveApiBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  // In dev, connect directly to backend to avoid proxy issues
  if (import.meta.env.DEV) {
    return 'http://localhost:3000';
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return '';
};

const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [stats, setStats] = useState({ students: 0, faculty: 0, materials: 0, timetableEntries: 0 });
  const [students, setStudents] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({});

  const API_BASE_URL = useMemo(() => resolveApiBaseUrl(), []);

  const getAuthToken = () => localStorage.getItem('token');

  // Debug: Log API base URL on mount
  useEffect(() => {
    console.log('Admin Dashboard - API Base URL:', API_BASE_URL);
    console.log('Admin Dashboard - Token exists:', !!getAuthToken());
  }, [API_BASE_URL]);

  useEffect(() => {
    // Clear errors when switching sections
    setError('');
    setSuccess('');
    
    if (activeSection === 'overview') fetchStats();
    else if (activeSection === 'students') fetchStudents();
    else if (activeSection === 'faculty') fetchFaculty();
    else if (activeSection === 'materials') fetchMaterials();
    else if (activeSection === 'timetable') fetchTimetable();
  }, [activeSection]);

  const fetchStats = async () => {
    try {
      const token = getAuthToken();
      if (!token) {
        console.error('No authentication token found');
        return;
      }
      
      const response = await fetch(`${API_BASE_URL}/api/admin/stats`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      
      const result = await response.json();
      
      if (response.ok && result.success) {
        setStats(result.stats);
      } else {
        console.error('Failed to fetch stats:', result);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchStudents = async () => {
    setLoading(true);
    setError('');
    try {
      const token = getAuthToken();
      if (!token) {
        setError('No authentication token found. Please log in again.');
        setLoading(false);
        return;
      }
      
      const response = await fetch(`${API_BASE_URL}/api/admin/students`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      
      const result = await response.json();
      
      if (response.ok && result.success) {
        setStudents(result.students || []);
        setError('');
      } else {
        const errorMsg = result.error || `Failed to fetch students (${response.status})`;
        setError(errorMsg);
        console.error('Failed to fetch students:', result);
      }
    } catch (error) {
      console.error('Error fetching students:', error);
      setError(`Network error: ${error.message}. Make sure the backend server is running on ${API_BASE_URL}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchFaculty = async () => {
    setLoading(true);
    setError('');
    try {
      const token = getAuthToken();
      if (!token) {
        setError('No authentication token found. Please log in again.');
        setLoading(false);
        return;
      }
      
      const response = await fetch(`${API_BASE_URL}/api/admin/faculty`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      
      const result = await response.json();
      
      if (response.ok && result.success) {
        setFaculty(result.faculty || []);
        setError('');
      } else {
        const errorMsg = result.error || `Failed to fetch faculty (${response.status})`;
        setError(errorMsg);
        console.error('Failed to fetch faculty:', result);
      }
    } catch (error) {
      console.error('Error fetching faculty:', error);
      setError(`Network error: ${error.message}. Make sure the backend server is running on ${API_BASE_URL}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchMaterials = async () => {
    setLoading(true);
    setError('');
    try {
      const token = getAuthToken();
      if (!token) {
        setError('No authentication token found. Please log in again.');
        setLoading(false);
        return;
      }
      
      const response = await fetch(`${API_BASE_URL}/api/admin/materials`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      
      const result = await response.json();
      
      if (response.ok && result.success) {
        setMaterials(result.materials || []);
        setError('');
      } else {
        const errorMsg = result.error || `Failed to fetch materials (${response.status})`;
        setError(errorMsg);
        console.error('Failed to fetch materials:', result);
      }
    } catch (error) {
      console.error('Error fetching materials:', error);
      setError(`Network error: ${error.message}. Make sure the backend server is running on ${API_BASE_URL}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchTimetable = async () => {
    setLoading(true);
    setError('');
    try {
      const token = getAuthToken();
      if (!token) {
        setError('No authentication token found. Please log in again.');
        setLoading(false);
        return;
      }
      
      const response = await fetch(`${API_BASE_URL}/api/admin/timetable`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      
      const result = await response.json();
      
      if (response.ok && result.success) {
        setTimetable(result.timetable || []);
        setError('');
      } else {
        const errorMsg = result.error || `Failed to fetch timetable (${response.status})`;
        setError(errorMsg);
        console.error('Failed to fetch timetable:', result);
      }
    } catch (error) {
      console.error('Error fetching timetable:', error);
      setError(`Network error: ${error.message}. Make sure the backend server is running on ${API_BASE_URL}`);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (type, item) => {
    setEditingItem({ type, item });
    setEditForm(item);
  };

  const handleEditSubmit = async () => {
    if (!editingItem) return;
    const { type, item } = editingItem;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      if (type === 'timetable') {
        const proposedDay = String(editForm.day ?? '').trim();
        if (proposedDay) {
          const isValidDay = days.some((d) => d.toLowerCase() === proposedDay.toLowerCase());
          if (!isValidDay) {
            setError(`Invalid day "${proposedDay}". Please choose one of: ${days.join(', ')}`);
            return;
          }
        }
      }

      const token = getAuthToken();
      const body = type === 'students' ? {
        name: editForm.name,
        email: editForm.email,
        branch: editForm.branch,
        roll_number: editForm.roll_number,
        phone: editForm.phone,
        ...(editForm.password && { password: editForm.password })
      } : type === 'faculty' ? {
        name: editForm.name,
        email: editForm.email,
        department: editForm.department || editForm.dep,
        post: editForm.post,
        phone: editForm.phone,
        employee_id: editForm.employee_id,
        ...(editForm.password && { password: editForm.password })
      } : type === 'materials' ? {
        title: editForm.title,
        subject: editForm.subject,
        department: editForm.department,
        description: editForm.description,
        is_public: editForm.is_public
      } : {
        day: editForm.day,
        department: editForm.department,
        timeSlotId: editForm.time_slot_id || editForm.timeSlotId,
        subject: editForm.subject,
        classroom: editForm.classroom,
        faculty: editForm.faculty_name || editForm.faculty
      };

      // Use main API for students/materials; admin routes for faculty and timetable (consistent with fetch/delete)
      const updateUrl = type === 'students'
        ? `${API_BASE_URL}/api/students/${item.id}`
        : type === 'faculty'
        ? `${API_BASE_URL}/api/admin/faculty/${item.id}`
        : type === 'materials'
        ? `${API_BASE_URL}/api/materials/${item.id}`
        : `${API_BASE_URL}/api/admin/timetable/${item.id}`;

      const response = await fetch(updateUrl, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const result = await response.json().catch(() => ({}));
      if (response.ok && (result.success || result.student || result.faculty || result.material || result.timetable)) {
        setSuccess(`${type === 'students' ? 'Student' : type === 'faculty' ? 'Faculty' : type === 'materials' ? 'Material' : 'Timetable entry'} updated successfully`);
        setEditingItem(null);
        if (activeSection === 'students') fetchStudents();
        else if (activeSection === 'faculty') fetchFaculty();
        else if (activeSection === 'materials') fetchMaterials();
        else if (activeSection === 'timetable') fetchTimetable();
        fetchStats();
      } else {
        const errMsg = result.error || `Failed to update ${type}`;
        setError(result.hint ? `${errMsg}\n${result.hint}` : errMsg);
      }
    } catch (error) {
      setError(`Failed to update: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (type, id) => {
    if (!window.confirm(`Are you sure you want to delete this ${type}?`)) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const token = getAuthToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/${type}/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          setSuccess(`${type.charAt(0).toUpperCase() + type.slice(1)} deleted successfully`);
          if (activeSection === 'students') fetchStudents();
          else if (activeSection === 'faculty') fetchFaculty();
          else if (activeSection === 'materials') fetchMaterials();
          else if (activeSection === 'timetable') fetchTimetable();
          fetchStats();
        }
      } else {
        const result = await response.json();
        setError(result.error || `Failed to delete ${type}`);
      }
    } catch (error) {
      console.error(`Error deleting ${type}:`, error);
      setError(`Failed to delete ${type}`);
    } finally {
      setLoading(false);
    }
  };

  const menuItems = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 size={18} /> },
    { id: 'students', label: 'Students', icon: <Users size={18} /> },
    { id: 'faculty', label: 'Faculty', icon: <User size={18} /> },
    { id: 'materials', label: 'Materials', icon: <BookOpen size={18} /> },
    { id: 'timetable', label: 'Timetable', icon: <Calendar size={18} /> },
    { id: 'achievements', label: 'Achievements', icon: <Trophy size={18} /> },
    { id: 'blogging', label: 'Blogging', icon: <FileText size={18} /> }
  ];

  const renderOverview = () => (
    <div className="p-6">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Admin Overview</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Students</p>
              <p className="text-3xl font-bold text-blue-600">{stats.students}</p>
            </div>
            <Users className="text-blue-600" size={32} />
          </div>
        </div>
        <div className="bg-green-50 p-6 rounded-lg border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Faculty</p>
              <p className="text-3xl font-bold text-green-600">{stats.faculty}</p>
            </div>
            <User className="text-green-600" size={32} />
          </div>
        </div>
        <div className="bg-purple-50 p-6 rounded-lg border border-purple-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Materials</p>
              <p className="text-3xl font-bold text-purple-600">{stats.materials}</p>
            </div>
            <BookOpen className="text-purple-600" size={32} />
          </div>
        </div>
        <div className="bg-orange-50 p-6 rounded-lg border border-orange-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Timetable Entries</p>
              <p className="text-3xl font-bold text-orange-600">{stats.timetableEntries}</p>
            </div>
            <Calendar className="text-orange-600" size={32} />
          </div>
        </div>
      </div>
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button onClick={() => setActiveSection('students')} className="p-4 border-2 border-blue-200 rounded-lg hover:bg-blue-50 text-left">
            <Users className="inline-block mr-2 text-blue-600" size={20} />
            <span className="font-medium">Manage Students</span>
          </button>
          <button onClick={() => setActiveSection('faculty')} className="p-4 border-2 border-green-200 rounded-lg hover:bg-green-50 text-left">
            <User className="inline-block mr-2 text-green-600" size={20} />
            <span className="font-medium">Manage Faculty</span>
          </button>
          <button onClick={() => setActiveSection('materials')} className="p-4 border-2 border-purple-200 rounded-lg hover:bg-purple-50 text-left">
            <BookOpen className="inline-block mr-2 text-purple-600" size={20} />
            <span className="font-medium">Manage Materials</span>
          </button>
          <button onClick={() => setActiveSection('timetable')} className="p-4 border-2 border-orange-200 rounded-lg hover:bg-orange-50 text-left">
            <Calendar className="inline-block mr-2 text-orange-600" size={20} />
            <span className="font-medium">Manage Timetable</span>
          </button>
        </div>
      </div>
    </div>
  );

  const renderTable = (data, columns, type) => {
    if (loading) return <p className="text-center py-8">Loading...</p>;
    if (data.length === 0) return <p className="text-center py-8 text-gray-500">No data found</p>;
    return (
      <div className="overflow-x-auto">
        <table className="min-w-full bg-white border border-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  {col.label}
                </th>
              ))}
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {data.map((item) => (
              <tr key={item.id}>
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3 text-sm">{col.render ? col.render(item) : item[col.key] || 'N/A'}</td>
                ))}
                <td className="px-4 py-3 text-sm flex gap-2">
                  <button onClick={() => handleEdit(type, item)} className="text-blue-600 hover:text-blue-800" title="Edit">
                    <Edit2 size={18} />
                  </button>
                  <button onClick={() => handleDelete(type, item.id)} className="text-red-600 hover:text-red-800" title="Delete">
                    <Trash2 size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderStudents = () => (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Students Management</h2>
        <button onClick={fetchStudents} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">Refresh</button>
      </div>
      {renderTable(students, [
        { key: 'name', label: 'Name' },
        { key: 'email', label: 'Email' },
        { key: 'branch', label: 'Branch' },
        { key: 'roll_number', label: 'Roll Number' }
      ], 'students')}
    </div>
  );

  const renderFaculty = () => (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Faculty Management</h2>
        <button onClick={fetchFaculty} className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700">Refresh</button>
      </div>
      {renderTable(faculty, [
        { key: 'name', label: 'Name' },
        { key: 'email', label: 'Email' },
        { key: 'department', label: 'Department', render: (item) => item.department || item.dep || 'N/A' },
        { key: 'post', label: 'Post' }
      ], 'faculty')}
    </div>
  );

  const renderMaterials = () => (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Materials Management</h2>
        <button onClick={fetchMaterials} className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700">Refresh</button>
      </div>
      {renderTable(materials, [
        { key: 'title', label: 'Title' },
        { key: 'subject', label: 'Subject' },
        { key: 'department', label: 'Department' },
        { key: 'created_at', label: 'Created', render: (item) => item.created_at ? new Date(item.created_at).toLocaleDateString() : 'N/A' }
      ], 'materials')}
    </div>
  );

  const renderTimetable = () => (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Timetable Management</h2>
        <button onClick={fetchTimetable} className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700">Refresh</button>
      </div>
      {renderTable(timetable, [
        { key: 'day', label: 'Day' },
        { key: 'department', label: 'Department' },
        { key: 'subject', label: 'Subject' },
        { key: 'classroom', label: 'Classroom' },
        { key: 'faculty_name', label: 'Faculty', render: (item) => item.faculty_name || item.faculty || 'N/A' }
      ], 'timetable')}
    </div>
  );

  const renderContent = () => {
    switch (activeSection) {
      case 'overview': return renderOverview();
      case 'students': return renderStudents();
      case 'faculty': return renderFaculty();
      case 'materials': return renderMaterials();
      case 'timetable': return renderTimetable();
      case 'achievements': return (
        <div className="p-0 sm:p-2">
          <FacultyAchievements />
        </div>
      );
      case 'blogging': return <Blogging role="admin" />;
      default: return renderOverview();
    }
  };

  // Check if token exists on mount - admin requires token
  useEffect(() => {
    const token = getAuthToken();
    if (!token && user?.role === 'admin') {
      const errorMsg = `No authentication token found. Admin access requires the backend server to be running.

Please:
1. Make sure the backend server is running on ${API_BASE_URL}
2. Log out and log in again
3. Select "Admin" as user type when logging in

The backend server must be running for admin functionality to work.`;
      setError(errorMsg);
      
      // Auto-redirect to login after 5 seconds if no token
      const timer = setTimeout(() => {
        logout();
        navigate('/login');
      }, 10000); // 10 seconds
      
      return () => clearTimeout(timer);
    }
  }, [user, API_BASE_URL, logout, navigate]);

  return (
    <div className="min-h-screen bg-gray-100 flex relative">
      {sidebarOpen && <div className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}
      <div className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-red-800 text-white p-5 flex flex-col justify-between transform transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div>
          <div className="flex items-center justify-between mb-6 lg:mb-8">
            <h1 className="text-xl sm:text-2xl font-bold text-center flex-1">Admin Portal</h1>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-white hover:text-gray-200"><X size={24} /></button>
          </div>
          <ul>
            {menuItems.map((item) => (
              <li key={item.id} onClick={() => { setActiveSection(item.id); setSidebarOpen(false); }} className={`flex items-center gap-2 p-2 mb-2 rounded cursor-pointer hover:bg-red-600 transition-colors ${activeSection === item.id ? 'bg-red-600' : ''}`}>
                {item.icon}
                <span className="text-sm sm:text-base">{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="mb-4 p-3 bg-red-700 rounded">
            <p className="text-sm font-medium">{user?.name}</p>
            <p className="text-xs text-red-200">{user?.email}</p>
          </div>
          <button onClick={logout} className="w-full flex items-center gap-2 p-2 bg-red-500 hover:bg-red-600 text-white rounded text-sm justify-center transition-colors">
            <LogOut size={18} /> <span>Logout</span>
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto bg-gray-50 w-full lg:w-auto">
        <div className="lg:hidden bg-red-800 text-white p-4 flex items-center justify-between sticky top-0 z-30">
          <button onClick={() => setSidebarOpen(true)} className="text-white hover:text-gray-200"><Menu size={24} /></button>
          <h2 className="text-lg font-semibold">Admin Portal</h2>
          <div className="w-6" />
        </div>
        {error && (
          <div className="m-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            <div className="font-semibold mb-2">⚠️ Error:</div>
            <div className="whitespace-pre-line">{error}</div>
            {(error.includes('No authentication token') || error.includes('Network error')) && (
              <div className="mt-3 p-3 bg-red-100 rounded text-sm">
                <p className="font-semibold mb-2">Quick Fix:</p>
                <ol className="list-decimal list-inside space-y-1 ml-2">
                  <li>Start the backend server: <code className="bg-red-200 px-1 rounded">npm run server</code> or <code className="bg-red-200 px-1 rounded">node server.js</code></li>
                  <li>Make sure it's running on <code className="bg-red-200 px-1 rounded">{API_BASE_URL}</code></li>
                  <li>Click "Logout" below and log in again</li>
                  <li>Select "Admin" as user type when logging in</li>
                </ol>
                <button
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                  className="mt-3 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
                >
                  Logout and Login Again
                </button>
              </div>
            )}
          </div>
        )}
        {success && <div className="m-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">{success}</div>}
        <div>{renderContent()}</div>
      </div>

      {/* Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h3 className="text-xl font-bold mb-4">
                Edit {editingItem.type === 'students' ? 'Student' : editingItem.type === 'faculty' ? 'Faculty' : editingItem.type === 'materials' ? 'Material' : 'Timetable Entry'}
              </h3>
              
              <div className="space-y-3">
                {editingItem.type === 'students' && (
                  <>
                    <div><label className="block text-sm font-medium mb-1">Name</label><input type="text" value={editForm.name || ''} onChange={(e) => setEditForm({...editForm, name: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Email</label><input type="email" value={editForm.email || ''} onChange={(e) => setEditForm({...editForm, email: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Branch</label><input type="text" value={editForm.branch || ''} onChange={(e) => setEditForm({...editForm, branch: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Roll Number</label><input type="text" value={editForm.roll_number || ''} onChange={(e) => setEditForm({...editForm, roll_number: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Phone</label><input type="text" value={editForm.phone || ''} onChange={(e) => setEditForm({...editForm, phone: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">New Password (leave blank to keep)</label><input type="password" placeholder="Optional" onChange={(e) => setEditForm({...editForm, password: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                  </>
                )}
                {editingItem.type === 'faculty' && (
                  <>
                    <div><label className="block text-sm font-medium mb-1">Name</label><input type="text" value={editForm.name || ''} onChange={(e) => setEditForm({...editForm, name: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Email</label><input type="email" value={editForm.email || ''} onChange={(e) => setEditForm({...editForm, email: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Department</label><input type="text" value={editForm.department || editForm.dep || ''} onChange={(e) => setEditForm({...editForm, department: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Post</label><input type="text" value={editForm.post || ''} onChange={(e) => setEditForm({...editForm, post: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Phone</label><input type="text" value={editForm.phone || ''} onChange={(e) => setEditForm({...editForm, phone: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Employee ID</label><input type="text" value={editForm.employee_id || ''} onChange={(e) => setEditForm({...editForm, employee_id: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">New Password (leave blank to keep)</label><input type="password" placeholder="Optional" onChange={(e) => setEditForm({...editForm, password: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                  </>
                )}
                {editingItem.type === 'materials' && (
                  <>
                    <div><label className="block text-sm font-medium mb-1">Title</label><input type="text" value={editForm.title || ''} onChange={(e) => setEditForm({...editForm, title: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Subject</label><input type="text" value={editForm.subject || ''} onChange={(e) => setEditForm({...editForm, subject: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Department</label><input type="text" value={editForm.department || ''} onChange={(e) => setEditForm({...editForm, department: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Description</label><textarea value={editForm.description || ''} onChange={(e) => setEditForm({...editForm, description: e.target.value})} className="w-full border rounded px-3 py-2" rows={2} /></div>
                    <div><label className="flex items-center gap-2"><input type="checkbox" checked={editForm.is_public || false} onChange={(e) => setEditForm({...editForm, is_public: e.target.checked})} /> Public</label></div>
                  </>
                )}
                {editingItem.type === 'timetable' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium mb-1">Day</label>
                      <select
                        value={editForm.day || ''}
                        onChange={(e) => setEditForm({ ...editForm, day: e.target.value })}
                        className="w-full border rounded px-3 py-2 bg-white"
                      >
                        <option value="" disabled>Select day</option>
                        {days.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                    <div><label className="block text-sm font-medium mb-1">Department</label><input type="text" value={editForm.department || ''} onChange={(e) => setEditForm({...editForm, department: e.target.value})} placeholder="e.g. SY, TY, BTech" className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Subject</label><input type="text" value={editForm.subject || ''} onChange={(e) => setEditForm({...editForm, subject: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Classroom</label><input type="text" value={editForm.classroom || ''} onChange={(e) => setEditForm({...editForm, classroom: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Time Slot ID</label><input type="number" value={editForm.time_slot_id ?? editForm.timeSlotId ?? ''} onChange={(e) => setEditForm({...editForm, time_slot_id: parseInt(e.target.value) || null})} className="w-full border rounded px-3 py-2" /></div>
                    <div><label className="block text-sm font-medium mb-1">Faculty Name</label><input type="text" value={editForm.faculty_name || editForm.faculty || ''} onChange={(e) => setEditForm({...editForm, faculty_name: e.target.value, faculty: e.target.value})} className="w-full border rounded px-3 py-2" /></div>
                  </>
                )}
              </div>

              <div className="flex gap-2 mt-6">
                <button onClick={() => setEditingItem(null)} className="flex-1 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50">Cancel</button>
                <button onClick={handleEditSubmit} disabled={loading} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50">Save Changes</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
