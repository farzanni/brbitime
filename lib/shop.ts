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
  categoryLabel?: string;
  bookingService?: string;
  hidden?: boolean;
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
  galleryVersion?: number;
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
    id: "style-fade-1",
    title: "های اسکین فید و استایل بالا (High Skin Fade)",
    category: "fade",
    categoryLabel: "فید و سایه",
    tag: "محبوب‌ترین",
    subtitle: "فید از پوست با شیب دقیق در کناره‌ها و حجم طبیعی و حالت‌پذیر در قسمت بالا",
    imageUrl: "https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-classic-1",
    title: "پامپادور مات و خط‌گیری دقیق (Classic Pompadour)",
    category: "classic",
    categoryLabel: "کلاسیک و رسمی",
    tag: "رسمی و اداری",
    subtitle: "استایل شیک و کلاسیک مناسب جلسات کاری با خط فرق تمیز و فینیش مات",
    imageUrl: "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-crop-1",
    title: "کراپ فرانسوی تکسچر دار (Textured French Crop)",
    category: "crop",
    categoryLabel: "کراپ و مدرن",
    tag: "ترند ۲۰۲۶",
    subtitle: "کوتاهی لایه‌ای با چتری صاف و بافت برجسته، بسیار کم‌دردسر در حالت‌دهی روزمره",
    imageUrl: "https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-beard-1",
    title: "فرم‌دهی خطی ریش و هیدراتاسیون (Beard Sculpt & Contour)",
    category: "beard",
    categoryLabel: "اصلاح و ریش",
    tag: "تخصصی",
    subtitle: "اصلاح زاویه‌دار خط گونه و گردن با حوله گرم و روغن آرگان طبیعی برای درخشش و تقارن",
    imageUrl: "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-fade-2",
    title: "تیپر فید لایه‌بندی شده (Low Taper Fade)",
    category: "fade",
    categoryLabel: "فید و سایه",
    tag: "طبیعی",
    subtitle: "محو شدن نرم و ظریف موها در قسمت خط ریش و پشت گردن، بدون خالی شدن بالای گوش",
    imageUrl: "https://images.unsplash.com/photo-1622287162716-f311baa1a2b8?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-classic-2",
    title: "استایل کناری کلاسیک (Executive Contour)",
    category: "classic",
    categoryLabel: "کلاسیک و رسمی",
    tag: "همیشگی",
    subtitle: "پیرایش متعادل و تمیز متناسب با انواع فرم‌های صورت و سبک پوشش کت‌وشلوار",
    imageUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-crop-2",
    title: "کوئیف با حجم و حرکت طبیعی (Modern Textured Quiff)",
    category: "crop",
    categoryLabel: "کراپ و مدرن",
    tag: "استایل روزانه",
    subtitle: "حالت‌دهی رو به بالا با شیب ملایم و حرکت آزاد موها برای جلوه‌ای پرپشت و جوان‌پسند",
    imageUrl: "https://images.unsplash.com/photo-1596704017254-9b121068fb31?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-beard-2",
    title: "پکیج هماهنگ مو و ریش کامل (Full Grooming Combo)",
    category: "beard",
    categoryLabel: "اصلاح و ریش",
    tag: "پیشنهاد ویژه",
    subtitle: "اتصال بی‌نقص فید سر به ریش با اصلاح زاویه‌ها و کانتورینگ متقارن چهره",
    imageUrl: "https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-fade-3",
    title: "فید تابستانی و باز کات (Summer Buzz Cut & Fade)",
    category: "fade",
    categoryLabel: "فید و سایه",
    tag: "اسپرت",
    subtitle: "کوتاهی یکدست در قسمت بالا همراه با فید دقیق میلی‌متری در اطراف سر",
    imageUrl: "https://images.unsplash.com/photo-1595152772835-219674b2a8a6?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-classic-3",
    title: "کوپ قیچی و فلو طبیعی (Scissor Work & Flow)",
    category: "classic",
    categoryLabel: "کلاسیک و رسمی",
    tag: "تمام قیچی",
    subtitle: "اصلاح حرفه‌ای با استفاده اختصاصی از قیچی بدون ماشین، حفظ وزن و بافت مو",
    imageUrl: "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-salon-1",
    title: "محیط اختصاصی و دکوراسیون مدرن سالن",
    category: "salon",
    categoryLabel: "محیط سالن",
    tag: "فضای آرام",
    subtitle: "فضای اختصاصی با صندلی‌های ارگونومیک، نورپردازی استاندارد و موسیقی ملایم",
    imageUrl: "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-salon-2",
    title: "تجهیزات و تیغ‌های سوئیسی استریل",
    category: "salon",
    categoryLabel: "محیط سالن",
    tag: "بهداشت کامل",
    subtitle: "استفاده از پک‌های بهداشتی یکبارمصرف و استریلیزاسیون ماوراءبنفش کلیه ادوات پیرایش",
    imageUrl: "https://images.unsplash.com/photo-1512690459411-b9245aed614b?auto=format&fit=crop&w=800&q=80",
  },
];

export const CURRENT_GALLERY_VERSION = 2;

const LEGACY_DEFAULT_IDS = new Set(["g1", "g2", "g3", "g4"]);

export function resolveGalleryItems(
  savedGallery?: GalleryItem[],
  galleryVersion?: number
): GalleryItem[] {
  if (!Array.isArray(savedGallery)) {
    return DEFAULT_GALLERY;
  }
  if (typeof galleryVersion === "number" && galleryVersion >= CURRENT_GALLERY_VERSION) {
    return savedGallery;
  }
  // Legacy site_config only held 4 items (g1..g4) while GalleryClient held 12 hardcoded items.
  // If untouched legacy defaults, upgrade seamlessly to all 12 curated items.
  if (
    savedGallery.length === 0 ||
    savedGallery.every((item) => LEGACY_DEFAULT_IDS.has(item.id))
  ) {
    return DEFAULT_GALLERY;
  }
  // Otherwise preserve any custom items and merge missing curated defaults without duplicating URLs.
  const merged = [...savedGallery];
  for (const item of DEFAULT_GALLERY) {
    if (!merged.some((existing) => existing.imageUrl === item.imageUrl)) {
      merged.push(item);
    }
  }
  return merged;
}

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
  galleryVersion: CURRENT_GALLERY_VERSION,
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
        gallery: resolveGalleryItems(data.gallery, data.galleryVersion),
        galleryVersion: data.galleryVersion ?? CURRENT_GALLERY_VERSION,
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
