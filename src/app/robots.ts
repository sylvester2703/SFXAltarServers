import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/about", "/animators", "/priest", "/gallery", "/announcements", "/calendar", "/novenas/", "/feasts", "/register", "/contact"],
        disallow: ["/portal/", "/api/", "/login"],
      },
    ],
  };
}
