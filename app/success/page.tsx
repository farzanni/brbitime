import type { Metadata } from "next";
import Link from "next/link";
import { getSql } from "@/lib/db";
import {
  formatPersianDate,
  getAppointmentTimestampMs,
  getServiceName,
  isVipService,
} from "@/lib/booking";
import { getShopConfig, safeExternalHref } from "@/lib/shop";
import BrandLogo from "../BrandLogo";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Scissors,
  XCircle,
  CalendarPlus,
} from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "نتیجه رزرو نوبت",
  robots: {
    index: false,
    follow: false,
  },
};

type Appointment = {
  service: string;
  appointment_date: string;
  appointment_time: string;
  customer_name: string;
};

const UUID_PATTERN =
  /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

function formatGoogleCalendarDate(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function buildGoogleCalendarUrl(
  appt: Appointment,
  serviceTitle: string,
  shopName: string,
  address?: string
): string {
  const startMs = getAppointmentTimestampMs(
    appt.appointment_date,
    appt.appointment_time
  );
  const durationMinutes = isVipService(appt.service) ? 55 : 40;
  const endMs = startMs + durationMinutes * 60 * 1000;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `نوبت ${shopName} — ${serviceTitle}`,
    dates: `${formatGoogleCalendarDate(startMs)}/${formatGoogleCalendarDate(endMs)}`,
    details: `نوبت رزرو شده در ${shopName} برای ${appt.customer_name}`,
    ...(address ? { location: address } : {}),
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; cancelled?: string }>;
}) {
  const { id, cancelled } = await searchParams;
  const shop = await getShopConfig();
  const safeMapUrl = safeExternalHref(shop.mapUrl);

  let appointment: Appointment | null = null;

  if (id && UUID_PATTERN.test(id)) {
    const sql = getSql();
    const rows = (await sql`
      SELECT
        service,
        appointment_date::text AS appointment_date,
        appointment_time,
        customer_name,
        status
      FROM appointments
      WHERE public_id = ${id}
      LIMIT 1
    `) as (Appointment & { status: string })[];

    if (rows[0]?.status === "booked") {
      appointment = rows[0];
    }
  }

  const serviceName = appointment ? getServiceName(appointment.service) : null;
  const calendarUrl =
    appointment && serviceName
      ? buildGoogleCalendarUrl(appointment, serviceName, shop.name, shop.address)
      : null;

  return (
    <main
      dir="rtl"
      className="relative flex min-h-screen items-center justify-center bg-[#0a0a0b] px-5 py-12 text-[#f4f1ea] selection:bg-[#d4b982] selection:text-[#0a0a0b]"
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-[440px] w-[720px] rounded-full bg-[#d4b982]/[0.06] blur-3xl" />
      </div>

      <div className="relative w-full max-w-md text-center">
        <div className="mx-auto mb-5 inline-flex justify-center rounded-2xl border border-[#d4b982]/25 bg-[#121215]/80 p-2.5 shadow-xl">
          <BrandLogo size="md" />
        </div>

        {cancelled ? (
          <div className="luxury-card rounded-3xl p-8 space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/25 bg-rose-500/10">
              <XCircle className="h-7 w-7 text-rose-400" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-black text-[#f8f5ee]">نوبتت لغو شد</h1>
            <p className="leading-7 text-sm text-[#a8a49c]">
              هر وقت خواستی دوباره نوبت جدید رزرو کن.
            </p>
          </div>
        ) : appointment ? (
          <>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-4 py-1.5 text-xs font-bold text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.18)] mb-4">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>رسید تایید رزرو نوبت</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#f8f5ee]">
              {appointment.customer_name} عزیز، منتظرت هستیم!
            </h1>
            <p className="mt-2 text-sm text-[#a8a49c]">
              نوبتت با موفقیت ثبت شد و صندلی شما برای یک پیرایش دقیق و آرام آماده است.
            </p>

            <div className="luxury-card relative mt-6 space-y-4 overflow-hidden rounded-3xl p-5 sm:p-6 text-sm">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-gold"
                aria-hidden="true"
              />

              <div className="flex items-center justify-center gap-2 text-base font-black text-[#f8f5ee]">
                <Scissors className="h-4.5 w-4.5 text-[#d4b982]" aria-hidden="true" />
                <span>{serviceName}</span>
              </div>

              <div className="rounded-2xl border border-[#d4b982]/20 bg-[#0c0c0f] px-4 py-5 space-y-2">
                <div className="flex items-center justify-center gap-1.5 text-sm text-[#c7c2b7]">
                  <Calendar className="h-4 w-4 text-[#d4b982]" aria-hidden="true" />
                  <span>{formatPersianDate(appointment.appointment_date)}</span>
                </div>
                <div className="flex items-center justify-center gap-2 font-mono text-2xl sm:text-3xl font-black tracking-tight text-[#e7cfa0]">
                  <Clock className="h-6 w-6 text-[#d4b982] shrink-0" aria-hidden="true" />
                  <span>ساعت {appointment.appointment_time}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#d4b982]/25 bg-[#d4b982]/10 px-3.5 py-2.5 text-xs font-semibold text-[#f0dcaf]">
                <Bell className="h-4 w-4 text-[#d4b982] shrink-0" aria-hidden="true" />
                <span>۳۰ دقیقه قبل از نوبت، پیامک یادآوری برات ارسال می‌شه.</span>
              </div>

              {calendarUrl && (
                <a
                  href={calendarUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#d4b982]/30 bg-[#d4b982]/10 px-4 py-3 text-xs font-bold text-[#e7cfa0] hover:bg-[#d4b982]/20 transition"
                >
                  <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>افزودن به تقویم گوگل</span>
                </a>
              )}

              {shop.address && (
                <div className="pt-3 border-t border-[#d4b982]/15 text-xs text-[#c7c2b7] space-y-3 text-center">
                  <p className="flex items-center justify-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#d4b982] shrink-0" aria-hidden="true" />
                    <span>{shop.address}</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {safeMapUrl && (
                      <a
                        href={safeMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3 text-xs font-bold text-[#f4f1ea] hover:border-[#d4b982]/45 hover:text-[#e7cfa0] active:scale-[0.99] transition"
                      >
                        <MapPin className="h-4 w-4 text-[#d4b982] shrink-0" aria-hidden="true" />
                        <span>مسیریابی با گوگل مپ</span>
                      </a>
                    )}
                    <a
                      href={`https://neshan.org/maps/search/${encodeURIComponent(shop.address)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-3 text-xs font-bold text-[#f4f1ea] hover:border-[#d4b982]/45 hover:text-[#e7cfa0] active:scale-[0.99] transition"
                    >
                      <Navigation className="h-4 w-4 text-[#d4b982] shrink-0" aria-hidden="true" />
                      <span>مسیریابی با نشان</span>
                    </a>
                  </div>
                </div>
              )}
            </div>

            <p className="mt-5 text-xs leading-6 text-[#9e9a92]">
              پیامک تایید برات ارسال شد. هر زمان خواستی می‌تونی نوبتت رو در پنل کاربری ببینی یا تغییر بدی.
            </p>
          </>
        ) : (
          <div className="luxury-card rounded-3xl p-8 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-4 py-1.5 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>رزرو با موفقیت تایید شد</span>
            </div>
            <h1 className="text-2xl font-black text-[#f8f5ee]">نوبت شما ثبت شد</h1>
            <p className="leading-7 text-sm text-[#a8a49c]">
              می‌توانید نوبت‌های خود را در پنل کاربری مشاهده کرده و در صورت نیاز لغو کنید.
            </p>
          </div>
        )}

        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <Link
            href="/my"
            className="flex-1 rounded-2xl border border-[#d4b982]/30 bg-[#141418] p-4 font-bold text-sm text-[#e7cfa0] hover:bg-[#d4b982]/10 transition text-center"
          >
            مشاهده نوبت‌ها در پنل
          </Link>
          <Link
            href="/"
            className="champagne-btn flex-1 rounded-2xl p-4 font-black text-sm transition text-center"
          >
            بازگشت به خانه
          </Link>
        </div>
      </div>
    </main>
  );
}
