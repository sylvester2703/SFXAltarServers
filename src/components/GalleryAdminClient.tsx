"use client";

import { useState } from "react";

interface AlbumRow {
  id: string;
  title: string;
  category: string;
  eventYear: number;
  isPublic: boolean;
  isApproved: boolean;
}

export function GalleryAdminClient({ initialAlbums }: { initialAlbums: AlbumRow[] }) {
  const [albums, setAlbums] = useState(initialAlbums);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Feast celebrations");
  const [eventYear, setEventYear] = useState(new Date().getFullYear());
  const [description, setDescription] = useState("");

  const [uploadAlbumId, setUploadAlbumId] = useState(initialAlbums[0]?.id ?? "");
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [consentVerified, setConsentVerified] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/admin/gallery");
    if (res.ok) {
      const data = await res.json();
      setAlbums(data.albums);
    }
  }

  async function createAlbum(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/gallery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, category, eventYear, description }),
    });
    const data = await res.json();
    if (res.ok) {
      setTitle("");
      setDescription("");
      setMsg("Album created.");
      setUploadAlbumId(data.album.id);
      await refresh();
    } else {
      setMsg(data.error ?? "Failed to create album.");
    }
  }

  async function uploadPhoto(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !uploadAlbumId) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("albumId", uploadAlbumId);
    fd.append("caption", caption);
    fd.append("minorConsentVerified", String(consentVerified));

    const res = await fetch("/api/admin/gallery", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error ?? "Upload failed.");
      return;
    }
    setCaption("");
    setFile(null);
    setMsg(
      `Photo uploaded safely (EXIF/GPS stripped: ${data.media?.exifStripped ? "Yes" : "N/A"}).`
    );
  }

  return (
    <div className="space-y-8">
      {msg && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={createAlbum} className="bg-white border border-warmgrey-border p-5 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-burgundy">Create Gallery Album</h2>
          <input
            required
            placeholder="Album Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border border-warmgrey-border px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border border-warmgrey-border px-3 py-2 text-sm bg-white"
            >
              <option>Christmas</option>
              <option>Easter</option>
              <option>Holy Week</option>
              <option>Our Lady of Good Health — Velankanni</option>
              <option>St. Francis Xavier</option>
              <option>Feast celebrations</option>
              <option>Altar servers meetings</option>
              <option>Training sessions</option>
              <option>Investiture ceremonies</option>
              <option>Outings and picnics</option>
              <option>Retreats</option>
              <option>Parish celebrations</option>
              <option>Annual group photographs</option>
            </select>
            <input
              type="number"
              value={eventYear}
              onChange={(e) => setEventYear(Number(e.target.value))}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Album description..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-warmgrey-border p-2 text-sm"
          />
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Create Album
          </button>
        </form>

        <form onSubmit={uploadPhoto} className="bg-white border border-warmgrey-border p-5 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-burgundy">
            Upload Parish-Approved Photo
          </h2>
          <select
            value={uploadAlbumId}
            onChange={(e) => setUploadAlbumId(e.target.value)}
            className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
          >
            {albums.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} ({a.eventYear})
              </option>
            ))}
          </select>
          <input
            placeholder="Caption (do not include children's personal info)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="w-full border border-warmgrey-border px-3 py-2 text-sm"
          />
          <input
            type="file"
            required
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-sm"
          />
          <label className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              required
              checked={consentVerified}
              onChange={(e) => setConsentVerified(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I verify that guardian photo consent is on file for all minors pictured and no personal
              information is included in the caption.
            </span>
          </label>
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Upload & Strip EXIF
          </button>
        </form>
      </div>
    </div>
  );
}
