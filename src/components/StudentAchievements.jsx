import React, { useEffect, useMemo, useState } from "react";

const resolveApiBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL) return import.meta.env.VITE_API_BASE_URL;
  if (import.meta.env.DEV) return "http://localhost:3000";
  if (typeof window !== "undefined") return window.location.origin;
  return "";
};

export default function StudentAchievements() {
  const API_BASE_URL = useMemo(() => resolveApiBaseUrl(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [achievements, setAchievements] = useState([]);

  const fetchAchievements = async () => {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Please log in again.");
        setLoading(false);
        return;
      }
      const res = await fetch(`${API_BASE_URL}/api/achievements/mine`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to load achievements");
      setAchievements(data.achievements || []);
    } catch (e) {
      setError(e.message || "Failed to load achievements");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAchievements();
  }, [API_BASE_URL]);

  if (loading) {
    return (
      <div className="p-6 text-center text-gray-600">Loading achievements...</div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">My Achievements</h2>
          <p className="text-sm text-gray-600 mt-1">
            Listed by rank (1 = highest). Faculty assigns titles and ranks.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchAchievements}
          className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 text-sm"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">
          {error}
        </div>
      )}

      {achievements.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          No achievements yet. Your faculty will add them here.
        </div>
      ) : (
        <ul className="space-y-3">
          {achievements.map((a) => (
            <li
              key={a.id}
              className="bg-white rounded-lg shadow border border-gray-100 p-4 flex gap-4"
            >
              <div className="flex-shrink-0 w-14 h-14 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-lg">
                #{a.rank}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-gray-900">{a.title}</h3>
                {a.description && (
                  <p className="text-sm text-gray-600 mt-1 whitespace-pre-wrap">{a.description}</p>
                )}
                <p className="text-xs text-gray-400 mt-2">
                  By {a.faculty_name} •{" "}
                  {a.created_at ? new Date(a.created_at).toLocaleString() : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
