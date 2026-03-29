import React, { useEffect, useMemo, useState } from "react";
import { Bell, Loader2, ExternalLink, Paperclip, FileText, Download } from "lucide-react";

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

const StudentTests = () => {
  const API_BASE_URL = useMemo(() => resolveApiBaseUrl(), []);
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        const { supabaseAdmin } = await import("../supabase");
        const { data, error } = await supabaseAdmin
          .from("notifications")
          .select("*")
          .eq("target_audience", "students")
          .order("created_at", { ascending: false });

        if (error) {
          throw new Error(error.message);
        }

        setNotifications(data || []);
      }
    } catch (error) {
      console.error("Student notifications fetch error:", error);
    } finally {
      setLoading(false);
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
      <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-xl shadow-lg p-4 sm:p-6 text-white">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Bell size={18} />
            <h2 className="text-xl font-semibold">Latest Notifications</h2>
          </div>
          <p className="text-sm text-emerald-100">
            Faculty announcements, links, and supporting documents will appear here.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              Shared with Students
            </h3>
            <p className="text-xs text-gray-500">
              You’ll see the most recent updates from your faculty here.
            </p>
          </div>
          {loading && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700 border border-emerald-100">
              <Loader2 size={14} className="animate-spin" /> Loading...
            </span>
          )}
        </div>

        {!loading && notifications.length === 0 && (
          <div className="border border-dashed border-gray-300 rounded-xl p-6 text-center text-gray-500 bg-gray-50">
            No notifications yet. Check back soon!
          </div>
        )}

        <div className="space-y-5">
          {notifications.map((item) => {
            const sizeMb =
              typeof item.attachment_size === "number"
                ? (item.attachment_size / (1024 * 1024)).toFixed(2)
                : null;
            const hasFile = Boolean(item.attachment_url);
            const hasLink = Boolean(item.link_url);

            return (
              <div key={item.id} className="rounded-xl overflow-hidden shadow-sm border bg-white">
                {/* Card header */}
                <div className="flex items-center justify-between bg-emerald-600 text-white px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {item.title || "Notification"}
                    </p>
                    <p className="text-[11px] text-emerald-100">
                      {formatDateTime(item.created_at)}
                    </p>
                  </div>
                  {hasFile && (
                    <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-emerald-500/40">
                      <FileText size={18} />
                    </div>
                  )}
                </div>

                {/* Card body */}
                <div className="p-4 space-y-3">
                  {item.message && (
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {item.message}
                    </p>
                  )}

                  {hasFile && (
                    <div className="space-y-2">
                      {isPdfAttachment(item) && (
                        <div className="border rounded-md overflow-hidden bg-gray-50">
                          <iframe
                            title={`student-preview-${item.id}`}
                            src={`${item.attachment_url}#toolbar=0`}
                            className="w-full h-56"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Paperclip size={12} />
                          <span className="truncate max-w-[180px]">
                            {item.attachment_name || "Attachment"}
                          </span>
                        </span>
                        <span>
                          {sizeMb ? `${sizeMb} MB` : ""}{" "}
                          {sizeMb && item.attachment_type ? "•" : ""}
                          {item.attachment_type
                            ? ` ${item.attachment_type.split("/").pop()?.toUpperCase()}`
                            : ""}
                        </span>
                      </div>
                      <a
                        href={item.attachment_url}
                        download
                        className="mt-1 w-full inline-flex items-center justify-center rounded-lg bg-emerald-600 text-white py-2.5 text-sm font-medium hover:bg-emerald-700 transition-colors"
                      >
                        <Download size={16} className="mr-2" />
                        Download
                      </a>
                    </div>
                  )}

                  {hasLink && (
                    <button
                      onClick={() => window.open(item.link_url, "_blank")}
                      className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 text-emerald-700 px-3 py-2 text-xs font-medium hover:bg-emerald-50"
                    >
                      <ExternalLink size={14} />
                      Open Link
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default StudentTests;


