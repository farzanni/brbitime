"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import {
  GALLERY_CATEGORY_LABELS,
  type GalleryCategory,
  type GalleryItem,
} from "@/lib/shop";
import { toPersianDigits } from "@/lib/booking";
import { saveGalleryItem, deleteGalleryItem } from "@/app/actions";
import {
  Camera,
  ExternalLink,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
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

  // If already small (< 600KB) and WebP/JPEG, upload as-is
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

function GalleryItemCard({ item }: { item: GalleryItem }) {
  const [editing, setEditing] = useState(false);
  const [imageUrl, setImageUrl] = useState(item.imageUrl);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const categoryLabel =
    item.category && item.category in GALLERY_CATEGORY_LABELS
      ? GALLERY_CATEGORY_LABELS[item.category]
      : GALLERY_CATEGORY_LABELS.salon;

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
    <article className="overflow-hidden rounded-3xl border border-neutral-800 bg-neutral-950 flex flex-col justify-between">
      <div className="relative aspect-[4/3] w-full bg-neutral-900 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={item.title}
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
        <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
          <span className="rounded-full border border-white/20 bg-black/65 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
            {categoryLabel}
          </span>
          {item.tag && (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 backdrop-blur-md">
              {item.tag}
            </span>
          )}
        </div>
        <div className="absolute bottom-3 inset-x-3">
          <h3 className="text-sm font-bold text-white leading-snug">{item.title}</h3>
          {item.subtitle && (
            <p className="mt-0.5 text-[11px] text-neutral-300 line-clamp-1">{item.subtitle}</p>
          )}
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-400/20 transition"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{editing ? "بستن ویرایش" : "تغییر عکس و ویرایش"}</span>
          </button>

          <form action={deleteGalleryItem}>
            <input type="hidden" name="id" value={item.id} />
            <button
              type="submit"
              aria-label={`حذف عکس ${item.title}`}
              className="inline-flex items-center gap-1 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/20 transition"
              title="حذف از گالری"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>حذف</span>
            </button>
          </form>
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

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                required
                name="title"
                defaultValue={item.title}
                aria-label="عنوان عکس"
                placeholder="عنوان عکس"
                className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
              />
              <select
                name="category"
                defaultValue={item.category ?? "salon"}
                aria-label="دسته‌بندی"
                className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                name="tag"
                defaultValue={item.tag}
                aria-label="برچسب"
                placeholder="برچسب (مثال: ترند ۲۰۲۶)"
                className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
              />
              <input
                name="subtitle"
                defaultValue={item.subtitle}
                aria-label="توضیحات کوتاه"
                placeholder="توضیحات کوتاه..."
                className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>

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

export default function AdminGallerySection({ gallery }: { gallery: GalleryItem[] }) {
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploadingNew, setUploadingNew] = useState(false);
  const [newUploadError, setNewUploadError] = useState<string | null>(null);
  const newFileInputRef = useRef<HTMLInputElement>(null);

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
            <span>مدیریت گالری تصاویر سالن</span>
          </h2>
          <p className="mt-1 text-xs text-neutral-400">
            عکس‌های گالری سایت را آپلود کنید، تغییر دهید، دسته‌بندی کنید یا حذف نمایید.
          </p>
        </div>

        <Link
          href="/gallery"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-neutral-200 hover:border-white/30 hover:text-white transition"
        >
          <span>مشاهده گالری در سایت</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                    defaultValue="salon"
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="new-gallery-tag" className="mb-1 block text-xs text-neutral-300">
                    برچسب (اختیاری)
                  </label>
                  <input
                    id="new-gallery-tag"
                    name="tag"
                    placeholder="مثال: نمونه کار جدید"
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-gallery-subtitle" className="mb-1 block text-xs text-neutral-300">
                  توضیحات کوتاه (اختیاری)
                </label>
                <input
                  id="new-gallery-subtitle"
                  name="subtitle"
                  placeholder="توضیحات درباره مدل مو یا فضای سالن..."
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                />
              </div>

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
        </form>
      </section>

      {/* Existing Gallery Photos */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <h3 className="text-base font-bold text-white">
            تصاویر فعلی گالری ({toPersianDigits(String(gallery.length))})
          </h3>
        </div>

        {gallery.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-neutral-800 bg-neutral-900/30 p-12 text-center text-sm text-neutral-500">
            هیچ عکسی در گالری اختصاصی ثبت نشده است. از فرم بالا اولین عکس را آپلود کنید.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((item) => (
              <GalleryItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
