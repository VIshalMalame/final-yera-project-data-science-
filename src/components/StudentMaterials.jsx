import React, { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabaseAdmin } from "../supabase";
import { Download, FileText, Search, Filter } from "lucide-react";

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

const API_BASE_URL = resolveApiBaseUrl();

const StudentMaterials = () => {
  const { user } = useAuth();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterDepartment, setFilterDepartment] = useState("");

  // Get auth token from localStorage
  const getAuthToken = () => {
    return localStorage.getItem("token");
  };

  // Fetch all materials on component mount
  useEffect(() => {
    if (user?.id) {
      fetchMaterials();
    }
  }, [user?.id]);

  const fetchMaterials = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      
      // Try backend API first if token exists
      if (token) {
        try {
          const response = await fetch(`${API_BASE_URL}/api/materials/all`, {
            method: "GET",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          });

          const result = await response.json();

          if (response.ok) {
            setMaterials(result.materials || []);
            return;
          }
          // If backend fails, fall through to direct Supabase
          console.log("Backend API failed, falling back to direct Supabase");
        } catch (apiError) {
          console.log("Backend API not available, using direct Supabase:", apiError.message);
        }
      }

      // Fallback to direct Supabase - fetch ALL materials
      const { data, error } = await supabaseAdmin
        .from("materials")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setMaterials(data || []);
    } catch (error) {
      console.error("Error fetching materials:", error);
      alert("Failed to load materials: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getFileIcon = (fileType) => {
    if (fileType?.includes("pdf")) return "📄";
    if (fileType?.includes("image")) return "🖼️";
    if (fileType?.includes("video")) return "🎥";
    if (fileType?.includes("word") || fileType?.includes("document")) return "📝";
    return "📎";
  };

  const getCardColor = (index) => {
    const colors = [
      "bg-purple-600",
      "bg-teal-600",
      "bg-red-600",
      "bg-blue-600",
      "bg-green-600",
      "bg-indigo-600",
    ];
    return colors[index % colors.length];
  };

  // Filter materials based on search and filters
  const filteredMaterials = materials.filter((material) => {
    const matchesSearch =
      material.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      material.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      material.subject?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesSubject = !filterSubject || material.subject === filterSubject;
    const matchesDepartment = !filterDepartment || material.department === filterDepartment;

    return matchesSearch && matchesSubject && matchesDepartment;
  });

  // Get unique subjects and departments for filters
  const uniqueSubjects = [...new Set(materials.map((m) => m.subject).filter(Boolean))].sort();
  const uniqueDepartments = [...new Set(materials.map((m) => m.department).filter(Boolean))].sort();

  return (
    <div className="p-4 sm:p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <div className="mb-4 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Study Materials</h1>
          <p className="text-sm sm:text-base text-gray-600">Access all course materials uploaded by faculty</p>
        </div>

        {/* Search and Filter Section */}
        <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 mb-4 sm:mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search materials..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>

            {/* Subject Filter */}
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent appearance-none bg-white"
              >
                <option value="">All Subjects</option>
                {uniqueSubjects.map((subject) => (
                  <option key={subject} value={subject}>
                    {subject}
                  </option>
                ))}
              </select>
            </div>

            {/* Department Filter */}
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <select
                value={filterDepartment}
                onChange={(e) => setFilterDepartment(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent appearance-none bg-white"
              >
                <option value="">All Departments</option>
                {uniqueDepartments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Results count */}
          <div className="mt-3 sm:mt-4 text-xs sm:text-sm text-gray-600">
            Showing {filteredMaterials.length} of {materials.length} materials
          </div>
        </div>

        {/* Materials Grid */}
        <div>
          {loading ? (
            <div className="text-center py-8 sm:py-12">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
              <p className="mt-4 text-sm sm:text-base text-gray-600">Loading materials...</p>
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="text-center py-8 sm:py-12 bg-white rounded-lg shadow p-4 sm:p-6">
              <FileText size={40} className="sm:w-12 sm:h-12 mx-auto text-gray-400 mb-4" />
              <p className="text-sm sm:text-base text-gray-600">
                {materials.length === 0
                  ? "No materials available yet."
                  : "No materials match your search criteria."}
              </p>
              <p className="text-xs sm:text-sm text-gray-500 mt-2">
                {materials.length === 0
                  ? "Materials will appear here once faculty upload them."
                  : "Try adjusting your search or filters."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {filteredMaterials.map((material, index) => (
                <div
                  key={material.id}
                  className="bg-white rounded-lg shadow-lg overflow-hidden hover:shadow-xl transition-shadow"
                >
                  {/* Card Header */}
                  <div
                    className={`${getCardColor(index)} text-white p-4 sm:p-6 relative`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <h4 className="text-base sm:text-lg font-bold mb-1 truncate">
                          {material.subject || "Material"}
                        </h4>
                        <p className="text-xs sm:text-sm opacity-90 truncate">
                          {material.department || "General"}
                        </p>
                      </div>
                      <div className="text-2xl sm:text-4xl flex-shrink-0 ml-2">
                        {getFileIcon(material.file_type)}
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 sm:p-6">
                    <h5 className="text-base sm:text-lg font-semibold mb-2 line-clamp-2 text-gray-900">
                      {material.title}
                    </h5>
                    {material.description && (
                      <p className="text-xs sm:text-sm text-gray-600 mb-3 line-clamp-2">
                        {material.description}
                      </p>
                    )}
                    <div className="flex items-center justify-between text-xs text-gray-500 mb-3 sm:mb-4">
                      <span className="truncate">
                        {material.file_size
                          ? `${(material.file_size / 1024 / 1024).toFixed(2)} MB`
                          : "Unknown size"}
                      </span>
                      <span className="ml-2 flex-shrink-0">
                        {material.created_at
                          ? new Date(material.created_at).toLocaleDateString()
                          : ""}
                      </span>
                    </div>
                    <a
                      href={material.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full bg-green-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-green-700 flex items-center justify-center gap-2 transition-all text-sm sm:text-base"
                    >
                      <Download size={16} />
                      <span>Download</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentMaterials;

