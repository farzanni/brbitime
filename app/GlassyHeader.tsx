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
      if (window.scrollY > 120) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      dir="rtl"
      inert={!isScrolled}
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
        isScrolled
          ? "opacity-100 translate-y-0 visible backdrop-blur-xl bg-black/85 border-b border-white/10"
          : "opacity-0 -translate-y-4 invisible pointer-events-none"
      }`}
    >
      <div className="mx-auto flex h-16 sm:h-[72px] max-w-4xl items-center justify-between px-4 sm:px-6">
        {/* Right side: Logo & Brand Name */}
        <a href="#" className="flex items-center gap-2.5 group">
          <BrandLogo size="sm" />
          <span className="font-black text-xl sm:text-2xl tracking-tight text-white group-hover:text-neutral-200 transition">
            {shopName}
          </span>
        </a>

        {/* Left side: Quick actions */}
        <nav aria-label="دسترسی‌های سریع" className="flex items-center gap-2.5 sm:gap-3">
          <Link prefetch={false}
            href="/gallery"
            className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-300 hover:text-white transition"
            aria-label="گالری مدل مو"
            title="گالری مدل مو"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            گالری مدل مو
          </Link>

          <Link prefetch={false}
            href="/my"
            className="flex h-11 items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-3.5 sm:px-4 text-sm font-semibold text-white shadow-sm backdrop-blur-md hover:border-white/35 hover:bg-white/15 active:scale-95 transition"
            aria-label="نوبت‌های من"
            title="نوبت‌های من"
          >
            <User className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">نوبت‌های من</span>
          </Link>

          <a
            href={`tel:${phone}`}
            onClick={() => trackClientEvent("contact_click", { channel: "phone", location: "header" })}
            className="flex h-11 w-11 sm:w-auto sm:px-4 items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 text-sm font-semibold text-white shadow-sm backdrop-blur-md hover:border-white/35 hover:bg-white/15 active:scale-95 transition"
            aria-label="تماس مستقیم با سالن"
            title="تماس مستقیم"
          >
            <Phone className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">تماس</span>
          </a>

          <a
            href="#booking"
            className="flex h-11 items-center gap-2 rounded-2xl bg-white px-4.5 sm:px-6 text-sm font-extrabold text-black shadow-[0_0_24px_rgba(255,255,255,0.22)] hover:bg-neutral-200 active:scale-[0.98] transition"
          >
            <CalendarCheck className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span>رزرو نوبت</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
