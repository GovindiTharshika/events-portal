import type { Metadata, Viewport } from "next";

import { Suspense } from "react";
import { Inter } from "next/font/google";

import { Navbar } from "@/components/navbar";
import { MobileTabBar } from "@/components/mobile-tab-bar";

import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "https://events.sliitsesc.org";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "SESC Events",
  description:
    "Workshops, hackathons, tech talks and industry visits from the Software Engineering Students' Community, SLIIT.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

const inter = Inter({
  variable: "--font-inter",
  display: "swap",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased">
        <div className="flex min-h-screen flex-col">
          <Suspense fallback={<div className="h-16 border-b border-line md:h-[68px]" />}>
            <Navbar />
          </Suspense>
          <div className="flex flex-1 flex-col">{children}</div>
          <Suspense fallback={null}>
            <MobileTabBar />
          </Suspense>
        </div>
      </body>
    </html>
  );
}
