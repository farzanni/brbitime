import Link from "next/link";
import Image from "next/image";
import BrandLogo from "./BrandLogo";
import { safeExternalHref } from "@/lib/shop";
import {
  MapPin,
  Scissors,
  User,
  ShoppingBag,
  Tag,
  Camera,
  LayoutDashboard,
  Sparkles,
  Clock,
  Phone,
} from "lucide-react";

export default function HeroSection({
  name,
  tagline,
  address,
  mapUrl,
  phone,
}: {
  name?: string;
  tagline?: string;
  address?: string;
  mapUrl?: string;
  phone?: string;
}) {
  const safeMapUrl = safeExternalHref(mapUrl);

  return (
    <section className="relative w-full overflow-hidden pt-20 pb-16 sm:pt-28 sm:pb-24">
      {/* Top Bar: Subtle Prestige Badge & Barber Desk Entrance */}
      <div className="relative z-20 mx-auto max-w-5xl px-4 sm:px-6 mb-6 sm:mb-8 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#d4b982]/25 bg-[#121215]/80 px-3.5 py-1.5 text-[11px] font-semibold text-[#e7cfa0] backdrop-blur-xl">
          <span
            className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]"
            aria-hidden="true"
          />
          <span>رزرو آنلاین و آنی فعال است</span>
        </div>

        <Link
          href="/admin"
          className="inline-flex items-center gap-2 rounded-full border border-[#d4b982]/35 bg-[#121215]/85 px-4 py-2 text-xs font-bold text-[#e7cfa0] shadow-[0_8px_28px_rgba(0,0,0,0.55)] backdrop-blur-xl hover:bg-[#d4b982] hover:text-[#0a0a0b] hover:border-[#e7cfa0] active:scale-95 transition"
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
          <span>ورود آرایشگر</span>
        </Link>
      </div>

      {/* Atmospheric Background Image with Obsidian Editorial Vignette */}
      <div className="absolute inset-0 z-0" aria-hidden="true">
        <Image
          src="https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=2000&q=85"
          alt=""
          fill
          priority
          sizes="100vw"
          quality={75}
          className="object-cover object-center opacity-45 contrast-110 saturate-50 pointer-events-none select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0b]/90 via-[#0a0a0b]/60 to-[#0a0a0b]" />
        <div className="absolute inset-x-0 top-0 h-px hairline-gold opacity-70" />
        <div className="absolute top-16 left-1/2 -translate-x-1/2 h-[340px] w-[620px] rounded-full bg-[#d4b982]/[0.08] blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6">
        {/* Framed Brand Emblem */}
        <div className="mx-auto mb-5 inline-flex items-center justify-center rounded-3xl border border-[#d4b982]/25 bg-[#121215]/70 p-3 shadow-[0_18px_50px_rgba(0,0,0,0.7),0_0_40px_rgba(212,185,130,0.12)] backdrop-blur-xl">
          <BrandLogo size="lg" priority />
        </div>

        {/* Subtitle / Salon Name Eyebrow */}
        {name && (
          <div className="mb-3 inline-flex items-center gap-2 text-xs sm:text-sm font-bold tracking-wide text-[#d4b982]">
            <span className="h-px w-6 bg-[#d4b982]/50" aria-hidden="true" />
            <span>سالن تخصصی پیرایش {name}</span>
            <span className="h-px w-6 bg-[#d4b982]/50" aria-hidden="true" />
          </div>
        )}

        {/* Prestige Display Title */}
        <h1 className="mx-auto max-w-3xl text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-[#f8f5ee] leading-[1.28] drop-shadow-[0_6px_30px_rgba(0,0,0,0.9)]">
          {tagline || "مجموعه سالن تخصصی مو کات"}
        </h1>

        <p className="mx-auto mt-4 max-w-xl text-sm sm:text-base text-[#b8b3a8] leading-relaxed">
          تجربه پیرایش دقیق، آرامش محیط اختصاصی و رزرو بی‌دغدغه نوبت — بدون تماس تلفنی و بدون انتظار.
        </p>

        {/* Primary CTA + Symmetrical Luxury Quick-Access Grid */}
        <nav
          aria-label="دسترسی سریع صفحه اصلی"
          className="mt-9 mx-auto max-w-2xl space-y-4"
        >
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="#booking"
              className="champagne-btn flex w-full sm:w-auto sm:min-w-[260px] items-center justify-center gap-2.5 rounded-2xl px-8 py-4 text-base font-black active:scale-[0.98] transition"
            >
              <Scissors className="h-5 w-5" aria-hidden="true" />
              <span>رزرو وقت</span>
            </a>

            <Link
              href="/my"
              className="flex w-full sm:w-auto sm:min-w-[180px] items-center justify-center gap-2 rounded-2xl border border-[#d4b982]/30 bg-[#141418]/80 px-6 py-4 text-sm font-bold text-[#f4f1ea] backdrop-blur-xl hover:border-[#d4b982]/60 hover:bg-[#d4b982]/10 hover:text-[#e7cfa0] active:scale-[0.98] transition"
            >
              <User className="h-4.5 w-4.5 text-[#d4b982]" aria-hidden="true" />
              <span>نوبت‌های من</span>
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-1">
            <Link
              href="/gallery"
              className="group flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-white/10 bg-[#121215]/75 px-3 py-3.5 text-xs sm:text-sm font-semibold text-[#e6e1d6] backdrop-blur-xl hover:border-[#d4b982]/40 hover:bg-[#19191f] hover:text-[#e7cfa0] active:scale-[0.98] transition"
            >
              <Camera className="h-4 w-4 text-[#d4b982] shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
              <span>گالری مدل مو</span>
            </Link>

            <a
              href="#discounts"
              className="group flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-white/10 bg-[#121215]/75 px-3 py-3.5 text-xs sm:text-sm font-semibold text-[#e6e1d6] backdrop-blur-xl hover:border-[#d4b982]/40 hover:bg-[#19191f] hover:text-[#e7cfa0] active:scale-[0.98] transition"
            >
              <Tag className="h-4 w-4 text-[#d4b982] shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
              <span>تخفیف‌ها</span>
            </a>

            <a
              href="#products"
              className="group flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-white/10 bg-[#121215]/75 px-3 py-3.5 text-xs sm:text-sm font-semibold text-[#e6e1d6] backdrop-blur-xl hover:border-[#d4b982]/40 hover:bg-[#19191f] hover:text-[#e7cfa0] active:scale-[0.98] transition"
            >
              <ShoppingBag className="h-4 w-4 text-[#d4b982] shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
              <span>محصولات</span>
            </a>
          </div>
        </nav>

        {/* Prestige Info Strip: Hours, Location, Phone */}
        <div className="mt-10 inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 rounded-2xl border border-[#d4b982]/15 bg-[#121215]/70 px-5 py-3 text-xs text-[#c7c2b7] backdrop-blur-xl">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
            <span>همه‌روزه ۰۹ تا ۱۳ و ۱۶ تا ۲۲</span>
          </span>

          {address && (
            <>
              <span className="hidden sm:inline text-[#d4b982]/30" aria-hidden="true">|</span>
              {safeMapUrl ? (
                <a
                  href={safeMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-1.5 transition hover:text-[#e7cfa0]"
                  title="مسیریابی روی نقشه گوگل"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                  <span className="underline decoration-[#d4b982]/35 underline-offset-4 group-hover:decoration-[#e7cfa0]">
                    {address}
                  </span>
                </a>
              ) : (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                  <span>{address}</span>
                </span>
              )}
            </>
          )}

          {phone && (
            <>
              <span className="hidden sm:inline text-[#d4b982]/30" aria-hidden="true">|</span>
              <a
                href={`tel:${phone}`}
                className="flex items-center gap-1.5 hover:text-[#e7cfa0] transition"
              >
                <Phone className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                <span className="font-mono" dir="ltr">{phone}</span>
              </a>
            </>
          )}

          <span className="hidden md:inline text-[#d4b982]/30" aria-hidden="true">|</span>
          <span className="hidden md:flex items-center gap-1.5 text-[#e7cfa0]">
            <Sparkles className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
            <span>یادآوری پیامکی خودکار</span>
          </span>
        </div>
      </div>
    </section>
  );
}
