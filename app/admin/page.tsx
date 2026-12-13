import type { Metadata } from "next";
import Link from "next/link";
import { getSql } from "@/lib/db";
import { iranToday, formatPersianDate, toPersianDigits } from "@/lib/booking";
import { isAdmin } from "@/lib/admin";
import { getShopConfig } from "@/lib/shop";
import { checkBirthdayStatus } from "@/lib/birthday";
import { getBarberPhones } from "@/lib/sms";
import { getCustomersForSms, getSmsBroadcasts } from "@/lib/sms-broadcast";
import BrandLogo from "../BrandLogo";
import {
  loginAdmin,
  logoutAdmin,
  updateShopSettings,
  saveProduct,
  deleteProduct,
  saveEvent,
  deleteEvent,
  updateCustomerNote,
  deleteUnavailableTime,
} from "../actions";
import {
  Calendar,
  Clock,
  User,
  Users,
  Phone,
  Gift,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  Plus,
  LogOut,
  CheckCircle,
  FileText,
  BarChart3,
  CalendarOff,
  Ban,
  AlertCircle,
  MessageSquare,
  Camera,
} from "lucide-react";
import AnalyticsView from "./AnalyticsView";
import AdminUnavailableForm from "./AdminUnavailableForm";
import AdminSmsSection from "./AdminSmsSection";
import { ensureLoyaltyInfrastructure } from "@/lib/loyalty";
import AdminDeskPanel, { type DeskAppointment } from "./AdminDeskPanel";
import AdminGallerySection from "./AdminGallerySection";
import CustomerBirthdayEditor from "../CustomerBirthdayEditor";
import { getBusinessAnalytics, type TimeRange } from "@/lib/analytics";
import { getUnavailableTimes } from "@/lib/unavailable";

export const metadata: Metadata = {
  title: "پنل مدیریت",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

type Customer = {
  id: number;
  phone: string;
  name: string;
  birthday: string | null;
  notes: string | null;
  total_visits: number;
  last_visit_at: string | null;
  created_at: string;
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    tab?: string;
    saved?: string;
    range?: string;
    reminded?: string;
    phone?: string;
    sent?: string;
    failed?: string;
    test_sent?: string;
    test_target?: string;
    test_error?: string;
  }>;
}) {
  const params = await searchParams;
  const {
    error,
    tab = "appointments",
    saved,
    range = "30d",
    reminded,
    phone,
    sent,
    failed,
    test_sent,
    test_target,
    test_error,
  } = params;

  if (!(await isAdmin())) {
    return (
      <main
        dir="rtl"
        className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#040406] p-5 text-white selection:bg-amber-400 selection:text-neutral-950"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(251,191,36,0.12),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(255,255,255,0.04),transparent_55%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 opacity-40 [background-image:radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:28px_28px]"
        />
        <form
          action={loginAdmin}
          className="relative w-full max-w-sm space-y-5 rounded-[32px] border border-white/[0.1] bg-white/[0.03] p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_30px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl"
        >
          <div className="text-center">
            <div className="mx-auto mb-3 flex justify-center">
              <BrandLogo size="md" />
            </div>
            <h1 className="text-2xl font-black tracking-tight">میز کار آرایشگر</h1>
            <p className="mt-1.5 text-xs text-neutral-400">برای مدیریت نوبت‌ها، مشتریان و محتوای سایت وارد شوید</p>
          </div>

          {error === "login" && (
            <div role="alert" className="rounded-2xl border border-red-500/25 bg-red-500/10 p-3 text-center text-xs text-red-300">
              رمز عبور اشتباه است.
            </div>
          )}

          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-xs font-medium text-neutral-300">
              رمز عبور مدیریت
            </label>
            <input
              id="admin-password"
              required
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              className="w-full rounded-2xl border border-white/[0.1] bg-neutral-950/90 p-4 text-center font-mono text-sm tracking-widest outline-none transition focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
            />
          </div>

          <button className="w-full rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 p-4 font-black text-neutral-950 shadow-[0_10px_30px_rgba(251,191,36,0.25)] transition hover:brightness-105 active:scale-[0.99]">
            ورود به پنل آرایشگر
          </button>
        </form>
      </main>
    );
  }

  const sql = getSql();
  const todayStr = iranToday();

  // Ensure the loyalty column exists before the desk query reads it.
  await ensureLoyaltyInfrastructure();

  const [appointments, customers, shop, unavailableTimes, smsCustomers, smsBroadcasts] = await Promise.all([
    (sql`
      SELECT
        a.id,
        a.service,
        a.appointment_date::text AS appointment_date,
        a.appointment_time,
        a.customer_name,
        a.phone,
        a.customer_birthday,
        a.loyalty_free,
        a.loyalty_redeemed,
        a.reminder_sent_at,
        c.notes AS customer_notes,
        c.total_visits AS customer_total_visits
      FROM appointments a
      LEFT JOIN customers c ON c.phone = a.phone
      WHERE a.status = 'booked'
        AND a.appointment_date >= ${todayStr}
      ORDER BY a.appointment_date, a.appointment_time
    ` as unknown as Promise<DeskAppointment[]>),
    (sql`SELECT id, phone, name, birthday, notes, total_visits, last_visit_at, created_at FROM customers ORDER BY last_visit_at DESC NULLS LAST, id DESC` as unknown as Promise<Customer[]>),
    getShopConfig(),
    getUnavailableTimes(todayStr),
    tab === "sms" ? getCustomersForSms() : Promise.resolve([]),
    tab === "sms" ? getSmsBroadcasts() : Promise.resolve([]),
  ]);

  const validRange = (["today", "7d", "30d", "all"].includes(range) ? range : "30d") as TimeRange;
  const analyticsData = tab === "analytics" ? await getBusinessAnalytics(validRange) : null;

  return (
    <main
      dir="rtl"
      className="relative min-h-screen overflow-x-hidden bg-[#040406] text-white selection:bg-amber-400 selection:text-neutral-950"
    >
      {/* 2027 Studio Ambient Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_80%_55%_at_80%_-10%,rgba(251,191,36,0.11),transparent_60%),radial-gradient(ellipse_60%_50%_at_10%_100%,rgba(16,185,129,0.05),transparent_55%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-35 [background-image:radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:32px_32px]"
      />

      <div className="relative mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Studio Desk Header */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-[28px] border border-white/[0.08] bg-white/[0.025] px-5 py-4 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_18px_45px_rgba(0,0,0,0.45)]">
          <div className="flex items-center gap-3.5">
            <BrandLogo size="sm" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">{shop.name}</h1>
                <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-0.5 text-[11px] font-bold text-amber-300">
                  میز کار آرایشگر
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  همگام با سایت
                </span>
              </div>
              <p className="mt-0.5 text-xs text-neutral-400">
                مشاهده نوبت‌ها، ثبت نوبت حضوری و ویرایش اطلاعات سالن
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-white/[0.08] bg-neutral-950/80 px-4 py-2 text-xs font-semibold text-neutral-200 hover:border-white/20 hover:text-white transition"
            >
              مشاهده سایت
            </Link>
            <form action={logoutAdmin}>
              <button className="flex items-center gap-1.5 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/20 transition">
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                خروج
              </button>
            </form>
          </div>
        </header>

        {/* Glassmorphic Tab Dock */}
        <nav
          aria-label="بخش‌های پنل مدیریت"
          className="mb-7 flex flex-wrap gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-2 backdrop-blur-md"
        >
          <Link
            href="/admin?tab=appointments"
            aria-current={tab === "appointments" ? "page" : undefined}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "appointments"
                ? "bg-gradient-to-r from-amber-300 to-amber-400 text-neutral-950 shadow-md shadow-amber-400/20"
                : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            نوبت‌ها و میز کار ({toPersianDigits(String(appointments.length))})
          </Link>

          <Link
            href="/admin?tab=customers"
            aria-current={tab === "customers" ? "page" : undefined}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "customers"
                ? "bg-gradient-to-r from-amber-300 to-amber-400 text-neutral-950 shadow-md shadow-amber-400/20"
                : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            بانک مشتریان ({toPersianDigits(String(customers.length))})
          </Link>

          <Link
            href="/admin?tab=sms"
            aria-current={tab === "sms" ? "page" : undefined}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "sms"
                ? "bg-gradient-to-r from-amber-300 to-amber-400 text-neutral-950 shadow-md shadow-amber-400/20"
                : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            ارسال پیامک ({toPersianDigits(String(customers.length))})
          </Link>

          <Link
            href="/admin?tab=content"
            aria-current={tab === "content" ? "page" : undefined}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "content"
                ? "bg-gradient-to-r from-amber-300 to-amber-400 text-neutral-950 shadow-md shadow-amber-400/20"
                : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            مدیریت محتوا و محصولات
          </Link>

          <Link
            href="/admin?tab=gallery"
            aria-current={tab === "gallery" ? "page" : undefined}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "gallery"
                ? "bg-gradient-to-r from-amber-300 to-amber-400 text-neutral-950 shadow-md shadow-amber-400/20"
                : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            گالری تصاویر ({toPersianDigits(String(shop.gallery.length))})
          </Link>

          <Link
            href="/admin?tab=schedule"
            aria-current={tab === "schedule" ? "page" : undefined}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "schedule"
                ? "bg-gradient-to-r from-amber-300 to-amber-400 text-neutral-950 shadow-md shadow-amber-400/20"
                : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <CalendarOff className="h-4 w-4" aria-hidden="true" />
            ساعت‌های عدم حضور ({toPersianDigits(String(unavailableTimes.length))})
          </Link>

          <Link
            href={`/admin?tab=analytics&range=${validRange}`}
            aria-current={tab === "analytics" ? "page" : undefined}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "analytics"
                ? "bg-gradient-to-r from-amber-300 to-amber-400 text-neutral-950 shadow-md shadow-amber-400/20"
                : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            آمار و گزارش‌ها
          </Link>
        </nav>

        {saved === "1" && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs text-emerald-300">
            <CheckCircle className="h-4 w-4" />
            تغییرات ذخیره شد و در سایت نمایش داده می‌شود.
          </div>
        )}

        {error === "invalid-date" && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-400">
            <AlertCircle className="h-4 w-4" />
            تاریخ انتخابی نامعتبر است.
          </div>
        )}

        {error === "no-time" && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-400">
            <AlertCircle className="h-4 w-4" />
            لطفاً حداقل یک ساعت یا گزینه کل روز را انتخاب کنید.
          </div>
        )}

        {error === "invalid-image" && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-400">
            <AlertCircle className="h-4 w-4" />
            آدرس تصویر نامعتبر است. لطفاً تصویر را آپلود کنید یا یک لینک معتبر http/https وارد نمایید.
          </div>
        )}

        {error === "missing-fields" && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-400">
            <AlertCircle className="h-4 w-4" />
            لطفاً تمام فیلدهای الزامی را تکمیل کنید.
          </div>
        )}

        {reminded !== undefined && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs text-emerald-300">
            <CheckCircle className="h-4 w-4" />
            {Number(reminded) > 0
              ? `بررسی انجام شد؛ برای ${reminded} مشتری پیامک یادآوری ۳۰ دقیقه پیش از نوبت ارسال شد.`
              : "بررسی انجام شد؛ نوبتی که در ۳۰ دقیقه آینده به یادآوری نیاز داشته باشد پیدا نشد."}
          </div>
        )}

        {/* TAB 1: Appointments & Desk Panel */}
        {tab === "appointments" && (
          <AdminDeskPanel
            appointments={appointments}
            customers={customers.map((c) => ({
              id: c.id,
              name: c.name,
              phone: c.phone,
              notes: c.notes,
              total_visits: c.total_visits,
            }))}
            todayDate={todayStr}
          />
        )}

        {/* TAB 2: Customers Database */}
        {tab === "customers" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">فهرست مشتریان</h2>
                <p className="text-xs text-neutral-400">
                  اطلاعات تماس، تعداد مراجعه‌ها، تاریخ تولد و یادداشت‌های هر مشتری
                </p>
              </div>
              <span className="rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-1.5 font-mono text-xs text-amber-400">
                مجموع: {customers.length} مشتری
              </span>
            </div>

            {customers.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-neutral-800 bg-neutral-900/30 p-12 text-center text-sm text-neutral-500">
                هنوز مشتری‌ای ثبت نشده است.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {customers.map((c) => (
                  <article
                    key={c.id}
                    className="rounded-3xl border border-neutral-800/80 bg-neutral-900/70 p-5 backdrop-blur-sm transition hover:border-neutral-700 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-amber-400" />
                          <h3 className="font-bold text-white text-base">{c.name}</h3>
                        </div>

                        <div className="mt-1 flex items-center gap-2 text-xs text-neutral-400">
                          <Phone className="h-3.5 w-3.5 text-neutral-500" />
                          <a
                            href={`tel:${c.phone}`}
                            dir="ltr"
                            className="font-mono hover:text-white transition"
                          >
                            {c.phone}
                          </a>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        <span className="rounded-lg bg-amber-500/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
                          {c.total_visits} مراجعه
                        </span>
                        {c.last_visit_at && (
                          <span className="text-[10px] text-neutral-500">
                            آخرین: {new Date(c.last_visit_at).toLocaleDateString("fa-IR")}
                          </span>
                        )}
                      </div>
                    </div>

                    {(() => {
                      const bStatus = c.birthday ? checkBirthdayStatus(c.birthday) : null;
                      if (!bStatus) return null;

                      if (bStatus.isBirthdayToday) {
                        return (
                          <div className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-500/20 px-3 py-1.5 text-xs text-purple-200 font-bold animate-pulse">
                            <Sparkles className="h-3.5 w-3.5 text-purple-300" />
                            <span>🎂 تولد امروز مشتری ({bStatus.formattedDate}) — اصلاح رایگان</span>
                          </div>
                        );
                      }

                      if (bStatus.isBirthdayMonth) {
                        return (
                          <div className="flex items-center gap-2 rounded-xl bg-purple-500/10 border border-purple-500/25 px-3 py-1.5 text-xs text-purple-300">
                            <Gift className="h-3.5 w-3.5 text-purple-400" />
                            <span>متولد این ماه: {bStatus.formattedDate}</span>
                          </div>
                        );
                      }

                      return (
                        <div className="flex items-center gap-2 rounded-xl bg-neutral-800/60 border border-neutral-800 px-3 py-1.5 text-xs text-neutral-300">
                          <Gift className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                          <span>تاریخ تولد: {toPersianDigits(bStatus.formattedDate)}</span>
                        </div>
                      );
                    })()}

                    {!c.birthday && (
                      <CustomerBirthdayEditor phone={c.phone} idPrefix={`admin-birthday-${c.id}`} />
                    )}

                    {/* Barber Notes Form */}
                    <form action={updateCustomerNote} className="space-y-2 border-t border-neutral-800/80 pt-3">
                      <input type="hidden" name="phone" value={c.phone} />
                      <label htmlFor={`customer-note-${c.id}`} className="flex items-center gap-1.5 text-xs text-neutral-300">
                        <FileText className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                        یادداشت برای آرایشگر (مثل مدل دلخواه یا حساسیت):
                      </label>
                      <div className="flex gap-2">
                        <input
                          id={`customer-note-${c.id}`}
                          name="notes"
                          defaultValue={c.notes ?? ""}
                          placeholder="مثلاً: فید متوسط، خط‌گیری ریش"
                          className="flex-1 rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-white placeholder-neutral-500 outline-none focus:border-amber-400"
                        />
                        <button
                          type="submit"
                          className="rounded-xl bg-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-200 hover:bg-neutral-700 transition"
                        >
                          ثبت
                        </button>
                      </div>
                    </form>

                    {/* Quick SMS action */}
                    <div className="flex items-center justify-between border-t border-neutral-800/80 pt-2.5">
                      <span className="text-[10px] text-neutral-500 font-mono">
                        عضویت: {new Date(c.created_at).toLocaleDateString("fa-IR")}
                      </span>
                      <a
                        href={`/admin?tab=sms&phone=${c.phone}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition"
                      >
                        <MessageSquare className="h-3 w-3" />
                        <span>ارسال پیامک اختصاصی</span>
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Content & Shop Management */}
        {tab === "content" && (
          <div className="space-y-10">
            {/* 1. General Shop Information */}
            <section className="rounded-3xl border border-neutral-800 bg-neutral-900/70 p-6">
              <h2 className="mb-4 text-base font-bold text-white">تنظیمات اصلی سالن</h2>
              <form action={updateShopSettings} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="shop-name" className="mb-1 block text-xs text-neutral-300">نام سالن / آرایشگاه</label>
                    <input
                      id="shop-name"
                      name="name"
                      defaultValue={shop.name}
                      required
                      className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3 text-sm text-white outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label htmlFor="shop-phone" className="mb-1 block text-xs text-neutral-300">شماره تماس سالن</label>
                    <input
                      id="shop-phone"
                      name="phone"
                      defaultValue={shop.phone}
                      required
                      dir="ltr"
                      className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3 text-right font-mono text-sm text-white outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label htmlFor="shop-instagram" className="mb-1 block text-xs text-neutral-300">شناسه اینستاگرام (بدون @)</label>
                    <input
                      id="shop-instagram"
                      name="instagram"
                      defaultValue={shop.instagram}
                      dir="ltr"
                      className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3 text-left font-mono text-sm text-white outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label htmlFor="shop-address" className="mb-1 block text-xs text-neutral-300">آدرس سالن</label>
                    <input
                      id="shop-address"
                      name="address"
                      defaultValue={shop.address}
                      className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3 text-sm text-white outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label htmlFor="shop-mapUrl" className="mb-1 block text-xs text-neutral-300">لینک نقشه سالن</label>
                    <input
                      id="shop-mapUrl"
                      name="mapUrl"
                      type="url"
                      defaultValue={shop.mapUrl}
                      dir="ltr"
                      placeholder="https://maps.app.goo.gl/..."
                      className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3 text-left font-mono text-sm text-white outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="shop-birthdayPromoText" className="mb-1 block text-xs text-neutral-300">متن اطلاع‌رسانی هدیه تولد</label>
                  <input
                    id="shop-birthdayPromoText"
                    name="birthdayPromoText"
                    defaultValue={shop.birthdayPromoText}
                    className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3 text-sm text-white outline-none focus:border-amber-400"
                  />
                </div>

                <button
                  type="submit"
                  className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-bold text-neutral-950 hover:bg-amber-300 transition"
                >
                  ذخیره اطلاعات سالن
                </button>
              </form>
            </section>

            {/* 2. Products Management */}
            <section className="rounded-3xl border border-neutral-800 bg-neutral-900/70 p-6">
              <div className="mb-6 flex items-center justify-between border-b border-neutral-800 pb-4">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-5 w-5 text-amber-400" aria-hidden="true" />
                  <h2 className="text-base font-bold text-white">مدیریت محصولات سالن</h2>
                </div>
              </div>

              {/* Existing products */}
              <div className="mb-6 space-y-3">
                {shop.products.map((product) => (
                  <div
                    key={product.id}
                    className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white">{product.title}</span>
                          {product.tag && (
                            <span className="rounded-md bg-neutral-800 px-2 py-0.5 text-[11px] text-amber-300">
                              {product.tag}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-neutral-400">{product.description}</p>
                        <p className="mt-1 font-mono text-xs font-bold text-amber-400">{product.price}</p>
                      </div>

                      <form action={deleteProduct}>
                        <input type="hidden" name="id" value={product.id} />
                        <button
                          type="submit"
                          aria-label={`حذف محصول ${product.title}`}
                          className="rounded-xl border border-red-500/20 bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20 transition"
                          title="حذف محصول"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </form>
                    </div>

                    <details className="border-t border-neutral-900 pt-2">
                      <summary className="cursor-pointer text-[11px] font-medium text-neutral-400 hover:text-amber-300 transition">
                        ویرایش این محصول
                      </summary>
                      <form action={saveProduct} className="mt-3 space-y-2.5">
                        <input type="hidden" name="id" value={product.id} />
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            required
                            name="title"
                            defaultValue={product.title}
                            aria-label="عنوان محصول"
                            className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                          />
                          <input
                            required
                            name="price"
                            defaultValue={product.price}
                            aria-label="قیمت محصول"
                            className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                          />
                          <input
                            name="tag"
                            defaultValue={product.tag}
                            aria-label="برچسب محصول"
                            className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                          />
                        </div>
                        <input
                          name="description"
                          defaultValue={product.description}
                          aria-label="توضیحات محصول"
                          className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                        />
                        <button
                          type="submit"
                          className="rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-neutral-950 hover:bg-amber-300 transition"
                        >
                          ذخیره ویرایش
                        </button>
                      </form>
                    </details>
                  </div>
                ))}
              </div>

              {/* Add Product Form */}
              <form action={saveProduct} className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4 space-y-3">
                <p className="text-xs font-bold text-amber-400">افزودن محصول جدید:</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    required
                    name="title"
                    aria-label="عنوان محصول جدید"
                    placeholder="عنوان محصول (مثال: واکس مو مات)"
                    className="rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <input
                    required
                    name="price"
                    aria-label="قیمت محصول جدید"
                    placeholder="قیمت (مثال: ۳۰۰٬۰۰۰ تومان)"
                    className="rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <input
                    name="tag"
                    aria-label="برچسب محصول جدید"
                    placeholder="برچسب (مثال: پرفروش / ارگانیک)"
                    className="rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </div>
                <input
                  name="description"
                  aria-label="توضیحات محصول جدید"
                  placeholder="توضیحات کوتاه محصول..."
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1 rounded-xl bg-neutral-800 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-700 transition"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  افزودن محصول
                </button>
              </form>
            </section>

            {/* 3. Events & Discounts Management */}
            <section className="rounded-3xl border border-neutral-800 bg-neutral-900/70 p-6">
              <div className="mb-6 flex items-center justify-between border-b border-neutral-800 pb-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-400" aria-hidden="true" />
                  <h2 className="text-base font-bold text-white">مدیریت رویدادها و تخفیف‌ها</h2>
                </div>
              </div>

              {/* Existing Events */}
              <div className="mb-6 space-y-3">
                {shop.events.map((event) => (
                  <div
                    key={event.id}
                    className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white">{event.title}</span>
                          {event.tag && (
                            <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300">
                              {event.tag}
                            </span>
                          )}
                          <span className="font-mono text-xs text-neutral-400">• {event.date}</span>
                        </div>
                        <p className="mt-1 text-xs text-neutral-400">{event.description}</p>
                      </div>

                      <form action={deleteEvent}>
                        <input type="hidden" name="id" value={event.id} />
                        <button
                          type="submit"
                          aria-label={`حذف رویداد ${event.title}`}
                          className="rounded-xl border border-red-500/20 bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20 transition"
                          title="حذف رویداد"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </form>
                    </div>

                    <details className="border-t border-neutral-900 pt-2">
                      <summary className="cursor-pointer text-[11px] font-medium text-neutral-400 hover:text-amber-300 transition">
                        ویرایش این رویداد
                      </summary>
                      <form action={saveEvent} className="mt-3 space-y-2.5">
                        <input type="hidden" name="id" value={event.id} />
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            required
                            name="title"
                            defaultValue={event.title}
                            aria-label="عنوان رویداد"
                            className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                          />
                          <input
                            required
                            name="date"
                            defaultValue={event.date}
                            aria-label="زمان رویداد"
                            className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                          />
                          <input
                            name="tag"
                            defaultValue={event.tag}
                            aria-label="برچسب رویداد"
                            className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                          />
                        </div>
                        <input
                          name="description"
                          defaultValue={event.description}
                          aria-label="توضیحات رویداد"
                          className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-xs text-white outline-none focus:border-amber-400"
                        />
                        <button
                          type="submit"
                          className="rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-neutral-950 hover:bg-amber-300 transition"
                        >
                          ذخیره ویرایش
                        </button>
                      </form>
                    </details>
                  </div>
                ))}
              </div>

              {/* Add Event Form */}
              <form action={saveEvent} className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4 space-y-3">
                <p className="text-xs font-bold text-amber-400">افزودن رویداد یا تخفیف جدید:</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    required
                    name="title"
                    aria-label="عنوان رویداد جدید"
                    placeholder="عنوان (مثال: جمعه‌های طلایی)"
                    className="rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <input
                    required
                    name="date"
                    aria-label="زمان رویداد جدید"
                    placeholder="زمان (مثال: جمعه این هفته ساعت ۱۶)"
                    className="rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <input
                    name="tag"
                    aria-label="برچسب رویداد جدید"
                    placeholder="برچسب (مثال: تخفیف ۲۰٪ / رویداد)"
                    className="rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </div>
                <input
                  name="description"
                  aria-label="توضیحات رویداد جدید"
                  placeholder="توضیحات رویداد..."
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-xs text-white outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1 rounded-xl bg-neutral-800 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-700 transition"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  افزودن رویداد یا تخفیف
                </button>
              </form>
            </section>
          </div>
        )}

        {/* TAB 4: Unavailable Times & Schedule */}
        {tab === "schedule" && (
          <div className="space-y-8">
            <div>
              <h2 className="text-lg font-bold">مدیریت زمان‌های عدم حضور</h2>
              <p className="text-xs text-neutral-400 mt-1">
                روزها و ساعت‌هایی را که در سالن حضور ندارید، اینجا مسدود کنید. در صورت نیاز، برای مشتریان یادداشتی هم بنویسید.
              </p>
            </div>

            {/* Add Unavailable Time Form */}
            <AdminUnavailableForm minDate={iranToday()} />

            {/* List of active unavailable times */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <div className="flex items-center gap-2">
                  <CalendarOff className="h-4 w-4 text-amber-400" />
                  <h3 className="text-base font-bold text-white">
                    لیست ساعت‌ها و روزهای مسدودشده ({unavailableTimes.length})
                  </h3>
                </div>
                <span className="font-mono text-xs text-neutral-500">
                  از تاریخ {formatPersianDate(iranToday())} به بعد
                </span>
              </div>

              {unavailableTimes.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-neutral-800 bg-neutral-900/30 p-12 text-center text-sm text-neutral-500">
                  زمانی مسدود نشده است؛ ساعت‌های کاری برای رزرو در دسترس‌اند.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {unavailableTimes.map((item) => {
                    const isAllDay = item.time === "all-day" || item.time === "all" || item.time === "کل روز";
                    const persianDateDisplay = formatPersianDate(item.date);

                    return (
                      <article
                        key={item.id}
                        className="rounded-3xl border border-neutral-800/80 bg-neutral-900/70 p-5 backdrop-blur-sm transition hover:border-neutral-700 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-white">
                              {persianDateDisplay}
                            </span>
                            <span className="font-mono text-[11px] text-neutral-500">
                              {item.date}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {isAllDay ? (
                              <span className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-bold text-red-400">
                                <Ban className="h-3.5 w-3.5" />
                                کل روز (عدم حضور کامل)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-xs font-bold text-amber-300">
                                <Clock className="h-3.5 w-3.5 text-amber-400" />
                                ساعت {item.time}
                              </span>
                            )}
                          </div>

                          {item.note ? (
                            <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-3 text-xs text-neutral-300">
                              <span className="font-bold text-amber-400 block mb-1">
                                یادداشت برای مشتریان:
                              </span>
                              <p className="leading-relaxed">{item.note}</p>
                            </div>
                          ) : (
                            <p className="text-[11px] text-neutral-500 italic">
                              بدون یادداشت برای مشتریان
                            </p>
                          )}
                        </div>

                        <div className="border-t border-neutral-800/80 pt-3 flex items-center justify-between">
                          <span className="text-[10px] text-neutral-500">
                            در رزرو آنلاین مسدود است
                          </span>
                          <form action={deleteUnavailableTime}>
                            <input type="hidden" name="id" value={item.id} />
                            <button
                              type="submit"
                              className="flex items-center gap-1.5 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/20 transition"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف و بازکردن زمان</span>
                            </button>
                          </form>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 5: SMS Marketing & Broadcast */}
        {tab === "sms" && (
          <AdminSmsSection
            customers={smsCustomers}
            broadcasts={smsBroadcasts}
            defaultBarberPhone={getBarberPhones()[0] || "09376802989"}
            shopName={shop.name}
            shop={shop}
            initialPreselectedPhone={phone}
            error={error}
            sentCount={sent}
            failedCount={failed}
            testSent={test_sent}
            testTarget={test_target}
            testError={test_error}
          />
        )}

        {/* TAB 6: Analytics */}
        {tab === "analytics" && analyticsData && (
          <AnalyticsView data={analyticsData} currentRange={validRange} />
        )}

        {/* TAB 7: Photo Gallery Management */}
        {tab === "gallery" && (
          <AdminGallerySection gallery={shop.gallery} services={shop.services} />
        )}
      </div>
    </main>
  );
}
