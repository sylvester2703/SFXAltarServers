"use client";

import { useState } from "react";
import { Download, Trash2, Upload } from "lucide-react";

interface DocRow {
  id: string;
  title: string;
  category: string;
  fileName: string;
  fileSizeBytes: number;
  version: number;
  visibility: string;
  downloadUrl: string;
}

export function DocumentsClient({
  initialDocs,
  canManage,
  canDelete,
}: {
  initialDocs: DocRow[];
  canManage: boolean;
  canDelete: boolean;
}) {
  const [docs, setDocs] = useState<DocRow[]>(initialDocs);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Training Manual");
  const [visibility, setVisibility] = useState("internal");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const filtered = docs.filter(
    (d) =>
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.category.toLowerCase().includes(search.toLowerCase())
  );

  async function refresh() {
    const res = await fetch("/api/documents");
    if (res.ok) {
      const data = await res.json();
      setDocs(data.documents);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || uploading) return;
    setUploading(true);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title);
      fd.append("category", category);
      fd.append("visibility", visibility);

      const res = await fetch("/api/documents", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Upload failed.");
        return;
      }
      setTitle("");
      setFile(null);
      setMessage("Document uploaded securely.");
      await refresh();
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(doc: DocRow) {
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    setMessage(null);
    const res = await fetch(`/api/documents?id=${encodeURIComponent(doc.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Failed to delete document.");
      return;
    }
    setMessage(`Deleted "${doc.title}".`);
    await refresh();
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm">
          {message}
        </div>
      )}

      {canManage && (
        <form onSubmit={handleUpload} className="bg-white border border-warmgrey-border p-5 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-burgundy">Upload Document</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              required
              placeholder="Document Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="border border-warmgrey-border px-3 py-2 text-sm sm:col-span-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border border-warmgrey-border px-3 py-2 text-sm bg-white"
            >
              <option value="Mass Roster">Mass Roster</option>
              <option value="Meeting Minutes">Meeting Minutes</option>
              <option value="Training Manual">Training Manual</option>
              <option value="Novena Schedule">Novena Schedule</option>
              <option value="Parish Prayers">Parish Prayers</option>
              <option value="Administrative">Administrative</option>
            </select>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              className="border border-warmgrey-border px-3 py-2 text-sm bg-white"
            >
              <option value="internal">All Portal Members</option>
              <option value="animators_only">Animators Only</option>
              <option value="priest_animators">Priest & Animators</option>
              <option value="public">Public</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <input
              type="file"
              required
              accept=".pdf,.csv,.xlsx,.docx,.jpg,.png"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="text-sm max-w-full"
            />
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-1.5 bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? "Uploading..." : "Upload"}
            </button>
          </div>
        </form>
      )}

      <div>
        <input
          type="search"
          placeholder="Search documents..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm w-full sm:w-64 mb-4"
        />
        <div className="bg-white border border-warmgrey-border overflow-x-auto">
          <table className="editorial-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Visibility</th>
                <th>Size</th>
                <th>Download</th>
                {canDelete && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id}>
                  <td className="font-medium text-sm">{d.title}</td>
                  <td className="text-sm">{d.category}</td>
                  <td className="text-xs uppercase">{d.visibility.replace(/_/g, " ")}</td>
                  <td className="text-xs text-warmgrey">
                    {Math.max(1, Math.round(d.fileSizeBytes / 1024))} KB
                  </td>
                  <td>
                    <a
                      href={d.downloadUrl}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </td>
                  {canDelete && (
                    <td>
                      <button
                        type="button"
                        onClick={() => handleDelete(d)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-warmgrey hover:text-burgundy"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
