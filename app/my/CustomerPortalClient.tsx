"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import BrandLogo from "../BrandLogo";
import ModalDialog from "../components/ModalDialog";
import {
  Calendar,
  Clock,
  Scissors,
  User,
  Phone,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Plus,
  Gift,
  Trash2,
  RefreshCw,
  Sparkles,
  Edit3,
  Check,
  X,
  Lock,
  MapPin,
} from "lucide-react";
import { checkBirthdayStatus } from "@/lib/birthday";
import {
  getCustomerPortalData,
  cancelCustomerAppointment,
  updateCustomerName,
  type CustomerPortalData,
  type CustomerPortalAppointment,
} from "../actions";
import {
  getSavedCustomerProfile,
  getCustomerProfileServerSnapshot,
  subscribeCustomerProfile,
  saveCustomerProfile,
} from "@/lib/customerCache";
import {
  cleanIranPhone,
  formatPersianDate,
  getAppointmentTimestampMs,
  getServiceName,
  toPersianDigits,
} from "@/lib/booking";
import { safeExternalHref } from "@/lib/shop";
import { trackClientEvent } from "@/lib/analytics-client";

export default function CustomerPortalClient({
  shopName,
  shopPhone,
  shopAddress,
  shopMapUrl,
}: {
  shopName: string;
  shopPhone: string;
  shopAddress?: string;
  shopMapUrl?: string;
}) {
  const savedProfile = useSyncExternalStore(
    subscribeCustomerProfile,
    getSavedCustomerProfile,
    getCustomerProfileServerSnapshot
  );
  const [overridePhone, setOverridePhone] = useState<string | null>(null);
  const phone = overridePhone === null ? savedProfile.phone : overridePhone;

  const [inputPhone, setInputPhone] = useState("");
  const [data, setData] = useState<CustomerPortalData | null>(null);
  const [loadedForPhone, setLoadedForPhone] = useState<string>("");
  const [loadedAtMs, setLoadedAtMs] = useState<number>(0);
  const [manualLoading, setManualLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"upcoming" | "history">("upcoming");
  const [cancellingAppt, setCancellingAppt] = useState<CustomerPortalAppointment | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");

  const upcomingTabRef = useRef<HTMLButtonElement>(null);
  const historyTabRef = useRef<HTMLButtonElement>(null);
  const safeMapUrl = safeExternalHref(shopMapUrl);

  const isLoading = manualLoading || (Boolean(phone) && loadedForPhone !== phone);

  function startEditingName() {
    setNameInput(data?.customer?.name || "");
    setIsEditingName(true);
  }

  function handleNameSave() {
    const trimmed = nameInput.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      setActionMessage({ type: "error", text: "نام باید بین ۲ تا ۸۰ حرف باشد." });
      return;
    }

    startTransition(async () => {
      const res = await updateCustomerName(phone, trimmed);
      if (res.success) {
        saveCustomerProfile({ name: trimmed });
        if (data?.customer) {
          setData({
            ...data,
            customer: {
              ...data.customer,
              name: trimmed,
            },
          });
        }
        setIsEditingName(false);
        setActionMessage({ type: "success", text: "نام شما با موفقیت تغییر یافت." });
      } else {
        setActionMessage({ type: "error", text: res.error || "خطا در تغییر نام." });
      }
    });
  }

  useEffect(() => {
    if (!phone) return;

    let isCurrent = true;
    getCustomerPortalData(phone)
      .then((res) => {
        if (!isCurrent) return;
        setData(res);
        setLoadedAtMs(Date.now());
        setLoadedForPhone(phone);
        if (res.customer?.name) {
          saveCustomerProfile({ name: res.customer.name, phone });
        }
        trackClientEvent("portal_view", {
          hasPhone: true,
          appointmentsCount: res.appointments.length,
        });
      })
      .catch(() => {
        if (!isCurrent) return;
        setLoadedForPhone(phone);
        setActionMessage({ type: "error", text: "خطا در دریافت اطلاعات نوبت‌ها." });
      });

    return () => {
      isCurrent = false;
    };
  }, [phone]);

  async function refreshData(targetPhone: string) {
    setManualLoading(true);
    setActionMessage(null);
    try {
      const res = await getCustomerPortalData(targetPhone);
      setData(res);
      setLoadedAtMs(Date.now());
      setLoadedForPhone(targetPhone);
      if (res.customer?.name) {
        saveCustomerProfile({ name: res.customer.name, phone: targetPhone });
      }
    } catch {
      setActionMessage({ type: "error", text: "خطا در دریافت اطلاعات نوبت‌ها." });
    } finally {
      setManualLoading(false);
    }
  }

  function handlePhoneSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = cleanIranPhone(inputPhone);
    if (!/^09\d{9}$/.test(cleaned)) {
      setActionMessage({
        type: "error",
        text: "لطفاً یک شماره موبایل معتبر ۱۱ رقمی (مثال: ۰۹۱۲۳۴۵۶۷۸۹) وارد کنید.",
      });
      return;
    }
    setActionMessage(null);
    setOverridePhone(cleaned);
    saveCustomerProfile({ phone: cleaned });
  }

  function handleCancelConfirm() {
    if (!cancellingAppt || !phone) return;

    startTransition(async () => {
      const res = await cancelCustomerAppointment(cancellingAppt.public_id, phone);
      if (res.success) {
        const cancelledDate = formatPersianDate(cancellingAppt.appointment_date);
        setCancellingAppt(null);
        await refreshData(phone);
        setActionMessage({
          type: "success",
          text: `نوبت شما برای ${cancelledDate} با موفقیت لغو شد.`,
        });
      } else {
        setActionMessage({
          type: "error",
          text: res.error || "خطا در لغو نوبت.",
        });
      }
    });
  }

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const nextTab = activeTab === "upcoming" ? "history" : "upcoming";
      setActiveTab(nextTab);
      (nextTab === "upcoming" ? upcomingTabRef : historyTabRef).current?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveTab("upcoming");
      upcomingTabRef.current?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveTab("history");
      historyTabRef.current?.focus();
    }
  };

  const nowMs = loadedAtMs;

  const upcomingAppointments = (data?.appointments || []).filter((a) => {
    if (a.status !== "booked") return false;
    return getAppointmentTimestampMs(a.appointment_date, a.appointment_time) >= nowMs;
  });

  const pastAppointments = (data?.appointments || []).filter((a) => {
    if (a.status === "cancelled") return true;
    return getAppointmentTimestampMs(a.appointment_date, a.appointment_time) < nowMs;
  });

  return (
    <div
      dir="rtl"
      className="relative min-h-screen bg-[#0a0a0b] text-[#f4f1ea] flex flex-col selection:bg-[#d4b982] selection:text-[#0a0a0b]"
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-36 left-1/2 -translate-x-1/2 h-[440px] w-[740px] rounded-full bg-[#d4b982]/[0.05] blur-3xl" />
      </div>

      {/* Top Glass Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#d4b982]/15 bg-[#0a0a0b]/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <BrandLogo size="sm" />
            <span className="font-black text-sm tracking-wide text-[#f8f5ee] group-hover:text-[#e7cfa0] transition">
              {shopName}
            </span>
          </Link>

          <nav aria-label="ناوبری پنل مشتری" className="flex items-center gap-3">
            <Link
              href="/#booking"
              className="champagne-btn flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>رزرو جدید</span>
            </Link>
            <Link
              href="/"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#c7c2b7] hover:text-[#e7cfa0] transition"
              title="بازگشت به سایت"
            >
              <ArrowRight className="h-4 w-4 text-[#d4b982]" aria-hidden="true" />
              <span className="hidden sm:inline">صفحه اصلی</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative flex-1 mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        {actionMessage && (
          <div
            role="alert"
            className={`mb-6 flex items-center justify-between gap-3 rounded-2xl border p-4 text-sm font-medium backdrop-blur-xl ${
              actionMessage.type === "success"
                ? "border-emerald-500/35 bg-emerald-950/45 text-emerald-300"
                : "border-rose-500/35 bg-rose-950/45 text-rose-300"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {actionMessage.type === "success" ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <span>{actionMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="text-xs opacity-80 hover:opacity-100 transition"
            >
              بستن
            </button>
          </div>
        )}

        {/* View 1: Phone Lookup */}
        {!phone ? (
          <div className="luxury-card relative mx-auto max-w-md mt-8 rounded-3xl p-7 sm:p-9 text-center overflow-hidden">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-gold"
              aria-hidden="true"
            />
            <div
              className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-[#d4b982]/30 bg-[#d4b982]/10 text-[#e7cfa0] mb-5"
              aria-hidden="true"
            >
              <User className="h-8 w-8" />
            </div>

            <h1 className="text-2xl font-black tracking-tight text-[#f8f5ee] mb-2">
              مشاهده و مدیریت نوبت‌ها
            </h1>
            <p className="text-sm text-[#a8a49c] mb-7 leading-relaxed">
              شماره موبایلی را که با آن رزرو کرده‌اید وارد کنید تا لیست نوبت‌های فعال و تاریخچه شما نمایش داده شود.
            </p>

            <form onSubmit={handlePhoneSubmit} className="space-y-4">
              <div className="relative">
                <label htmlFor="customer-phone-input" className="sr-only">
                  شماره موبایل
                </label>
                <input
                  id="customer-phone-input"
                  type="tel"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="tel"
                  enterKeyHint="search"
                  value={inputPhone}
                  onChange={(e) => {
                    setInputPhone(e.target.value);
                    if (actionMessage) setActionMessage(null);
                  }}
                  placeholder="09123456789"
                  className="w-full rounded-2xl border border-[#d4b982]/25 bg-[#0b0b0d] px-4 py-4 text-center font-mono text-base tracking-wider text-[#f4f1ea] placeholder-[#68645d] shadow-inner focus:border-[#d4b982] focus:ring-1 focus:ring-[#d4b982] focus:outline-none transition"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                className="champagne-btn w-full rounded-2xl py-4 font-black text-sm transition active:scale-[0.98]"
              >
                مشاهده نوبت‌های من
              </button>
            </form>
          </div>
        ) : (
          /* View 2: Loaded Customer Portal */
          <div className="space-y-7">
            {/* Customer Profile Header Slab */}
            <div className="luxury-card relative overflow-hidden rounded-3xl p-6 sm:p-7">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-gold"
                aria-hidden="true"
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#d4b982]/30 bg-[#d4b982]/10 text-[#e7cfa0]"
                    aria-hidden="true"
                  >
                    <Scissors className="h-7 w-7" />
                  </div>
                  <div>
                    {isEditingName ? (
                      <div className="flex items-center gap-2">
                        <label htmlFor="customer-new-name" className="sr-only">
                          نام جدید
                        </label>
                        <input
                          id="customer-new-name"
                          type="text"
                          maxLength={80}
                          autoComplete="name"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder="نام و نام خانوادگی"
                          className="rounded-xl border border-[#d4b982]/35 bg-[#0b0b0d] px-3 py-1.5 text-sm font-bold text-[#f4f1ea] outline-none focus:border-[#d4b982] transition"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleNameSave}
                          disabled={isPending}
                          className="champagne-btn flex h-8 w-8 items-center justify-center rounded-lg transition active:scale-95 disabled:opacity-50"
                          aria-label="ذخیره نام"
                          title="ذخیره نام"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingName(false)}
                          disabled={isPending}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#c7c2b7] hover:text-white transition"
                          aria-label="انصراف از ویرایش نام"
                          title="انصراف"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <h1 className="text-xl font-black text-[#f8f5ee]">
                          {data?.customer?.name ? `${data.customer.name} عزیز` : "خوش آمدید"}
                        </h1>
                        <button
                          type="button"
                          onClick={startEditingName}
                          className="flex items-center gap-1 rounded-lg border border-[#d4b982]/25 bg-[#d4b982]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#e7cfa0] hover:bg-[#d4b982]/20 transition"
                          title="ویرایش نام"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          <span>تغییر نام</span>
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-2 mt-1.5 text-xs text-[#9e9a92] font-mono">
                      <span dir="ltr">{phone}</span>
                      <span aria-hidden="true">•</span>
                      <button
                        type="button"
                        onClick={() => {
                          setOverridePhone("");
                          setData(null);
                          setLoadedForPhone("");
                        }}
                        className="text-[#d4b982] hover:text-[#f0dcaf] underline underline-offset-4 transition font-sans"
                      >
                        تغییر شماره
                      </button>
                    </div>
                  </div>
                </div>

                {/* Loyalty & Birthday Badges */}
                <div className="flex flex-wrap items-center gap-3">
                  {data?.customer?.total_visits ? (
                    <div className="rounded-xl border border-[#d4b982]/30 bg-[#d4b982]/10 px-3.5 py-2 text-right">
                      <span className="block text-[10px] text-[#d4b982] font-bold">
                        مشتری وفادار
                      </span>
                      <span className="text-xs font-black text-[#f8f5ee]">
                        {toPersianDigits(String(data.customer.total_visits))} نوبت ثبت شده
                      </span>
                    </div>
                  ) : null}

                  {(() => {
                    const bStatus = data?.customer?.birthday
                      ? checkBirthdayStatus(data.customer.birthday)
                      : null;
                    if (!bStatus) return null;

                    if (bStatus.isBirthdayWeek) {
                      return (
                        <div className="flex items-center gap-1.5 rounded-xl border border-[#d4b982]/45 bg-[#d4b982]/18 px-3.5 py-2 text-xs text-[#f5e3ba] font-bold shadow-[0_0_20px_rgba(212,185,130,0.2)]">
                          <Sparkles className="h-4 w-4 text-[#e7cfa0] motion-safe:animate-pulse" aria-hidden="true" />
                          <span>
                            هفته تولد شما ({toPersianDigits(bStatus.formattedDate)}) — ۵۰٪ تخفیف فعال
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs text-[#c7c2b7] font-medium">
                        <Gift className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                        <span>تولد: {toPersianDigits(bStatus.formattedDate)}</span>
                        <span
                          className="text-[10px] text-[#8d8980] mr-1 flex items-center gap-0.5 font-normal"
                          title="تاریخ تولد غیرقابل تغییر است"
                        >
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          قفل
                        </span>
                      </div>
                    );
                  })()}

                  <button
                    type="button"
                    onClick={() => refreshData(phone)}
                    disabled={isLoading}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#d4b982]/25 bg-[#15151a] text-[#d4b982] hover:border-[#d4b982]/55 hover:text-[#f0dcaf] transition active:scale-95 disabled:opacity-50"
                    aria-label="به‌روزرسانی لیست نوبت‌ها"
                    title="به‌روزرسانی"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div
              role="tablist"
              aria-label="مدیریت نوبت‌ها"
              className="flex gap-2 border-b border-[#d4b982]/15 pb-1"
            >
              <button
                ref={upcomingTabRef}
                id="tab-upcoming"
                type="button"
                role="tab"
                aria-selected={activeTab === "upcoming"}
                aria-controls="panel-upcoming"
                tabIndex={activeTab === "upcoming" ? 0 : -1}
                onClick={() => setActiveTab("upcoming")}
                onKeyDown={handleTabKeyDown}
                className={`relative px-4 py-2.5 text-sm font-black transition rounded-xl ${
                  activeTab === "upcoming"
                    ? "text-[#e7cfa0]"
                    : "text-[#8d8980] hover:text-[#c7c2b7]"
                }`}
              >
                <span>نوبت‌های پیش‌رو</span>
                <span className="mr-2 rounded-full border border-[#d4b982]/25 bg-[#d4b982]/10 px-2 py-0.5 text-xs font-mono text-[#e7cfa0]">
                  {toPersianDigits(String(upcomingAppointments.length))}
                </span>
                {activeTab === "upcoming" && (
                  <span className="absolute bottom-0 inset-x-2 h-0.5 bg-[#d4b982] rounded-full shadow-[0_0_12px_rgba(212,185,130,0.8)]" />
                )}
              </button>

              <button
                ref={historyTabRef}
                id="tab-history"
                type="button"
                role="tab"
                aria-selected={activeTab === "history"}
                aria-controls="panel-history"
                tabIndex={activeTab === "history" ? 0 : -1}
                onClick={() => setActiveTab("history")}
                onKeyDown={handleTabKeyDown}
                className={`relative px-4 py-2.5 text-sm font-black transition rounded-xl ${
                  activeTab === "history"
                    ? "text-[#e7cfa0]"
                    : "text-[#8d8980] hover:text-[#c7c2b7]"
                }`}
              >
                <span>تاریخچه و لغو شده‌ها</span>
                <span className="mr-2 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs font-mono text-[#c7c2b7]">
                  {toPersianDigits(String(pastAppointments.length))}
                </span>
                {activeTab === "history" && (
                  <span className="absolute bottom-0 inset-x-2 h-0.5 bg-[#d4b982] rounded-full shadow-[0_0_12px_rgba(212,185,130,0.8)]" />
                )}
              </button>
            </div>

            {/* Tab 1: Upcoming Appointments */}
            {activeTab === "upcoming" && (
              <div
                id="panel-upcoming"
                role="tabpanel"
                aria-labelledby="tab-upcoming"
                className="space-y-4"
              >
                {isLoading ? (
                  <div role="status" className="py-16 text-center text-sm text-[#a8a49c]">
                    <RefreshCw
                      className="h-6 w-6 animate-spin mx-auto mb-2 text-[#d4b982]"
                      aria-hidden="true"
                    />
                    <span>در حال بارگذاری نوبت‌های شما...</span>
                  </div>
                ) : upcomingAppointments.length === 0 ? (
                  <div className="luxury-card rounded-3xl p-12 text-center">
                    <Calendar
                      className="h-10 w-10 text-[#d4b982]/60 mx-auto mb-3"
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-black text-[#f8f5ee] mb-1.5">
                      نوبت فعالی ندارید
                    </h2>
                    <p className="text-xs text-[#a8a49c] mb-6 max-w-sm mx-auto leading-relaxed">
                      در حال حاضر نوبت رزرو شده‌ای برای این شماره ثبت نشده است. می‌توانید به سادگی نوبت جدید رزرو کنید.
                    </p>
                    <Link
                      href="/#booking"
                      className="champagne-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-xs font-black transition active:scale-95"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>رزرو آنلاین نوبت</span>
                    </Link>
                  </div>
                ) : (
                  upcomingAppointments.map((appt) => (
                    <article
                      key={appt.public_id}
                      className="luxury-card luxury-card-hover group relative overflow-hidden rounded-3xl p-5 sm:p-6"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                        <div className="space-y-3">
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse"
                                aria-hidden="true"
                              />
                              رزرو شده و معتبر
                            </span>
                            <span className="text-xs text-[#a8a49c]">
                              ثبت شده برای {appt.customer_name}
                            </span>
                          </div>

                          <h2 className="text-lg font-black text-[#f8f5ee]">
                            {getServiceName(appt.service)}
                          </h2>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-[#e6e1d6]">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="h-4 w-4 text-[#d4b982]" aria-hidden="true" />
                              <span className="font-semibold">
                                {formatPersianDate(appt.appointment_date)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-4 w-4 text-[#d4b982]" aria-hidden="true" />
                              <span className="font-black font-mono tracking-wider text-[#e7cfa0]">
                                ساعت {appt.appointment_time}
                              </span>
                            </div>
                          </div>

                          {shopAddress && (
                            <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#9e9a92]">
                              <MapPin
                                className="h-3.5 w-3.5 text-[#d4b982] shrink-0"
                                aria-hidden="true"
                              />
                              <span>آدرس: {shopAddress}</span>
                              {safeMapUrl && (
                                <a
                                  href={safeMapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mr-1 text-[#d4b982] hover:text-[#f0dcaf] underline underline-offset-2 transition"
                                >
                                  (مسیریابی روی نقشه)
                                </a>
                              )}
                            </p>
                          )}
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end gap-2.5 pt-3 sm:pt-0 border-t sm:border-t-0 border-white/10">
                          <button
                            type="button"
                            onClick={() => setCancellingAppt(appt)}
                            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20 hover:border-rose-500/55 transition active:scale-95"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>لغو این نوبت</span>
                          </button>

                          <a
                            href={`tel:${shopPhone}`}
                            className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#c7c2b7] hover:text-[#e7cfa0] transition py-1"
                          >
                            <Phone className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                            <span>تماس با سالن</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            )}

            {/* Tab 2: Past Appointments & History */}
            {activeTab === "history" && (
              <div
                id="panel-history"
                role="tabpanel"
                aria-labelledby="tab-history"
                className="space-y-3"
              >
                {isLoading ? (
                  <div role="status" className="py-16 text-center text-sm text-[#a8a49c]">
                    <RefreshCw
                      className="h-6 w-6 animate-spin mx-auto mb-2 text-[#d4b982]"
                      aria-hidden="true"
                    />
                    <span>در حال بارگذاری...</span>
                  </div>
                ) : pastAppointments.length === 0 ? (
                  <div className="luxury-card rounded-3xl p-12 text-center text-xs text-[#9e9a92]">
                    هیچ سابقه قبلی یا نوبت لغو شده‌ای یافت نشد.
                  </div>
                ) : (
                  pastAppointments.map((appt) => {
                    const isCancelled = appt.status === "cancelled";
                    return (
                      <article
                        key={appt.public_id}
                        className="rounded-2xl border border-white/[0.08] bg-[#131317] p-4.5 text-xs text-[#c7c2b7] flex items-center justify-between gap-4 hover:border-[#d4b982]/25 transition"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#f8f5ee] text-sm">
                              {getServiceName(appt.service)}
                            </span>
                            {isCancelled ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-0.5 text-[10px] text-rose-300 font-semibold">
                                <XCircle className="h-3 w-3" aria-hidden="true" />
                                لغو شده
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#d4b982]/25 bg-[#d4b982]/10 px-2.5 py-0.5 text-[10px] text-[#e7cfa0]">
                                انجام شده
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-[#9e9a92]">
                            <span>{formatPersianDate(appt.appointment_date)}</span>
                            <span aria-hidden="true">•</span>
                            <span className="font-mono">ساعت {appt.appointment_time}</span>
                          </div>
                        </div>

                        <Link
                          href={`/?service=${encodeURIComponent(appt.service)}#booking`}
                          className="shrink-0 rounded-xl border border-[#d4b982]/30 bg-[#d4b982]/10 px-3.5 py-2 text-xs font-bold text-[#e7cfa0] hover:bg-[#d4b982] hover:text-[#0a0a0b] transition"
                        >
                          رزرو مجدد
                        </Link>
                      </article>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Confirmation Modal */}
      <ModalDialog
        open={Boolean(cancellingAppt)}
        onClose={() => {
          if (!isPending) setCancellingAppt(null);
        }}
        labelledBy="cancel-dialog-title"
        maxWidthClass="max-w-sm"
      >
        {cancellingAppt && (
          <div
            dir="rtl"
            className="luxury-card relative w-full overflow-hidden rounded-3xl p-6 shadow-2xl text-center space-y-4"
          >
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/35 bg-rose-500/10 text-rose-400"
              aria-hidden="true"
            >
              <AlertCircle className="h-7 w-7" />
            </div>

            <h1 id="cancel-dialog-title" className="text-lg font-black text-[#f8f5ee]">
              آیا از لغو نوبت اطمینان دارید؟
            </h1>

            <div className="rounded-2xl border border-[#d4b982]/18 bg-[#0d0d10] p-3.5 text-xs text-[#c7c2b7] space-y-2 text-right font-medium">
              <div className="flex justify-between">
                <span className="text-[#9e9a92]">سرویس:</span>
                <span className="font-bold text-[#f8f5ee]">
                  {getServiceName(cancellingAppt.service)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9e9a92]">تاریخ:</span>
                <span>{formatPersianDate(cancellingAppt.appointment_date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9e9a92]">ساعت:</span>
                <span className="font-mono text-[#e7cfa0]">{cancellingAppt.appointment_time}</span>
              </div>
            </div>

            <p className="text-[11px] text-[#9e9a92] leading-relaxed">
              با لغو نوبت، این ساعت برای سایر مشتریان آزاد خواهد شد و پیامک اطلاع‌رسانی لغو برای سالن ارسال می‌شود.
            </p>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                autoFocus
                onClick={() => setCancellingAppt(null)}
                disabled={isPending}
                className="flex-1 rounded-xl border border-white/15 bg-white/5 py-3 text-xs font-semibold text-[#e6e1d6] hover:bg-white/10 transition"
              >
                انصراف
              </button>

              <button
                type="button"
                onClick={handleCancelConfirm}
                disabled={isPending}
                className="flex-1 rounded-xl border border-rose-500/40 bg-rose-600 py-3 text-xs font-bold text-white shadow-lg shadow-rose-950 hover:bg-rose-500 transition active:scale-95 disabled:opacity-50"
              >
                {isPending ? "در حال لغو..." : "بله، لغو شود"}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
