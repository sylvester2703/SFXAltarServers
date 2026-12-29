import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://sfxaltarservers.vercel.app"
).replace(/\/$/, "");

export const SITE_NAME = "St. Francis Xavier Church, Chinchwad — Altar Servers";

export function buildPageMetadata(params: {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
}): Metadata {
  const canonicalUrl = `${SITE_URL}${params.path === "/" ? "" : params.path}`;
  return {
    title: params.title,
    description: params.description,
    alternates: {
      canonical: params.path,
    },
    openGraph: {
      title: params.title,
      description: params.description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      locale: "en_IN",
      type: "website",
      images: [
        {
          url: "/images/church.jpg",
          width: 1200,
          height: 900,
          alt: "St. Francis Xavier's Church, Chinchwad, Pune",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: params.title,
      description: params.description,
      images: ["/images/church.jpg"],
    },
    ...(params.noIndex
      ? {
          robots: {
            index: false,
            follow: false,
            nocache: true,
          },
        }
      : {}),
  };
}
