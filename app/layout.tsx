import type { Metadata, Viewport } from "next";
import { getBaseUrl, SHOP } from "@/lib/shop";
import AnalyticsTracker from "./AnalyticsTracker";
import "./globals.css";

const baseUrl = getBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: `${SHOP.name} — رزرو آنلاین نوبت`,
    template: `%s | ${SHOP.name}`,
  },
  description: `خدمت موردنظرتان را انتخاب کنید، زمان‌های خالی را ببینید و نوبت خود را آنلاین در ${SHOP.name} ثبت کنید.`,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: `${SHOP.name} — رزرو آنلاین نوبت`,
    description: "خدمت موردنظرتان را انتخاب کنید و از میان زمان‌های خالی، نوبت مناسب خود را رزرو کنید.",
    type: "website",
    locale: "fa_IR",
    url: "/",
    siteName: SHOP.name,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: `${SHOP.name} — رزرو آنلاین نوبت`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SHOP.name} — رزرو آنلاین نوبت`,
    description: "خدمت موردنظرتان را انتخاب کنید و از میان زمان‌های خالی، نوبت مناسب خود را رزرو کنید.",
    images: ["/og.jpg"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/emblem.webp", type: "image/webp", sizes: "256x256" },
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {children}
        <AnalyticsTracker />
      </body>
    </html>
  );
}
