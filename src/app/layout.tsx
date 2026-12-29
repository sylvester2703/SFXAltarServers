import type { Metadata } from "next";
import { Cormorant_Garamond, Source_Sans_3 } from "next/font/google";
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
  title: {
    default: "SFX ALTAR SERVERS — St. Francis Xavier Church, Chinchwad",
    template: "%s | St. Francis Xavier Church, Chinchwad",
  },
  description:
    "Official SFX ALTAR SERVERS platform of St. Francis Xavier Church, Chinchwad. Liturgical schedules, novenas, formation, announcements, and administration.",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "SFX ALTAR SERVERS — St. Francis Xavier Church, Chinchwad",
    description:
      "Serving at the altar with reverence, discipline, and faith at St. Francis Xavier Church, Chinchwad.",
    type: "website",
  },
  verification: {
    google: "v1RdaVmUCqL55RcgsRML007XAfRYoZ1zgcooBgx29Pk",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${sourceSans.variable}`}>
      <body className="min-h-screen flex flex-col bg-ivory text-charcoal">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-burgundy focus:text-white focus:px-4 focus:py-2"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
