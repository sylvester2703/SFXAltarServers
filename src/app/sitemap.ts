import type { MetadataRoute } from "next";
import { CANONICAL_HOME_URL, SITE_URL } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "daily", priority: 1.0 },
    { path: "/about", changeFrequency: "monthly", priority: 0.8 },
    { path: "/animators", changeFrequency: "monthly", priority: 0.7 },
    { path: "/priest", changeFrequency: "monthly", priority: 0.7 },
    { path: "/calendar", changeFrequency: "weekly", priority: 0.9 },
    { path: "/feasts", changeFrequency: "weekly", priority: 0.9 },
    { path: "/novenas/velankanni", changeFrequency: "weekly", priority: 0.9 },
    { path: "/novenas/st-francis-xavier", changeFrequency: "weekly", priority: 0.9 },
    { path: "/announcements", changeFrequency: "daily", priority: 0.8 },
    { path: "/gallery", changeFrequency: "weekly", priority: 0.8 },
    { path: "/register", changeFrequency: "monthly", priority: 0.8 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.7 },
    { path: "/privacy", changeFrequency: "yearly", priority: 0.4 },
    { path: "/terms", changeFrequency: "yearly", priority: 0.4 },
  ];

  const now = new Date();
  return routes.map((r) => ({
    url: r.path === "/" ? CANONICAL_HOME_URL : `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}
