import type { EventItem, ProductItem, ServiceItem, ShopConfig } from "@/lib/shop";
import type { UnavailableTime } from "@/lib/unavailable";
import { formatPersianDate } from "@/lib/booking";

export type FilterPreset =
  | "all"
  | "loyal"
  | "super_vip"
  | "new"
  | "inactive_30"
  | "inactive_60"
  | "has_upcoming"
  | "no_upcoming"
  | "birthday_month"
  | "birthday_week"
  | "has_notes";

export type SmsTemplateCategory = "missing" | "loyalty" | "site" | "situations";

export type SiteBindingType = "event" | "product" | "service" | "unavailable";

export interface SmsTemplateTokens {
  token: string;
  token2?: string;
  token3?: string;
  token10?: string;
  token20?: string;
}

export interface SmsTemplateDefinition {
  id: string;
  category: SmsTemplateCategory;
  title: string;
  badge: string;
  icon: string;
  description: string;
  recommendedFilter: FilterPreset;
  siteBinding?: SiteBindingType;
  bodyTemplate: string;
  defaultPatternName: string;
  patternTokens: SmsTemplateTokens;
}

export interface SmsTemplateSiteContext {
  shop: Pick<ShopConfig, "name" | "phone" | "address" | "birthdayPromoText" | "services" | "products" | "events">;
  unavailableTimes?: UnavailableTime[];
  siteItemId?: string;
}

export const SMS_TEMPLATE_CATEGORIES: Record<
  SmsTemplateCategory,
  { label: string; icon: string; description: string }
> = {
  missing: {
    label: "مشتریان غایب و بازگشت",
    icon: "⏳",
    description: "جذب مجدد مشتریانی که مدتی است مراجعه نکرده‌اند یا نوبت فعالی ندارند",
  },
  loyalty: {
    label: "تولد و مشتریان وفادار",
    icon: "🎂",
    description: "تبریک تولد ۵۰٪، قدردانی از VIPها و تبدیل مشتریان جدید",
  },
  site: {
    label: "رویدادها، محصولات و خدمات سایت",
    icon: "🛍️",
    description: "ارسال پیامک بر اساس رویدادها، تخفیف‌ها، محصولات و خدمات ثبت‌شده در سایت",
  },
  situations: {
    label: "موقعیت‌های خاص سالن",
    icon: "📢",
    description: "تکمیل ظرفیت آخر هفته، اطلاع‌رسانی تعطیلی/مرخصی، یادآوری نوبت و پرونده استایل",
  },
};

export const PREPACKED_SMS_TEMPLATES: readonly SmsTemplateDefinition[] = [
  // --- 1. MISSING / INACTIVE CUSTOMERS ---
  {
    id: "missing-30",
    category: "missing",
    title: "بازگشت غایبین ۳۰ روزه",
    badge: "غایب +۳۰ روز",
    icon: "✂️",
    description: "مخصوص مشتریانی که بیش از ۱ ماه است به سالن مراجعه نکرده‌اند.",
    recommendedFilter: "inactive_30",
    bodyTemplate:
      "سلام {نام} عزیز، بیش از یک ماهه در {سالن} ندیدیمت و دلتنگتیم! وقت یه اصلاح و استایل تازه و مرتبه. بهترین تایم‌های این هفته رو اینجا ببین: {سایت} | هماهنگی: {تلفن}",
    defaultPatternName: "moocutt-missing-30",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },
  {
    id: "missing-60",
    category: "missing",
    title: "آفر بازگشت غایبین قدیمی (۶۰+ روز)",
    badge: "غایب +۶۰ روز • اولویت ویژه",
    icon: "🍂",
    description: "دعوت ویژه بازگشت برای مشتریانی که بیش از ۲ ماه است نیامده‌اند.",
    recommendedFilter: "inactive_60",
    bodyTemplate:
      "سلام {نام} عزیز، خیلی وقته جای شما در {سالن} خالیه! به پاس همراهی همیشگیت، نوبت‌دهی با اولویت ویژه این هفته برای شما فعاله. رزرو سریع: {سایت} | {تلفن}",
    defaultPatternName: "moocutt-missing-60",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },
  {
    id: "missing-no-upcoming",
    category: "missing",
    title: "یادآوری اصلاح روتین (بدون نوبت فعال)",
    badge: "بدون نوبت فعال",
    icon: "⏰",
    description: "ارسال به تمام مشتریانی که در حال حاضر هیچ نوبت رزرو شده‌ای ندارند.",
    recommendedFilter: "no_upcoming",
    bodyTemplate:
      "سلام {نام} عزیز، یادآوری خوش‌تیپی! وقت یه فید و مرتب‌سازی تمیز سر و صورت رسیده. قبل از پر شدن تایم‌های اصلی {سالن} وقتت رو ثبت کن: {سایت}",
    defaultPatternName: "moocutt-routine-check",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },
  {
    id: "missing-new-followup",
    category: "missing",
    title: "پیگیری و دعوت مجدد مشتریان جدید",
    badge: "مشتریان جدید (۱ مراجعه)",
    icon: "🆕",
    description: "دعوت مجدد از مشتریانی که تاکنون فقط یک‌بار تجربه حضور در سالن را داشته‌اند.",
    recommendedFilter: "new",
    bodyTemplate:
      "سلام {نام} عزیز، از اولین حضورت در {سالن} خوشحال شدیم! امیدواریم از استایل قبلیت لذت برده باشی. هر زمان آماده تغییر یا ترمیم بودی در خدمتیم: {سایت}",
    defaultPatternName: "moocutt-new-followup",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },

  // --- 2. BIRTHDAY & LOYALTY ---
  {
    id: "birthday-week",
    category: "loyalty",
    title: "هدیه و تبریک هفته تولد (۵۰٪ تخفیف)",
    badge: "هفته تولد • ۵۰٪ تخفیف",
    icon: "🎁",
    description: "ارسال خودکار متن هدیه تولد ثبت‌شده در تنظیمات سایت برای متولدین این هفته.",
    recommendedFilter: "birthday_week",
    bodyTemplate:
      "سلام {نام} عزیز، زادروزت مبارک! {تخفیف_تولد} در هفته تولدت در {سالن} منتظرتیم تا بهترین استایل سالت رو بسازیم. رزرو آنلاین: {سایت} | {تلفن}",
    defaultPatternName: "moocutt-birthday-week",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
      token20: "{تخفیف_تولد}",
    },
  },
  {
    id: "birthday-month",
    category: "loyalty",
    title: "تبریک متولدین ماه جاری",
    badge: "متولدین این ماه",
    icon: "🎂",
    description: "اطلاع‌رسانی به مشتریانی که تولدشان در ماه شمسی جاری است تا از هدیه استفاده کنند.",
    recommendedFilter: "birthday_month",
    bodyTemplate:
      "سلام {نام} عزیز، ماه تولدت فرخنده! یادآوری می‌کنیم در هفته تولدت در {سالن} هدیه و تخفیف ویژه متولدین برات فعال میشه. مشاهده و رزرو: {سایت}",
    defaultPatternName: "moocutt-birthday-month",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },
  {
    id: "vip-appreciation",
    category: "loyalty",
    title: "تشکر و اولویت رزرو مشتریان سوپر VIP",
    badge: "سوپر VIP (۵+ مراجعه)",
    icon: "👑",
    description: "پیام احترام و اولویت وقت‌دهی برای برترین و وفادارترین مشتریان سالن.",
    recommendedFilter: "super_vip",
    bodyTemplate:
      "سلام {نام} عزیز، حضور همیشگی شما در {سالن} باعث افتخار ماست. به عنوان مشتری سوپر VIP، بهترین ساعت‌های روز در اولویت رزرو شماست: {سایت} | {تلفن}",
    defaultPatternName: "moocutt-vip-thanks",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },
  {
    id: "loyal-members",
    category: "loyalty",
    title: "پیشنهاد باشگاه مشتریان وفادار",
    badge: "وفادار (۳+ مراجعه)",
    icon: "💎",
    description: "حفظ تعامل با مشتریانی که حداقل ۳ بار به سالن مراجعه کرده‌اند.",
    recommendedFilter: "loyal",
    bodyTemplate:
      "سلام {نام} عزیز، ممنون که همیشه {سالن} رو انتخاب می‌کنی! برای نوبت بعدی یا امتحان مدل جدید، تایم‌های جدید باز شده: {سایت}",
    defaultPatternName: "moocutt-loyal-club",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },

  // --- 3. SITE OPTIONS (EVENTS, PRODUCTS, SERVICES, PORTAL) ---
  {
    id: "site-event",
    category: "site",
    title: "اطلاع‌رسانی رویدادها و تخفیف‌های سایت",
    badge: "متصل به رویدادهای سایت",
    icon: "🎉",
    description: "انتخاب خودکار از لیست رویدادها و تخفیف‌های فعال ثبت‌شده در پنل محتوا.",
    recommendedFilter: "all",
    siteBinding: "event",
    bodyTemplate:
      "سلام {نام} عزیز، خبر ویژه از {سالن}! رویداد «{عنوان}» ({زمان}): {توضیحات}. رزرو فوری در: {سایت} | تلفن: {تلفن}",
    defaultPatternName: "moocutt-event-promo",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
      token20: "{عنوان} ({زمان})",
    },
  },
  {
    id: "site-product",
    category: "site",
    title: "معرفی محصولات مراقبتی سالن",
    badge: "متصل به محصولات سایت",
    icon: "🧴",
    description: "معرفی و اطلاع‌رسانی موجودی محصولات ثبت‌شده در سایت همراه با قیمت.",
    recommendedFilter: "loyal",
    siteBinding: "product",
    bodyTemplate:
      "سلام {نام} عزیز، محصول مراقبتی «{عنوان}» ({توضیحات}) با قیمت {قیمت} در {سالن} موجود شد. در مراجعه بعدی یا آنلاین سفارش بده: {سایت}",
    defaultPatternName: "moocutt-product-info",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
      token20: "{عنوان} - {قیمت}",
    },
  },
  {
    id: "site-service",
    category: "site",
    title: "پیشنهاد خدمات و پکیج‌های تخصصی سایت",
    badge: "متصل به خدمات سایت",
    icon: "💈",
    description: "معرفی مستقیم خدمات و پکیج‌های سالن (VIP، پاکسازی، ریش و...) همراه با تعرفه.",
    recommendedFilter: "no_upcoming",
    siteBinding: "service",
    bodyTemplate:
      "سلام {نام} عزیز، خدمت «{عنوان}» در {سالن} ({قیمت}{مدت}) یکی از محبوب‌ترین انتخاب‌هاست. هم‌اکنون آنلاین رزرو کن: {سایت}",
    defaultPatternName: "moocutt-service-promo",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
      token20: "{عنوان} ({قیمت})",
    },
  },
  {
    id: "site-portal",
    category: "site",
    title: "راهنمای پورتال شخصی نوبت‌های من (/my)",
    badge: "نوبت‌های فعال",
    icon: "📱",
    description: "یادآوری مشاهده، پیگیری یا مدیریت آنلاین نوبت‌ها در بخش «نوبت‌های من».",
    recommendedFilter: "has_upcoming",
    bodyTemplate:
      "سلام {نام} عزیز، یادآوری پورتال اختصاصی شما در {سالن}: مشاهده ساعت نوبت، سابقه مراجعات یا لغو آسان نوبت با یک کلیک در {سایت}/my",
    defaultPatternName: "moocutt-customer-portal",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },

  // --- 4. DIFFERENT SALON SITUATIONS ---
  {
    id: "situation-upcoming-info",
    category: "situations",
    title: "آدرس و هماهنگی مشتریان دارای نوبت",
    badge: "دارای نوبت پیش‌رو",
    icon: "📍",
    description: "ارسال آدرس دقیق سالن و شماره تماس برای مشتریانی که نوبت فعال دارند.",
    recommendedFilter: "has_upcoming",
    bodyTemplate:
      "سلام {نام} عزیز، منتظر دیدارت در {سالن} هستیم! نشانی دقیق: {آدرس} | تلفن هماهنگی: {تلفن} | مدیریت نوبت: {سایت}/my",
    defaultPatternName: "moocutt-salon-address",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
      token20: "{آدرس}",
    },
  },
  {
    id: "situation-weekend-rush",
    category: "situations",
    title: "اطلاعیه تکمیل ظرفیت آخر هفته",
    badge: "پرشدن تایم‌های آخر هفته",
    icon: "⚡",
    description: "یادآوری فوری برای مشتریانی که نوبت ندارند پیش از پر شدن ظرفیت پنجشنبه و جمعه.",
    recommendedFilter: "no_upcoming",
    bodyTemplate:
      "سلام {نام} عزیز، تنها چند نوبت محدود برای پنج‌شنبه و جمعه در {سالن} باقی مانده! پیش از تکمیل کامل ظرفیت رزرو کن: {سایت}",
    defaultPatternName: "moocutt-weekend-rush",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },
  {
    id: "situation-holiday-notice",
    category: "situations",
    title: "اطلاعیه تعطیلی و ساعت‌های عدم حضور",
    badge: "متصل به تقویم عدم حضور",
    icon: "📅",
    description: "اطلاع‌رسانی خودکار روز یا ساعت مسدودشده (مرخصی/تعطیلی) ثبت‌شده در پنل.",
    recommendedFilter: "has_upcoming",
    siteBinding: "unavailable",
    bodyTemplate:
      "سلام {نام} عزیز، اطلاعیه برنامه کاری {سالن}: در تاریخ {زمان} ({توضیحات}) پذیرش نداریم. برای هماهنگی یا رزرو سایر روزها: {سایت} | {تلفن}",
    defaultPatternName: "moocutt-holiday-notice",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
      token20: "{زمان} - {توضیحات}",
    },
  },
  {
    id: "situation-style-profile",
    category: "situations",
    title: "دعوت مشتریان دارای پرونده مدل مو",
    badge: "دارای یادداشت آرایشگر",
    icon: "📝",
    description: "ارسال به مشتریانی که یادداشت اختصاصی مدل مو و فرم ریش برایشان ثبت شده است.",
    recommendedFilter: "has_notes",
    bodyTemplate:
      "سلام {نام} عزیز، جزئیات دقیق مدل مو و فرم ریش دلخواهت در پرونده {سالن} ذخیره شده تا مثل همیشه بی‌نقص و بدون معطلی اجرا بشه! رزرو: {سایت}",
    defaultPatternName: "moocutt-style-profile",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },
];

export function getSmsTemplateById(id: string): SmsTemplateDefinition | undefined {
  return PREPACKED_SMS_TEMPLATES.find((t) => t.id === id);
}

/**
 * Resolves a template's site-level placeholders ({عنوان}, {قیمت}, {زمان}, {توضیحات}, {مدت}, {آدرس}, {تلفن}, {تخفیف_تولد})
 * using real live site configuration while leaving recipient-specific placeholders ({نام}, {سالن}, {تاریخ}, {سایت}) intact.
 */
export function resolveTemplateSiteFields(
  template: SmsTemplateDefinition,
  ctx: SmsTemplateSiteContext
): {
  bodyWithSiteFields: string;
  tokensWithSiteFields: SmsTemplateTokens;
  selectedSiteLabel: string | null;
} {
  const { shop, unavailableTimes = [], siteItemId } = ctx;

  let title = "";
  let price = "";
  let timeOrDate = "";
  let description = "";
  let duration = "";
  let selectedSiteLabel: string | null = null;

  if (template.siteBinding === "event") {
    const events: EventItem[] = shop.events ?? [];
    const chosen = events.find((e) => e.id === siteItemId) ?? events[0];
    if (chosen) {
      title = chosen.title;
      timeOrDate = chosen.date;
      description = chosen.description || chosen.tag || "تخفیف و برنامه ویژه سالن";
      selectedSiteLabel = chosen.title;
    } else {
      title = "برنامه ویژه سالن";
      timeOrDate = "این هفته";
      description = "با تخفیف و خدمات ویژه";
    }
  } else if (template.siteBinding === "product") {
    const products: ProductItem[] = shop.products ?? [];
    const chosen = products.find((p) => p.id === siteItemId) ?? products[0];
    if (chosen) {
      title = chosen.title;
      price = chosen.price;
      description = chosen.description || chosen.tag || "موجود در سالن";
      selectedSiteLabel = chosen.title;
    } else {
      title = "محصولات مراقبتی مو و ریش";
      price = "با قیمت ویژه";
      description = "کیفیت تضمینی";
    }
  } else if (template.siteBinding === "service") {
    const services: ServiceItem[] = shop.services ?? [];
    const chosen = services.find((s) => s.id === siteItemId) ?? services[0];
    if (chosen) {
      title = chosen.name;
      price = chosen.price;
      duration = chosen.duration ? ` • مدت: ${chosen.duration}` : "";
      selectedSiteLabel = chosen.name;
    } else {
      title = "اصلاح تخصصی و استایل";
      price = "طبق تعرفه سالن";
    }
  } else if (template.siteBinding === "unavailable") {
    const chosen =
      unavailableTimes.find((u) => String(u.id) === siteItemId) ?? unavailableTimes[0];
    if (chosen) {
      const pDate = formatPersianDate(chosen.date);
      const timePart =
        chosen.time === "all-day" || chosen.time === "all" || chosen.time === "کل روز"
          ? "کل روز"
          : `ساعت ${chosen.time}`;
      timeOrDate = `${pDate} (${timePart})`;
      description = chosen.note?.trim() || "عدم حضور آرایشگر";
      selectedSiteLabel = `${pDate} - ${timePart}`;
    } else {
      timeOrDate = "روزهای آتی";
      description = "تغییر موقت برنامه کاری";
    }
  }

  const applyFields = (raw: string): string =>
    raw
      .replace(/\{آدرس\}/g, shop.address || "آدرس سالن در سایت")
      .replace(/\{تلفن\}/g, shop.phone || "09103785097")
      .replace(/\{تخفیف_تولد\}/g, shop.birthdayPromoText || "۵۰٪ تخفیف هدیه تولد")
      .replace(/\{عنوان\}/g, title)
      .replace(/\{قیمت\}/g, price)
      .replace(/\{زمان\}/g, timeOrDate)
      .replace(/\{توضیحات\}/g, description)
      .replace(/\{مدت\}/g, duration);

  return {
    bodyWithSiteFields: applyFields(template.bodyTemplate),
    tokensWithSiteFields: {
      token: applyFields(template.patternTokens.token),
      ...(template.patternTokens.token2 && {
        token2: applyFields(template.patternTokens.token2),
      }),
      ...(template.patternTokens.token3 && {
        token3: applyFields(template.patternTokens.token3),
      }),
      ...(template.patternTokens.token10 && {
        token10: applyFields(template.patternTokens.token10),
      }),
      ...(template.patternTokens.token20 && {
        token20: applyFields(template.patternTokens.token20),
      }),
    },
    selectedSiteLabel,
  };
}
