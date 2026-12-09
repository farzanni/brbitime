import type { ShopConfig } from "@/lib/shop";
import type { UnavailableTime } from "@/lib/unavailable";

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
  | "birthday_today"
  | "has_notes";

export interface SmsTemplateTokens {
  token: string;
  token2?: string;
  token3?: string;
  token10?: string;
  token20?: string;
}

export interface SmsTemplateDefinition {
  id: string;
  title: string;
  badge: string;
  icon: string;
  description: string;
  recommendedFilter: FilterPreset;
  bodyTemplate: string;
  defaultPatternName: string;
  patternTokens: SmsTemplateTokens;
}

export interface SmsTemplateSiteContext {
  shop: Pick<ShopConfig, "name" | "phone" | "address" | "birthdayPromoText" | "services" | "products" | "events">;
  unavailableTimes?: UnavailableTime[];
  siteItemId?: string;
}

/**
 * Only the patterns approved ("فعال") by Kavenegar for verify/lookup.
 */
export const PREPACKED_SMS_TEMPLATES: readonly SmsTemplateDefinition[] = [
  {
    id: "new-followup",
    title: "پروفایل مشتریان جدید (بعد از اولین حضور)",
    badge: "تأییدشده کاوه‌نگار • مشتریان جدید",
    icon: "🆕",
    description: "ارسال پس از فعال‌سازی پروفایل مشتری جدید و دعوت به نوبت بعدی.",
    recommendedFilter: "new",
    bodyTemplate:
      "سلام {نام} عزیز\nاز اولین حضورت در سالن مو کات خوشحال شدیم! پروفایل مشتری شما فعال شده و برای نوبت بعدی همیشه در خدمتیم:\n{سایت}\nتماس: {تلفن}",
    defaultPatternName: "moocutt-new-followup",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },
  {
    id: "loyal-club",
    title: "باشگاه مشتریان وفادار",
    badge: "تأییدشده کاوه‌نگار • وفادار",
    icon: "💎",
    description: "اعلام فعال بودن عضویت باشگاه مشتریان وفادار و باز شدن ساعت‌های هفته.",
    recommendedFilter: "loyal",
    bodyTemplate:
      "سلام {نام} عزیز\nعضویت شما در باشگاه مشتریان وفادار سالن مو کات فعاله. ساعت‌های جدید هفته برای نوبت بعدی شما باز شده:\n{سایت}\nتماس: {تلفن}",
    defaultPatternName: "moocutt-loyal-club",
    patternTokens: {
      token: "{تلفن}",
      token10: "{نام}",
    },
  },
  {
    id: "style-profile",
    title: "پرونده اختصاصی مدل مو و فرم ریش",
    badge: "تأییدشده کاوه‌نگار • دارای یادداشت",
    icon: "📝",
    description: "اطلاع‌رسانی ذخیره شدن جزئیات دقیق مدل مو و ریش در پرونده سالن.",
    recommendedFilter: "has_notes",
    bodyTemplate:
      "سلام {نام} عزیز\nجزئیات دقیق مدل مو و فرم ریش دلخواهت در پرونده سالن مو کات ذخیره شده تا همیشه بی‌نقص و بدون معطلی اجرا بشه:\n{سایت}\nتماس: {تلفن}",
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
 * Resolves site-level placeholders ({آدرس}, {تلفن}, {تخفیف_تولد}) while leaving
 * recipient-specific placeholders ({نام}, {سالن}, {تاریخ}, {سایت}) intact.
 */
export function resolveTemplateSiteFields(
  template: SmsTemplateDefinition,
  ctx: SmsTemplateSiteContext
): {
  bodyWithSiteFields: string;
  tokensWithSiteFields: SmsTemplateTokens;
  selectedSiteLabel: string | null;
} {
  const { shop } = ctx;

  const applyFields = (raw: string): string =>
    raw
      .replace(/\{آدرس\}/g, shop.address || "آدرس سالن در سایت")
      .replace(/\{تلفن\}/g, shop.phone || "09103785097")
      .replace(/\{تخفیف_تولد\}/g, shop.birthdayPromoText || "اصلاح رایگان در روز تولد");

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
    selectedSiteLabel: null,
  };
}
