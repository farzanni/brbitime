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
import { ensureLoyaltyInfrastructure } from "@/lib/loyalty";
import BrandLogo from "../BrandLogo";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Gift,
  MapPin,
  Navigation,
  Scissors,
  XCircle,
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
  loyalty_free: boolean;
  loyalty_redeemed: boolean;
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

  // Ensure the loyalty column exists before reading it below.
  await ensureLoyaltyInfrastructure();

  let appointment: Appointment | null = null;

  if (id && UUID_PATTERN.test(id)) {
    const sql = getSql();
    const rows = (await sql`
      SELECT
        service,
        appointment_date::text AS appointment_date,
        appointment_time,
        customer_name,
        loyalty_free,
        loyalty_redeemed,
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

  return (
    <main
      dir="rtl"
      className="relative flex min-h-screen items-center justify-center bg-[#070707] px-5 py-10 text-white selection:bg-white selection:text-black"
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[700px] rounded-full bg-white/[0.03] blur-3xl" />
      </div>

      <div className="relative w-full max-w-md text-center">
        <div className="mx-auto mb-5 flex justify-center">
          <BrandLogo size="md" />
        </div>

        {cancelled ? (
          <>
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/20 bg-rose-500/10">
              <XCircle className="h-7 w-7 text-rose-400" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold">نوبت شما لغو شد</h1>
            <p className="mt-3 leading-7 text-neutral-300">
              در صورت تمایل، می‌توانید هر زمان نوبت تازه‌ای رزرو کنید.
            </p>
          </>
        ) : appointment ? (
          <>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-bold text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.18)] mb-4">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>رزرو با موفقیت تأیید شد</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {appointment.customer_name} عزیز، نوبت شما ثبت شد.
            </h1>
            <p className="mt-2 text-sm text-neutral-300">
              جزئیات نوبت را بررسی کنید و در زمان تعیین‌شده به سالن مراجعه کنید.
            </p>

            <div className="mt-6 space-y-4 rounded-3xl border border-white/15 bg-white/[0.04] p-5 sm:p-6 text-sm backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-center gap-2 text-base font-bold text-white">
                <Scissors className="h-4.5 w-4.5 text-amber-300" aria-hidden="true" />
                <span>{serviceName}</span>
              </div>

              {appointment.loyalty_free ? (
                <div className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-200">
                  <Gift className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  🎁 این نوبت رایگان است{" "}
                  {appointment.loyalty_redeemed ? "(کارت وفاداری)" : "(تولد)"}
                </div>
              ) : null}

              <div className="rounded-2xl border border-white/10 bg-black/35 px-4 py-4 space-y-1.5">
                <div className="flex items-center justify-center gap-1.5 text-sm text-neutral-300">
                  <Calendar className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                  <span>{formatPersianDate(appointment.appointment_date)}</span>
                </div>
                <div className="flex items-center justify-center gap-2 font-mono text-2xl sm:text-3xl font-black tracking-tight text-white">
                  <Clock className="h-6 w-6 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>ساعت {appointment.appointment_time}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-400/20 bg-amber-400/10 px-3.5 py-2.5 text-xs font-medium text-amber-200">
                <Bell className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                <span>یادآوری پیامکی ۳۰ دقیقه پیش از نوبت برایتان ارسال می‌شود.</span>
              </div>

              {shop.address && (
                <div className="pt-3 border-t border-white/10 text-xs text-neutral-300 space-y-3 text-center">
                  <p className="flex items-center justify-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
                    <span>{shop.address}</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {safeMapUrl && (
                      <a
                        href={safeMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/15 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-white/20 active:scale-[0.99] transition"
                      >
                        <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>مسیریابی با گوگل‌مپ</span>
                      </a>
                    )}
                    <a
                      href={`https://neshan.org/maps/search/${encodeURIComponent(shop.address)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/15 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-white/20 active:scale-[0.99] transition"
                    >
                      <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>مسیریابی با نشان</span>
                    </a>
                  </div>
                </div>
              )}

            </div>

            <p className="mt-5 text-xs leading-6 text-neutral-400">
              پیامک تأیید برایتان ارسال شد. می‌توانید نوبت خود را در پنل کاربری ببینید یا لغو کنید.
            </p>
          </>
        ) : (
          <>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-bold text-emerald-300 mb-4">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>رزرو با موفقیت تأیید شد</span>
            </div>
            <h1 className="text-2xl font-bold">نوبت شما ثبت شد</h1>

            <p className="mt-3 leading-7 text-neutral-300">
              می‌توانید نوبت‌های خود را در پنل کاربری مشاهده کرده و در صورت نیاز لغو کنید.
            </p>
          </>
        )}

        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <Link
            href="/my"
            className="flex-1 rounded-2xl border border-white/20 bg-white/10 p-4 font-semibold text-white backdrop-blur-md hover:bg-white/15 transition text-center"
          >
            مشاهده نوبت‌ها در پنل
          </Link>
          <Link
            href="/"
            className="flex-1 rounded-2xl bg-white p-4 font-semibold text-black hover:bg-neutral-200 transition text-center"
          >
            بازگشت به خانه
          </Link>
        </div>
      </div>
    </main>
  );
}
