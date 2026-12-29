import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Cormorant_Garamond, Source_Sans_3 } from "next/font/google";
import { CookieNotice } from "@/components/CookieNotice";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "St. Francis Xavier Church, Chinchwad — Altar Servers (SFX Chinchwad)",
    template: "%s | St. Francis Xavier Church, Chinchwad",
  },
  description:
    "Official Altar Servers website of St. Francis Xavier's Church, Chinchwad, Pune (Diocese of Poona). Mass timings, serving schedules, Velankanni & St. Francis Xavier novenas, feasts, and parish notices.",
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest.webmanifest",
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "St. Francis Xavier Church, Chinchwad — Altar Servers (SFX Chinchwad)",
    description:
      "Official Altar Servers platform of St. Francis Xavier's Church, Chinchwad, Pune. View Mass timings, feast & novena schedules, gallery, notices, and registration.",
    url: SITE_URL,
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
    title: "St. Francis Xavier Church, Chinchwad — Altar Servers",
    description:
      "Official Altar Servers platform of St. Francis Xavier's Church, Chinchwad, Pune.",
    images: ["/images/church.jpg"],
  },
  verification: {
    google: "v1RdaVmUCqL55RcgsRML007XAfRYoZ1zgcooBgx29Pk",
  },
};

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "St. Francis Xavier Church, Chinchwad — Altar Servers",
      alternateName: [
        "SFX Altar Servers",
        "SFX Church Chinchwad",
        "St Francis Xavier Church Chinchwad Pune",
        "St. Francis Xavier's Church Chinchwad",
      ],
      inLanguage: "en-IN",
    },
    {
      "@type": ["Organization", "CatholicChurch"],
      "@id": `${SITE_URL}/#organization`,
      name: "St. Francis Xavier's Church, Chinchwad — Altar Servers",
      alternateName: ["SFX Church Chinchwad", "SFX Altar Servers Chinchwad"],
      url: SITE_URL,
      logo: `${SITE_URL}/images/logo.png`,
      image: `${SITE_URL}/images/church.jpg`,
      telephone: "020 2747 2862",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Service Rd, Kalbhor Nagar, MIDC, Chinchwad",
        addressLocality: "Pimpri-Chinchwad",
        addressRegion: "Maharashtra",
        postalCode: "411019",
        addressCountry: "IN",
      },
      parentOrganization: {
        "@type": "Organization",
        name: "Diocese of Poona",
      },
      sameAs: ["https://maps.app.goo.gl/8imm1z5ZvYDC4LP99"],
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${sourceSans.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
        />
      </head>
      <body className="min-h-screen flex flex-col bg-ivory text-charcoal">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-burgundy focus:text-white focus:px-4 focus:py-2"
        >
          Skip to main content
        </a>
        {children}
        <CookieNotice />
        <Analytics />
      </body>
    </html>
  );
}
