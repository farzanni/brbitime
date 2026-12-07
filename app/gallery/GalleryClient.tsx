"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import BrandLogo from "../BrandLogo";
import ModalDialog from "../components/ModalDialog";
import {
  DEFAULT_GALLERY,
  GALLERY_CATEGORY_LABELS,
  type GalleryItem,
  sanitizeInstagramHandle,
} from "@/lib/shop";
import { toPersianDigits } from "@/lib/booking";
import {
  ArrowRight,
  Scissors,
  X,
  Sparkles,
  Phone,
  Camera,
  CheckCircle2,
  User,
} from "lucide-react";

export interface HaircutStyle {
  id: string;
  title: string;
  category: "all" | "fade" | "classic" | "crop" | "beard" | "salon";
  categoryLabel: string;
  tag: string;
  description: string;
  imageUrl: string;
  bookingService?: string;
}

const CATEGORIES = [
  { id: "all", label: "همه مدل‌ها" },
  { id: "fade", label: "فید و سایه‌زنی" },
  { id: "classic", label: "کلاسیک و رسمی" },
  { id: "crop", label: "کراپ و مدرن" },
  { id: "beard", label: "اصلاح و ریش" },
  { id: "salon", label: "محیط سالن" },
] as const;

export default function GalleryClient({
  shopName,
  shopPhone,
  shopAddress,
  shopInstagram,
  customGallery,
}: {
  shopName: string;
  shopPhone: string;
  shopAddress?: string;
  shopInstagram?: string;
  customGallery?: GalleryItem[];
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [activeModalItem, setActiveModalItem] = useState<HaircutStyle | null>(null);
  const instagramHandle = sanitizeInstagramHandle(shopInstagram);

  const getBookingHref = (item: HaircutStyle) => {
    if (item.bookingService === "none") return "/#booking";
    if (item.bookingService) {
      return `/?service=${encodeURIComponent(item.bookingService)}#booking`;
    }
    if (item.category === "beard") return "/?service=beard#booking";
    if (item.category === "fade" || item.category === "classic" || item.category === "crop") {
      return "/?service=haircut#booking";
    }
    return "/#booking";
  };

  const allStyles: HaircutStyle[] = useMemo(() => {
    const source = customGallery ?? DEFAULT_GALLERY;
    return source
      .filter((item) => !item.hidden)
      .map((item) => {
        const category =
          item.category && item.category in GALLERY_CATEGORY_LABELS
            ? item.category
            : "salon";
        return {
          id: item.id,
          title: item.title,
          category,
          categoryLabel: item.categoryLabel?.trim() || GALLERY_CATEGORY_LABELS[category],
          tag: item.tag?.trim() || "",
          description: item.subtitle?.trim() || "از نمونه کارهای انجام شده در سالن",
          imageUrl: item.imageUrl,
          bookingService: item.bookingService,
        };
      });
  }, [customGallery]);

  const filteredStyles = useMemo(() => {
    if (selectedCategory === "all") return allStyles;
    return allStyles.filter((s) => s.category === selectedCategory);
  }, [allStyles, selectedCategory]);

  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col bg-[#0a0a0b] text-[#f4f1ea] selection:bg-[#d4b982] selection:text-[#0a0a0b]"
    >
      {/* Top Luxury Glass Header */}
      <header className="sticky top-0 z-40 border-b border-[#d4b982]/15 bg-[#0a0a0b]/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#c7c2b7] hover:text-[#e7cfa0] transition group"
          >
            <ArrowRight
              className="h-4 w-4 text-[#d4b982] transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
            <span>بازگشت به صفحه اصلی</span>
          </Link>

          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <span className="font-black text-sm text-[#f8f5ee] hidden sm:inline">
              {shopName}
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/my"
              className="hidden sm:flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-[#e6e1d6] hover:border-[#d4b982]/35 hover:text-[#e7cfa0] transition"
            >
              <User className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
              <span>نوبت‌های من</span>
            </Link>
            <Link
              href="/#booking"
              className="champagne-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black active:scale-95 transition"
            >
              <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
              <span>رزرو نوبت</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 space-y-10">
        {/* Editorial Header */}
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#d4b982]/30 bg-[#d4b982]/10 px-4 py-1.5 text-xs font-bold text-[#e7cfa0] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
            <span>ژورنال تخصصی مدل مو و نمونه کارها</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-[#f8f5ee] tracking-tight">
            گالری مدل موی {shopName}
          </h1>

          <p className="text-xs sm:text-sm text-[#a8a49c] leading-relaxed">
            مجموعه‌ای از برترین مدل‌های اصلاح موی مردانه، فیدهای میلی‌متری، کراپ، استایل کلاسیک و فرم‌دهی ریش. مدل مورد علاقه خود را انتخاب کرده و مستقیم رزرو نمایید.
          </p>
        </div>

        {/* Category Filters */}
        <div
          role="group"
          aria-label="فیلتر دسته‌بندی مدل مو"
          className="flex flex-wrap items-center justify-center gap-2.5 pt-2"
        >
          {CATEGORIES.map((cat) => {
            const count =
              cat.id === "all"
                ? allStyles.length
                : allStyles.filter((s) => s.category === cat.id).length;
            const isActive = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition active:scale-95 ${
                  isActive
                    ? "champagne-btn"
                    : "border border-white/10 bg-[#141418] text-[#c7c2b7] hover:border-[#d4b982]/40 hover:text-[#e7cfa0]"
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                    isActive
                      ? "bg-[#0a0a0b]/15 text-[#0a0a0b]"
                      : "bg-white/10 text-[#d4b982]"
                  }`}
                >
                  {toPersianDigits(String(count))}
                </span>
              </button>
            );
          })}
        </div>

        {/* Gallery Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filteredStyles.map((item) => (
            <article
              key={item.id}
              className="luxury-card luxury-card-hover group relative flex flex-col overflow-hidden rounded-3xl"
            >
              <button
                type="button"
                onClick={() => setActiveModalItem(item)}
                aria-label={`مشاهده جزئیات ${item.title}`}
                className="relative aspect-[4/5] w-full overflow-hidden bg-[#121215] text-right cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4b982]"
              >
                <Image
                  src={item.imageUrl}
                  alt={item.title}
                  fill
                  unoptimized={
                    item.imageUrl.startsWith("/api/gallery/image/") ||
                    !item.imageUrl.startsWith("https://images.unsplash.com")
                  }
                  sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0b]/92 via-[#0a0a0b]/25 to-[#0a0a0b]/30 opacity-85 group-hover:opacity-95 transition-opacity" />

                <div className="absolute top-3.5 right-3.5 left-3.5 flex items-center justify-between gap-2">
                  <span className="rounded-full border border-white/15 bg-[#0a0a0b]/70 px-2.5 py-1 text-[10px] font-bold text-[#f4f1ea] backdrop-blur-md">
                    {item.categoryLabel}
                  </span>
                  {item.tag && (
                    <span className="rounded-full border border-[#d4b982]/40 bg-[#d4b982]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#f0dcaf] backdrop-blur-md">
                      {item.tag}
                    </span>
                  )}
                </div>

                <div className="absolute bottom-3.5 inset-x-3.5 space-y-1">
                  <h2 className="text-sm font-black text-[#f8f5ee] leading-snug drop-shadow-md group-hover:text-[#e7cfa0] transition">
                    {item.title}
                  </h2>
                  <p className="text-[11px] text-[#c7c2b7] line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </button>

              <div className="p-3.5 bg-[#121215] border-t border-[#d4b982]/12 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveModalItem(item)}
                  className="text-[11px] font-semibold text-[#a8a49c] hover:text-[#e7cfa0] transition"
                >
                  مشاهده جزئیات
                </button>
                <Link
                  href={getBookingHref(item)}
                  className="flex items-center gap-1.5 rounded-xl border border-[#d4b982]/35 bg-[#d4b982]/12 px-3 py-1.5 text-[11px] font-bold text-[#e7cfa0] hover:bg-[#d4b982] hover:text-[#0a0a0b] transition"
                >
                  <Scissors className="h-3 w-3" aria-hidden="true" />
                  <span>رزرو این مدل</span>
                </Link>
              </div>
            </article>
          ))}
        </div>

        {/* Bottom CTA Banner */}
        <div className="luxury-card relative overflow-hidden rounded-3xl p-8 sm:p-12 text-center">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-gold"
            aria-hidden="true"
          />
          <div className="mx-auto max-w-lg space-y-4">
            <div
              className="inline-flex h-13 w-13 items-center justify-center rounded-2xl border border-[#d4b982]/30 bg-[#d4b982]/10 text-[#e7cfa0] mb-1"
              aria-hidden="true"
            >
              <Scissors className="h-6 w-6" />
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-[#f8f5ee]">
              مدل موی مورد نظرتان را پیدا کردید؟
            </h2>

            <p className="text-xs sm:text-sm text-[#a8a49c] leading-relaxed">
              همین حالا به صورت آنلاین و در کمتر از ۲ دقیقه نوبت خود را ثبت کنید تا در روز و ساعت دلخواه، پیرایش شما انجام شود.
            </p>

            <div className="pt-2">
              <Link
                href="/#booking"
                className="champagne-btn inline-flex items-center gap-2 rounded-2xl px-8 py-3.5 text-sm font-black active:scale-95 transition"
              >
                <Scissors className="h-4 w-4" aria-hidden="true" />
                <span>رزرو آنلاین وقت در سالن</span>
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Lightbox / Detail Modal */}
      <ModalDialog
        open={Boolean(activeModalItem)}
        onClose={() => setActiveModalItem(null)}
        labelledBy="gallery-modal-title"
        maxWidthClass="max-w-lg"
      >
        {activeModalItem && (
          <div
            dir="rtl"
            className="luxury-card relative w-full overflow-hidden rounded-3xl shadow-2xl"
          >
            <button
              type="button"
              autoFocus
              onClick={() => setActiveModalItem(null)}
              className="absolute top-4 left-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#0a0a0b]/80 text-[#f4f1ea] border border-[#d4b982]/30 hover:bg-[#d4b982] hover:text-[#0a0a0b] transition"
              aria-label="بستن"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full bg-[#121215]">
              <Image
                src={activeModalItem.imageUrl}
                alt={activeModalItem.title}
                fill
                unoptimized={
                  activeModalItem.imageUrl.startsWith("/api/gallery/image/") ||
                  !activeModalItem.imageUrl.startsWith("https://images.unsplash.com")
                }
                sizes="(max-width: 640px) 100vw, 600px"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121215] via-transparent to-transparent" />
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-white/15 bg-white/10 px-3 py-0.5 text-xs font-bold text-[#f4f1ea]">
                  {activeModalItem.categoryLabel}
                </span>
                {activeModalItem.tag && (
                  <span className="rounded-full border border-[#d4b982]/35 bg-[#d4b982]/12 px-2.5 py-0.5 text-xs font-bold text-[#e7cfa0]">
                    {activeModalItem.tag}
                  </span>
                )}
              </div>

              <h1 id="gallery-modal-title" className="text-lg font-black text-[#f8f5ee]">
                {activeModalItem.title}
              </h1>

              <p className="text-xs sm:text-sm text-[#c7c2b7] leading-relaxed">
                {activeModalItem.description}
              </p>

              <div className="rounded-2xl border border-[#d4b982]/20 bg-[#0d0d10] p-3.5 text-xs text-[#c7c2b7] space-y-1">
                <div className="flex items-center gap-1.5 text-[#f8f5ee] font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>اجرا توسط آرایشگر متخصص در سالن {shopName}</span>
                </div>
                <p className="text-[11px] text-[#9e9a92] pr-5.5">
                  کافیست هنگام مراجعه، این تصویر را به آرایشگر نشان دهید تا فرم صورت شما بررسی و اجرا شود.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <Link
                  href={getBookingHref(activeModalItem)}
                  onClick={() => setActiveModalItem(null)}
                  className="champagne-btn flex flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 text-xs sm:text-sm font-black transition active:scale-95"
                >
                  <Scissors className="h-4 w-4" aria-hidden="true" />
                  <span>رزرو وقت برای این مدل</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setActiveModalItem(null)}
                  className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3.5 text-xs font-semibold text-[#c7c2b7] hover:text-white transition"
                >
                  بستن
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Footer */}
      <footer className="border-t border-[#d4b982]/15 mt-16 py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#9e9a92]">
          <p className="font-bold text-[#e6e1d6]">
            © {new Date().getFullYear()} {shopName}
          </p>

          <nav aria-label="لینک‌های فوتر گالری" className="flex flex-wrap items-center gap-5">
            <Link href="/" className="text-[#c7c2b7] hover:text-[#e7cfa0] transition">
              صفحه اصلی
            </Link>
            <Link href="/my" className="text-[#c7c2b7] hover:text-[#e7cfa0] transition">
              نوبت‌های من
            </Link>
            <a
              href={`tel:${shopPhone}`}
              className="flex items-center gap-1.5 text-[#c7c2b7] hover:text-[#e7cfa0] transition font-mono"
            >
              <Phone className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
              <span dir="ltr">{shopPhone}</span>
            </a>

            {instagramHandle && (
              <a
                href={`https://instagram.com/${instagramHandle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-[#c7c2b7] hover:text-[#e7cfa0] transition font-mono"
              >
                <Camera className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                <span dir="ltr">@{instagramHandle}</span>
              </a>
            )}

            {shopAddress && (
              <span className="hidden md:inline text-[#9e9a92]">
                {shopAddress}
              </span>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
