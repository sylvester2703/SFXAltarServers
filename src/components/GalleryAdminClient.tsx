"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

interface AlbumRow {
  id: string;
  title: string;
  category: string;
  description: string | null;
  eventDate: string | null;
  eventYear: number;
  isPublic: boolean;
  isApproved: boolean;
}

interface MediaRow {
  id: string;
  albumId: string;
  fileUrl: string;
  caption: string | null;
}

const CATEGORIES = [
  "Christmas",
  "Easter",
  "Holy Week",
  "Our Lady of Good Health — Velankanni",
  "St. Francis Xavier",
  "Feast celebrations",
  "Altar servers meetings",
  "Training sessions",
  "Investiture ceremonies",
  "Outings and picnics",
  "Retreats",
  "Parish celebrations",
  "Annual group photographs",
  "Other activities",
];

export function GalleryAdminClient({
  initialAlbums,
  initialMedia,
}: {
  initialAlbums: AlbumRow[];
  initialMedia: MediaRow[];
}) {
  const [albums, setAlbums] = useState(initialAlbums);
  const [media, setMedia] = useState(initialMedia);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Christmas");
  const [eventYear, setEventYear] = useState(new Date().getFullYear());
  const [description, setDescription] = useState("");

  const [uploadAlbumId, setUploadAlbumId] = useState(initialAlbums[0]?.id ?? "__custom__");
  const [customEventTitle, setCustomEventTitle] = useState("");
  const [customEventCategory, setCustomEventCategory] = useState("Other activities");
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [consentVerified, setConsentVerified] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/admin/gallery");
    if (res.ok) {
      const data = await res.json();
      setAlbums(data.albums);
      setMedia(data.media ?? []);
    }
  }

  async function createAlbum(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/gallery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, category, eventYear, description }),
    });
    const data = await res.json();
    if (res.ok) {
      setTitle("");
      setDescription("");
      setMsg(`Album "${data.album.title}" created. You can now upload photos to it.`);
      setUploadAlbumId(data.album.id);
      await refresh();
    } else {
      setMsg(data.error ?? "Failed to create album.");
    }
  }

  async function convertToWebP(sourceFile: File): Promise<File> {
    if (sourceFile.type === "image/webp" || !sourceFile.type.startsWith("image/")) {
      return sourceFile;
    }
    try {
      const bitmapUrl = URL.createObjectURL(sourceFile);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = bitmapUrl;
      });
      URL.revokeObjectURL(bitmapUrl);

      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return sourceFile;
      ctx.drawImage(img, 0, 0, width, height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/webp", 0.84)
      );
      if (!blob || blob.size >= sourceFile.size) return sourceFile;
      const baseName = sourceFile.name.replace(/\.[^.]+$/, "") || "photo";
      return new File([blob], `${baseName}.webp`, { type: "image/webp" });
    } catch {
      return sourceFile;
    }
  }

  async function uploadPhoto(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !uploadAlbumId) return;
    if (uploadAlbumId === "__custom__" && !customEventTitle.trim()) {
      setMsg("Please enter the Event / Photo Name.");
      return;
    }
    setMsg(null);
    setUploading(true);
    const optimizedFile = await convertToWebP(file);
    const fd = new FormData();
    fd.append("file", optimizedFile);
    fd.append("albumId", uploadAlbumId);
    if (uploadAlbumId === "__custom__") {
      fd.append("customAlbumTitle", customEventTitle.trim());
      fd.append("customAlbumCategory", customEventCategory);
    }
    fd.append("caption", caption);
    fd.append("minorConsentVerified", String(consentVerified));

    const res = await fetch("/api/admin/gallery", { method: "POST", body: fd });
    const data = await res.json();
    setUploading(false);
    if (!res.ok) {
      setMsg(data.error ?? "Upload failed.");
      return;
    }
    setCaption("");
    setCustomEventTitle("");
    setFile(null);
    if (data.albumId) {
      setUploadAlbumId(data.albumId);
    }
    setMsg(
      `Photo uploaded safely (EXIF/GPS stripped: ${data.media?.exifStripped ? "Yes" : "N/A"}).`
    );
    await refresh();
  }

  async function saveAlbumEdit(alb: AlbumRow) {
    setMsg(null);
    const res = await fetch("/api/admin/gallery", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        albumId: alb.id,
        title: alb.title,
        category: alb.category,
        eventYear: alb.eventYear,
        description: alb.description,
        isPublic: alb.isPublic,
        isApproved: alb.isApproved,
      }),
    });
    if (res.ok) {
      setMsg(`Saved changes to album "${alb.title}".`);
      await refresh();
    } else {
      setMsg("Failed to update album.");
    }
  }

  async function deleteAlbum(alb: AlbumRow) {
    if (!window.confirm(`Delete album "${alb.title}" and all its photos?`)) return;
    const res = await fetch(`/api/admin/gallery?albumId=${encodeURIComponent(alb.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMsg(`Deleted album "${alb.title}".`);
      await refresh();
    }
  }

  async function deletePhoto(m: MediaRow) {
    if (!window.confirm("Delete this photograph from the gallery?")) return;
    const res = await fetch(`/api/admin/gallery?mediaId=${encodeURIComponent(m.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMedia((prev) => prev.filter((x) => x.id !== m.id));
      setMsg("Photo deleted.");
    }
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
            placeholder="Album Title (e.g. Christmas Celebration 2026)"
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
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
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
            <option value="__custom__">+ Other / Custom Event (type name below)</option>
          </select>
          {uploadAlbumId === "__custom__" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Event / Photo Name (e.g. Christmas Mass 2026)"
                value={customEventTitle}
                onChange={(e) => setCustomEventTitle(e.target.value)}
                className="border border-warmgrey-border px-3 py-2 text-sm"
              />
              <select
                value={customEventCategory}
                onChange={(e) => setCustomEventCategory(e.target.value)}
                className="border border-warmgrey-border px-3 py-2 text-sm bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}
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
          <button
            type="submit"
            disabled={uploading}
            className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase disabled:opacity-50"
          >
            {uploading ? "Uploading..." : "Upload & Strip EXIF"}
          </button>
        </form>
      </div>

      {/* Edit Existing Albums & Photos */}
      <section className="bg-white border border-warmgrey-border p-6 space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-burgundy border-b border-warmgrey-border pb-2">
          Edit Existing Albums & Photos
        </h2>
        <div className="space-y-6">
          {albums.map((alb) => {
            const albumPhotos = media.filter((m) => m.albumId === alb.id);
            return (
              <div key={alb.id} className="border border-warmgrey-border p-4 bg-ivory space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <input
                    value={alb.title}
                    onChange={(e) =>
                      setAlbums((prev) =>
                        prev.map((x) => (x.id === alb.id ? { ...x, title: e.target.value } : x))
                      )
                    }
                    aria-label="Album title"
                    className="border border-warmgrey-border px-2.5 py-1.5 text-sm bg-white sm:col-span-4"
                  />
                  <select
                    value={alb.category}
                    onChange={(e) =>
                      setAlbums((prev) =>
                        prev.map((x) => (x.id === alb.id ? { ...x, category: e.target.value } : x))
                      )
                    }
                    aria-label="Album category"
                    className="border border-warmgrey-border px-2.5 py-1.5 text-sm bg-white sm:col-span-4"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={alb.eventYear}
                    onChange={(e) =>
                      setAlbums((prev) =>
                        prev.map((x) =>
                          x.id === alb.id ? { ...x, eventYear: Number(e.target.value) } : x
                        )
                      )
                    }
                    aria-label="Album year"
                    className="border border-warmgrey-border px-2.5 py-1.5 text-sm bg-white sm:col-span-2"
                  />
                  <div className="flex items-center gap-2 sm:col-span-2 justify-end">
                    <button
                      type="button"
                      onClick={() => saveAlbumEdit(alb)}
                      className="bg-burgundy text-white px-3 py-1.5 text-xs font-semibold uppercase"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAlbum(alb)}
                      aria-label={`Delete album ${alb.title}`}
                      className="p-1.5 border border-warmgrey-border text-warmgrey hover:text-burgundy bg-white"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <input
                    value={alb.description ?? ""}
                    placeholder="Album description..."
                    onChange={(e) =>
                      setAlbums((prev) =>
                        prev.map((x) =>
                          x.id === alb.id ? { ...x, description: e.target.value } : x
                        )
                      )
                    }
                    className="border border-warmgrey-border px-2.5 py-1.5 text-xs bg-white sm:col-span-9"
                  />
                  <label className="flex items-center gap-2 text-xs sm:col-span-3">
                    <input
                      type="checkbox"
                      checked={alb.isPublic}
                      onChange={(e) =>
                        setAlbums((prev) =>
                          prev.map((x) =>
                            x.id === alb.id ? { ...x, isPublic: e.target.checked } : x
                          )
                        )
                      }
                    />
                    <span>Public on Website</span>
                  </label>
                </div>

                {albumPhotos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-2">
                    {albumPhotos.map((m) => (
                      <div key={m.id} className="relative border border-warmgrey-border bg-white">
                        <img
                          src={m.fileUrl}
                          alt={m.caption ?? alb.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full aspect-square object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => deletePhoto(m)}
                          aria-label="Delete photo"
                          className="absolute top-1 right-1 bg-white/90 p-1 border border-warmgrey-border text-burgundy"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
