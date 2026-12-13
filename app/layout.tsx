import type { Metadata, Viewport } from "next";

import { Suspense } from "react";
import localFont from "next/font/local";

import { Navbar } from "@/components/navbar";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { ThemeSync } from "@/components/theme-sync";
import { themeScript } from "@/lib/theme";

import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "https://events.sliitsesc.org";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "SESC Events",
  description:
    "Workshops, hackathons, tech talks and industry visits from the Software Engineering Students Community · SLIIT.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f8f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0c11" },
  ],
};

const visuelt = localFont({
  src: [
    { path: "./fonts/visuelt/VisueltPro-ExtraLight.woff2", weight: "200", style: "normal" },
    { path: "./fonts/visuelt/VisueltPro-Light.woff2", weight: "300", style: "normal" },
    { path: "./fonts/visuelt/VisueltPro-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/visuelt/VisueltPro-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/visuelt/VisueltPro-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-visuelt",
  display: "swap",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The theme script sets the `dark` class before React hydrates.
    <html lang="en" className={visuelt.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans font-light antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-panel focus:px-4 focus:py-2 focus:text-sm"
        >
          Skip to content
        </a>
        <Suspense fallback={null}>
          <ThemeSync />
        </Suspense>
        <div className="flex min-h-screen flex-col">
          <Suspense fallback={<div className="h-16 border-b border-hair md:h-[68px]" />}>
            <Navbar />
          </Suspense>
          <div id="main" className="flex flex-1 flex-col">
            {children}
          </div>
          <Suspense fallback={null}>
            <MobileTabBar />
          </Suspense>
        </div>
      </body>
    </html>
  );
}
