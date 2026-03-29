import React, { useEffect, useMemo, useState } from "react";

const resolveApiBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL) return import.meta.env.VITE_API_BASE_URL;
  if (import.meta.env.DEV) return "http://localhost:3000";
  if (typeof window !== "undefined") return window.location.origin;
  return "";
};

export default function FacultyAchievements() {
  const API_BASE_URL = useMemo(() => resolveApiBaseUrl(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [achievements, setAchievements] = useState([]);
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState({
    studentId: "",
    title: "",
    description: "",
    rank: "10",
  });
  const [editing, setEditing] = useState(null);

  const token = () => localStorage.getItem("token");

  const fetchList = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/achievements`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to load achievements");
      setAchievements(data.achievements || []);
    } catch (e) {
      setError(e.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/students`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) setStudents(data.students || []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    fetchList();
    fetchStudents();
  }, [API_BASE_URL]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    const studentId = Number(form.studentId);
    const rank = Number(form.rank);
    if (!studentId || !form.title.trim()) {
      setError("Select a student and enter a title.");
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/achievements`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token()}`,
        },
        body: JSON.stringify({
          studentId,
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          rank: Number.isFinite(rank) ? rank : 999,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to add achievement");
      setSuccess("Achievement added.");
      setForm({ studentId: "", title: "", description: "", rank: "10" });
      fetchList();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Remove this achievement?")) return;
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/achievements/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token()}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      setSuccess("Deleted.");
      fetchList();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/achievements/${editing.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token()}`,
        },
        body: JSON.stringify({
          title: editing.title,
          description: editing.description || null,
          rank: Number(editing.rank),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to update");
      setEditing(null);
      setSuccess("Updated.");
      fetchList();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading && achievements.length === 0) {
    return <div className="p-6 text-center text-gray-600">Loading...</div>;
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Student Achievements</h2>
        <p className="text-sm text-gray-600 mt-1">
          Add rank-wise achievements (lower rank = shown first). Students see their own list in order.
        </p>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded text-sm">
          {success}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-lg shadow p-4 mb-8 grid grid-cols-1 md:grid-cols-2 gap-3"
      >
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Student</label>
          <select
            value={form.studentId}
            onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
            className="w-full border rounded px-3 py-2 text-sm"
            required
          >
            <option value="">Select student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.roll_number ? `(${s.roll_number})` : ""} — {s.branch || ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
          <input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className="w-full border rounded px-3 py-2 text-sm"
            placeholder="e.g. First in coding contest"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Rank (1 = top)</label>
          <input
            type="number"
            min={1}
            max={9999}
            value={form.rank}
            onChange={(e) => setForm((f) => ({ ...f, rank: e.target.value }))}
            className="w-full border rounded px-3 py-2 text-sm"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
          <textarea
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            className="w-full border rounded px-3 py-2 text-sm"
            rows={2}
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm"
          >
            Add achievement
          </button>
        </div>
      </form>

      <div className="overflow-x-auto bg-white rounded-lg shadow">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Rank</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Student</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Title</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Faculty</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {achievements.map((a) => (
              <tr key={a.id} className="border-b border-gray-100">
                <td className="px-4 py-3 font-semibold text-amber-700">#{a.rank}</td>
                <td className="px-4 py-3">
                  {a.student?.name || "—"}{" "}
                  <span className="text-gray-500 text-xs">
                    {a.student?.roll_number ? `(${a.student.roll_number})` : ""}
                  </span>
                </td>
                <td className="px-4 py-3 max-w-xs">
                  <div className="font-medium text-gray-900">{a.title}</div>
                  {a.description && (
                    <div className="text-gray-500 text-xs truncate">{a.description}</div>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-600">{a.faculty_name}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        id: a.id,
                        title: a.title,
                        description: a.description || "",
                        rank: a.rank,
                      })
                    }
                    className="text-blue-600 hover:underline text-xs"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(a.id)}
                    className="text-red-600 hover:underline text-xs"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {achievements.length === 0 && !loading && (
          <p className="p-6 text-center text-gray-500">No achievements yet. Add one above.</p>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-3">Edit achievement</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Title</label>
                <input
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full border rounded px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Rank</label>
                <input
                  type="number"
                  min={1}
                  value={editing.rank}
                  onChange={(e) => setEditing({ ...editing, rank: e.target.value })}
                  className="w-full border rounded px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full border rounded px-3 py-2 text-sm"
                  rows={3}
                />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 border rounded py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 bg-blue-600 text-white rounded py-2 text-sm hover:bg-blue-700"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
