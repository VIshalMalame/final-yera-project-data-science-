import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Loader2,
  ClipboardList,
  Send,
  RefreshCw,
  Link2,
  Paperclip,
  Download,
  Trash2,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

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

const TestManager = () => {
  const API_BASE_URL = useMemo(() => resolveApiBaseUrl(), []);
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    link: "",
    file: null,
  });
  const [submitState, setSubmitState] = useState({
    loading: false,
    error: "",
    success: "",
  });
  const fileInputRef = useRef(null);
  const [deletingId, setDeletingId] = useState(null);

  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const getFallbackFacultyId = () => {
    if (user?.id) return user.id;
    if (typeof window === "undefined") return null;
    try {
      const stored = JSON.parse(localStorage.getItem("user") || "null");
      return stored?.id || null;
    } catch (error) {
      console.error("Failed to parse stored user:", error);
      return null;
    }
  };

  useEffect(() => {
    if (user?.id || token) {
      fetchNotifications();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, token]);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      if (token) {
        const response = await fetch(`${API_BASE_URL}/api/notifications`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Failed to load notifications");
        }
        setNotifications(result.notifications || []);
      } else {
        const facultyId = getFallbackFacultyId();
        if (!facultyId) {
          setNotifications([]);
          return;
        }
        const { supabaseAdmin } = await import("../supabase");
        const { data, error } = await supabaseAdmin
          .from("notifications")
          .select("*")
          .eq("faculty_id", facultyId)
          .order("created_at", { ascending: false });

        if (error) {
          throw new Error(error.message);
        }
        setNotifications(data || []);
      }
    } catch (error) {
      console.error("Fetch notifications error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    setFormData((prev) => ({
      ...prev,
      file: file || null,
    }));
  };

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      link: "",
      file: null,
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setSubmitState({ loading: false, error: "", success: "" });
  };

  const ensureBucketExistsClient = async (client) => {
    try {
      const { error } = await client.storage.createBucket("notifications", { public: true });
      if (error && !error.message?.includes("already exists")) {
        throw error;
      }
    } catch (bucketError) {
      if (!bucketError.message?.includes("already exists")) {
        throw bucketError;
      }
    }
  };

  const extractStoragePath = (url) => {
    if (!url) return null;
    const marker = "/storage/v1/object/public/notifications/";
    const idx = url.indexOf(marker);
    if (idx === -1) return null;
    return url.substring(idx + marker.length);
  };

  const uploadAttachmentFallback = async (file, facultyId) => {
    if (!file) return { url: null, meta: {} };
    const { supabaseAdmin } = await import("../supabase");
    const bucket = "notifications";
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${fileExt}`;
    const filePath = `${facultyId}/${fileName}`;

    const attemptUpload = async () =>
      supabaseAdmin.storage.from(bucket).upload(filePath, file, {
        upsert: false,
        contentType: file.type,
      });

    let { error: uploadError } = await attemptUpload();

    if (uploadError && uploadError.message?.toLowerCase().includes("bucket")) {
      await ensureBucketExistsClient(supabaseAdmin);
      ({ error: uploadError } = await attemptUpload());
    }

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const {
      data: { publicUrl },
    } = supabaseAdmin.storage.from(bucket).getPublicUrl(filePath);

    return {
      url: publicUrl,
      meta: {
        name: file.name,
        type: file.type,
        size: file.size,
      },
    };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formData.title.trim()) {
      setSubmitState({ loading: false, error: "Please enter a notification title.", success: "" });
      return;
    }

    setSubmitState({ loading: true, error: "", success: "" });

    try {
      if (token) {
        const payload = new FormData();
        payload.append("title", formData.title.trim());
        if (formData.description.trim()) payload.append("description", formData.description.trim());
        if (formData.link.trim()) payload.append("link", formData.link.trim());
        if (formData.file) payload.append("file", formData.file);

        const response = await fetch(`${API_BASE_URL}/api/notifications`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: payload,
        });

        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Failed to create notification");
        }
      } else {
        const facultyId = getFallbackFacultyId();
        if (!facultyId) {
          throw new Error("You are not authenticated. Please login again.");
        }
        const { supabaseAdmin } = await import("../supabase");
        let attachmentPayload = { url: null, meta: {} };
        if (formData.file) {
          attachmentPayload = await uploadAttachmentFallback(formData.file, facultyId);
        }

        const extendedRecord = {
          title: formData.title.trim(),
          message: formData.description?.trim() || "",
          type: "info",
          target_audience: "students",
          faculty_id: facultyId,
          link_url: formData.link?.trim() || null,
          attachment_url: attachmentPayload.url,
          attachment_name: attachmentPayload.meta.name || null,
          attachment_type: attachmentPayload.meta.type || null,
          attachment_size: attachmentPayload.meta.size || null,
        };

        const { error } = await supabaseAdmin.from("notifications").insert([extendedRecord]);

        if (error) {
          const isMissingColumn =
            error.message?.includes("column") && error.message?.includes("notifications");

          if (!isMissingColumn) {
            throw new Error(error.message);
          }

          console.warn(
            "Notifications table missing link/attachment columns. Falling back to legacy insert."
          );

          const fallbackMessageParts = [
            formData.description?.trim() || "",
            formData.link?.trim() ? `Link: ${formData.link.trim()}` : "",
            attachmentPayload.url ? `Attachment: ${attachmentPayload.url}` : "",
          ].filter(Boolean);

          const legacyRecord = {
            title: formData.title.trim(),
            message: fallbackMessageParts.join("\n\n") || "Notification shared",
            type: "info",
            target_audience: "students",
            faculty_id: facultyId,
          };

          const { error: legacyError } = await supabaseAdmin.from("notifications").insert([legacyRecord]);
          if (legacyError) {
            throw new Error(legacyError.message);
          }
        }
      }
      setSubmitState({ loading: false, error: "", success: "Notification shared successfully." });
      resetForm();
      setFormOpen(false);
      fetchNotifications();
    } catch (error) {
      console.error("Create notification error:", error);
      setSubmitState({ loading: false, error: error.message, success: "" });
    }
  };

  const handleDeleteNotification = async (notificationId) => {
    if (!window.confirm("Delete this notification? This cannot be undone.")) {
      return;
    }

    setDeletingId(notificationId);
    try {
      if (token) {
        const response = await fetch(`${API_BASE_URL}/api/notifications/${notificationId}`, {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Failed to delete notification");
        }
      } else {
        const facultyId = getFallbackFacultyId();
        if (!facultyId) {
          throw new Error("You are not authenticated. Please login again.");
        }
        const { supabaseAdmin } = await import("../supabase");
        const { data: notification, error } = await supabaseAdmin
          .from("notifications")
          .select("*")
          .eq("id", notificationId)
          .maybeSingle();

        if (error || !notification) {
          throw new Error(error?.message || "Notification not found");
        }

        if (notification.faculty_id !== facultyId) {
          throw new Error("You can only delete your own notifications.");
        }

        if (notification.attachment_url) {
          const storagePath = extractStoragePath(notification.attachment_url);
          if (storagePath) {
            await ensureBucketExistsClient(supabaseAdmin);
            await supabaseAdmin.storage.from("notifications").remove([storagePath]);
          }
        }

        const { error: deleteError } = await supabaseAdmin
          .from("notifications")
          .delete()
          .eq("id", notificationId);

        if (deleteError) {
          throw new Error(deleteError.message);
        }
      }

      setNotifications((prev) => prev.filter((item) => item.id !== notificationId));
    } catch (error) {
      console.error("Delete notification error:", error);
      alert(error.message || "Failed to delete notification");
    } finally {
      setDeletingId(null);
    }
  };

  const formatDateTime = (value) => {
    if (!value) return "Not available";
    return new Date(value).toLocaleString();
  };

  const isPdfAttachment = (item) => {
    const type = item.attachment_type?.toLowerCase() || "";
    const name = item.attachment_name?.toLowerCase() || "";
    return type.includes("pdf") || name.endsWith(".pdf") || item.attachment_url?.toLowerCase().includes(".pdf");
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl shadow-lg p-4 sm:p-6 text-white">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <ClipboardList size={20} /> Share Notification
            </h2>
            <p className="text-sm text-blue-100">
              Quickly notify students with a short message, link, or supporting document.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => fetchNotifications()}
              className="px-3 py-2 rounded-md bg-white/10 text-white flex items-center gap-2 hover:bg-white/20 text-sm border border-white/20"
            >
              <RefreshCw size={16} /> Refresh
            </button>
            <button
              onClick={() => setFormOpen((prev) => !prev)}
              className="px-4 py-2 rounded-md bg-white text-blue-700 flex items-center gap-2 hover:bg-blue-50 text-sm shadow"
            >
              <Plus size={16} /> {formOpen ? "Close Form" : "New Notification"}
            </button>
          </div>
        </div>

        {formOpen && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4 bg-white rounded-xl shadow p-4 sm:p-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notification Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => handleFieldChange("title", e.target.value)}
                className="w-full border rounded-md px-3 py-2 bg-white text-gray-900 placeholder:text-gray-400"
                placeholder="e.g., Internal viva schedule"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Short Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => handleFieldChange("description", e.target.value)}
                className="w-full border rounded-md px-3 py-2 bg-white text-gray-900 placeholder:text-gray-400"
                rows={3}
                placeholder="Add any important details students should know."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Link2 size={14} /> External Link (optional)
              </label>
              <input
                type="url"
                value={formData.link}
                onChange={(e) => handleFieldChange("link", e.target.value)}
                className="w-full border rounded-md px-3 py-2 bg-white text-gray-900 placeholder:text-gray-400"
                placeholder="https://drive.google.com/..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Paperclip size={14} /> Attachment (optional)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                className="w-full border rounded-md px-3 py-2 bg-white text-gray-900"
              />
              {formData.file && (
                <p className="text-xs text-gray-500 mt-1">{formData.file.name} ({Math.round(formData.file.size / 1024)} KB)</p>
              )}
            </div>

            {submitState.error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
                {submitState.error}
              </p>
            )}
            {submitState.success && (
              <p className="text-sm text-green-600 bg-green-50 border border-green-100 rounded-md px-3 py-2">
                {submitState.success}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-end pt-1">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 rounded-md border border-gray-300 text-gray-600 hover:bg-gray-100 text-sm"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={submitState.loading}
                className="px-4 py-2 rounded-md bg-blue-600 text-white flex items-center justify-center gap-2 hover:bg-blue-700 disabled:opacity-50 text-sm"
              >
                {submitState.loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Sharing...
                  </>
                ) : (
                  <>
                    <Send size={16} /> Share Notification
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="bg-white rounded-xl shadow p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            Recent Notifications
          </h3>
          {loading && (
            <div className="text-sm text-gray-500 flex items-center gap-2">
              <Loader2 size={16} className="animate-spin" /> Loading...
            </div>
          )}
        </div>

        {!loading && notifications.length === 0 && (
          <div className="border border-dashed border-gray-300 rounded-xl p-6 text-center text-gray-500 bg-gray-50">
            No notifications yet. Share your first update to students.
          </div>
        )}

        <div className="space-y-4">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className="border rounded-xl p-4 space-y-3 bg-gradient-to-br from-slate-50 to-white shadow-sm"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                <div>
                  <h4 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                    {notification.attachment_url && <FileText size={16} className="text-blue-600" />}
                    {notification.title}
                  </h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Shared on {formatDateTime(notification.created_at)}
                  </p>
                </div>
                {(user?.id || getFallbackFacultyId()) === notification.faculty_id && (
                  <button
                    onClick={() => handleDeleteNotification(notification.id)}
                    disabled={deletingId === notification.id}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 px-2 py-1 rounded-md border border-red-100 bg-red-50"
                  >
                    <Trash2 size={16} />
                    {deletingId === notification.id ? "Deleting..." : "Delete"}
                  </button>
                )}
              </div>
              {notification.message && (
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {notification.message}
                </p>
              )}
              {notification.attachment_url && isPdfAttachment(notification) && (
                <div className="border rounded-md overflow-hidden">
                  <iframe
                    title={`preview-${notification.id}`}
                    src={`${notification.attachment_url}#toolbar=0`}
                    className="w-full h-64"
                  />
                </div>
              )}
              {notification.attachment_url && !isPdfAttachment(notification) && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Paperclip size={14} />
                  <span>{notification.attachment_name || "Attachment"}</span>
                </div>
              )}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
                <div className="flex flex-wrap gap-2">
                  {notification.link_url && (
                    <button
                      onClick={() => window.open(notification.link_url, "_blank")}
                      className="px-3 py-2 rounded-md bg-blue-600 text-white flex items-center gap-2 hover:bg-blue-700 text-sm"
                    >
                      <Link2 size={14} /> Open Link
                    </button>
                  )}
                  {notification.attachment_url && (
                    <a
                      href={notification.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 flex items-center gap-2 text-sm"
                    >
                      <Download size={14} /> {notification.attachment_name || "Download"}
                    </a>
                  )}
                </div>
                <p className="text-xs text-gray-500">
                  Audience: {notification.target_audience?.charAt(0).toUpperCase() + notification.target_audience?.slice(1)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TestManager;


