"use client";

import { useState, useMemo, useTransition } from "react";
import {
  MessageSquare,
  Send,
  Smartphone,
  Sparkles,
  Filter,
  Check,
  CheckSquare,
  Square,
  Calendar,
  Search,
  Users,
  Scissors,
  AlertCircle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  X,
  History,
  PhoneCall,
  Lock,
  Wand2,
  Eye,
  RotateCcw,
} from "lucide-react";
import {
  calculateSmsParts,
  interpolateSmsTemplate,
  type SmsCustomer,
  type SmsBroadcastRecord,
  type SmsRecipient,
} from "@/lib/sms-broadcast";
import {
  PREPACKED_SMS_TEMPLATES,
  getSmsTemplateById,
  resolveTemplateSiteFields,
  type FilterPreset,
  type SmsTemplateDefinition,
} from "@/lib/sms-templates";
import type { ShopConfig } from "@/lib/shop";
import { checkBirthdayStatus } from "@/lib/birthday";
import {
  SERVICES,
  formatPersianDate,
  toPersianDigits,
} from "@/lib/booking";
import { sendAdminBroadcastSms, sendAdminTestSms } from "@/app/actions";
import ModalDialog from "@/app/components/ModalDialog";

interface AdminSmsSectionProps {
  customers: SmsCustomer[];
  broadcasts: SmsBroadcastRecord[];
  defaultBarberPhone: string;
  shopName: string;
  shop: ShopConfig;
  initialPreselectedPhone?: string;
  error?: string;
  sentCount?: string;
  failedCount?: string;
  testSent?: string;
  testTarget?: string;
  testError?: string;
}

type EnrichedSmsCustomer = SmsCustomer & {
  bStatus: ReturnType<typeof checkBirthdayStatus> | null;
};

function matchesPreset(c: EnrichedSmsCustomer, preset: FilterPreset): boolean {
  switch (preset) {
    case "loyal":
      return c.total_visits >= 3;
    case "super_vip":
      return c.total_visits >= 5;
    case "new":
      return c.total_visits === 1;
    case "inactive_30":
      return c.days_since_last_visit !== null && c.days_since_last_visit >= 30;
    case "inactive_60":
      return c.days_since_last_visit !== null && c.days_since_last_visit >= 60;
    case "has_upcoming":
      return c.upcoming_appointment !== null;
    case "no_upcoming":
      return c.upcoming_appointment === null;
    case "birthday_month":
      return Boolean(c.bStatus?.isBirthdayMonth);
    case "birthday_today":
      return Boolean(c.bStatus?.isBirthdayToday);
    case "has_notes":
      return Boolean(c.notes && c.notes.trim().length > 0);
    case "all":
    default:
      return true;
  }
}

export default function AdminSmsSection({
  customers,
  broadcasts,
  defaultBarberPhone,
  shopName,
  shop,
  initialPreselectedPhone,
  error,
  sentCount,
  failedCount,
  testSent,
  testTarget,
  testError,
}: AdminSmsSectionProps) {
  const defaultTemplate = PREPACKED_SMS_TEMPLATES[0];

  // Approved pattern selection state (strictly limited to Kavenegar-approved patterns)
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(defaultTemplate.id);
  const [autoFillNotice, setAutoFillNotice] = useState<string | null>(null);

  // Audience filters (auto-filled when selecting a template)
  const [activePreset, setActivePreset] = useState<FilterPreset>(
    initialPreselectedPhone ? "all" : defaultTemplate.recommendedFilter
  );
  const [searchQuery, setSearchQuery] = useState(initialPreselectedPhone || "");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [minVisits, setMinVisits] = useState(0);

  // Enriched customer data with birthday analysis
  const enrichedCustomers = useMemo<EnrichedSmsCustomer[]>(() => {
    return customers.map((c) => {
      const bStatus = c.birthday ? checkBirthdayStatus(c.birthday) : null;
      return {
        ...c,
        bStatus,
      };
    });
  }, [customers]);

  // Selected phone numbers (auto-populated from initial preset or initial phone)
  const [selectedPhones, setSelectedPhones] = useState<Set<string>>(() => {
    if (initialPreselectedPhone) {
      return new Set([initialPreselectedPhone]);
    }
    const matching = customers.filter((c) =>
      matchesPreset(
        { ...c, bStatus: c.birthday ? checkBirthdayStatus(c.birthday) : null },
        defaultTemplate.recommendedFilter
      )
    );
    return new Set(matching.map((c) => c.phone));
  });

  // Test SMS state
  const [testPhone, setTestPhone] = useState(defaultBarberPhone);
  const [isTestPending, startTestTransition] = useTransition();

  // Confirmation modal
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isBroadcastPending, startBroadcastTransition] = useTransition();

  // History expanded items
  const [expandedBroadcastId, setExpandedBroadcastId] = useState<number | null>(null);

  const selectedTemplate = useMemo(
    () => getSmsTemplateById(selectedTemplateId) ?? defaultTemplate,
    [selectedTemplateId, defaultTemplate]
  );

  // Resolved site-level template text & tokens (read-only, locked to Kavenegar-approved template)
  const resolvedTemplate = useMemo(() => {
    return resolveTemplateSiteFields(selectedTemplate, { shop });
  }, [selectedTemplate, shop]);

  // Preset filter labels & live counts
  const PRESET_LABELS: Record<
    FilterPreset,
    { label: string; count: number; icon: string; desc: string }
  > = useMemo(
    () => ({
      all: {
        label: "همه مشتریان",
        count: enrichedCustomers.length,
        icon: "🌟",
        desc: "تمام مشتریان موجود در بانک اطلاعات",
      },
      loyal: {
        label: "مشتریان وفادار (۳+)",
        count: enrichedCustomers.filter((c) => c.total_visits >= 3).length,
        icon: "💎",
        desc: "مشتریان با حداقل ۳ مراجعه",
      },
      super_vip: {
        label: "سوپر VIP (۵+)",
        count: enrichedCustomers.filter((c) => c.total_visits >= 5).length,
        icon: "👑",
        desc: "مشتریان طلایی با ۵ بار و بیشتر مراجعه",
      },
      new: {
        label: "مشتریان جدید (۱ بار)",
        count: enrichedCustomers.filter((c) => c.total_visits === 1).length,
        icon: "🆕",
        desc: "مشتریانی که فقط یک‌بار نوبت گرفته‌اند",
      },
      inactive_30: {
        label: "غایب > ۳۰ روز",
        count: enrichedCustomers.filter(
          (c) => c.days_since_last_visit !== null && c.days_since_last_visit >= 30
        ).length,
        icon: "⏳",
        desc: "مشتریانی که بیش از ۱ ماه مراجعه نکرده‌اند",
      },
      inactive_60: {
        label: "غایب > ۶۰ روز",
        count: enrichedCustomers.filter(
          (c) => c.days_since_last_visit !== null && c.days_since_last_visit >= 60
        ).length,
        icon: "🍂",
        desc: "مشتریانی که بیش از ۲ ماه مراجعه نکرده‌اند",
      },
      has_upcoming: {
        label: "دارای نوبت پیش‌رو",
        count: enrichedCustomers.filter((c) => c.upcoming_appointment !== null).length,
        icon: "📅",
        desc: "دارای نوبت رزرو شده فعال در آینده",
      },
      no_upcoming: {
        label: "بدون نوبت فعال",
        count: enrichedCustomers.filter((c) => c.upcoming_appointment === null).length,
        icon: "📭",
        desc: "در حال حاضر هیچ نوبتی ندارند",
      },
      birthday_month: {
        label: "متولدین این ماه",
        count: enrichedCustomers.filter((c) => c.bStatus?.isBirthdayMonth).length,
        icon: "🎂",
        desc: "متولدین ماه جاری شمسی",
      },
      birthday_today: {
        label: "تولد امروز",
        count: enrichedCustomers.filter((c) => c.bStatus?.isBirthdayToday).length,
        icon: "🎂",
        desc: "متولدین امروز که مشمول هدیهٔ اصلاح رایگان هستند",
      },
      has_notes: {
        label: "دارای یادداشت آرایشگر",
        count: enrichedCustomers.filter((c) => c.notes && c.notes.trim().length > 0).length,
        icon: "📝",
        desc: "مشتریانی با پرونده و یادداشت مدل مو",
      },
    }),
    [enrichedCustomers]
  );

  // One-click Template Selector -> Auto-fills ALL forms (template, filter, recipients)
  const applyTemplate = (tmpl: SmsTemplateDefinition) => {
    setSelectedTemplateId(tmpl.id);
    setSearchQuery("");
    setServiceFilter("all");
    setMinVisits(0);
    setActivePreset(tmpl.recommendedFilter);
    const matching = enrichedCustomers.filter((c) =>
      matchesPreset(c, tmpl.recommendedFilter)
    );
    setSelectedPhones(new Set(matching.map((c) => c.phone)));
    setAutoFillNotice(
      `الگوی تأییدشده «${tmpl.title}» (${tmpl.defaultPatternName}) انتخاب شد و مخاطبان (${PRESET_LABELS[tmpl.recommendedFilter].label}: ${toPersianDigits(String(matching.length))} مشتری) به‌صورت خودکار پر شدند.`
    );
  };

  // Filtered customer list
  const filteredCustomers = useMemo(() => {
    return enrichedCustomers.filter((c) => {
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const matchesName = c.name.toLowerCase().includes(query);
        const matchesPhone = c.phone.includes(query);
        const matchesNotes = c.notes?.toLowerCase().includes(query);
        if (!matchesName && !matchesPhone && !matchesNotes) return false;
      }

      if (serviceFilter !== "all" && !c.booked_services.includes(serviceFilter)) {
        return false;
      }

      if (minVisits > 0 && c.total_visits < minVisits) {
        return false;
      }

      return matchesPreset(c, activePreset);
    });
  }, [enrichedCustomers, searchQuery, serviceFilter, minVisits, activePreset]);

  // Bulk selection actions
  const selectAllFiltered = () => {
    const next = new Set(selectedPhones);
    filteredCustomers.forEach((c) => next.add(c.phone));
    setSelectedPhones(next);
  };

  const deselectAllFiltered = () => {
    const next = new Set(selectedPhones);
    filteredCustomers.forEach((c) => next.delete(c.phone));
    setSelectedPhones(next);
  };

  const togglePhoneSelection = (phone: string) => {
    const next = new Set(selectedPhones);
    if (next.has(phone)) {
      next.delete(phone);
    } else {
      next.add(phone);
    }
    setSelectedPhones(next);
  };

  // Build final recipients strictly from registered DB customers
  const finalRecipients: SmsRecipient[] = useMemo(() => {
    const list: SmsRecipient[] = [];
    const seen = new Set<string>();
    for (const c of customers) {
      if (selectedPhones.has(c.phone) && !seen.has(c.phone)) {
        seen.add(c.phone);
        list.push({ phone: c.phone, name: c.name });
      }
    }
    return list;
  }, [customers, selectedPhones]);

  // Preview customer selection
  const [previewCustomerIndex, setPreviewCustomerIndex] = useState(0);
  const sampleCustomer = useMemo(() => {
    const safeIdx =
      finalRecipients.length > 0 ? previewCustomerIndex % finalRecipients.length : 0;
    return (
      finalRecipients[safeIdx] || {
        name: "رضا محمدی",
        phone: "09123456789",
      }
    );
  }, [finalRecipients, previewCustomerIndex]);

  const persianTodayStr = useMemo(() => formatPersianDate(new Date()), []);

  // Live preview of the locked selected template
  const livePreviewText = useMemo(() => {
    return interpolateSmsTemplate(resolvedTemplate.bodyWithSiteFields, sampleCustomer, {
      shopName,
      persianDate: persianTodayStr,
      shopUrl: "moocutt.ir",
    });
  }, [resolvedTemplate.bodyWithSiteFields, sampleCustomer, shopName, persianTodayStr]);

  // Telemetry calculation on the resolved message
  const smsTelemetry = useMemo(() => {
    return calculateSmsParts(livePreviewText);
  }, [livePreviewText]);

  // Resolved Kavenegar pattern tokens preview
  const livePatternTokens = useMemo(() => {
    const opts = {
      shopName,
      persianDate: persianTodayStr,
      shopUrl: "moocutt.ir",
    };
    const t = resolvedTemplate.tokensWithSiteFields;
    return {
      token: interpolateSmsTemplate(t.token, sampleCustomer, opts),
      token10: t.token10 ? interpolateSmsTemplate(t.token10, sampleCustomer, opts) : undefined,
    };
  }, [resolvedTemplate.tokensWithSiteFields, sampleCustomer, shopName, persianTodayStr]);

  // Submit test SMS
  const handleTestSend = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData();
    formData.set("templateId", selectedTemplate.id);
    formData.set("phone", testPhone);

    startTestTransition(async () => {
      await sendAdminTestSms(formData);
    });
  };

  // Submit bulk broadcast
  const handleBroadcastSend = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (finalRecipients.length === 0) return;

    const formData = new FormData();
    formData.set("templateId", selectedTemplate.id);
    formData.set("filterName", PRESET_LABELS[activePreset].label);
    formData.set("recipients", JSON.stringify(finalRecipients));

    startBroadcastTransition(async () => {
      await sendAdminBroadcastSms(formData);
      setShowConfirmModal(false);
    });
  };

  return (
    <div className="space-y-8">
      {/* 1. Header Banner & Status Alerts */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-800 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <MessageSquare className="h-6 w-6 text-amber-400" />
            <h2 className="text-xl font-black text-white">ارسال پیامک با الگوهای تأییدشده کاوه‌نگار</h2>
            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              <Lock className="h-3 w-3" />
              فقط الگوهای فعال و تأییدشده (بدون نیاز به خرید خط)
            </span>
          </div>
          <p className="mt-1 text-xs text-neutral-400">
            تنها الگوهای تأییدشده در پنل کاوه‌نگار نمایش داده می‌شوند و پیامک‌ها از طریق سرویس اعتبارسنجی (با عبور از بلک‌لیست مخابرات) ارسال می‌شوند.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-1.5 font-mono text-xs text-amber-300">
            👥 بانک مشتریان: {toPersianDigits(String(customers.length))} نفر
          </span>
          <span className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 font-mono text-xs font-bold text-amber-400">
            🎯 انتخاب شده: {toPersianDigits(String(finalRecipients.length))} نفر
          </span>
        </div>
      </div>

      {/* URL notifications */}
      {sentCount !== undefined && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300 shadow-lg shadow-emerald-500/5">
          <CheckCircle className="h-5 w-5 shrink-0 text-emerald-400" />
          <div className="space-y-0.5">
            <p className="font-bold text-sm">پیامک‌ها با موفقیت از طریق الگوی کاوه‌نگار ارسال شدند!</p>
            <p className="text-emerald-400/80">
              ارسال موفق به {toPersianDigits(sentCount)} نفر
              {failedCount && Number(failedCount) > 0 && ` (ناموفق: ${toPersianDigits(failedCount)} نفر)`}
            </p>
          </div>
        </div>
      )}

      {testSent && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300">
          <CheckCircle className="h-5 w-5 shrink-0 text-emerald-400" />
          <span>پیامک آزمایشی با موفقیت به شماره {testTarget} ارسال گردید.</span>
        </div>
      )}

      {testError && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
          <span>خطا در ارسال پیامک تستی: {testError}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
          <span>
            {error === "invalid-template" &&
              "ارسال پیامک فقط از طریق الگوهای تأییدشده کاوه‌نگار مجاز است."}
            {error === "no-recipients" && "هیچ مخاطبی از بانک مشتریان برای ارسال پیامک انتخاب نشده است."}
            {error === "invalid-recipients" && "داده‌های مخاطبان نامعتبر است."}
          </span>
        </div>
      )}

      {/* Auto-fill confirmation toast */}
      {autoFillNotice && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{autoFillNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setAutoFillNotice(null)}
            className="text-amber-300/70 hover:text-white"
            aria-label="بستن اعلان"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 2. SECTION 1: Kavenegar Approved Patterns Gallery */}
      <section className="space-y-5 rounded-3xl border border-neutral-800 bg-neutral-900/70 p-6 backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">
              مرحله ۱: انتخاب الگوی فعال کاوه‌نگار و پیش‌نمایش ({toPersianDigits(String(PREPACKED_SMS_TEMPLATES.length))} الگوی تأییدشده)
            </h3>
          </div>
          <span className="text-xs text-neutral-400">
            با کلیک روی هر الگو، مخاطبان هدف و اطلاعات ارسال به‌صورت خودکار پر می‌شوند
          </span>
        </div>

        {/* Approved Patterns Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {PREPACKED_SMS_TEMPLATES.map((tmpl) => {
            const isSelected = selectedTemplate.id === tmpl.id;
            const targetInfo = PRESET_LABELS[tmpl.recommendedFilter];
            const cardResolved = resolveTemplateSiteFields(tmpl, { shop });
            const cardPreview = interpolateSmsTemplate(
              cardResolved.bodyWithSiteFields,
              sampleCustomer,
              {
                shopName,
                persianDate: persianTodayStr,
                shopUrl: "moocutt.ir",
              }
            );

            return (
              <article
                key={tmpl.id}
                className={`flex flex-col justify-between gap-3.5 rounded-2xl border p-4 transition-all ${
                  isSelected
                    ? "border-amber-400 bg-amber-400/10 shadow-lg shadow-amber-500/10"
                    : "border-neutral-800 bg-neutral-950/80 hover:border-neutral-700"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{tmpl.icon}</span>
                      <div>
                        <h4 className="text-sm font-bold text-white">{tmpl.title}</h4>
                        <p className="text-[11px] text-neutral-400 mt-0.5">{tmpl.description}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold ${
                        isSelected
                          ? "bg-amber-400 text-neutral-950"
                          : "bg-emerald-500/15 text-emerald-300"
                      }`}
                    >
                      {tmpl.defaultPatternName}
                    </span>
                    <span className="rounded-lg bg-neutral-800 px-2 py-0.5 text-[10px] text-neutral-300">
                      {targetInfo.icon} {targetInfo.label}: {toPersianDigits(String(targetInfo.count))} نفر
                    </span>
                  </div>

                  {/* Inline Live Preview */}
                  <div className="rounded-xl border border-neutral-800/90 bg-neutral-900/80 p-3 space-y-1.5">
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-300/90">
                      <Eye className="h-3 w-3" />
                      پیش‌نمایش دقیق پیامک ارسالی:
                    </span>
                    <p className="text-xs leading-relaxed text-neutral-200 whitespace-pre-line">
                      {cardPreview}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => applyTemplate(tmpl)}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
                    isSelected
                      ? "bg-amber-400 text-neutral-950 shadow-md shadow-amber-500/20"
                      : "border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="h-4 w-4 stroke-[3]" />
                      <span>الگو فعال است (فرم‌ها پر شد)</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>انتخاب الگو و پر کردن فرم‌ها</span>
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </div>

        {/* Kavenegar policy reminder */}
        <div className="rounded-2xl border border-neutral-800 bg-neutral-950/70 px-4 py-3 text-[11px] text-neutral-400 leading-relaxed">
          <strong className="text-amber-300">نکته مهم کاوه‌نگار:</strong> سرویس اعتبارسنجی (Lookup) برای ارسال‌های یک‌به‌یک و پیگیری تعامل مشتریان (پروفایل جدید، باشگاه وفادار، پرونده مدل مو) طراحی شده است. همچنین ۴ الگوی خودکار سیستم (<code className="text-neutral-300">moocutt-booking</code>، <code className="text-neutral-300">moocutt-reminder</code>، <code className="text-neutral-300">moocutt-barber-new</code> و <code className="text-neutral-300">moocutt-barber-cancel</code>) به‌صورت خودکار هنگام رزرو، ۳۰ دقیقه قبل از نوبت و لغو فعال هستند.
        </div>
      </section>

      {/* 3. SECTION 2: Auto-Filled Smart Targeting & Pro Filters */}
      <section className="space-y-5 rounded-3xl border border-neutral-800 bg-neutral-900/70 p-6 backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-4">
          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">
              مرحله ۲: مخاطبان هدف و فیلترهای هوشمند (پرشده خودکار)
            </h3>
          </div>
          <span className="text-xs text-neutral-400">
            بر اساس الگوی انتخابی پر شده است؛ در صورت نیاز می‌توانید فیلترها را تغییر دهید
          </span>
        </div>

        {/* Preset filter grid */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {(Object.keys(PRESET_LABELS) as FilterPreset[]).map((key) => {
            const item = PRESET_LABELS[key];
            const isActive = activePreset === key;

            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActivePreset(key);
                  const matching = enrichedCustomers.filter((c) => matchesPreset(c, key));
                  setSelectedPhones(new Set(matching.map((c) => c.phone)));
                }}
                className={`flex flex-col items-start justify-between rounded-2xl border p-3 text-right transition-all ${
                  isActive
                    ? "border-amber-400 bg-amber-400/15 shadow-md shadow-amber-500/10"
                    : "border-neutral-800 bg-neutral-950/60 hover:border-neutral-700 hover:bg-neutral-900"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-lg">{item.icon}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                      isActive ? "bg-amber-400 text-neutral-950" : "bg-neutral-800 text-neutral-300"
                    }`}
                  >
                    {item.count}
                  </span>
                </div>
                <div className="mt-2 w-full">
                  <p
                    className={`text-xs font-bold leading-tight ${
                      isActive ? "text-amber-300" : "text-white"
                    }`}
                  >
                    {item.label}
                  </p>
                  <p className="mt-1 line-clamp-1 text-[10px] text-neutral-500">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Secondary filters toolbar */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-neutral-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو نام، شماره موبایل یا یادداشت..."
              className="w-full rounded-xl border border-neutral-800 bg-neutral-950 py-2.5 pl-8 pr-9 text-xs text-white placeholder-neutral-500 outline-none focus:border-amber-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute left-2.5 top-2.5 text-neutral-500 hover:text-white"
                aria-label="پاک کردن جستجو"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-xs text-neutral-300 outline-none focus:border-amber-400"
          >
            <option value="all">تمام خدمات رزرو شده</option>
            {SERVICES.map((s) => (
              <option key={s.id} value={s.id}>
                فقط مشتریان: {s.name}
              </option>
            ))}
          </select>

          <select
            value={minVisits}
            onChange={(e) => setMinVisits(Number(e.target.value))}
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-xs text-neutral-300 outline-none focus:border-amber-400"
          >
            <option value={0}>تمام تعداد مراجعات (همه)</option>
            <option value={2}>حداقل ۲ مراجعه به بالا</option>
            <option value={3}>حداقل ۳ مراجعه به بالا (وفادار)</option>
            <option value={5}>حداقل ۵ مراجعه به بالا (VIP)</option>
            <option value={10}>حداقل ۱۰ مراجعه (مشتریان طلایی)</option>
          </select>
        </div>

        {/* Selection actions & counter */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-800/80 bg-neutral-950 p-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={selectAllFiltered}
              className="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-300 hover:border-neutral-700 hover:text-white transition"
            >
              <CheckSquare className="h-3.5 w-3.5 text-amber-400" />
              <span>انتخاب همه ({toPersianDigits(String(filteredCustomers.length))})</span>
            </button>

            <button
              type="button"
              onClick={deselectAllFiltered}
              className="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-400 hover:text-white transition"
            >
              <Square className="h-3.5 w-3.5 text-neutral-500" />
              <span>لغو انتخاب</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-400">گیرندگان فعال:</span>
            <span className="rounded-lg bg-amber-400 px-2.5 py-1 font-mono text-xs font-bold text-neutral-950">
              {toPersianDigits(String(finalRecipients.length))} مخاطب
            </span>
          </div>
        </div>

        {/* Customer list table */}
        <div className="max-h-72 overflow-y-auto rounded-2xl border border-neutral-800 bg-neutral-950">
          {filteredCustomers.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              هیچ مشتری با فیلترهای انتخابی یافت نشد.
            </div>
          ) : (
            <div className="divide-y divide-neutral-900">
              {filteredCustomers.map((c) => {
                const isSelected = selectedPhones.has(c.phone);

                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center justify-between gap-3 p-3 text-xs transition ${
                      isSelected
                        ? "bg-amber-400/5 hover:bg-amber-400/10"
                        : "opacity-60 hover:bg-neutral-900/50 hover:opacity-100"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => togglePhoneSelection(c.phone)}
                      className="sr-only"
                    />
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                          isSelected
                            ? "border-amber-400 bg-amber-400 text-neutral-950"
                            : "border-neutral-700 bg-neutral-900"
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{c.name || "مشتری بدون نام"}</span>
                          {c.total_visits >= 5 ? (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                              VIP
                            </span>
                          ) : c.total_visits === 1 ? (
                            <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] text-blue-300">
                              جدید
                            </span>
                          ) : null}

                          {c.bStatus?.isBirthdayToday && (
                            <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-300">
                              🎂 تولد امروز
                            </span>
                          )}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-neutral-400">
                          <span dir="ltr">{c.phone}</span>
                          <span>•</span>
                          <span>{toPersianDigits(String(c.total_visits))} مراجعه</span>
                          {c.days_since_last_visit !== null && (
                            <>
                              <span>•</span>
                              <span
                                className={c.days_since_last_visit >= 30 ? "text-amber-400" : ""}
                              >
                                {c.days_since_last_visit === 0
                                  ? "امروز"
                                  : `${toPersianDigits(String(c.days_since_last_visit))} روز قبل`}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 text-[11px]">
                      {c.upcoming_appointment ? (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <Calendar className="h-3 w-3" />
                          <span>نوبت فعال: {c.upcoming_appointment.date}</span>
                        </span>
                      ) : (
                        <span className="text-neutral-500">بدون نوبت فعال</span>
                      )}

                      {c.notes && (
                        <span className="max-w-[200px] truncate text-neutral-400 text-[10px]">
                          یادداشت: {c.notes}
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. SECTION 3: Locked Kavenegar Pattern Preview, Phone Mockup & Dispatch */}
      <section className="space-y-6 rounded-3xl border border-neutral-800 bg-neutral-900/70 p-6 backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">
              مرحله ۳: پیش‌نمایش نهایی الگوی کاوه‌نگار و ارسال پیامک
            </h3>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
            <CheckCircle className="h-3.5 w-3.5" />
            ارسال مستقیم با سرویس اعتبارسنجی کاوه‌نگار
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Locked Template Details + Send Controls (Col 7) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Active Template Summary */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/5 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">{selectedTemplate.icon}</span>
                <div>
                  <p className="text-xs font-bold text-white">{selectedTemplate.title}</p>
                  <p className="text-[11px] text-amber-300/90">
                    فیلتر هدف: {PRESET_LABELS[activePreset].label}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300">
                <Lock className="h-3 w-3 text-emerald-400" />
                {selectedTemplate.defaultPatternName}
              </span>
            </div>

            {/* Locked Kavenegar Tokens Box */}
            <div className="space-y-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-emerald-300">
                  پارامترهای ارسالی به الگوی کاوه‌نگار
                </p>
                <span className="font-mono text-[11px] text-emerald-400/90">
                  template={selectedTemplate.defaultPatternName}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2">
                  <span className="text-neutral-500 font-mono">%token10: </span>
                  <span className="text-white">{livePatternTokens.token10}</span>
                </div>
                <div className="rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2">
                  <span className="text-neutral-500 font-mono">%token: </span>
                  <span className="text-white font-mono" dir="ltr">
                    {livePatternTokens.token}
                  </span>
                </div>
              </div>
            </div>

            {/* Read-only Locked Text Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-neutral-300">
                  متن تأییدشده الگو (غیرقابل تغییر دستی):
                </span>
                <span className="text-[11px] text-neutral-500">
                  برای تغییر متن، الگوی دیگری را در مرحله ۱ انتخاب کنید
                </span>
              </div>
              <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4 text-sm leading-relaxed text-neutral-100 whitespace-pre-line select-all">
                {livePreviewText}
              </div>
            </div>

            {/* Part counter & cost calculation */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-800/80 bg-neutral-950 px-4 py-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-mono text-neutral-400">
                  طول متن: <strong className="text-white">{toPersianDigits(String(smsTelemetry.charCount))}</strong> کاراکتر
                </span>
                <span>•</span>
                <span className="font-semibold text-amber-300">
                  {toPersianDigits(String(smsTelemetry.parts))} پارت پیامک فارسی
                </span>
              </div>

              <div className="font-mono text-neutral-300">
                مجموع ارسال:{" "}
                <strong className="text-amber-400">
                  {toPersianDigits(String(finalRecipients.length * smsTelemetry.parts))}
                </strong>{" "}
                پیامک
              </div>
            </div>

            {/* Test Send + Final Bulk Send */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <form
                onSubmit={handleTestSend}
                className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4 space-y-3"
              >
                <div>
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <PhoneCall className="h-3.5 w-3.5 text-amber-400" />
                    <span>ارسال تستی به آرایشگر:</span>
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    تست الگوی انتخابی روی گوشی خودتان قبل از ارسال به مشتریان
                  </p>
                </div>

                <div className="flex gap-2">
                  <input
                    required
                    type="tel"
                    dir="ltr"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="09123456789"
                    className="flex-1 min-w-0 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs font-mono text-white outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={isTestPending}
                    className="shrink-0 flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 transition"
                  >
                    <Send className="h-3 w-3" />
                    <span>{isTestPending ? "..." : "تست"}</span>
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-amber-400" />
                    <span>ارسال به مخاطبان انتخاب‌شده:</span>
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    ارسال با نام هر مشتری برای{" "}
                    <strong className="text-amber-300">
                      {toPersianDigits(String(finalRecipients.length))}
                    </strong>{" "}
                    نفر
                  </p>
                </div>

                <button
                  type="button"
                  disabled={finalRecipients.length === 0 || isBroadcastPending}
                  onClick={() => setShowConfirmModal(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 py-2.5 text-xs font-black text-neutral-950 shadow-lg shadow-amber-500/20 hover:from-amber-300 hover:to-amber-400 active:scale-[0.99] disabled:opacity-30 disabled:cursor-not-allowed transition"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {isBroadcastPending
                      ? "در حال ارسال..."
                      : `ارسال پیامک به ${toPersianDigits(String(finalRecipients.length))} مشتری`}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Realistic Mobile Preview (Col 5) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
                <Smartphone className="h-4 w-4 text-amber-400" />
                <span>پیش‌نمایش زنده در گوشی مشتری:</span>
              </label>

              {finalRecipients.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setPreviewCustomerIndex((prev) => (prev + 1) % finalRecipients.length)
                  }
                  className="text-[11px] text-amber-400 hover:text-amber-300 underline"
                >
                  تعویض مخاطب نمونه ({sampleCustomer.name || "مشتری"})
                </button>
              )}
            </div>

            <div className="relative mx-auto max-w-[320px] rounded-[38px] border-4 border-neutral-800 bg-neutral-950 p-4 shadow-2xl">
              <div className="mx-auto mb-4 h-4 w-24 rounded-full bg-neutral-800" />

              <div className="mb-3 flex items-center justify-between border-b border-neutral-900 pb-2 text-[10px] text-neutral-500 font-mono">
                <span>پیامک دریافتی</span>
                <span>هم‌اکنون</span>
              </div>

              <div className="mb-3 text-center">
                <div className="mx-auto mb-1 flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
                  <Scissors className="h-4 w-4" />
                </div>
                <p className="text-xs font-bold text-white">{shopName}</p>
                <p className="text-[10px] font-mono text-neutral-500">
                  سرویس خدماتی کاوه‌نگار
                </p>
              </div>

              <div className="rounded-2xl rounded-tr-sm bg-neutral-900 p-3.5 text-xs text-neutral-100 shadow-md">
                <p className="leading-relaxed whitespace-pre-wrap">{livePreviewText}</p>
                <div className="mt-2 flex items-center justify-end gap-1 text-[9px] text-neutral-500 font-mono">
                  <span>{selectedTemplate.defaultPatternName}</span>
                  <Check className="h-2.5 w-2.5 text-blue-400" />
                </div>
              </div>

              <div className="mx-auto mt-6 h-1 w-28 rounded-full bg-neutral-800" />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Confirmation Modal */}
      <ModalDialog
        open={showConfirmModal}
        onClose={() => {
          if (!isBroadcastPending) setShowConfirmModal(false);
        }}
        labelledBy="sms-confirm-title"
        maxWidthClass="max-w-md"
      >
        <form
          dir="rtl"
          onSubmit={handleBroadcastSend}
          className="w-full rounded-3xl border border-neutral-800 bg-neutral-900 p-6 space-y-5 shadow-2xl"
        >
          <div className="flex items-center gap-3 text-amber-400">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
            <h1 id="sms-confirm-title" className="text-base font-bold text-white">
              تأیید نهایی ارسال پیامک
            </h1>
          </div>

          <p className="text-xs text-neutral-300 leading-relaxed">
            آیا از ارسال الگوی{" "}
            <strong className="text-amber-300">«{selectedTemplate.title}»</strong> به{" "}
            <strong className="text-amber-400 font-bold">
              {toPersianDigits(String(finalRecipients.length))} نفر
            </strong>{" "}
            از مشتریان مطمئن هستید؟
          </p>

          <div className="space-y-2 rounded-2xl border border-neutral-800 bg-neutral-950 p-4 text-xs font-mono">
            <div className="flex justify-between text-neutral-400">
              <span>نام الگو در کاوه‌نگار:</span>
              <span className="text-emerald-300 font-bold">{selectedTemplate.defaultPatternName}</span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>تعداد گیرندگان:</span>
              <span className="text-white font-bold">
                {toPersianDigits(String(finalRecipients.length))} نفر
              </span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>دسته‌بندی فیلتر:</span>
              <span className="text-amber-300">{PRESET_LABELS[activePreset].label}</span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>تعداد پارت پیامک:</span>
              <span className="text-white">
                {toPersianDigits(String(smsTelemetry.parts))} پارت (مجموع:{" "}
                {toPersianDigits(String(finalRecipients.length * smsTelemetry.parts))})
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-3 text-xs text-neutral-400">
            <span className="block mb-1 text-[11px] font-bold text-neutral-400 font-sans">
              پیش‌نمایش پیامک:
            </span>
            <p className="line-clamp-4 leading-relaxed text-neutral-200 whitespace-pre-line">
              {livePreviewText}
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              autoFocus
              disabled={isBroadcastPending}
              onClick={() => setShowConfirmModal(false)}
              className="flex-1 rounded-xl border border-neutral-800 bg-neutral-900 py-2.5 text-xs font-semibold text-neutral-300 hover:text-white transition"
            >
              انصراف
            </button>

            <button
              type="submit"
              disabled={isBroadcastPending}
              className="flex-1 rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-neutral-950 hover:bg-amber-300 disabled:opacity-50 transition"
            >
              {isBroadcastPending ? "در حال ارسال..." : "بله، ارسال کن"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* 6. SECTION 4: Broadcast Campaigns History */}
      <section className="space-y-4 rounded-3xl border border-neutral-800 bg-neutral-900/70 p-6 backdrop-blur-sm">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">
              تاریخچه پیامک‌های ارسال‌شده ({toPersianDigits(String(broadcasts.length))})
            </h3>
          </div>
          <span className="text-xs text-neutral-500">گزارش آخرین ارسال‌ها</span>
        </div>

        {broadcasts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-800 bg-neutral-950/40 p-10 text-center text-xs text-neutral-500">
            هنوز پیامکی در این بخش ارسال نشده است.
          </div>
        ) : (
          <div className="space-y-3">
            {broadcasts.map((b) => {
              const isExpanded = expandedBroadcastId === b.id;
              const matchedTemplate = PREPACKED_SMS_TEMPLATES.find((t) =>
                b.target_filter.startsWith(t.title)
              );

              return (
                <div
                  key={b.id}
                  className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4 transition hover:border-neutral-700 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-300">
                        {b.target_filter}
                      </span>
                      <span className="font-mono text-xs text-neutral-400">
                        {new Date(b.created_at).toLocaleDateString("fa-IR")} ساعت{" "}
                        {new Date(b.created_at).toLocaleTimeString("fa-IR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-400">
                        {toPersianDigits(String(b.success_count))} ارسال موفق
                      </span>
                      {b.fail_count > 0 && (
                        <span className="rounded-md bg-red-500/10 px-2 py-0.5 text-[11px] font-bold text-red-400">
                          {toPersianDigits(String(b.fail_count))} ناموفق
                        </span>
                      )}

                      {matchedTemplate && (
                        <button
                          type="button"
                          onClick={() => {
                            applyTemplate(matchedTemplate);
                            window.scrollTo({ top: 150, behavior: "smooth" });
                          }}
                          className="flex items-center gap-1 rounded-lg border border-neutral-800 bg-neutral-900 px-2 py-1 text-[11px] text-neutral-300 hover:text-white transition"
                          title="انتخاب مجدد این الگو و پر کردن فرم‌ها"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>انتخاب مجدد الگو</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedBroadcastId(isExpanded ? null : b.id)}
                        className="text-neutral-400 hover:text-white"
                        aria-label="نمایش جزئیات دریافت‌کنندگان"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-neutral-300 leading-relaxed bg-neutral-900/60 rounded-xl p-3 whitespace-pre-line">
                    {b.message}
                  </p>

                  {isExpanded && b.recipients && b.recipients.length > 0 && (
                    <div className="border-t border-neutral-900 pt-3 space-y-1.5">
                      <p className="text-[11px] font-bold text-neutral-400">لیست دریافت‌کنندگان:</p>
                      <div className="max-h-40 overflow-y-auto rounded-xl border border-neutral-900 bg-neutral-900/40 p-2 divide-y divide-neutral-900/60 text-[11px]">
                        {b.recipients.map((r) => (
                          <div key={r.phone} className="flex items-center justify-between py-1 px-1.5">
                            <span className="text-white">{r.name || "مشتری"}</span>
                            <div className="flex items-center gap-2 font-mono text-neutral-400">
                              <span dir="ltr">{r.phone}</span>
                              <span
                                className={`text-[10px] ${
                                  r.status === "sent" ? "text-emerald-400" : "text-red-400"
                                }`}
                              >
                                {r.status === "sent" ? "موفق" : r.error || "خطا"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
