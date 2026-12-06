import { getSql } from "@/lib/db";

export interface ServiceItem {
  id: string;
  name: string;
  price: string;
  duration?: string;
}

export interface ProductItem {
  id: string;
  title: string;
  price: string;
  description: string;
  tag: string;
}

export interface EventItem {
  id: string;
  title: string;
  date: string;
  description: string;
  tag: string;
}

export type GalleryCategory = "fade" | "classic" | "crop" | "beard" | "salon";

export const GALLERY_CATEGORY_LABELS: Record<GalleryCategory, string> = {
  fade: "فید و سایه‌زنی",
  classic: "کلاسیک و رسمی",
  crop: "کراپ و مدرن",
  beard: "اصلاح و ریش",
  salon: "محیط سالن",
};

export interface GalleryItem {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  tag: string;
  category?: GalleryCategory;
}

export interface ShopConfig {
  name: string;
  tagline: string;
  phone: string;
  instagram: string;
  address: string;
  mapUrl?: string;
  birthdayPromoText: string;
  services: ServiceItem[];
  products: ProductItem[];
  events: EventItem[];
  gallery: GalleryItem[];
}

export const DEFAULT_SERVICES: ServiceItem[] = [
  { id: "haircut", name: "اصلاح کامل و استایل مو", price: "۴۰۰ تا ۵۵۰ هزار تومان", duration: "۴۰ دقیقه" },
  { id: "beard", name: "اصلاح ریش", price: "۲۵۰ تا ۳۵۰ هزار تومان", duration: "۲۰ دقیقه" },
  { id: "vip-package", name: "پکیج اصلاح و پاکسازی VIP", price: "۱٬۴۰۰ تا ۱٬۸۰۰ هزار تومان", duration: "۵۵ دقیقه" },
  { id: "vip", name: "اصلاح تخصصی VIP", price: "۵۵۰ تا ۷۵۰ هزار تومان", duration: "۵۵ دقیقه" },
  { id: "lineup", name: "خط گیری سر و ریش", price: "۱۲۰٬۰۰۰ تومان" },
  { id: "styling", name: "سشوار و استایل", price: "۱۰۰٬۰۰۰ تومان" },
  { id: "cleansing", name: "پاکسازی", price: "۹۵۰ تا ۱٬۲۰۰ هزار تومان", duration: "۴۵ دقیقه" },
  { id: "wax", name: "وکس", price: "۱۵۰٬۰۰۰ تومان" },
];

export const DEFAULT_PRODUCTS: ProductItem[] = [
  {
    id: "clay",
    title: "مات چسب مو (Hair Clay)",
    price: "۳۵۰٬۰۰۰ تومان",
    description: "ماندگاری ۲۴ ساعته با جلوه مات طبیعی، بدون سفیدک",
    tag: "پیشنهاد آرایشگر",
  },
  {
    id: "beard-oil",
    title: "روغن تقویتی ریش و سبیل",
    price: "۲۸۰٬۰۰۰ تومان",
    description: "نرم‌کننده، ضد خارش و براق‌کننده طبیعی ریش با عصاره آرگان",
    tag: "پرفروش",
  },
  {
    id: "aftershave",
    title: "افترشیو خنک‌کننده ضد التهاب",
    price: "۲۲۰٬۰۰۰ تومان",
    description: "حاوی آلوئه‌ورا و نعناع، آرام‌بخش پوست پس از اصلاح",
    tag: "موجود در سالن",
  },
];

export const DEFAULT_EVENTS: EventItem[] = [
  {
    id: "weekend-discount",
    title: "تخفیف ویژه آخر هفته",
    date: "پنج‌شنبه‌ها و جمعه‌ها",
    description: "۱۰٪ تخفیف برای تمام رزروهای مو و ریش در شیفت صبح",
    tag: "تخفیف ویژه",
  },
  {
    id: "birthday-club",
    title: "باشگاه تولد مشتریان",
    date: "تمام روزهای سال",
    description: "یک اصلاح موی رایگان یا ۵۰٪ تخفیف در هفته تولد شما",
    tag: "هدیه تولد",
  },
  {
    id: "hair-care-session",
    title: "مشاوره استایل و آنالیز چهره",
    date: "دوشنبه‌ها ساعت ۱۷ الی ۱۹",
    description: "بررسی فرم صورت و انتخاب بهترین مدل مو مناسب شما",
    tag: "رویداد رایگان",
  },
];

export const DEFAULT_GALLERY: GalleryItem[] = [
  {
    id: "g1",
    title: "فضای اختصاصی سالن",
    subtitle: "طراحی مدرن بر پایه سنگ‌های تیره و مرمر مشکی",
    imageUrl: "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=800&q=80",
    tag: "فضای سالن",
  },
  {
    id: "g2",
    title: "ابزار اختصاصی و اصلاح کلاسیک",
    subtitle: "تیغ‌های سوئیسی استریل و ابزار تمام فلزی",
    imageUrl: "https://images.unsplash.com/photo-1512690459411-b9245aed614b?auto=format&fit=crop&w=800&q=80",
    tag: "ابزار کار",
  },
  {
    id: "g3",
    title: "استایل و فید مدرن",
    subtitle: "طراحی خطوط متناسب با ساختار هندسی صورت",
    imageUrl: "https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=800&q=80",
    tag: "هنر پیرایش",
  },
  {
    id: "g4",
    title: "فرم‌دهی تخصصی ریش",
    subtitle: "اصلاح دقیق زاویه‌ها با حوله گرم و روغن آرگان",
    imageUrl: "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=800&q=80",
    tag: "مراقبت ریش",
  },
];

export const DEFAULT_SHOP: ShopConfig = {
  name: "مو کات",
  tagline: "مجموعه سالن تخصصی مو کات",
  phone: "09103785097",
  instagram: "muucut.ir",
  address: "خیابان احمدپور، قبل از مینمندی نیا",
  mapUrl: "https://maps.app.goo.gl/U3Qv1DMGiSSPbGyg8",
  birthdayPromoText: "با ثبت تاریخ تولد، در هفته تولدتان از ما ۵۰٪ تخفیف و خدمات ویژه هدیه بگیرید.",
  services: DEFAULT_SERVICES,
  products: DEFAULT_PRODUCTS,
  events: DEFAULT_EVENTS,
  gallery: DEFAULT_GALLERY,
};

export const SHOP = DEFAULT_SHOP;

const DEFAULT_CANONICAL_URL = "https://muucut.ir";

/**
 * Resolves the canonical public origin URL for metadata, sitemaps, and robots.txt.
 */
export function getBaseUrl(): string {
  const raw =
    process.env.APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : DEFAULT_CANONICAL_URL);
  const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(normalized).toString().replace(/\/$/, "");
  } catch {
    return DEFAULT_CANONICAL_URL;
  }
}

/**
 * Allows only explicit http(s) URLs for user-configured external links (e.g. mapUrl).
 */
export function safeExternalHref(url?: string | null): string | null {
  const trimmed = (url ?? "").trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeGalleryImageUrl(url?: string | null): string | null {
  const trimmed = (url ?? "").trim();
  if (!trimmed) return null;
  if (/^\/api\/gallery\/image\/[a-zA-Z0-9_-]{4,64}$/.test(trimmed)) {
    return trimmed;
  }
  return safeExternalHref(trimmed);
}

/**
 * Normalizes an Instagram handle by stripping URL prefixes, path segments, leading '@',
 * and unsafe characters.
 */
export function sanitizeInstagramHandle(handle?: string | null): string {
  return (handle ?? "")
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .split(/[/?#]/)[0]
    .replace(/^@+/, "")
    .replace(/[^a-zA-Z0-9._]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

export async function getShopConfig(): Promise<ShopConfig> {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT data FROM shop_content WHERE key = 'site_config' LIMIT 1
    `;
    if (rows && rows.length > 0 && rows[0]?.data) {
      const data = rows[0].data as Partial<ShopConfig>;
      return {
        ...DEFAULT_SHOP,
        ...data,
        instagram: sanitizeInstagramHandle(data.instagram ?? DEFAULT_SHOP.instagram),
        mapUrl: safeExternalHref(data.mapUrl) ?? (data.mapUrl === "" ? "" : DEFAULT_SHOP.mapUrl),
        services: Array.isArray(data.services) && data.services.length > 0 ? data.services : DEFAULT_SERVICES,
        products: Array.isArray(data.products) && data.products.length > 0 ? data.products : DEFAULT_PRODUCTS,
        events: Array.isArray(data.events) && data.events.length > 0 ? data.events : DEFAULT_EVENTS,
        gallery: Array.isArray(data.gallery) ? data.gallery : DEFAULT_GALLERY,
      };
    }
  } catch {
    // Return fallback defaults if DB is unreachable or during build
  }

  return DEFAULT_SHOP;
}

export async function saveShopConfig(config: Partial<ShopConfig>): Promise<void> {
  const sql = getSql();
  const current = await getShopConfig();
  const merged: ShopConfig = {
    ...current,
    ...config,
  };

  await sql`
    INSERT INTO shop_content (key, data, updated_at)
    VALUES ('site_config', ${JSON.stringify(merged)}, NOW())
    ON CONFLICT (key) DO UPDATE
    SET data = ${JSON.stringify(merged)}, updated_at = NOW()
  `;
}
