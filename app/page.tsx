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
      className="min-h-screen flex flex-col text-white selection:bg-white selection:text-black"
    >
      <a
        href="#booking"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-black focus:shadow-lg"
      >
        پرش به فرم رزرو نوبت
      </a>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />

      <GlassyHeader phone={shop.phone} shopName={shop.name} />

      <main id="main-content" className="relative flex-1">
        <HeroSection
          name={shop.name}
          tagline={shop.tagline}
          address={shop.address}
          mapUrl={safeMapUrl ?? undefined}
          phone={shop.phone}
        />

        <div className="relative mx-auto max-w-5xl px-4 pb-24 sm:px-6 space-y-20">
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
            <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-white/12">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
                  <Sparkles className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  <span>رزرو مستقیم بدون تماس تلفنی</span>
                </span>
                <h2 className="mt-0.5 text-lg sm:text-xl font-black text-white">
                  رزرو وقت آنلاین
                </h2>
              </div>
              <p className="text-xs text-zinc-400">
                روز، خدمت و ساعت دلخواه خود را در چهار گام ساده انتخاب کنید
              </p>
            </div>

            <Suspense fallback={null}>
              <ErrorBanner />
            </Suspense>

            <BookingForm minDate={iranToday()} />
          </section>

          {/* 4. Sculpted Carrara-Accented Lookbook Banner */}
          <aside className="marble-slab marble-slab-hover relative overflow-hidden rounded-[30px] p-6 sm:p-9 text-center sm:text-right flex flex-col sm:flex-row items-center justify-between gap-6">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-vein"
              aria-hidden="true"
            />
            <div className="space-y-2">
              <div className="inline-flex items-center justify-center sm:justify-start gap-2 text-xs font-bold text-zinc-300">
                <Camera className="h-4 w-4 text-white" aria-hidden="true" />
                <span>ژورنال اختصاصی استایل</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                گالری مدل مو و نمونه کارهای سالن
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-xl leading-relaxed">
                مشاهده ده‌ها نمونه کار فید میلی‌متری، کراپ، استایل کلاسیک و فرم‌دهی ریش در صفحه اختصاصی گالری و رزرو مستقیم مدل دلخواه.
              </p>
            </div>
            <Link
              href="/gallery"
              className="carrara-btn inline-flex shrink-0 items-center gap-2 rounded-2xl px-6 py-3.5 text-xs sm:text-sm font-black active:scale-95 transition"
            >
              <span>مشاهده گالری مدل‌ها</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </main>

      {/* 5. Architectural Marble Footer */}
      <footer className="relative mx-auto w-full max-w-5xl px-4 sm:px-6 border-t border-white/12 pt-8 pb-12 flex flex-wrap items-center justify-between gap-5 text-xs text-zinc-400">
        <div className="space-y-1">
          <p className="font-bold text-white">
            © {new Date().getFullYear()} {shop.name}
          </p>
          <p className="text-[11px] text-zinc-500">
            تمامی حقوق محفوظ است — رزرو آنلاین نوبت پیرایش
          </p>
        </div>

        <nav aria-label="لینک‌های فوتر" className="flex flex-wrap items-center gap-5">
          <Link href="/gallery" className="text-zinc-300 hover:text-white transition">
            گالری مدل مو
          </Link>
          <Link href="/my" className="text-zinc-300 hover:text-white transition">
            نوبت‌های من
          </Link>
          <a
            href={`tel:${shop.phone}`}
            className="flex items-center gap-1.5 text-zinc-300 hover:text-white transition"
          >
            <Phone className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            <span className="font-mono" dir="ltr">{shop.phone}</span>
          </a>

          {instagramHandle && (
            <a
              href={`https://instagram.com/${instagramHandle}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-zinc-300 hover:text-white transition"
            >
              <Camera className="h-3.5 w-3.5 text-white" aria-hidden="true" />
              <span className="font-mono" dir="ltr">@{instagramHandle}</span>
            </a>
          )}

          {safeMapUrl && (
            <a
              href={safeMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-zinc-300 hover:text-white transition"
            >
              <MapPin className="h-3.5 w-3.5 text-white" aria-hidden="true" />
              <span>مسیریابی نقشه</span>
            </a>
          )}

          <Link
            href="/admin"
            className="carrara-btn inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black active:scale-95 transition"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            <span>ورود آرایشگر (میز کار)</span>
          </Link>
        </nav>
      </footer>
    </div>
  );
}
