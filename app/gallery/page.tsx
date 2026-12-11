import type { Metadata } from "next";
import { getShopConfig } from "@/lib/shop";
import GalleryClient from "./GalleryClient";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "مدل مو و نمونه‌کارها",
  description:
    "نمونه‌هایی از مدل مو، فید، کراپ، پامپادور و فرم‌دهی ریش در سالن مو کات را ببینید و برای رزرو اقدام کنید.",
  alternates: {
    canonical: "/gallery",
  },
  openGraph: {
    title: "مدل مو و نمونه‌کارها | مو کات",
    description:
      "نمونه‌هایی از مدل مو، فید، کراپ، پامپادور و فرم‌دهی ریش در سالن مو کات را ببینید و برای رزرو اقدام کنید.",
    type: "website",
    locale: "fa_IR",
    url: "/gallery",
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "گالری مدل مو | مو کات",
      },
    ],
  },
};

export default async function GalleryPage() {
  const shop = await getShopConfig();

  return (
    <GalleryClient
      shopName={shop.name}
      shopPhone={shop.phone}
      shopAddress={shop.address}
      shopInstagram={shop.instagram}
      customGallery={shop.gallery}
    />
  );
}
