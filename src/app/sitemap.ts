import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const routes = [
    "",
    "/about",
    "/animators",
    "/priest",
    "/gallery",
    "/announcements",
    "/calendar",
    "/novenas/velankanni",
    "/novenas/st-francis-xavier",
    "/feasts",
    "/register",
    "/contact",
  ];
  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
  }));
}
