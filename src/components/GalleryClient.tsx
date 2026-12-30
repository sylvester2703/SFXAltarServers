"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export interface PublicMediaItem {
  id: string;
  albumId: string;
  mediaType: string;
  fileUrl: string;
  caption: string | null;
  altText: string | null;
}

export interface PublicAlbumItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  description: string | null;
  eventDate: string | null;
  eventYear: number;
  coverImageUrl: string | null;
  media: PublicMediaItem[];
}

export function GalleryClient({
  albums,
  initialAlbumSlug,
}: {
  albums: PublicAlbumItem[];
  initialAlbumSlug?: string;
}) {
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [activeAlbumSlug, setActiveAlbumSlug] = useState<string | null>(initialAlbumSlug ?? null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const years = useMemo(
    () => Array.from(new Set(albums.map((a) => a.eventYear))).sort((a, b) => b - a),
    [albums]
  );
  const categories = useMemo(
    () => Array.from(new Set(albums.map((a) => a.category))).sort(),
    [albums]
  );

  const filteredAlbums = useMemo(() => {
    return albums.filter((a) => {
      if (yearFilter !== "all" && String(a.eventYear) !== yearFilter) return false;
      if (categoryFilter !== "all" && a.category !== categoryFilter) return false;
      return true;
    });
  }, [albums, yearFilter, categoryFilter]);

  const activeAlbum = useMemo(
    () => albums.find((a) => a.slug === activeAlbumSlug) ?? null,
    [albums, activeAlbumSlug]
  );

  const images = activeAlbum?.media.filter((m) => m.mediaType === "image") ?? [];

  return (
    <div>
      {activeAlbum ? (
        <div>
          <button
            type="button"
            onClick={() => {
              setActiveAlbumSlug(null);
              setLightboxIndex(null);
            }}
            className="text-sm font-semibold text-burgundy hover:underline mb-4 inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to All Albums
          </button>

          <div className="border-b border-charcoal pb-4 mb-6">
            <p className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
              {activeAlbum.category} · {activeAlbum.eventYear}
            </p>
            <h2 className="font-serif text-3xl font-semibold text-burgundy mt-1">
              {activeAlbum.title}
            </h2>
            {activeAlbum.description && (
              <p className="text-sm text-charcoal/85 mt-2">{activeAlbum.description}</p>
            )}
          </div>

          {activeAlbum.media.length === 0 ? (
            <p className="text-sm text-warmgrey py-8 border border-warmgrey-border bg-white px-6">
              No parish-approved photographs have been uploaded to this album yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeAlbum.media.map((m) => {
                const imgIdx = images.findIndex((im) => im.id === m.id);
                return (
                  <figure key={m.id} className="bg-white border border-warmgrey-border">
                    {m.mediaType === "image" ? (
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(imgIdx)}
                        className="block w-full text-left"
                      >
                        <img
                          src={m.fileUrl}
                          alt={m.altText ?? m.caption ?? activeAlbum.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full aspect-[4/3] object-cover"
                        />
                      </button>
                    ) : (
                      <a
                        href={m.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-6 text-sm font-semibold text-burgundy hover:underline"
                      >
                        Open Approved Video
                      </a>
                    )}
                    {m.caption && (
                      <figcaption className="p-3 text-xs text-charcoal/85 border-t border-warmgrey-border">
                        {m.caption}
                      </figcaption>
                    )}
                  </figure>
                );
              })}
            </div>
          )}

          {lightboxIndex !== null && images[lightboxIndex] && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Full-screen image viewer"
              className="fixed inset-0 z-50 bg-charcoal/95 flex flex-col items-center justify-center p-4"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close image viewer"
                className="absolute top-4 right-4 text-white p-2 border border-white/25 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-4 max-w-5xl w-full justify-center">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((i) => (i !== null ? (i - 1 + images.length) % images.length : 0))
                  }
                  aria-label="Previous image"
                  className="text-white p-2 border border-white/25 hover:bg-white/10"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>

                <img
                  src={images[lightboxIndex]!.fileUrl}
                  alt={images[lightboxIndex]!.altText ?? images[lightboxIndex]!.caption ?? "Gallery photo"}
                  className="max-h-[80vh] max-w-[80vw] object-contain"
                />

                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((i) => (i !== null ? (i + 1) % images.length : 0))
                  }
                  aria-label="Next image"
                  className="text-white p-2 border border-white/25 hover:bg-white/10"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </div>

              {images[lightboxIndex]!.caption && (
                <p className="text-sm text-ivory/90 mt-4 text-center max-w-2xl">
                  {images[lightboxIndex]!.caption}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className="flex flex-wrap gap-3 pb-6 border-b border-warmgrey-border mb-6">
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              aria-label="Filter albums by year"
              className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm"
            >
              <option value="all">All Years</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter albums by category"
              className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredAlbums.map((alb) => (
              <article key={alb.id} className="bg-white border border-warmgrey-border flex flex-col">
                {alb.coverImageUrl ? (
                  <img
                    src={alb.coverImageUrl}
                    alt={alb.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full aspect-[4/3] object-cover border-b border-warmgrey-border"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] bg-parchment border-b border-warmgrey-border flex items-center justify-center text-xs uppercase tracking-wider text-warmgrey">
                    {alb.category}
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                      {alb.category} · {alb.eventYear}
                    </p>
                    <h2 className="font-serif text-xl font-semibold text-burgundy mt-1">
                      {alb.title}
                    </h2>
                    {alb.description && (
                      <p className="text-sm text-charcoal/80 mt-2 line-clamp-2">
                        {alb.description}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 pt-3 border-t border-warmgrey-border flex items-center justify-between text-xs">
                    <span className="text-warmgrey">{alb.media.length} items</span>
                    <button
                      type="button"
                      onClick={() => setActiveAlbumSlug(alb.slug)}
                      className="font-semibold text-burgundy hover:underline"
                    >
                      View Album &rarr;
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
