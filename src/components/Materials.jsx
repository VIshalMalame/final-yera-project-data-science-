import React, { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase, supabaseAdmin } from "../supabase";
import { Upload, FileText, Download, Trash2, Star } from "lucide-react";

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

const Materials = () => {
  const { user } = useAuth();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    subject: "",
    department: "",
    file: null,
  });

  // Get auth token from localStorage
  const getAuthToken = () => {
    return localStorage.getItem("token");
  };

  // Fetch materials on component mount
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
          const response = await fetch(`${API_BASE_URL}/api/materials`, {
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

      // Fallback to direct Supabase if no token or backend fails
      const { data, error } = await supabaseAdmin
        .from("materials")
        .select("*")
        .eq("faculty_id", user?.id)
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

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData({ ...formData, file });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.file) {
      alert("Please provide a material name and select a file");
      return;
    }

    setUploading(true);
    try {
      const token = getAuthToken();
      
      // Try backend API first if token exists
      if (token) {
        try {
          const uploadFormData = new FormData();
          uploadFormData.append("file", formData.file);
          uploadFormData.append("title", formData.title);
          uploadFormData.append("description", formData.description || "");
          uploadFormData.append("subject", formData.subject || "");
          uploadFormData.append("department", formData.department || "");
          uploadFormData.append("is_public", "false");

          const response = await fetch(`${API_BASE_URL}/api/materials`, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${token}`,
            },
            body: uploadFormData,
          });

          const result = await response.json();

          if (response.ok) {
            // Reset form
            setFormData({
              title: "",
              description: "",
              subject: "",
              department: "",
              file: null,
            });
            document.getElementById("file-input").value = "";

            // Refresh materials list
            await fetchMaterials();
            alert("Material uploaded successfully!");
            return;
          }
          
          // Backend failed - log error and throw it
          console.error("Backend API error:", result);
          console.error("Response status:", response.status);
          throw new Error(result.error || "Backend API failed");
        } catch (apiError) {
          console.log("Backend API not available, using direct Supabase:", apiError.message);
        }
      }

      // Fallback to direct Supabase if no token or backend fails
      // Upload file to Supabase Storage
      const fileExt = formData.file.name.split(".").pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `materials/${user?.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("materials")
        .upload(filePath, formData.file);

      if (uploadError) {
        console.error("Upload error:", uploadError);
        if (uploadError.message?.includes("Bucket not found") || uploadError.message?.includes("not found")) {
          const errorMsg = `Storage bucket 'materials' not found.\n\n` +
            `To fix this:\n` +
            `1. Go to https://supabase.com/dashboard\n` +
            `2. Select your project\n` +
            `3. Navigate to Storage > Buckets\n` +
            `4. Click "New bucket"\n` +
            `5. Name it: materials\n` +
            `6. Make it Public\n` +
            `7. Click "Create bucket"\n\n` +
            `Or run: node setup-storage-bucket.js`;
          throw new Error(errorMsg);
        }
        throw uploadError;
      }

      // Get public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from("materials").getPublicUrl(filePath);

      // Save material metadata to database
      // Using supabaseAdmin (service role) which should bypass RLS
      console.log("Attempting to insert material with supabaseAdmin...");
      console.log("User ID:", user?.id);
      console.log("File URL:", publicUrl);
      
      const insertData = {
        title: formData.title,
        description: formData.description || null,
        file_url: publicUrl,
        file_name: formData.file.name,
        file_type: formData.file.type || fileExt,
        file_size: formData.file.size,
        subject: formData.subject || null,
        department: formData.department || null,
        faculty_id: user?.id,
        is_public: false,
      };
      
      console.log("Insert data:", insertData);
      
      const { data, error: dbError } = await supabaseAdmin
        .from("materials")
        .insert(insertData)
        .select()
        .single();

      if (dbError) {
        console.error("Database insert error details:", dbError);
        console.error("Error code:", dbError.code);
        console.error("Error message:", dbError.message);
        console.error("Error details:", dbError.details);
        console.error("Error hint:", dbError.hint);
        
        // If RLS error persists, provide helpful message
        if (dbError.message?.includes("row-level security") || 
            dbError.message?.includes("RLS") ||
            dbError.code === "42501" || 
            dbError.code === "PGRST301") {
          const errorMsg = `RLS Policy Error: ${dbError.message}\n\n` +
            `Error Code: ${dbError.code}\n\n` +
            `Even though RLS is disabled, this error suggests:\n` +
            `1. Browser cache might be stale - try hard refresh (Ctrl+Shift+R)\n` +
            `2. The Supabase client might need to be recreated\n` +
            `3. Check if there are any triggers or functions blocking the insert\n\n` +
            `Try refreshing the page and uploading again.`;
          throw new Error(errorMsg);
        }
        throw dbError;
      }
      
      console.log("✅ Material inserted successfully:", data);

      // Reset form
      setFormData({
        title: "",
        description: "",
        subject: "",
        department: "",
        file: null,
      });
      document.getElementById("file-input").value = "";

      // Refresh materials list
      await fetchMaterials();
      alert("Material uploaded successfully!");
    } catch (error) {
      console.error("Error uploading material:", error);
      alert("Failed to upload material: " + error.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (materialId, filePath) => {
    if (!window.confirm("Are you sure you want to delete this material?")) {
      return;
    }

    try {
      const token = getAuthToken();
      
      // Try backend API first if token exists
      if (token) {
        try {
          const response = await fetch(`${API_BASE_URL}/api/materials/${materialId}`, {
            method: "DELETE",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          });

          const result = await response.json();

          if (response.ok) {
            await fetchMaterials();
            alert("Material deleted successfully!");
            return;
          }
          // If backend fails, fall through to direct Supabase
          console.log("Backend API failed, falling back to direct Supabase");
        } catch (apiError) {
          console.log("Backend API not available, using direct Supabase:", apiError.message);
        }
      }

      // Fallback to direct Supabase if no token or backend fails
      // Delete from storage
      if (filePath) {
        const pathParts = filePath.split("/materials/");
        if (pathParts.length > 1) {
          const storagePath = `materials/${pathParts[1]}`;
          await supabase.storage.from("materials").remove([storagePath]);
        }
      }

      // Delete from database
      const { error } = await supabaseAdmin
        .from("materials")
        .delete()
        .eq("id", materialId);

      if (error) throw error;

      await fetchMaterials();
      alert("Material deleted successfully!");
    } catch (error) {
      console.error("Error deleting material:", error);
      alert("Failed to delete material: " + error.message);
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

  return (
    <div className="p-4 sm:p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4 sm:mb-6">Materials Management</h2>

        {/* Upload Form */}
        <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 mb-4 sm:mb-8">
          <h3 className="text-lg sm:text-xl font-semibold mb-3 sm:mb-4 text-gray-800">Upload New Material</h3>
          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Material Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter material name"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Subject (Optional)
                </label>
                <input
                  type="text"
                  value={formData.subject}
                  onChange={(e) =>
                    setFormData({ ...formData, subject: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., Data Analytics, Java"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Department (Optional)
                </label>
                <select
                  value={formData.department}
                  onChange={(e) =>
                    setFormData({ ...formData, department: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Select Department</option>
                  <option value="SY">SY</option>
                  <option value="TY">TY</option>
                  <option value="BTech">BTech</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  File <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="file-input"
                    type="file"
                    onChange={handleFileChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                  {formData.file && (
                    <p className="mt-2 text-sm text-gray-600">
                      Selected: {formData.file.name} ({(formData.file.size / 1024 / 1024).toFixed(2)} MB)
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description (Optional)
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                rows="3"
                placeholder="Add a description for this material"
              />
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Upload size={18} />
              {uploading ? "Uploading..." : "Upload Material"}
            </button>
          </form>
        </div>

        {/* Materials Grid */}
        <div>
          <h3 className="text-xl sm:text-2xl font-semibold mb-3 sm:mb-4 text-gray-800">
            Your Materials ({materials.length})
          </h3>

          {loading ? (
            <div className="text-center py-8 sm:py-12">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-4 text-sm sm:text-base text-gray-600">Loading materials...</p>
            </div>
          ) : materials.length === 0 ? (
            <div className="text-center py-8 sm:py-12 bg-white rounded-lg shadow p-4 sm:p-6">
              <FileText size={40} className="sm:w-12 sm:h-12 mx-auto text-gray-400 mb-4" />
              <p className="text-sm sm:text-base text-gray-600">No materials uploaded yet.</p>
              <p className="text-xs sm:text-sm text-gray-500 mt-2">
                Upload your first material using the form above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {materials.map((material, index) => (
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
                  <div className="p-4 sm:p-6 bg-gray-900 text-white">
                    <h5 className="text-base sm:text-lg font-semibold mb-2 line-clamp-2">
                      {material.title}
                    </h5>
                    {material.description && (
                      <p className="text-xs sm:text-sm text-gray-400 mb-3 line-clamp-2">
                        {material.description}
                      </p>
                    )}
                    <div className="flex items-center justify-between text-xs sm:text-sm text-gray-400 mb-3 sm:mb-4">
                    
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <a
                        href={material.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2 transition-all text-sm sm:text-base"
                      >
                        <Download size={16} />
                        <span>Explore now</span>
                      </a>
                      <button
                        onClick={() => handleDelete(material.id, material.file_url)}
                        className="bg-red-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-red-700 transition-all text-sm sm:text-base"
                        title="Delete material"
                      >
                        <Trash2 size={16} className="sm:inline hidden" />
                        <span className="sm:hidden">Delete</span>
                      </button>
                    </div>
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

export default Materials;

