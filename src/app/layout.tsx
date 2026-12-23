import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Flash } from "@/components/Flash";
import { ServiceWorker } from "@/components/InstallApp";
import { TimeZoneCookie } from "@/components/TimeZoneCookie";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kavijam", template: "%s · Kavijam" },
  description: "Write poems together with people around the world, one line at a time.",
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Kavijam", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f2f8" },
    { media: "(prefers-color-scheme: dark)", color: "#101127" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;600&family=Noto+Sans+SC:wght@400;600&family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700&family=Instrument+Serif:ital@0;1&family=Newsreader:opsz,wght@6..72,400&family=Noto+Sans+Tamil:wght@400;600&family=Noto+Serif+Tamil:wght@400;600&family=Noto+Sans+Devanagari:wght@400;600&family=Noto+Sans+Bengali:wght@400;600&family=Noto+Sans+Telugu:wght@400;600&family=Noto+Sans+Gujarati:wght@400;600&family=Noto+Sans+Gurmukhi:wght@400;600&family=Noto+Sans+Kannada:wght@400;600&family=Noto+Sans+Malayalam:wght@400;600&family=Noto+Sans+Oriya:wght@400;600&family=Noto+Sans+Ol+Chiki:wght@400;600&family=Noto+Sans+Meetei+Mayek:wght@400;600&family=Noto+Naskh+Arabic:wght@400;600&display=swap"
        />
      </head>
      <body className="min-h-dvh antialiased">
        <a href="#content" className="skip-link btn btn-ink">Skip to content</a>
        <Suspense>
          <Flash />
        </Suspense>
        {children}
        <ServiceWorker />
        <TimeZoneCookie />
      </body>
    </html>
  );
}
