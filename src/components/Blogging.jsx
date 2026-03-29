import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../contexts/AuthContext";

const resolveApiBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL) return import.meta.env.VITE_API_BASE_URL;
  if (import.meta.env.DEV) return "http://localhost:3000";
  if (typeof window !== "undefined") return window.location.origin;
  return "";
};

const roleTitle = (role) => {
  const r = String(role || "").toLowerCase();
  if (r === "admin") return "Admin Blogging";
  if (r === "student") return "Student Blogging";
  return "Faculty Blogging";
};

const statusBadgeClass = (status) => {
  const s = String(status || "").toLowerCase();
  const base = "inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold";
  if (s === "approved") return `${base} bg-green-100 text-green-800`;
  if (s === "rejected") return `${base} bg-red-100 text-red-800`;
  return `${base} bg-yellow-100 text-yellow-800`;
};

export default function Blogging({ role }) {
  const { user } = useAuth();
  const API_BASE_URL = useMemo(() => resolveApiBaseUrl(), []);
  const token = useMemo(() => localStorage.getItem("token"), []);
  const isFacultyLike = useMemo(() => role === "faculty" || role === "admin", [role]);

  const [tab, setTab] = useState("approved"); // approved | pending | mine
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [posts, setPosts] = useState([]);

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ title: "", content: "" });

  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ title: "", content: "" });

  const [openCommentsFor, setOpenCommentsFor] = useState(null);
  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentDraftByPost, setCommentDraftByPost] = useState({});

  const fetchPosts = async () => {
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const params = new URLSearchParams();
      if (tab === "approved") params.set("status", "approved");
      if (tab === "pending") params.set("status", "pending");
      if (tab === "mine") params.set("mine", "true");

      const res = await fetch(`${API_BASE_URL}/api/blog/posts?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || `Failed to fetch posts (${res.status})`);
      setPosts(result.posts || []);
    } catch (e) {
      setError(e?.message || "Failed to fetch posts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const fetchComments = async (postId) => {
    const res = await fetch(`${API_BASE_URL}/api/blog/posts/${postId}/comments`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(result.error || `Failed to fetch comments (${res.status})`);
    setCommentsByPost((prev) => ({ ...prev, [postId]: result.comments || [] }));
  };

  const toggleComments = async (postId) => {
    setError("");
    setSuccess("");
    try {
      if (openCommentsFor === postId) {
        setOpenCommentsFor(null);
        return;
      }
      setOpenCommentsFor(postId);
      if (!commentsByPost[postId]) await fetchComments(postId);
    } catch (e) {
      setError(e?.message || "Failed to load comments");
    }
  };

  const canEdit = (post) => {
    if (isFacultyLike) return true;
    const isOwner = String(post.author_id) === String(user?.id);
    return isOwner && String(post.status).toLowerCase() !== "approved";
  };

  const canDelete = (post) => {
    if (isFacultyLike) return true;
    const isOwner = String(post.author_id) === String(user?.id);
    return isOwner && String(post.status).toLowerCase() !== "approved";
  };

  const handleCreate = async () => {
    setError("");
    setSuccess("");
    const title = String(createForm.title || "").trim();
    const content = String(createForm.content || "").trim();
    if (!title || !content) {
      setError("Title and content are required.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/blog/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, content }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || `Failed to create post (${res.status})`);
      setShowCreate(false);
      setCreateForm({ title: "", content: "" });
      setSuccess(isFacultyLike ? "Post published." : "Post submitted for approval.");
      await fetchPosts();
    } catch (e) {
      setError(e?.message || "Failed to create post");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (postId) => {
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/blog/posts/${postId}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || `Failed to approve post (${res.status})`);
      setSuccess("Post approved.");
      await fetchPosts();
    } catch (e) {
      setError(e?.message || "Failed to approve post");
    } finally {
      setLoading(false);
    }
  };

  const handleStartEdit = (post) => {
    setEditing(post);
    setEditForm({ title: post.title || "", content: post.content || "" });
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    setError("");
    setSuccess("");
    const title = String(editForm.title || "").trim();
    const content = String(editForm.content || "").trim();
    if (!title || !content) {
      setError("Title and content are required.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/blog/posts/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, content }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || `Failed to update post (${res.status})`);
      setEditing(null);
      setSuccess("Post updated.");
      await fetchPosts();
    } catch (e) {
      setError(e?.message || "Failed to update post");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (postId) => {
    if (!window.confirm("Delete this post?")) return;
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/blog/posts/${postId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || `Failed to delete post (${res.status})`);
      setSuccess("Post deleted.");
      await fetchPosts();
    } catch (e) {
      setError(e?.message || "Failed to delete post");
    } finally {
      setLoading(false);
    }
  };

  const addComment = async (postId) => {
    const content = String(commentDraftByPost[postId] || "").trim();
    if (!content) return;
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/blog/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || `Failed to add comment (${res.status})`);
      setCommentDraftByPost((prev) => ({ ...prev, [postId]: "" }));
      await fetchComments(postId);
    } catch (e) {
      setError(e?.message || "Failed to add comment");
    }
  };

  return (
    <div className="p-4 sm:p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{roleTitle(role)}</h2>
          <p className="text-sm text-gray-600">
            {isFacultyLike
              ? "Faculty can approve and manage all posts."
              : "Students can create posts (approval required) and comment."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowCreate(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm"
          >
            Create Post
          </button>
          <button
            onClick={fetchPosts}
            className="bg-gray-200 text-gray-900 px-4 py-2 rounded-lg hover:bg-gray-300 text-sm"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => setTab("approved")}
          className={`px-3 py-1.5 rounded text-sm ${tab === "approved" ? "bg-blue-600 text-white" : "bg-gray-200"}`}
        >
          Approved
        </button>
        {isFacultyLike && (
          <button
            onClick={() => setTab("pending")}
            className={`px-3 py-1.5 rounded text-sm ${tab === "pending" ? "bg-blue-600 text-white" : "bg-gray-200"}`}
          >
            Pending Approval
          </button>
        )}
        <button
          onClick={() => setTab("mine")}
          className={`px-3 py-1.5 rounded text-sm ${tab === "mine" ? "bg-blue-600 text-white" : "bg-gray-200"}`}
        >
          My Posts
        </button>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">
          {success}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-lg shadow p-6 text-center text-gray-600">Loading...</div>
      ) : posts.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-6 text-center text-gray-500">No posts found.</div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <div key={post.id} className="bg-white rounded-lg shadow p-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold text-gray-900 break-words">{post.title}</h3>
                    <span className={statusBadgeClass(post.status)}>{String(post.status || "pending")}</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    By <span className="font-medium">{post.author_name}</span> ({post.author_role}) •{" "}
                    {post.created_at ? new Date(post.created_at).toLocaleString() : "—"}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {isFacultyLike && String(post.status).toLowerCase() === "pending" && (
                    <button
                      onClick={() => handleApprove(post.id)}
                      className="bg-green-600 text-white px-3 py-1.5 rounded hover:bg-green-700 text-sm"
                    >
                      Approve
                    </button>
                  )}
                  {canEdit(post) && (
                    <button
                      onClick={() => handleStartEdit(post)}
                      className="bg-blue-600 text-white px-3 py-1.5 rounded hover:bg-blue-700 text-sm"
                    >
                      Edit
                    </button>
                  )}
                  {canDelete(post) && (
                    <button
                      onClick={() => handleDelete(post.id)}
                      className="bg-red-600 text-white px-3 py-1.5 rounded hover:bg-red-700 text-sm"
                    >
                      Delete
                    </button>
                  )}
                  <button
                    onClick={() => toggleComments(post.id)}
                    className="bg-gray-200 text-gray-900 px-3 py-1.5 rounded hover:bg-gray-300 text-sm"
                  >
                    {openCommentsFor === post.id ? "Hide Comments" : "Comments"}
                  </button>
                </div>
              </div>

              <div className="mt-3 text-gray-800 whitespace-pre-wrap break-words">{post.content}</div>

              {openCommentsFor === post.id && (
                <div className="mt-4 border-t pt-4">
                  <h4 className="text-sm font-semibold text-gray-900 mb-2">Comments</h4>
                  <div className="space-y-2">
                    {(commentsByPost[post.id] || []).length === 0 ? (
                      <div className="text-sm text-gray-500">No comments yet.</div>
                    ) : (
                      (commentsByPost[post.id] || []).map((c) => (
                        <div key={c.id} className="bg-gray-50 rounded p-3">
                          <div className="text-xs text-gray-500">
                            <span className="font-medium text-gray-700">{c.author_name}</span> ({c.author_role}) •{" "}
                            {c.created_at ? new Date(c.created_at).toLocaleString() : "—"}
                          </div>
                          <div className="text-sm text-gray-800 mt-1 whitespace-pre-wrap break-words">{c.content}</div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="mt-3 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={commentDraftByPost[post.id] || ""}
                      onChange={(e) =>
                        setCommentDraftByPost((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      className="flex-1 border rounded px-3 py-2 text-sm"
                      placeholder="Write a comment..."
                    />
                    <button
                      onClick={() => addComment(post.id)}
                      className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 text-sm"
                    >
                      Comment
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg">
            <div className="p-5">
              <h3 className="text-lg font-bold mb-3">Create Blog Post</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Title</label>
                  <input
                    value={createForm.title}
                    onChange={(e) => setCreateForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full border rounded px-3 py-2 text-sm"
                    placeholder="Enter title"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Content</label>
                  <textarea
                    value={createForm.content}
                    onChange={(e) => setCreateForm((p) => ({ ...p, content: e.target.value }))}
                    className="w-full border rounded px-3 py-2 text-sm"
                    rows={6}
                    placeholder="Write your post..."
                  />
                </div>
                {!isFacultyLike && (
                  <div className="text-xs text-gray-600 bg-yellow-50 border border-yellow-200 rounded p-2">
                    Student posts require faculty approval before they appear in “Approved”.
                  </div>
                )}
              </div>
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => setShowCreate(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 text-sm"
                >
                  {loading ? "Saving..." : "Submit"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg">
            <div className="p-5">
              <h3 className="text-lg font-bold mb-3">Edit Blog Post</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Title</label>
                  <input
                    value={editForm.title}
                    onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full border rounded px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Content</label>
                  <textarea
                    value={editForm.content}
                    onChange={(e) => setEditForm((p) => ({ ...p, content: e.target.value }))}
                    className="w-full border rounded px-3 py-2 text-sm"
                    rows={6}
                  />
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => setEditing(null)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 text-sm"
                >
                  {loading ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

