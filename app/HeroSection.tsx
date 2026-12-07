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
    <section className="relative w-full overflow-hidden pt-16 pb-16 sm:pt-24 sm:pb-24">
      {/* Top Prestige Utility Ribbon */}
      <div className="relative z-20 mx-auto max-w-5xl px-4 sm:px-6 mb-8 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/75 px-3.5 py-1.5 text-[11px] font-semibold text-zinc-200 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          <span
            className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]"
            aria-hidden="true"
          />
          <span>رزرو آنلاین و آنی فعال است</span>
        </div>

        <Link
          href="/admin"
          className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/80 px-4 py-2 text-xs font-black text-white shadow-[0_10px_30px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl hover:bg-white hover:text-black hover:border-white active:scale-95 transition"
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
          <span>ورود آرایشگر</span>
        </Link>
      </div>

      {/* Monochrome Editorial Background + Nero Marquina Marble Veil */}
      <div className="absolute inset-0 z-0" aria-hidden="true">
        <Image
          src="https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=2000&q=85"
          alt=""
          fill
          priority
          sizes="100vw"
          quality={75}
          className="object-cover object-center opacity-35 grayscale contrast-125 pointer-events-none select-none"
        />
        <div className="absolute inset-0 marble-stage opacity-85" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#050507]/85 via-transparent to-[#050507]" />
        <div className="absolute inset-x-0 top-0 h-px hairline-vein opacity-80" />
      </div>

      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6">
        {/* Sculpted Pedestal for Brand Emblem */}
        <div className="marble-slab mx-auto mb-6 inline-flex items-center justify-center rounded-[28px] p-3.5 shadow-[0_24px_65px_rgba(0,0,0,0.85),0_0_50px_rgba(255,255,255,0.09)] backdrop-blur-2xl">
          <BrandLogo size="lg" priority />
        </div>

        {/* Architectural Eyebrow */}
        {name && (
          <div className="mb-3.5 inline-flex items-center gap-3 text-xs sm:text-sm font-bold tracking-wider text-zinc-300">
            <span className="h-px w-8 bg-gradient-to-l from-white/60 to-transparent" aria-hidden="true" />
            <span>خانه پیرایش تخصصی {name}</span>
            <span className="h-px w-8 bg-gradient-to-r from-white/60 to-transparent" aria-hidden="true" />
          </div>
        )}

        {/* Prestige Display Title */}
        <h1 className="mx-auto max-w-3xl text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-white leading-[1.26] drop-shadow-[0_10px_35px_rgba(0,0,0,0.95)]">
          {tagline || "مجموعه سالن تخصصی مو کات"}
        </h1>

        <p className="mx-auto mt-4 max-w-xl text-sm sm:text-base text-zinc-400 leading-relaxed">
          تلفیق دقت هنر پیرایش، سکوت سنگ مرمر و رزرو بی‌واسطه آنلاین — بدون تماس، بدون صف و بدون معطلی.
        </p>

        {/* Primary Carrara Marble CTA + Sculpted Quick-Access Monoliths */}
        <nav
          aria-label="دسترسی سریع صفحه اصلی"
          className="mt-9 mx-auto max-w-2xl space-y-4"
        >
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="#booking"
              className="carrara-btn flex w-full sm:w-auto sm:min-w-[260px] items-center justify-center gap-2.5 rounded-2xl px-8 py-4 text-base font-black active:scale-[0.98] transition"
            >
              <Scissors className="h-5 w-5" aria-hidden="true" />
              <span>رزرو وقت</span>
            </a>

            <Link
              href="/my"
              className="marble-slab marble-slab-hover flex w-full sm:w-auto sm:min-w-[185px] items-center justify-center gap-2 rounded-2xl px-6 py-4 text-sm font-bold text-white active:scale-[0.98]"
            >
              <User className="h-4.5 w-4.5 text-zinc-200" aria-hidden="true" />
              <span>نوبت‌های من</span>
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-1">
            <Link
              href="/gallery"
              className="marble-slab marble-slab-hover group flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl px-3 py-3.5 text-xs sm:text-sm font-bold text-zinc-200 hover:text-white active:scale-[0.98]"
            >
              <Camera className="h-4 w-4 text-white shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
              <span>گالری مدل مو</span>
            </Link>

            <a
              href="#discounts"
              className="marble-slab marble-slab-hover group flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl px-3 py-3.5 text-xs sm:text-sm font-bold text-zinc-200 hover:text-white active:scale-[0.98]"
            >
              <Tag className="h-4 w-4 text-white shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
              <span>تخفیف‌ها</span>
            </a>

            <a
              href="#products"
              className="marble-slab marble-slab-hover group flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl px-3 py-3.5 text-xs sm:text-sm font-bold text-zinc-200 hover:text-white active:scale-[0.98]"
            >
              <ShoppingBag className="h-4 w-4 text-white shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
              <span>محصولات</span>
            </a>
          </div>
        </nav>

        {/* Architectural Marble Info Bar */}
        <div className="marble-slab mt-10 inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 rounded-2xl px-5 py-3 text-xs text-zinc-300 backdrop-blur-2xl">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            <span>همه‌روزه ۰۹ تا ۱۳ و ۱۶ تا ۲۲</span>
          </span>

          {address && (
            <>
              <span className="hidden sm:inline text-white/20" aria-hidden="true">|</span>
              {safeMapUrl ? (
                <a
                  href={safeMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-1.5 transition hover:text-white"
                  title="مسیریابی روی نقشه گوگل"
                >
                  <MapPin className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  <span className="underline decoration-white/30 underline-offset-4 group-hover:decoration-white">
                    {address}
                  </span>
                </a>
              ) : (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  <span>{address}</span>
                </span>
              )}
            </>
          )}

          {phone && (
            <>
              <span className="hidden sm:inline text-white/20" aria-hidden="true">|</span>
              <a
                href={`tel:${phone}`}
                className="flex items-center gap-1.5 hover:text-white transition"
              >
                <Phone className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                <span className="font-mono" dir="ltr">{phone}</span>
              </a>
            </>
          )}

          <span className="hidden md:inline text-white/20" aria-hidden="true">|</span>
          <span className="hidden md:flex items-center gap-1.5 text-white font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-zinc-200" aria-hidden="true" />
            <span>یادآوری پیامکی خودکار</span>
          </span>
        </div>
      </div>
    </section>
  );
}
