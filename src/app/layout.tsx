import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Flash } from "@/components/Flash";
import { ServiceWorker } from "@/components/InstallApp";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kavijam", template: "%s · Kavijam" },
  description: "Write poems together, one line at a time. Haiku, kural, doha, ghazal, shloka and free verse in English and Indian languages.",
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Kavijam", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf6ef" },
    { media: "(prefers-color-scheme: dark)", color: "#13142a" },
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
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600&family=Inter:wght@400;500;600;700&family=Noto+Sans+Tamil:wght@400;600&family=Noto+Serif+Tamil:wght@400;600&family=Noto+Sans+Devanagari:wght@400;600&family=Noto+Sans+Bengali:wght@400;600&family=Noto+Sans+Telugu:wght@400;600&family=Noto+Sans+Gujarati:wght@400;600&family=Noto+Sans+Gurmukhi:wght@400;600&family=Noto+Sans+Kannada:wght@400;600&family=Noto+Sans+Malayalam:wght@400;600&family=Noto+Sans+Oriya:wght@400;600&family=Noto+Sans+Ol+Chiki:wght@400;600&family=Noto+Sans+Meetei+Mayek:wght@400;600&family=Noto+Naskh+Arabic:wght@400;600&display=swap"
        />
      </head>
      <body className="min-h-dvh antialiased">
        <Suspense>
          <Flash />
        </Suspense>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
