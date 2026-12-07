"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import BrandLogo from "./BrandLogo";
import { Phone, CalendarCheck, User, Camera } from "lucide-react";
import { trackClientEvent } from "@/lib/analytics-client";

export default function GlassyHeader({
  phone,
  shopName,
}: {
  phone: string;
  shopName: string;
}) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 120);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      dir="rtl"
      inert={!isScrolled}
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
        isScrolled
          ? "opacity-100 translate-y-0 visible px-3 sm:px-5 pt-3"
          : "opacity-0 -translate-y-4 invisible pointer-events-none px-3 sm:px-5 pt-3"
      }`}
    >
      <div className="marble-slab mx-auto flex h-15 sm:h-[68px] max-w-5xl items-center justify-between rounded-2xl px-3.5 sm:px-5 backdrop-blur-2xl">
        <a href="#" className="flex items-center gap-2.5 group min-w-0">
          <BrandLogo size="sm" />
          <span className="block truncate font-black text-base sm:text-xl tracking-tight text-white group-hover:text-zinc-200 transition">
            {shopName}
          </span>
        </a>

        <nav aria-label="ناوبری سریع" className="flex items-center gap-2 sm:gap-2.5">
          <Link
            href="/gallery"
            className="hidden md:flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 text-xs font-semibold text-zinc-200 hover:border-white/35 hover:bg-white/[0.1] hover:text-white active:scale-95 transition"
          >
            <Camera className="h-4 w-4 text-white" aria-hidden="true" />
            <span>گالری مدل مو</span>
          </Link>

          <Link
            href="/my"
            className="flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 sm:px-3.5 text-xs sm:text-sm font-semibold text-white hover:border-white/35 hover:bg-white/[0.1] active:scale-95 transition"
            aria-label="نوبت‌های من"
            title="نوبت‌های من"
          >
            <User className="h-4 w-4 text-zinc-200 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">نوبت‌های من</span>
          </Link>

          <a
            href={`tel:${phone}`}
            onClick={() =>
              trackClientEvent("contact_click", { channel: "phone", location: "header" })
            }
            className="flex h-10 w-10 sm:w-auto sm:px-3.5 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] text-xs sm:text-sm font-semibold text-white hover:border-white/35 hover:bg-white/[0.1] active:scale-95 transition"
            aria-label="تماس مستقیم با سالن"
            title="تماس مستقیم"
          >
            <Phone className="h-4 w-4 text-zinc-200 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">تماس</span>
          </a>

          <a
            href="#booking"
            className="carrara-btn flex h-10 items-center gap-1.5 rounded-xl px-4 sm:px-5 text-xs sm:text-sm font-black active:scale-[0.98] transition"
          >
            <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>رزرو نوبت</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
