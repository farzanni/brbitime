"use client";

import { useState, useRef, useMemo } from "react";
import Link from "next/link";
import {
  GALLERY_CATEGORY_LABELS,
  type GalleryCategory,
  type GalleryItem,
  type ServiceItem,
} from "@/lib/shop";
import { toPersianDigits } from "@/lib/booking";
import {
  saveGalleryItem,
  deleteGalleryItem,
  toggleGalleryItemVisibility,
  moveGalleryItem,
  restoreDefaultGallery,
} from "@/app/actions";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Upload,
} from "lucide-react";

const CATEGORY_OPTIONS: Array<{ value: GalleryCategory; label: string }> = [
  { value: "fade", label: GALLERY_CATEGORY_LABELS.fade },
  { value: "classic", label: GALLERY_CATEGORY_LABELS.classic },
  { value: "crop", label: GALLERY_CATEGORY_LABELS.crop },
  { value: "beard", label: GALLERY_CATEGORY_LABELS.beard },
  { value: "salon", label: GALLERY_CATEGORY_LABELS.salon },
];

const MAX_DIMENSION = 1400;

async function prepareImageForUpload(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    return file;
  }

  if (file.size <= 600 * 1024 && (file.type === "image/webp" || file.type === "image/jpeg")) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const targetType = file.type === "image/png" ? "image/webp" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetType, 0.85)
    );
    if (!blob) return file;

    const ext = targetType === "image/webp" ? "webp" : "jpg";
    return new File([blob], `gallery-${Date.now()}.${ext}`, { type: targetType });
  } catch {
    return file;
  }
}

async function uploadGalleryFile(file: File): Promise<string> {
  const prepared = await prepareImageForUpload(file);
  const body = new FormData();
  body.append("file", prepared);

  const res = await fetch("/api/admin/gallery/upload", {
    method: "POST",
    body,
  });

  const data = (await res.json().catch(() => ({}))) as {
    imageUrl?: string;
    error?: string;
  };

  if (!res.ok || !data.imageUrl) {
    throw new Error(data.error || "آپلود تصویر ناموفق بود");
  }

  return data.imageUrl;
}

function resolveBookingLabel(item: GalleryItem, services: ServiceItem[]): string {
  if (item.bookingService === "none") return "رزرو عمومی";
  if (item.bookingService) {
    return services.find((s) => s.id === item.bookingService)?.name ?? item.bookingService;
  }
  const cat = item.category ?? "salon";
  if (cat === "beard") return "خودکار (اصلاح ریش)";
  if (cat === "fade" || cat === "classic" || cat === "crop") return "خودکار (اصلاح مو)";
  return "خودکار (رزرو عمومی)";
}

function GalleryItemCard({
  item,
  index,
  total,
  services,
}: {
  item: GalleryItem;
  index: number;
  total: number;
  services: ServiceItem[];
}) {
  const [editing, setEditing] = useState(false);
  const [imageUrl, setImageUrl] = useState(item.imageUrl);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const category =
    item.category && item.category in GALLERY_CATEGORY_LABELS ? item.category : "salon";
  const categoryLabel = item.categoryLabel?.trim() || GALLERY_CATEGORY_LABELS[category];

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const uploadedUrl = await uploadGalleryFile(file);
      setImageUrl(uploadedUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "خطا در آپلود تصویر");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <article
      className={`overflow-hidden rounded-3xl border bg-neutral-950 flex flex-col justify-between transition ${
        item.hidden ? "border-neutral-800/60 opacity-75" : "border-neutral-800"
      }`}
    >
      <div className="relative aspect-[4/3] w-full bg-neutral-900 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={item.title}
          className={`h-full w-full object-cover object-center transition ${
            item.hidden ? "grayscale opacity-60" : ""
          }`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30" />
        <div className="absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full border border-white/20 bg-black/65 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
              {categoryLabel}
            </span>
            {item.hidden && (
              <span className="rounded-full border border-red-500/40 bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-200 backdrop-blur-md">
                مخفی در سایت
              </span>
            )}
          </div>
          {item.tag && (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 backdrop-blur-md">
              {item.tag}
            </span>
          )}
        </div>
        <div className="absolute bottom-3 inset-x-3 space-y-1">
          <h3 className="text-sm font-bold text-white leading-snug">{item.title}</h3>
          {item.subtitle && (
            <p className="text-[11px] text-neutral-300 line-clamp-2 leading-relaxed">
              {item.subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* Booking link summary + quick actions */}
        <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-400 border-b border-neutral-900 pb-2.5">
          <span className="inline-flex items-center gap-1 truncate">
            <Scissors className="h-3 w-3 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="truncate">رزرو: {resolveBookingLabel(item, services)}</span>
          </span>
          <span className="font-mono text-[10px] text-neutral-500 shrink-0">
            #{toPersianDigits(String(index + 1))}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-400/20 transition"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{editing ? "بستن" : "ویرایش / تغییر عکس"}</span>
          </button>

          <div className="flex items-center gap-1">
            <form action={moveGalleryItem}>
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="direction" value="up" />
              <button
                type="submit"
                disabled={index === 0}
                aria-label={`انتقال ${item.title} به جلو`}
                title="انتقال به جلو"
                className="rounded-xl border border-white/10 bg-white/5 p-1.5 text-neutral-300 hover:bg-white/10 hover:text-white disabled:opacity-30 transition"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>

            <form action={moveGalleryItem}>
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="direction" value="down" />
              <button
                type="submit"
                disabled={index === total - 1}
                aria-label={`انتقال ${item.title} به عقب`}
                title="انتقال به عقب"
                className="rounded-xl border border-white/10 bg-white/5 p-1.5 text-neutral-300 hover:bg-white/10 hover:text-white disabled:opacity-30 transition"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>

            <form action={toggleGalleryItemVisibility}>
              <input type="hidden" name="id" value={item.id} />
              <button
                type="submit"
                aria-label={item.hidden ? `نمایش ${item.title}` : `مخفی کردن ${item.title}`}
                title={item.hidden ? "نمایش در سایت" : "مخفی کردن در سایت"}
                className={`rounded-xl border p-1.5 transition ${
                  item.hidden
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                    : "border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {item.hidden ? (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </form>

            <form action={deleteGalleryItem}>
              <input type="hidden" name="id" value={item.id} />
              <button
                type="submit"
                aria-label={`حذف عکس ${item.title}`}
                className="rounded-xl border border-red-500/20 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20 transition"
                title="حذف از گالری"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>

        {editing && (
          <form action={saveGalleryItem} className="space-y-3 border-t border-neutral-800 pt-3">
            <input type="hidden" name="id" value={item.id} />

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleFileChange}
                  className="hidden"
                  id={`upload-edit-${item.id}`}
                />
                <label
                  htmlFor={`upload-edit-${item.id}`}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 transition"
                >
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" aria-hidden="true" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  )}
                  <span>{uploading ? "در حال آپلود..." : "آپلود عکس جدید"}</span>
                </label>
                <span className="text-[11px] text-neutral-500">یا لینک تصویر را تغییر دهید</span>
              </div>

              {uploadError && (
                <p role="alert" className="text-[11px] text-red-400">
                  {uploadError}
                </p>
              )}

              <input
                required
                name="imageUrl"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                dir="ltr"
                aria-label="آدرس تصویر"
                placeholder="https://... یا /api/gallery/image/..."
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-left font-mono text-xs text-white outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">عنوان مدل / عکس</label>
              <input
                required
                name="title"
                defaultValue={item.title}
                aria-label="عنوان عکس"
                placeholder="عنوان عکس"
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-neutral-400">دسته‌بندی فیلتر</label>
                <select
                  name="category"
                  defaultValue={category}
                  aria-label="دسته‌بندی"
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-neutral-400">
                  متن نشان دسته‌بندی (اختیاری)
                </label>
                <input
                  name="categoryLabel"
                  defaultValue={item.categoryLabel ?? ""}
                  aria-label="متن نشان دسته‌بندی"
                  placeholder={GALLERY_CATEGORY_LABELS[category]}
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-neutral-400">
                  برچسب ویژه (مثل محبوب‌ترین / ترند ۲۰۲۶)
                </label>
                <input
                  name="tag"
                  defaultValue={item.tag}
                  aria-label="برچسب"
                  placeholder="خالی = بدون برچسب"
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-neutral-400">
                  دکمه «رزرو این مدل»
                </label>
                <select
                  name="bookingService"
                  defaultValue={item.bookingService ?? ""}
                  aria-label="خدمت مرتبط برای رزرو"
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                >
                  <option value="">خودکار بر اساس دسته‌بندی</option>
                  <option value="none">فرم رزرو عمومی (بدون پیش‌انتخاب)</option>
                  {services.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {svc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">توضیحات مدل</label>
              <textarea
                name="subtitle"
                rows={2}
                defaultValue={item.subtitle}
                aria-label="توضیحات"
                placeholder="توضیحات درباره مدل مو یا فضای سالن..."
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400 resize-y"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
              <input
                type="checkbox"
                name="hidden"
                defaultChecked={Boolean(item.hidden)}
                className="h-4 w-4 rounded border-neutral-700 bg-neutral-900 accent-amber-400"
              />
              <span>مخفی کردن موقت این عکس در گالری سایت</span>
            </label>

            <button
              type="submit"
              disabled={uploading}
              className="w-full rounded-xl bg-amber-400 py-2 text-xs font-bold text-neutral-950 hover:bg-amber-300 disabled:opacity-50 transition"
            >
              ذخیره تغییرات عکس
            </button>
          </form>
        )}
      </div>
    </article>
  );
}

export default function AdminGallerySection({
  gallery,
  services,
}: {
  gallery: GalleryItem[];
  services: ServiceItem[];
}) {
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploadingNew, setUploadingNew] = useState(false);
  const [newUploadError, setNewUploadError] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<"all" | GalleryCategory>("all");
  const newFileInputRef = useRef<HTMLInputElement>(null);

  const visibleCount = useMemo(
    () => gallery.filter((g) => !g.hidden).length,
    [gallery]
  );

  const filteredItems = useMemo(() => {
    if (filterCategory === "all") return gallery;
    return gallery.filter((g) => (g.category ?? "salon") === filterCategory);
  }, [gallery, filterCategory]);

  async function handleNewFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setNewUploadError(null);
    setUploadingNew(true);
    try {
      const uploadedUrl = await uploadGalleryFile(file);
      setNewImageUrl(uploadedUrl);
    } catch (err) {
      setNewUploadError(err instanceof Error ? err.message : "خطا در آپلود تصویر");
    } finally {
      setUploadingNew(false);
      if (newFileInputRef.current) newFileInputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Camera className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <span>مدیریت کامل گالری تصاویر سایت</span>
          </h2>
          <p className="mt-1 text-xs text-neutral-400">
            تمامی عکس‌های نمایش داده شده در صفحه گالری سایت ({toPersianDigits(String(visibleCount))} فعال از {toPersianDigits(String(gallery.length))} تصویر) را اینجا ویرایش، جایگزین، مرتب یا آپلود کنید.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form action={restoreDefaultGallery}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-neutral-200 hover:border-white/30 hover:text-white transition"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>بازگردانی مدل‌های پیش‌فرض</span>
            </button>
          </form>

          <Link
            href="/gallery"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-amber-400/20 transition"
          >
            <span>مشاهده گالری در سایت</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Add / Upload New Photo */}
      <section className="rounded-3xl border border-neutral-800 bg-neutral-900/70 p-6">
        <div className="mb-4 flex items-center gap-2 border-b border-neutral-800 pb-3">
          <ImagePlus className="h-5 w-5 text-amber-400" aria-hidden="true" />
          <h3 className="text-base font-bold text-white">آپلود و افزودن عکس جدید به گالری</h3>
        </div>

        <form action={saveGalleryItem} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Upload Dropzone / Preview */}
            <div className="space-y-2">
              <input
                ref={newFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleNewFileChange}
                className="hidden"
                id="upload-new-gallery-image"
              />
              <label
                htmlFor="upload-new-gallery-image"
                className="relative flex aspect-[4/3] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-neutral-700 bg-neutral-950 text-center hover:border-amber-400/60 transition"
              >
                {newImageUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={newImageUrl}
                      alt="پیش‌نمایش عکس جدید"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-2 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                      تغییر فایل انتخابی
                    </span>
                  </>
                ) : (
                  <div className="space-y-2 p-4">
                    {uploadingNew ? (
                      <Loader2 className="mx-auto h-7 w-7 animate-spin text-amber-400" aria-hidden="true" />
                    ) : (
                      <Upload className="mx-auto h-7 w-7 text-amber-400" aria-hidden="true" />
                    )}
                    <p className="text-xs font-bold text-white">
                      {uploadingNew ? "در حال آپلود تصویر..." : "انتخاب و آپلود عکس از دستگاه"}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      JPG، PNG، WebP (حداکثر ۵ مگابایت)
                    </p>
                  </div>
                )}
              </label>

              {newUploadError && (
                <p role="alert" className="text-xs text-red-400">
                  {newUploadError}
                </p>
              )}
            </div>

            {/* Metadata Fields */}
            <div className="md:col-span-2 space-y-3">
              <div>
                <label htmlFor="new-gallery-url" className="mb-1 block text-xs text-neutral-300">
                  لینک تصویر (پس از آپلود خودکار پر می‌شود یا لینک مستقیم وارد کنید)
                </label>
                <input
                  id="new-gallery-url"
                  required
                  name="imageUrl"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  dir="ltr"
                  placeholder="https://... یا از دکمه سمت راست آپلود کنید"
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-left font-mono text-xs text-white outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-gallery-title" className="mb-1 block text-xs text-neutral-300">
                    عنوان مدل / عکس *
                  </label>
                  <input
                    id="new-gallery-title"
                    required
                    name="title"
                    placeholder="مثال: اسکین فید مدرن"
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label htmlFor="new-gallery-category" className="mb-1 block text-xs text-neutral-300">
                    دسته‌بندی گالری
                  </label>
                  <select
                    id="new-gallery-category"
                    name="category"
                    defaultValue="fade"
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="new-gallery-cat-label" className="mb-1 block text-xs text-neutral-300">
                    نشان دسته‌بندی (اختیاری)
                  </label>
                  <input
                    id="new-gallery-cat-label"
                    name="categoryLabel"
                    placeholder="مثال: فید و سایه"
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label htmlFor="new-gallery-tag" className="mb-1 block text-xs text-neutral-300">
                    برچسب ویژه (اختیاری)
                  </label>
                  <input
                    id="new-gallery-tag"
                    name="tag"
                    placeholder="مثال: محبوب‌ترین / ترند ۲۰۲۶"
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label htmlFor="new-gallery-booking" className="mb-1 block text-xs text-neutral-300">
                    خدمت دکمه «رزرو این مدل»
                  </label>
                  <select
                    id="new-gallery-booking"
                    name="bookingService"
                    defaultValue=""
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  >
                    <option value="">خودکار بر اساس دسته‌بندی</option>
                    <option value="none">فرم رزرو عمومی</option>
                    {services.map((svc) => (
                      <option key={svc.id} value={svc.id}>
                        {svc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="new-gallery-subtitle" className="mb-1 block text-xs text-neutral-300">
                  توضیحات مدل (اختیاری)
                </label>
                <textarea
                  id="new-gallery-subtitle"
                  name="subtitle"
                  rows={2}
                  placeholder="توضیحات درباره مدل مو، جزئیات اجرا یا فضای سالن..."
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-xs text-white outline-none focus:border-amber-400 resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    name="hidden"
                    className="h-4 w-4 rounded border-neutral-700 bg-neutral-950 accent-amber-400"
                  />
                  <span>ثبت به صورت مخفی (بعداً نمایش داده شود)</span>
                </label>

                <button
                  type="submit"
                  disabled={uploadingNew || !newImageUrl}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-neutral-950 hover:bg-amber-300 disabled:opacity-50 transition"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>افزودن عکس به گالری</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      </section>

      {/* Existing Gallery Photos + Category Filter */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-3">
          <h3 className="text-base font-bold text-white">
            تمام تصاویر گالری سایت ({toPersianDigits(String(filteredItems.length))})
          </h3>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="فیلتر دسته‌بندی تصاویر">
            <button
              type="button"
              onClick={() => setFilterCategory("all")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                filterCategory === "all"
                  ? "bg-amber-400 text-neutral-950"
                  : "border border-white/10 bg-white/5 text-neutral-300 hover:text-white"
              }`}
            >
              همه ({toPersianDigits(String(gallery.length))})
            </button>
            {CATEGORY_OPTIONS.map((opt) => {
              const count = gallery.filter((g) => (g.category ?? "salon") === opt.value).length;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFilterCategory(opt.value)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    filterCategory === opt.value
                      ? "bg-amber-400 text-neutral-950"
                      : "border border-white/10 bg-white/5 text-neutral-300 hover:text-white"
                  }`}
                >
                  {opt.label} ({toPersianDigits(String(count))})
                </button>
              );
            })}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-neutral-800 bg-neutral-900/30 p-12 text-center text-sm text-neutral-500">
            هیچ عکسی در این دسته‌بندی وجود ندارد.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => {
              const realIdx = gallery.findIndex((g) => g.id === item.id);
              return (
                <GalleryItemCard
                  key={item.id}
                  item={item}
                  index={realIdx >= 0 ? realIdx : 0}
                  total={gallery.length}
                  services={services}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
