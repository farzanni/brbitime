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
  fade: "فید و کوتاهی تدریجی",
  classic: "کلاسیک",
  crop: "مدل کوتاه و مدرن",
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
  { id: "haircut", name: "اصلاح و حالت‌دهی مو", price: "۴۰۰ تا ۵۵۰ هزار تومان", duration: "۴۰ دقیقه" },
  { id: "beard", name: "اصلاح و فرم‌دهی ریش", price: "۲۵۰ تا ۳۵۰ هزار تومان", duration: "۲۰ دقیقه" },
  { id: "vip-package", name: "اصلاح مو و پاکسازی ویژه", price: "۱٬۴۰۰ تا ۱٬۸۰۰ هزار تومان", duration: "۵۵ دقیقه" },
  { id: "vip", name: "اصلاح ویژه مو", price: "۵۵۰ تا ۷۵۰ هزار تومان", duration: "۵۵ دقیقه" },
  { id: "lineup", name: "خط‌گیری مو و ریش", price: "۱۲۰٬۰۰۰ تومان" },
  { id: "styling", name: "سشوار و حالت‌دهی مو", price: "۱۰۰٬۰۰۰ تومان" },
  { id: "cleansing", name: "پاکسازی پوست", price: "۹۵۰ تا ۱٬۲۰۰ هزار تومان", duration: "۴۵ دقیقه" },
  { id: "wax", name: "وکس صورت", price: "۱۵۰٬۰۰۰ تومان" },
];

export const DEFAULT_PRODUCTS: ProductItem[] = [
  {
    id: "clay",
    title: "خمیر حالت‌دهنده موی مات",
    price: "۳۵۰٬۰۰۰ تومان",
    description: "برای حالت‌دهی مو با جلوه‌ای مات؛ مناسب مدل‌های مرتب و بافت‌دار.",
    tag: "حالت‌دهنده مو",
  },
  {
    id: "beard-oil",
    title: "روغن ریش و سبیل با عصاره آرگان",
    price: "۲۸۰٬۰۰۰ تومان",
    description: "برای نرم‌کردن و مرتب‌کردن ریش؛ حاوی روغن آرگان.",
    tag: "مراقبت از ریش",
  },
  {
    id: "aftershave",
    title: "لوسیون پس از اصلاح",
    price: "۲۲۰٬۰۰۰ تومان",
    description: "حاوی آلوئه‌ورا و نعناع؛ برای استفاده پس از اصلاح.",
    tag: "مراقبت پس از اصلاح",
  },
];

export const DEFAULT_EVENTS: EventItem[] = [
  {
    id: "weekend-discount",
    title: "تخفیف آخر هفته",
    date: "پنج‌شنبه‌ها و جمعه‌ها",
    description: "۱۰٪ تخفیف برای اصلاح مو و ریش در شیفت صبح.",
    tag: "تخفیف ویژه",
  },
  {
    id: "birthday-club",
    title: "هدیه تولد",
    date: "تمام روزهای سال",
    description: "در روز تولدتان یک اصلاح مو رایگان مهمان سالن باشید. برای استفاده، تاریخ تولدتان را ثبت کنید.",
    tag: "هدیه تولد",
  },
  {
    id: "hair-care-session",
    title: "مشاوره انتخاب مدل مو",
    date: "دوشنبه‌ها، ساعت ۱۷ تا ۱۹",
    description: "برای انتخاب مدل مو، درباره فرم صورت و سلیقه‌تان مشورت کنید.",
    tag: "مشاوره رایگان",
  },
];

export const DEFAULT_GALLERY: GalleryItem[] = [
  {
    id: "style-fade-1",
    title: "فید از پوست با موی بلندتر در بالا",
    category: "fade",
    categoryLabel: "فید و کوتاهی تدریجی",
    tag: "فید بلند",
    subtitle: "کناره‌ها از نزدیک پوست کوتاه می‌شوند و بالای مو برای حالت‌دهی بلندتر می‌ماند.",
    imageUrl: "https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-classic-1",
    title: "پامپادور کلاسیک",
    category: "classic",
    categoryLabel: "کلاسیک",
    tag: "کلاسیک",
    subtitle: "مدلی کلاسیک با حجم بیشتر در بالای سر و فرق مشخص در کنار مو.",
    imageUrl: "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-crop-1",
    title: "کراپ فرانسوی با بافت مو",
    category: "crop",
    categoryLabel: "مدل کوتاه و مدرن",
    tag: "مدرن",
    subtitle: "کناره‌های کوتاه، بافت در بالای مو و چتری کوتاه در پیشانی.",
    imageUrl: "https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-beard-1",
    title: "فرم‌دهی و خط‌گیری ریش",
    category: "beard",
    categoryLabel: "اصلاح و ریش",
    tag: "خط‌گیری ریش",
    subtitle: "خط‌گیری گونه و گردن برای مرتب‌کردن فرم ریش و هماهنگ‌کردن آن با چهره.",
    imageUrl: "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-fade-2",
    title: "فید کوتاه در شقیقه و پشت گردن",
    category: "fade",
    categoryLabel: "فید و کوتاهی تدریجی",
    tag: "فید کوتاه",
    subtitle: "کوتاهی تدریجی در اطراف شقیقه و پشت گردن، با حفظ طول بیشتر در بالای گوش.",
    imageUrl: "https://images.unsplash.com/photo-1622287162716-f311baa1a2b8?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-classic-2",
    title: "مدل کلاسیک با فرق کنار",
    category: "classic",
    categoryLabel: "کلاسیک",
    tag: "فرق کناری",
    subtitle: "مدلی مرتب با فرق کناری که می‌توان آن را با فرم مو و سلیقه شخصی هماهنگ کرد.",
    imageUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-crop-2",
    title: "مدل رو به بالا با بافت طبیعی مو",
    category: "crop",
    categoryLabel: "مدل کوتاه و مدرن",
    tag: "حالت رو به بالا",
    subtitle: "موهای بالای سر رو به بالا حالت داده می‌شوند و بافت طبیعی آن‌ها حفظ می‌شود.",
    imageUrl: "https://images.unsplash.com/photo-1596704017254-9b121068fb31?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-beard-2",
    title: "هماهنگی مدل مو و ریش",
    category: "beard",
    categoryLabel: "اصلاح و ریش",
    tag: "مو و ریش",
    subtitle: "مدل مو و فرم ریش در کنار هم مرتب و هماهنگ می‌شوند.",
    imageUrl: "https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-fade-3",
    title: "موی کوتاه با فید در کناره‌ها",
    category: "fade",
    categoryLabel: "فید و کوتاهی تدریجی",
    tag: "کوتاه",
    subtitle: "موی کوتاه و یکدست در بالای سر همراه با کوتاهی تدریجی در کناره‌ها.",
    imageUrl: "https://images.unsplash.com/photo-1595152772835-219674b2a8a6?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-classic-3",
    title: "مدل متوسط با کوتاهی قیچی",
    category: "classic",
    categoryLabel: "کلاسیک",
    tag: "کوتاهی با قیچی",
    subtitle: "برای کوتاهی و فرم‌دهی به موهای متوسط با استفاده از قیچی.",
    imageUrl: "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-salon-1",
    title: "فضای سالن",
    category: "salon",
    categoryLabel: "محیط سالن",
    tag: "نمای سالن",
    subtitle: "نمایی از فضای داخلی سالن مو کات.",
    imageUrl: "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "style-salon-2",
    title: "ابزار و تجهیزات سالن",
    category: "salon",
    categoryLabel: "محیط سالن",
    tag: "نمای سالن",
    subtitle: "نمایی از ابزار و تجهیزات مورد استفاده در سالن.",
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
  tagline: "نوبت اصلاح مو و ریش را آنلاین رزرو کنید",
  phone: "09103785097",
  instagram: "muucut.ir",
  address: "خیابان احمدپور، قبل از مینمندی نیا",
  mapUrl: "https://maps.app.goo.gl/U3Qv1DMGiSSPbGyg8",
  birthdayPromoText: "تاریخ تولدتان را ثبت کنید تا در روز تولدتان یک اصلاح مو رایگان داشته باشید.",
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
