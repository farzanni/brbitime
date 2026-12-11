import type { Metadata } from "next";
import { Suspense } from "react";
import CustomerPortalClient from "./CustomerPortalClient";
import { getShopConfig } from "@/lib/shop";

export const metadata: Metadata = {
  title: "نوبت‌های من | مو کات",
  description: "نوبت‌های پیش‌رو را ببینید، سوابق خود را مرور کنید یا نوبتتان را آنلاین لغو کنید.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function MyBookingsPage() {
  const shop = await getShopConfig();

  return (
    <Suspense
      fallback={
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-black text-neutral-400 text-sm"
        >
          در حال دریافت اطلاعات نوبت‌های شما...
        </div>
      }
    >
      <CustomerPortalClient
        shopName={shop.name}
        shopPhone={shop.phone}
        shopAddress={shop.address}
        shopMapUrl={shop.mapUrl}
      />
    </Suspense>
  );
}
