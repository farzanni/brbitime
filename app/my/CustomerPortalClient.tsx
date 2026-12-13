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
import CustomerBirthdayEditor from "../CustomerBirthdayEditor";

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
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Name editing state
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
      setActionMessage({ type: "error", text: "نام باید بین ۲ تا ۸۰ نویسه باشد." });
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

  // Load appointments whenever active phone changes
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
        text: `نوبت ${cancelledDate} لغو شد.`,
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
    <div dir="rtl" className="relative min-h-screen bg-[#070707] text-neutral-100 flex flex-col selection:bg-white/20 selection:text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[700px] rounded-full bg-white/[0.03] blur-3xl" />
      </div>

      {/* Top Glass Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-black/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <BrandLogo size="sm" />
            <span className="font-extrabold text-sm tracking-wide text-white group-hover:text-neutral-200 transition">
              {shopName}
            </span>
          </Link>

          <nav aria-label="ناوبری پنل مشتری" className="flex items-center gap-3">
            <Link
              href="/#booking"
              className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/15 transition active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>رزرو جدید</span>
            </Link>
            <Link
              href="/"
              className="flex items-center gap-1 text-xs text-neutral-300 hover:text-white transition"
              title="بازگشت به سایت"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">صفحه اصلی</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative flex-1 mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
        {/* Banner Alert Toast */}
        {actionMessage && (
          <div
            role="alert"
            className={`mb-6 flex items-center justify-between gap-3 rounded-2xl border p-4 text-sm font-medium backdrop-blur-xl ${
              actionMessage.type === "success"
                ? "border-emerald-500/30 bg-emerald-950/40 text-emerald-300"
                : "border-rose-500/30 bg-rose-950/40 text-rose-300"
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

        {/* View 1: If Phone is NOT provided yet */}
        {!phone ? (
          <div className="mx-auto max-w-md mt-10 text-center">
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.03] mb-5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]" aria-hidden="true">
              <User className="h-8 w-8 text-neutral-300" />
            </div>

            <h1 className="text-2xl font-black tracking-tight text-white mb-2">
              نوبت‌های خود را مدیریت کنید
            </h1>
            <p className="text-sm text-neutral-300 mb-8 leading-relaxed">
              شماره همراهی را که هنگام رزرو ثبت کرده‌اید وارد کنید تا نوبت‌های پیش‌رو و سوابق رزروتان را ببینید.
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
                  className="w-full rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3.5 text-center font-mono text-base tracking-wider text-white placeholder-neutral-500 shadow-inner focus:border-white/40 focus:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-white focus:outline-none transition"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-2xl border border-white/20 bg-white py-3.5 font-bold text-sm text-black shadow-[0_10px_25px_rgba(255,255,255,0.15)] hover:bg-neutral-200 transition active:scale-[0.98]"
              >
                مشاهده نوبت‌های من
              </button>
            </form>
          </div>
        ) : (
          /* View 2: Customer Loaded with Appointments */
          <div className="space-y-6">
            {/* Customer Profile Header Slab */}
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-6 backdrop-blur-2xl shadow-[0_20px_40px_rgba(0,0,0,0.6)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-white shadow-inner" aria-hidden="true">
                    <Scissors className="h-7 w-7 text-neutral-200" />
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
                          className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-bold text-white outline-none focus:border-white focus:ring-1 focus:ring-white transition"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleNameSave}
                          disabled={isPending}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-black hover:bg-neutral-200 transition active:scale-95 disabled:opacity-50"
                          aria-label="ذخیره نام"
                          title="ذخیره نام"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingName(false)}
                          disabled={isPending}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-neutral-300 hover:text-white transition"
                          aria-label="انصراف از ویرایش نام"
                          title="انصراف"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h1 className="text-xl font-black text-white">
                          {data?.customer?.name ? `${data.customer.name} عزیز` : "خوش آمدید"}
                        </h1>
                        <button
                          type="button"
                          onClick={startEditingName}
                          className="flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-neutral-300 hover:text-white hover:border-white/25 transition"
                          title="ویرایش نام"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          <span>تغییر نام</span>
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-2 mt-1 text-xs text-neutral-400 font-mono">
                      <span dir="ltr">{phone}</span>
                      <span aria-hidden="true">•</span>
                      <button
                        type="button"
                        onClick={() => {
                          setOverridePhone("");
                          setData(null);
                          setLoadedForPhone("");
                        }}
                        className="text-neutral-300 hover:text-white underline transition"
                      >
                        تغییر شماره
                      </button>
                    </div>
                  </div>
                </div>

                {/* Loyalty & Visits Badge */}
                <div className="flex flex-wrap items-center gap-3">
                  {(() => {
                    const bStatus = data?.customer?.birthday
                      ? checkBirthdayStatus(data.customer.birthday)
                      : null;
                    if (!bStatus) return null;

                    if (bStatus.isBirthdayToday) {
                      return (
                        <div className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-500/20 px-3 py-2 text-xs text-purple-200 font-bold shadow-[0_0_15px_rgba(168,85,247,0.25)]">
                          <Sparkles className="h-4 w-4 text-purple-300 motion-safe:animate-pulse" aria-hidden="true" />
                          <span>🎂 تولد امروز ({toPersianDigits(bStatus.formattedDate)}) — اصلاح رایگان</span>
                        </div>
                      );
                    }

                    return (
                      <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-neutral-300 font-medium">
                        <Gift className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
                        <span>تولد: {toPersianDigits(bStatus.formattedDate)}</span>
                        <span className="text-[10px] text-neutral-400 mr-1 flex items-center gap-0.5 font-normal" title="تاریخ تولد غیرقابل تغییر است">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          قفل
                        </span>
                      </div>
                    );
                  })()}

                  {data?.customer && !data.customer.birthday && (
                    <CustomerBirthdayEditor
                      phone={phone}
                      idPrefix="portal-birthday"
                      onSaved={(birthday) => {
                        if (!data?.customer) return;
                        setData({
                          ...data,
                          customer: { ...data.customer, birthday },
                        });
                      }}
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => refreshData(phone)}
                    disabled={isLoading}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-neutral-300 hover:text-white hover:border-white/25 transition active:scale-95 disabled:opacity-50"
                    aria-label="به‌روزرسانی لیست نوبت‌ها"
                    title="به‌روزرسانی"
                  >
                    <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Loyalty Card */}
            {data?.loyalty && (
              <div className="rounded-3xl border border-amber-400/20 bg-gradient-to-l from-amber-400/10 via-white/[0.02] to-white/[0.02] p-5 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-300/25 bg-amber-400/15">
                      <Scissors className="h-5 w-5 text-amber-300" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-sm font-black text-white">کارت وفاداری</h2>
                      <p className="text-[11px] text-neutral-400">
                        پس از هر ۵ اصلاح پولی، یک اصلاح مو رایگان
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-amber-300/20 bg-amber-400/10 px-3 py-1 text-[11px] font-bold text-amber-200">
                      {data.loyalty.tier === "elite"
                        ? "مشتری ویژه"
                        : data.loyalty.tier === "vip"
                          ? "مشتری ویژه"
                          : data.loyalty.tier === "member"
                            ? "عضو وفادار"
                            : "مشتری جدید"}
                    </span>
                    {data.loyalty.hasFreeHaircut && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-[11px] font-bold text-amber-100">
                        <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                        اصلاح رایگان در دسترس
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-1.5">
                  {Array.from({ length: 5 }).map((_, index) => {
                    const filled = data.loyalty!.hasFreeHaircut
                      ? index < 5
                      : index < data.loyalty!.completedHaircuts % 5;
                    return (
                      <div
                        key={index}
                        className={`h-2 flex-1 rounded-full transition-colors ${
                          filled ? "bg-amber-300" : "bg-white/10"
                        }`}
                      />
                    );
                  })}
                  <span className="mr-2 whitespace-nowrap font-mono text-[11px] text-neutral-300">
                    {toPersianDigits(
                      String(data.loyalty.hasFreeHaircut ? 5 : data.loyalty.completedHaircuts % 5)
                    )}{" "}
                    / ۵
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-300">
                  <span>{data.loyalty.completedHaircuts} اصلاح پولی انجامشده</span>
                  {data.loyalty.hasFreeHaircut ? (
                    <span className="font-bold text-amber-300">
                      نوبت بعدی اصلاح رایگان است
                    </span>
                  ) : (
                    <span>{data.loyalty.haircutsUntilFree} نوبت تا اصلاح رایگان بعدی</span>
                  )}
                </div>
              </div>
            )}

            {/* Navigation Tabs */}
            <div role="tablist" aria-label="مدیریت نوبت‌ها" className="flex gap-2 border-b border-white/[0.08] pb-1">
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
                className={`relative px-4 py-2.5 text-sm font-bold transition rounded-xl ${
                  activeTab === "upcoming"
                    ? "text-white"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                <span>نوبت‌های آینده</span>
                <span className="mr-2 rounded-full border border-white/10 bg-white/10 px-2 py-0.5 text-xs font-mono">
                  {toPersianDigits(String(upcomingAppointments.length))}
                </span>
                {activeTab === "upcoming" && (
                  <span className="absolute bottom-0 inset-x-2 h-0.5 bg-white rounded-full shadow-[0_0_12px_rgba(255,255,255,0.8)]" />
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
                className={`relative px-4 py-2.5 text-sm font-bold transition rounded-xl ${
                  activeTab === "history"
                    ? "text-white"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                <span>سوابق نوبت‌ها</span>
                <span className="mr-2 rounded-full border border-white/10 bg-white/10 px-2 py-0.5 text-xs font-mono">
                  {toPersianDigits(String(pastAppointments.length))}
                </span>
                {activeTab === "history" && (
                  <span className="absolute bottom-0 inset-x-2 h-0.5 bg-white rounded-full shadow-[0_0_12px_rgba(255,255,255,0.8)]" />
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
                  <div role="status" className="py-16 text-center text-sm text-neutral-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-neutral-300" aria-hidden="true" />
                    <span>در حال دریافت نوبت‌های شما...</span>
                  </div>
                ) : upcomingAppointments.length === 0 ? (
                  <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-12 text-center">
                    <Calendar className="h-10 w-10 text-neutral-500 mx-auto mb-3" aria-hidden="true" />
                    <h2 className="text-base font-bold text-white mb-1">
                      نوبت فعالی ندارید
                    </h2>
                    <p className="text-xs text-neutral-300 mb-6 max-w-sm mx-auto">
                      برای این شماره نوبت فعالی ثبت نشده است. اگر مایلید، نوبت تازه‌ای رزرو کنید.
                    </p>
                    <Link
                      href="/#booking"
                      className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white px-5 py-2.5 text-xs font-bold text-black shadow-lg hover:bg-neutral-200 transition active:scale-95"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>رزرو نوبت</span>
                    </Link>
                  </div>
                ) : (
                  upcomingAppointments.map((appt) => (
                    <article
                      key={appt.public_id}
                      className="group relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-5 sm:p-6 backdrop-blur-xl transition hover:border-white/30"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                        <div className="space-y-3">
                          {/* Service and Status Badge */}
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" aria-hidden="true" />
                              رزرو شده و معتبر
                            </span>
                            {appt.loyalty_free && (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-200">
                                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                                نوبت رایگان
                              </span>
                            )}
                            <span className="text-xs text-neutral-300">
                              به نام {appt.customer_name}
                            </span>
                          </div>

                          {/* Service Title */}
                          <h2 className="text-lg font-black text-white">
                            {getServiceName(appt.service)}
                          </h2>

                          {/* Date and Time Details */}
                          <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-200">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                              <span className="font-medium">
                                {formatPersianDate(appt.appointment_date)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                              <span className="font-bold font-mono tracking-wider text-white">
                                ساعت {appt.appointment_time}
                              </span>
                            </div>
                          </div>

                          {shopAddress && (
                            <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
                              <MapPin className="h-3.5 w-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
                              <span>آدرس: {shopAddress}</span>
                              {safeMapUrl && (
                                <a
                                  href={safeMapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mr-1 text-neutral-300 hover:text-white underline underline-offset-2 transition"
                                >
                                  (مسیریابی روی نقشه)
                                </a>
                              )}
                            </p>
                          )}
                        </div>

                        {/* Action Buttons: Cancel and Call */}
                        <div className="flex sm:flex-col items-center sm:items-end gap-2.5 pt-3 sm:pt-0 border-t sm:border-t-0 border-white/10">
                          <button
                            type="button"
                            onClick={() => setCancellingAppt(appt)}
                            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20 hover:border-rose-500/50 transition active:scale-95"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>لغو این نوبت</span>
                          </button>

                          <a
                            href={`tel:${shopPhone}`}
                            className="flex items-center justify-center gap-1 text-[11px] text-neutral-300 hover:text-white transition py-1"
                          >
                            <Phone className="h-3 w-3" aria-hidden="true" />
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
                  <div role="status" className="py-16 text-center text-sm text-neutral-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-neutral-300" aria-hidden="true" />
                    <span>در حال بارگذاری...</span>
                  </div>
                ) : pastAppointments.length === 0 ? (
                  <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-12 text-center text-xs text-neutral-400">
                    سابقه‌ای برای نمایش وجود ندارد.
                  </div>
                ) : (
                  pastAppointments.map((appt) => {
                    const isCancelled = appt.status === "cancelled";
                    return (
                      <article
                        key={appt.public_id}
                        className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 text-xs text-neutral-300 backdrop-blur-md flex items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-sm">
                              {getServiceName(appt.service)}
                            </span>
                            {isCancelled ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-300 font-semibold">
                                <XCircle className="h-3 w-3" aria-hidden="true" />
                                لغو شده
                              </span>
                            ) : appt.loyalty_free ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] text-amber-200 font-semibold">
                                <Gift className="h-3 w-3" aria-hidden="true" />
                                نوبت رایگان
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-neutral-700 bg-neutral-800/60 px-2 py-0.5 text-[10px] text-neutral-300">
                                انجام شده
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-neutral-400">
                            <span>{formatPersianDate(appt.appointment_date)}</span>
                            <span aria-hidden="true">•</span>
                            <span className="font-mono">ساعت {appt.appointment_time}</span>
                          </div>
                        </div>

                        <Link
                          href={`/?service=${encodeURIComponent(appt.service)}#booking`}
                          className="shrink-0 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-neutral-200 hover:bg-white/10 hover:text-white transition"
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

      {/* Confirmation Modal for Zero-Friction Cancellation */}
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
            className="relative w-full overflow-hidden rounded-3xl border border-white/20 bg-neutral-950 p-6 shadow-2xl text-center space-y-4"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400" aria-hidden="true">
              <AlertCircle className="h-7 w-7" />
            </div>

            <h1 id="cancel-dialog-title" className="text-lg font-black text-white">
              آیا از لغو نوبت اطمینان دارید؟
            </h1>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs text-neutral-300 space-y-1.5 text-right font-medium">
              <div className="flex justify-between">
                <span className="text-neutral-400">سرویس:</span>
                <span className="font-bold text-white">{getServiceName(cancellingAppt.service)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">تاریخ:</span>
                <span>{formatPersianDate(cancellingAppt.appointment_date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">ساعت:</span>
                <span className="font-mono">{cancellingAppt.appointment_time}</span>
              </div>
            </div>

            <p className="text-[11px] text-neutral-400 leading-relaxed">
              با لغو نوبت، این زمان برای دیگران آزاد می‌شود و سالن از لغو آن باخبر خواهد شد.
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                autoFocus
                onClick={() => setCancellingAppt(null)}
                disabled={isPending}
                className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-neutral-200 hover:bg-white/10 hover:text-white transition"
              >
                انصراف
              </button>

              <button
                type="button"
                onClick={handleCancelConfirm}
                disabled={isPending}
                className="flex-1 rounded-xl border border-rose-500/40 bg-rose-600 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-950 hover:bg-rose-500 transition active:scale-95 disabled:opacity-50"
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
