import Link from "next/link";
import Image from "next/image";
import BrandLogo from "./BrandLogo";
import { safeExternalHref } from "@/lib/shop";
import { MapPin, Scissors, User, ShoppingBag, Tag, Camera, LayoutDashboard } from "lucide-react";

export default function HeroSection({
  name,
  tagline,
  address,
  mapUrl,
}: {
  name?: string;
  tagline?: string;
  address?: string;
  mapUrl?: string;
  phone?: string;
}) {
  const safeMapUrl = safeExternalHref(mapUrl);

  return (
    <section className="relative w-full overflow-hidden pt-20 pb-12 sm:pt-28 sm:pb-16">
      {/* Visible Barber Desk Entrance Button (Top Corner) */}
      <div className="absolute top-4 left-4 sm:top-6 sm:left-6 z-20">
        <Link prefetch={false}
          href="/admin"
          className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-neutral-950/80 px-4 py-2.5 sm:px-5 sm:py-3 text-xs sm:text-sm font-black text-amber-300 shadow-[0_8px_30px_rgba(0,0,0,0.6)] backdrop-blur-xl hover:bg-amber-400 hover:text-neutral-950 hover:border-amber-300 active:scale-95 transition"
        >
          <LayoutDashboard className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
          <span>ورود آرایشگر</span>
        </Link>
      </div>

      {/* Background Image */}
      <div className="absolute inset-0 z-0" aria-hidden="true">
        <Image
          src="https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=2000&q=85"
          alt=""
          fill
          priority
          sizes="100vw"
          quality={75}
          className="object-cover object-center opacity-70 contrast-105 pointer-events-none select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070707]/80 via-black/45 to-[#070707]" />
      </div>

      <div className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6">
        {/* Brand Logo Emblem */}
        <div className="mx-auto mb-4 flex justify-center">
          <BrandLogo size="lg" priority />
        </div>

        {/* Brand Title */}
        <h1 className="mx-auto max-w-2xl text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-white leading-snug drop-shadow-[0_4px_28px_rgba(0,0,0,0.9)]">
          {tagline || "پیرایش مو و ریش در مو کات"}
        </h1>

        {/* Clean Actions: Primary Booking CTA + Symmetrical Secondary Grid */}
        <nav aria-label="دسترسی سریع صفحه اصلی" className="mt-8 mx-auto max-w-2xl space-y-3.5">
          <div className="flex justify-center">
            <a
              href="#booking"
              className="flex w-full sm:w-auto sm:min-w-[260px] items-center justify-center gap-2.5 rounded-2xl bg-white px-8 py-4 text-base font-black text-black shadow-[0_0_32px_rgba(255,255,255,0.28)] hover:bg-neutral-200 active:scale-[0.98] transition"
            >
              <Scissors className="h-5 w-5" aria-hidden="true" />
              <span>رزرو نوبت</span>
            </a>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            <Link prefetch={false}
              href="/gallery"
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] px-4 py-3.5 text-sm font-semibold text-white shadow-sm backdrop-blur-md hover:bg-white/15 hover:border-white/30 active:scale-[0.98] transition"
            >
              <Camera className="h-4 w-4 text-neutral-300 shrink-0" aria-hidden="true" />
              <span>گالری مدل مو</span>
            </Link>

            <Link prefetch={false}
              href="/my"
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] px-4 py-3.5 text-sm font-semibold text-white shadow-sm backdrop-blur-md hover:bg-white/15 hover:border-white/30 active:scale-[0.98] transition"
            >
              <User className="h-4 w-4 text-neutral-300 shrink-0" aria-hidden="true" />
              <span>نوبت‌های من</span>
            </Link>

            <a
              href="#discounts"
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] px-4 py-3.5 text-sm font-semibold text-white shadow-sm backdrop-blur-md hover:bg-white/15 hover:border-white/30 active:scale-[0.98] transition"
            >
              <Tag className="h-4 w-4 text-neutral-300 shrink-0" aria-hidden="true" />
              <span>تخفیف‌ها</span>
            </a>

            <a
              href="#products"
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] px-4 py-3.5 text-sm font-semibold text-white shadow-sm backdrop-blur-md hover:bg-white/15 hover:border-white/30 active:scale-[0.98] transition"
            >
              <ShoppingBag className="h-4 w-4 text-neutral-300 shrink-0" aria-hidden="true" />
              <span>محصولات</span>
            </a>
          </div>
        </nav>

        {/* Location */}
        {address && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-neutral-300">
            {safeMapUrl ? (
              <a
                href={safeMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-1.5 transition hover:text-white"
                title="مسیریابی به سالن روی نقشه"
              >
                <MapPin className="h-3.5 w-3.5 text-neutral-300 transition group-hover:text-amber-400" aria-hidden="true" />
                <span className="underline decoration-white/30 underline-offset-4 group-hover:decoration-white">
                  {address}
                </span>
              </a>
            ) : (
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
                <span>{address}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
