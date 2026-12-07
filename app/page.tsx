import { Suspense } from "react";
import Link from "next/link";
import BookingForm from "./BookingForm";
import ErrorBanner from "./ErrorBanner";
import ProductsSection from "./ProductsSection";
import EventsSection from "./EventsSection";
import HeroSection from "./HeroSection";
import GlassyHeader from "./GlassyHeader";
import { iranToday } from "@/lib/booking";
import {
  getBaseUrl,
  getShopConfig,
  safeExternalHref,
  sanitizeInstagramHandle,
} from "@/lib/shop";
import { Phone, Camera, MapPin, ArrowLeft, LayoutDashboard, Sparkles } from "lucide-react";

/**
 * Statically rendered + revalidated every 600s so Vercel serves it
 * straight from the edge cache, keeping TTFB minimal.
 */
export const revalidate = 600;

export default async function Home() {
  const shop = await getShopConfig();
  const baseUrl = getBaseUrl();
  const safeMapUrl = safeExternalHref(shop.mapUrl);
  const instagramHandle = sanitizeInstagramHandle(shop.instagram);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "HairSalon",
    name: shop.name,
    description: shop.tagline,
    url: baseUrl,
    image: `${baseUrl}/og.jpg`,
    telephone: shop.phone,
    address: {
      "@type": "PostalAddress",
      streetAddress: shop.address,
      addressCountry: "IR",
    },
    ...(instagramHandle
      ? { sameAs: [`https://instagram.com/${instagramHandle}`] }
      : {}),
    ...(safeMapUrl ? { hasMap: safeMapUrl } : {}),
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Saturday",
          "Sunday",
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
        ],
        opens: "09:00",
        closes: "13:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Saturday",
          "Sunday",
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
        ],
        opens: "16:00",
        closes: "22:00",
      },
    ],
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col bg-[#0a0a0b] text-[#f4f1ea] selection:bg-[#d4b982] selection:text-[#0a0a0b]"
    >
      {/* Skip link for keyboard & screen-reader users */}
      <a
        href="#booking"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-4 focus:z-50 focus:rounded-xl focus:bg-[#d4b982] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#0a0a0b] focus:shadow-lg"
      >
        پرش به فرم رزرو نوبت
      </a>

      {/* Structured Data (JSON-LD) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />

      {/* 1. Floating Glassy Header on scroll */}
      <GlassyHeader phone={shop.phone} shopName={shop.name} />

      <main id="main-content" className="relative flex-1">
        {/* Subtle ambient champagne depth */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[520px] w-[860px] rounded-full bg-[#d4b982]/[0.045] blur-3xl" />
        </div>

        {/* 2. Prestige Editorial Hero */}
        <HeroSection
          name={shop.name}
          tagline={shop.tagline}
          address={shop.address}
          mapUrl={safeMapUrl ?? undefined}
          phone={shop.phone}
        />

        <div className="relative mx-auto max-w-5xl px-4 pb-20 sm:px-6 space-y-20">
          {/* 1. Events and Discounts Section (First) */}
          <section id="discounts" className="scroll-mt-24">
            <EventsSection events={shop.events} />
          </section>

          {/* 2. Products Section (Then Products) */}
          <section id="products" className="scroll-mt-24">
            <ProductsSection products={shop.products} />
          </section>

          {/* 3. Taking a time / Booking Section (Then Taking a time) */}
          <section id="booking" className="scroll-mt-24 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#d4b982]/15">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#d4b982]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>رزرو مستقیم بدون تماس تلفنی</span>
                </span>
                <h2 className="mt-0.5 text-lg sm:text-xl font-black text-[#f8f5ee]">
                  رزرو وقت آنلاین
                </h2>
              </div>
              <p className="text-xs text-[#9e9a92]">
                روز، خدمت و ساعت دلخواه خود را در چهار گام ساده انتخاب کنید
              </p>
            </div>

            <Suspense fallback={null}>
              <ErrorBanner />
            </Suspense>

            <BookingForm minDate={iranToday()} />
          </section>

          {/* 4. Luxury Lookbook & Haircuts Gallery Banner */}
          <aside className="luxury-card luxury-card-hover relative overflow-hidden rounded-3xl p-6 sm:p-8 text-center sm:text-right flex flex-col sm:flex-row items-center justify-between gap-5">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-gold"
              aria-hidden="true"
            />
            <div className="space-y-2">
              <div className="inline-flex items-center justify-center sm:justify-start gap-2 text-xs font-bold text-[#d4b982]">
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>ژورنال اختصاصی استایل</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-[#f8f5ee]">
                گالری مدل مو و نمونه کارهای سالن
              </h2>
              <p className="text-xs sm:text-sm text-[#a8a49c] max-w-xl leading-relaxed">
                مشاهده ده‌ها نمونه کار فید میلی‌متری، کراپ، استایل کلاسیک و فرم‌دهی ریش در صفحه اختصاصی گالری و رزرو مستقیم مدل دلخواه.
              </p>
            </div>
            <Link
              href="/gallery"
              className="champagne-btn inline-flex shrink-0 items-center gap-2 rounded-2xl px-6 py-3.5 text-xs sm:text-sm font-black active:scale-95 transition"
            >
              <span>مشاهده گالری مدل‌ها</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </main>

      {/* 5. Minimalist Luxury Footer */}
      <footer className="relative mx-auto w-full max-w-5xl px-4 sm:px-6 border-t border-[#d4b982]/15 pt-8 pb-12 flex flex-wrap items-center justify-between gap-5 text-xs text-[#9e9a92]">
        <div className="space-y-1">
          <p className="font-bold text-[#e6e1d6]">
            © {new Date().getFullYear()} {shop.name}
          </p>
          <p className="text-[11px] text-[#7c7870]">
            تمامی حقوق محفوظ است — رزرو آنلاین نوبت پیرایش
          </p>
        </div>

        <nav aria-label="لینک‌های فوتر" className="flex flex-wrap items-center gap-5">
          <Link
            href="/gallery"
            className="text-[#c7c2b7] hover:text-[#e7cfa0] transition"
          >
            گالری مدل مو
          </Link>
          <Link
            href="/my"
            className="text-[#c7c2b7] hover:text-[#e7cfa0] transition"
          >
            نوبت‌های من
          </Link>
          <a
            href={`tel:${shop.phone}`}
            className="flex items-center gap-1.5 text-[#c7c2b7] hover:text-[#e7cfa0] transition"
          >
            <Phone className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
            <span className="font-mono" dir="ltr">{shop.phone}</span>
          </a>

          {instagramHandle && (
            <a
              href={`https://instagram.com/${instagramHandle}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-[#c7c2b7] hover:text-[#e7cfa0] transition"
            >
              <Camera className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
              <span className="font-mono" dir="ltr">@{instagramHandle}</span>
            </a>
          )}

          {safeMapUrl && (
            <a
              href={safeMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-[#c7c2b7] hover:text-[#e7cfa0] transition"
            >
              <MapPin className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
              <span>مسیریابی نقشه</span>
            </a>
          )}

          <Link
            href="/admin"
            className="inline-flex items-center gap-2 rounded-2xl border border-[#d4b982]/40 bg-[#d4b982]/12 px-4 py-2.5 text-xs font-black text-[#e7cfa0] shadow-lg shadow-black/40 hover:bg-[#d4b982] hover:text-[#0a0a0b] active:scale-95 transition"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            <span>ورود آرایشگر (میز کار)</span>
          </Link>
        </nav>
      </footer>
    </div>
  );
}
