"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  WORK_HOURS,
  formatPersianDate,
  getIranDateTime,
  getServiceName,
  isVipService,
  normalizeDigits,
  toPersianDigits,
  type IranTimeInfo,
} from "@/lib/booking";
import { checkBirthdayStatus } from "@/lib/birthday";
import { cancelAppointment, triggerManualReminders } from "@/app/actions";
import AdminQuickBookModal, { type QuickBookCustomer } from "./AdminQuickBookModal";
import {
  Bell,
  Calendar,
  CheckCircle,
  Clock,
  Crown,
  FileText,
  Gift,
  LayoutGrid,
  LayoutList,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";

export interface DeskAppointment {
  id: number;
  service: string;
  appointment_date: string;
  appointment_time: string;
  customer_name: string;
  phone: string;
  customer_birthday?: string | null;
  loyalty_free?: boolean;
  loyalty_redeemed?: boolean;
  reminder_sent_at?: string | null;
  customer_notes?: string | null;
  customer_total_visits?: number | null;
}

interface AdminDeskPanelProps {
  appointments: DeskAppointment[];
  customers: QuickBookCustomer[];
  todayDate: string;
}

type DateFilter = "all" | "today" | "tomorrow" | "upcoming";
type LayoutMode = "list" | "grid";

function addDaysToYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function parseAppointmentMinutes(timeStr: string): number {
  const norm = normalizeDigits(timeStr);
  const [h, m] = norm.split(":").map(Number);
  if (Number.isNaN(h)) return 0;
  return h * 60 + (Number.isNaN(m) ? 0 : m);
}

function formatIranClock(info: IranTimeInfo): string {
  const hh = String(info.hour).padStart(2, "0");
  const mm = String(info.minute).padStart(2, "0");
  return toPersianDigits(`${hh}:${mm}`);
}

function getRelativeTimingBadge(
  apptDate: string,
  apptTime: string,
  todayDate: string,
  tomorrowDate: string,
  iranNow: IranTimeInfo
): { label: string; tone: "live" | "soon" | "today" | "tomorrow" | "future" | "past" } {
  if (apptDate < todayDate) {
    return { label: "گذشته", tone: "past" };
  }
  if (apptDate === tomorrowDate) {
    return { label: "فردا", tone: "tomorrow" };
  }
  if (apptDate > tomorrowDate) {
    return { label: "روزهای آینده", tone: "future" };
  }

  // Today
  const apptMinutes = parseAppointmentMinutes(apptTime);
  const nowMinutes = iranNow.hour * 60 + iranNow.minute;
  const diff = apptMinutes - nowMinutes;

  if (diff >= -35 && diff <= 10) {
    return { label: "هم‌اکنون / در نوبت", tone: "live" };
  }
  if (diff > 10 && diff <= 60) {
    return { label: `${toPersianDigits(String(diff))} دقیقه دیگر`, tone: "soon" };
  }
  if (diff > 60) {
    const hours = Math.floor(diff / 60);
    const mins = diff % 60;
    return {
      label:
        mins > 0
          ? `${toPersianDigits(String(hours))} ساعت و ${toPersianDigits(String(mins))} دقیقه دیگر`
          : `${toPersianDigits(String(hours))} ساعت دیگر`,
      tone: "today",
    };
  }
  return { label: "امروز (گذشته)", tone: "past" };
}

export default function AdminDeskPanel({
  appointments,
  customers,
  todayDate,
}: AdminDeskPanelProps) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();

  const [quickBookOpen, setQuickBookOpen] = useState(false);
  const [quickBookDate, setQuickBookDate] = useState<string>(todayDate);
  const [quickBookTime, setQuickBookTime] = useState<string>("");
  const [filter, setFilter] = useState<DateFilter>("all");
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [iranNow, setIranNow] = useState<IranTimeInfo>(() => getIranDateTime());

  const tomorrowDate = useMemo(() => addDaysToYmd(todayDate, 1), [todayDate]);

  // Live clock + auto-refresh every 45s so online bookings appear automatically on the desk laptop
  useEffect(() => {
    const clockTimer = window.setInterval(() => {
      setIranNow(getIranDateTime());
    }, 15_000);

    const syncTimer = window.setInterval(() => {
      startRefresh(() => {
        router.refresh();
      });
    }, 45_000);

    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(syncTimer);
    };
  }, [router]);

  const handleManualRefresh = () => {
    setIranNow(getIranDateTime());
    startRefresh(() => {
      router.refresh();
    });
  };

  const openQuickBook = (targetDate: string, targetTime = "") => {
    setQuickBookDate(targetDate);
    setQuickBookTime(targetTime);
    setQuickBookOpen(true);
  };

  // Guarantee strict chronological sorting regardless of Persian/ASCII digit mix
  const sortedAppointments = useMemo(() => {
    return [...appointments].sort((a, b) => {
      if (a.appointment_date !== b.appointment_date) {
        return a.appointment_date.localeCompare(b.appointment_date);
      }
      const diff =
        parseAppointmentMinutes(a.appointment_time) -
        parseAppointmentMinutes(b.appointment_time);
      return diff !== 0 ? diff : a.id - b.id;
    });
  }, [appointments]);

  // Stats
  const todayAppointments = useMemo(
    () => sortedAppointments.filter((a) => a.appointment_date === todayDate),
    [sortedAppointments, todayDate]
  );

  const tomorrowAppointments = useMemo(
    () => sortedAppointments.filter((a) => a.appointment_date === tomorrowDate),
    [sortedAppointments, tomorrowDate]
  );

  const birthdayTodayCount = useMemo(
    () =>
      sortedAppointments.filter((a) => {
        if (!a.customer_birthday) return false;
        return Boolean(
          checkBirthdayStatus(a.customer_birthday, a.appointment_date)?.isBirthdayToday
        );
      }).length,
    [sortedAppointments]
  );

  // Next up customer (prefer today's next/current appointment within 30 min grace)
  const nextUpAppointment = useMemo(() => {
    const nowMinutes = iranNow.hour * 60 + iranNow.minute;

    const todayNext = todayAppointments.find(
      (a) => parseAppointmentMinutes(a.appointment_time) >= nowMinutes - 30
    );
    return todayNext ?? todayAppointments[0] ?? sortedAppointments[0] ?? null;
  }, [sortedAppointments, todayAppointments, iranNow]);

  // Today's hourly desk mini-map
  const todayHourlyMap = useMemo(() => {
    return WORK_HOURS.map((hour) => {
      const hourNum = parseInt(normalizeDigits(hour), 10);
      const appts = todayAppointments.filter(
        (a) => Math.floor(parseAppointmentMinutes(a.appointment_time) / 60) === hourNum
      );
      const isCurrent = iranNow.date === todayDate && iranNow.hour === hourNum;
      const isPast = iranNow.date === todayDate && iranNow.hour > hourNum;
      return {
        hour,
        hourNum,
        slotLabel: `${hour}:۰۰`,
        appointments: appts,
        isCurrent,
        isPast,
      };
    });
  }, [todayAppointments, iranNow, todayDate]);

  // Filtered appointments (preserving strict time order)
  const filteredAppointments = useMemo(() => {
    const q = normalizeDigits(searchQuery.trim().toLowerCase());

    return sortedAppointments.filter((a) => {
      if (filter === "today" && a.appointment_date !== todayDate) return false;
      if (filter === "tomorrow" && a.appointment_date !== tomorrowDate) return false;
      if (filter === "upcoming" && a.appointment_date <= tomorrowDate) return false;

      if (q) {
        const nameMatch = a.customer_name.toLowerCase().includes(q);
        const phoneMatch = normalizeDigits(a.phone).includes(q);
        const serviceMatch = getServiceName(a.service).toLowerCase().includes(q);
        if (!nameMatch && !phoneMatch && !serviceMatch) return false;
      }

      return true;
    });
  }, [sortedAppointments, filter, searchQuery, todayDate, tomorrowDate]);

  // Group by date in ascending order
  const groupedByDate = useMemo(() => {
    const map = new Map<string, DeskAppointment[]>();
    for (const appt of filteredAppointments) {
      const list = map.get(appt.appointment_date);
      if (list) {
        list.push(appt);
      } else {
        map.set(appt.appointment_date, [appt]);
      }
    }
    return Array.from(map.entries());
  }, [filteredAppointments]);

  const liveClock = formatIranClock(iranNow);
  const nextUpTiming = nextUpAppointment
    ? getRelativeTimingBadge(
        nextUpAppointment.appointment_date,
        nextUpAppointment.appointment_time,
        todayDate,
        tomorrowDate,
        iranNow
      )
    : null;

  return (
    <div className="space-y-6">
      {/* 2027 Desk Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] border border-white/[0.08] bg-white/[0.03] p-4 sm:p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-3 rounded-2xl border border-amber-400/20 bg-neutral-950/80 px-4 py-2.5 shadow-inner">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            <Clock className="h-5 w-5 text-amber-400" />
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-2xl font-black tracking-tight text-white tabular-nums">
                {liveClock}
              </span>
              <span className="text-xs font-medium text-neutral-300">
                {formatPersianDate(todayDate)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            title="به‌روزرسانی لیست نوبت‌ها"
            className="inline-flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-neutral-950/70 px-4 py-3 text-xs font-semibold text-neutral-200 hover:border-white/20 hover:text-white transition"
          >
            <RefreshCw className={`h-4 w-4 text-amber-400 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>{isRefreshing ? "همگام‌سازی..." : "به‌روزرسانی"}</span>
          </button>

          <form action={triggerManualReminders}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-xs font-semibold text-amber-200 hover:bg-amber-400/20 transition"
            >
              <Bell className="h-4 w-4 text-amber-400" />
              <span>ارسال یادآوری ۳۰ دقیقه قبل</span>
            </button>
          </form>
        </div>

        <button
          type="button"
          onClick={() => openQuickBook(todayDate)}
          className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 px-6 py-3.5 text-sm font-black text-neutral-950 shadow-[0_8px_30px_rgba(251,191,36,0.3)] hover:brightness-105 active:scale-[0.98] transition"
        >
          <Plus className="h-5 w-5 stroke-[2.75]" />
          <span>ثبت رزرو تلفنی / حضوری</span>
        </button>
      </div>

      {/* 2027 Desk KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-[24px] border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-neutral-950/90 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-400">
            <span>نوبت‌های امروز</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 font-mono text-4xl font-black text-white tabular-nums">
            {toPersianDigits(String(todayAppointments.length))}
          </div>
          <div className="mt-1.5 text-xs text-neutral-400">
            {todayAppointments.length === 0 ? "امروز نوبتی ثبت نشده" : "نوبت ثبت‌شده برای امروز"}
          </div>
        </div>

        <div className="rounded-[24px] border border-emerald-400/20 bg-gradient-to-b from-emerald-500/[0.08] to-neutral-950/90 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-200/80">
            <span>مشتری بعدی</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
              <User className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 truncate text-2xl sm:text-3xl font-black text-white">
            {nextUpAppointment ? nextUpAppointment.customer_name : "آزاد"}
          </div>
          <div className="mt-1.5 font-mono text-xs font-semibold text-emerald-300">
            {nextUpAppointment
              ? `ساعت ${nextUpAppointment.appointment_time} • ${
                  nextUpAppointment.appointment_date === todayDate
                    ? "امروز"
                    : formatPersianDate(nextUpAppointment.appointment_date)
                }`
              : "نوبت پیش‌رویی وجود ندارد"}
          </div>
        </div>

        <div className="rounded-[24px] border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-neutral-950/90 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-400">
            <span>کل صف پیش‌رو</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] text-amber-300">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 font-mono text-4xl font-black text-white tabular-nums">
            {toPersianDigits(String(sortedAppointments.length))}
          </div>
          <div className="mt-1.5 text-xs text-neutral-400">
            فردا: {toPersianDigits(String(tomorrowAppointments.length))} نوبت
          </div>
        </div>

        <div
          className={`rounded-[24px] border p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${
            birthdayTodayCount > 0
              ? "border-purple-400/35 bg-gradient-to-b from-purple-500/15 to-neutral-950/90"
              : "border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-neutral-950/90"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-neutral-400">
            <span>تولد امروز</span>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                birthdayTodayCount > 0
                  ? "bg-purple-400/20 text-purple-300"
                  : "bg-white/[0.05] text-neutral-500"
              }`}
            >
              <Gift className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 font-mono text-4xl font-black text-white tabular-nums">
            {toPersianDigits(String(birthdayTodayCount))}
          </div>
          <div className="mt-1.5 text-xs text-neutral-400">
            {birthdayTodayCount > 0 ? "مشمول هدیهٔ اصلاح رایگان" : "هیچ مشتری تولدی امروز نیست"}
          </div>
        </div>
      </div>

      {/* Today's Interactive Hourly Desk Timeline */}
      <section
        aria-label="خط زمانی ساعت‌های امروز"
        className="rounded-[28px] border border-white/[0.08] bg-white/[0.025] p-4 sm:p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-black text-white">
              نمای ساعتی امروز ({formatPersianDate(todayDate)})
            </span>
            <span className="text-[11px] text-neutral-400">
              • روی هر ساعت آزاد کلیک کنید تا سریع رزرو شود
            </span>
          </div>
          <span className="text-[11px] font-medium text-amber-300">
            {toPersianDigits(String(todayAppointments.length))} ساعت پر از {toPersianDigits(String(WORK_HOURS.length))}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
          {todayHourlyMap.map((slot) => {
            const hasAppt = slot.appointments.length > 0;
            const firstAppt = slot.appointments[0];

            if (hasAppt) {
              return (
                <div
                  key={slot.hour}
                  className={`relative flex flex-col justify-between rounded-2xl border p-3 transition ${
                    slot.isCurrent
                      ? "border-amber-400 bg-amber-400/15 shadow-[0_0_24px_rgba(251,191,36,0.2)]"
                      : "border-amber-400/30 bg-neutral-900/90"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-black text-amber-300">
                      {slot.slotLabel}
                    </span>
                    {slot.isCurrent && (
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-neutral-950">
                        الان
                      </span>
                    )}
                  </div>
                  <div className="mt-2 truncate text-xs font-bold text-white">
                    {firstAppt.customer_name}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-neutral-400">
                    {slot.appointments.length > 1
                      ? `+ ${toPersianDigits(String(slot.appointments.length - 1))} نوبت دیگر`
                      : getServiceName(firstAppt.service)}
                  </div>
                </div>
              );
            }

            return (
              <button
                key={slot.hour}
                type="button"
                onClick={() => openQuickBook(todayDate, slot.slotLabel)}
                className={`group flex flex-col justify-between rounded-2xl border p-3 text-right transition ${
                  slot.isCurrent
                    ? "border-emerald-400/50 bg-emerald-500/10 hover:bg-emerald-500/20"
                    : slot.isPast
                    ? "border-white/[0.04] bg-neutral-950/60 opacity-55 hover:opacity-100 hover:border-white/15"
                    : "border-white/[0.07] bg-neutral-950/80 hover:border-amber-400/45 hover:bg-neutral-900"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-neutral-300 group-hover:text-white">
                    {slot.slotLabel}
                  </span>
                  <Plus className="h-3.5 w-3.5 text-neutral-500 group-hover:text-amber-400 transition" />
                </div>
                <div className="mt-2 text-[11px] font-semibold text-emerald-400/90">
                  {slot.isPast ? "گذشته (آزاد)" : "آزاد • رزرو"}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Hero Spotlight: Next Incoming Customer */}
      {nextUpAppointment && (
        <section
          aria-label="مشتری بعدی در نوبت"
          className="relative overflow-hidden rounded-[32px] border border-amber-400/40 bg-gradient-to-br from-amber-400/[0.14] via-neutral-900/95 to-neutral-950 p-6 sm:p-8 shadow-[0_24px_70px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)]"
        >
          <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />

          <div className="relative mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-1.5 text-xs font-black text-neutral-950 shadow-lg shadow-amber-400/25">
                <Sparkles className="h-3.5 w-3.5" />
                {nextUpAppointment.appointment_date === todayDate
                  ? "نفر بعدی روی میز کار"
                  : "نوبت پیش‌رو"}
              </span>
              {nextUpTiming && (
                <span
                  className={`rounded-full border px-3.5 py-1 text-xs font-bold ${
                    nextUpTiming.tone === "live"
                      ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                      : "border-amber-300/30 bg-amber-400/10 text-amber-200"
                  }`}
                >
                  {nextUpTiming.label}
                </span>
              )}
            </div>

            <span className="rounded-xl border border-white/10 bg-neutral-950/60 px-3.5 py-1.5 font-mono text-xs font-semibold text-amber-200">
              {formatPersianDate(nextUpAppointment.appointment_date)}
            </span>
          </div>

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              {/* Oversized Time Monolith */}
              <div className="flex shrink-0 flex-col items-center justify-center rounded-3xl border border-amber-400/35 bg-neutral-950/95 px-7 py-5 text-center shadow-[0_12px_30px_rgba(0,0,0,0.5)]">
                <span className="text-[11px] font-semibold text-neutral-400">ساعت نوبت</span>
                <span className="mt-0.5 font-mono text-4xl sm:text-5xl font-black tracking-tight text-amber-400 tabular-nums">
                  {nextUpAppointment.appointment_time}
                </span>
              </div>

              {/* Customer Details */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                    {nextUpAppointment.customer_name}
                  </h2>
                  {typeof nextUpAppointment.customer_total_visits === "number" &&
                    nextUpAppointment.customer_total_visits > 0 && (
                      <span className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
                        مراجعه {toPersianDigits(String(nextUpAppointment.customer_total_visits))}
                      </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-sm sm:text-base">
                  <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-neutral-950/70 px-3.5 py-1.5 font-bold text-white">
                    <Scissors className="h-4 w-4 text-amber-400" />
                    {getServiceName(nextUpAppointment.service)}
                  </span>

                  <a
                    href={`tel:${nextUpAppointment.phone}`}
                    dir="ltr"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-neutral-950/70 px-3.5 py-1.5 font-mono text-sm font-semibold text-neutral-200 hover:border-amber-400/40 hover:text-amber-300 transition"
                  >
                    <Phone className="h-4 w-4 text-amber-400/80" />
                    {nextUpAppointment.phone}
                  </a>
                </div>

                {nextUpAppointment.customer_notes && (
                  <div className="inline-flex items-start gap-2 rounded-2xl border border-amber-400/25 bg-neutral-950/80 px-4 py-2.5 text-xs sm:text-sm text-amber-100">
                    <FileText className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                    <span>یادداشت آرایشگر: {nextUpAppointment.customer_notes}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`/admin?tab=sms&phone=${nextUpAppointment.phone}`}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-neutral-950/80 px-5 py-3 text-xs sm:text-sm font-bold text-neutral-100 hover:border-amber-400/40 hover:bg-neutral-900 transition"
              >
                <MessageSquare className="h-4 w-4 text-amber-400" />
                ارسال پیامک به مشتری
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Filter, Search & Layout Mode Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "همه نوبت‌ها", count: sortedAppointments.length },
              { id: "today", label: "امروز", count: todayAppointments.length },
              { id: "tomorrow", label: "فردا", count: tomorrowAppointments.length },
              {
                id: "upcoming",
                label: "روزهای بعد",
                count: sortedAppointments.filter((a) => a.appointment_date > tomorrowDate).length,
              },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
                  active
                    ? "bg-amber-400 text-neutral-950 shadow-md shadow-amber-400/20"
                    : "border border-white/[0.08] bg-neutral-950/70 text-neutral-300 hover:bg-neutral-900 hover:text-white"
                }`}
              >
                {item.label} ({toPersianDigits(String(item.count))})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-72">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نام، شماره یا خدمت..."
              className="w-full rounded-xl border border-white/[0.08] bg-neutral-950/80 py-2.5 pr-10 pl-3 text-xs sm:text-sm text-white placeholder-neutral-500 outline-none focus:border-amber-400"
            />
          </div>

          <div
            role="group"
            aria-label="حالت نمایش لیست"
            className="flex items-center rounded-xl border border-white/[0.08] bg-neutral-950/80 p-1"
          >
            <button
              type="button"
              onClick={() => setLayoutMode("list")}
              title="لیست جعبه‌های بزرگ (ترتیب زمانی)"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                layoutMode === "list"
                  ? "bg-amber-400 text-neutral-950"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">جعبه‌های بزرگ</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode("grid")}
              title="نمای شبکه‌ای ۲ ستونه"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                layoutMode === "grid"
                  ? "bg-amber-400 text-neutral-950"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">شبکه‌ای</span>
            </button>
          </div>
        </div>
      </div>

      {/* Incoming Reservations — Chronological Big Boxes List */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-[32px] border border-dashed border-white/10 bg-white/[0.02] p-14 text-center space-y-4">
          <p className="text-base font-medium text-neutral-400">
            {searchQuery || filter !== "all"
              ? "نوبتی با این فیلتر یافت نشد."
              : "در حال حاضر نوبت فعالی ثبت نشده است."}
          </p>
          <button
            type="button"
            onClick={() => openQuickBook(filter === "tomorrow" ? tomorrowDate : todayDate)}
            className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-neutral-950 hover:bg-amber-300 transition"
          >
            <Plus className="h-4 w-4" />
            ثبت اولین رزرو تلفنی
          </button>
        </div>
      ) : (
        <div className="space-y-9">
          {groupedByDate.map(([dateStr, dayAppointments]) => {
            const isToday = dateStr === todayDate;
            const isTomorrow = dateStr === tomorrowDate;

            return (
              <section key={dateStr} className="space-y-4">
                {/* Day Section Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                  <div className="flex items-center gap-3">
                    {isToday && (
                      <span className="rounded-xl bg-amber-400 px-3 py-1 text-xs font-black text-neutral-950 shadow-sm shadow-amber-400/20">
                        امروز
                      </span>
                    )}
                    {isTomorrow && (
                      <span className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
                        فردا
                      </span>
                    )}
                    <h3 className="text-lg sm:text-xl font-black text-white">
                      {formatPersianDate(dateStr)}
                    </h3>
                    <span className="rounded-xl border border-white/[0.08] bg-neutral-950/70 px-3 py-1 font-mono text-xs font-semibold text-neutral-300">
                      {toPersianDigits(String(dayAppointments.length))} نوبت به ترتیب ساعت
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openQuickBook(dateStr)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-400/20 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    افزودن نوبت به این روز
                  </button>
                </div>

                {/* Big Boxes List (default) or 2-Column Grid */}
                <div
                  className={
                    layoutMode === "list"
                      ? "flex flex-col gap-4"
                      : "grid grid-cols-1 xl:grid-cols-2 gap-4"
                  }
                >
                  {dayAppointments.map((appointment, idx) => {
                    const service = getServiceName(appointment.service);
                    const vip = isVipService(appointment.service);
                    const bStatus = appointment.customer_birthday
                      ? checkBirthdayStatus(
                          appointment.customer_birthday,
                          appointment.appointment_date
                        )
                      : null;
                    const isConfirmingCancel = confirmCancelId === appointment.id;
                    const isNextUp = nextUpAppointment?.id === appointment.id;
                    const timing = getRelativeTimingBadge(
                      appointment.appointment_date,
                      appointment.appointment_time,
                      todayDate,
                      tomorrowDate,
                      iranNow
                    );

                    return (
                      <article
                        key={appointment.id}
                        className={`group relative overflow-hidden rounded-[28px] border transition-all duration-200 ${
                          isNextUp
                            ? "border-amber-400/45 bg-gradient-to-l from-amber-400/[0.09] via-neutral-900/90 to-neutral-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_18px_45px_rgba(0,0,0,0.5)]"
                            : "border-white/[0.08] bg-gradient-to-l from-white/[0.04] via-neutral-900/75 to-neutral-950/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_14px_35px_rgba(0,0,0,0.4)] hover:border-white/20"
                        } ${layoutMode === "list" ? "p-5 sm:p-6 lg:p-7" : "p-5 sm:p-6"}`}
                      >
                        {/* Subtle right-side chronological accent bar */}
                        <div
                          className={`absolute right-0 top-5 bottom-5 w-1.5 rounded-l-full ${
                            timing.tone === "live"
                              ? "bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.7)]"
                              : isNextUp || timing.tone === "soon"
                              ? "bg-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.6)]"
                              : timing.tone === "past"
                              ? "bg-neutral-700"
                              : "bg-amber-400/40"
                          }`}
                        />

                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pr-2">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-5 flex-1 min-w-0">
                            {/* Large Time Monolith Box */}
                            <div
                              className={`flex shrink-0 flex-col items-center justify-center rounded-2xl border px-5 py-3.5 text-center ${
                                layoutMode === "list" ? "sm:min-w-[128px]" : "min-w-[96px]"
                              } ${
                                isNextUp
                                  ? "border-amber-400/40 bg-neutral-950/95"
                                  : "border-white/[0.08] bg-neutral-950/90"
                              }`}
                            >
                              <span className="text-[10px] font-semibold text-neutral-500">
                                نوبت {toPersianDigits(String(idx + 1))}
                              </span>
                              <span
                                className={`mt-0.5 font-mono font-black tracking-tight tabular-nums ${
                                  layoutMode === "list" ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl"
                                } ${timing.tone === "past" ? "text-neutral-400" : "text-amber-400"}`}
                              >
                                {appointment.appointment_time}
                              </span>
                              <span
                                className={`mt-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  timing.tone === "live"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : timing.tone === "soon"
                                    ? "bg-amber-400/20 text-amber-200"
                                    : timing.tone === "past"
                                    ? "bg-neutral-800 text-neutral-400"
                                    : "bg-white/[0.06] text-neutral-300"
                                }`}
                              >
                                {timing.label}
                              </span>
                            </div>

                            {/* Customer Identity & Service Info */}
                            <div className="space-y-2.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <h4
                                  className={`font-black text-white truncate ${
                                    layoutMode === "list"
                                      ? "text-2xl sm:text-[26px]"
                                      : "text-xl sm:text-2xl"
                                  }`}
                                >
                                  {appointment.customer_name}
                                </h4>

                                {isNextUp && (
                                  <span className="rounded-lg bg-amber-400 px-2.5 py-0.5 text-[11px] font-black text-neutral-950">
                                    نفر بعدی
                                  </span>
                                )}

                                {typeof appointment.customer_total_visits === "number" &&
                                  appointment.customer_total_visits > 0 && (
                                    <span className="rounded-lg border border-white/[0.08] bg-white/[0.05] px-2.5 py-0.5 text-xs font-bold text-amber-300">
                                      {toPersianDigits(String(appointment.customer_total_visits))} مراجعه
                                    </span>
                                  )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-bold ${
                                    vip
                                      ? "border-amber-400/35 bg-amber-400/15 text-amber-200"
                                      : "border-white/[0.08] bg-neutral-950/70 text-neutral-100"
                                  }`}
                                >
                                  {vip ? (
                                    <Crown className="h-4 w-4 text-amber-400" />
                                  ) : (
                                    <Scissors className="h-4 w-4 text-amber-400/90" />
                                  )}
                                  {service}
                                </span>

                                <a
                                  href={`tel:${appointment.phone}`}
                                  dir="ltr"
                                  className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-neutral-950/70 px-3 py-1.5 font-mono text-xs sm:text-sm font-semibold text-neutral-200 hover:border-amber-400/40 hover:text-amber-300 transition"
                                >
                                  <Phone className="h-3.5 w-3.5 text-neutral-400" />
                                  {appointment.phone}
                                </a>
                              </div>

                              {/* Notes, Birthday & Reminder Badges */}
                              {(appointment.customer_notes || bStatus || appointment.loyalty_free || appointment.reminder_sent_at !== undefined) && (
                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                  {appointment.customer_notes && (
                                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-400/[0.07] px-3 py-1.5 text-xs text-amber-100">
                                      <FileText className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                      <span>{appointment.customer_notes}</span>
                                    </div>
                                  )}

                                  {bStatus?.isBirthdayToday ? (
                                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-500/20 px-3 py-1.5 text-xs font-bold text-purple-200">
                                      <Sparkles className="h-3.5 w-3.5 text-purple-300" />
                                      <span>🎂 تولد امروز ({bStatus.formattedDate}) — اصلاح رایگان</span>
                                    </div>
                                  ) : bStatus ? (
                                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.06] bg-white/[0.03] px-2.5 py-1 text-xs text-neutral-300">
                                      <Gift className="h-3.5 w-3.5 text-purple-400" />
                                      <span>تولد: {toPersianDigits(bStatus.formattedDate)}</span>
                                    </div>
                                  ) : null}

                                  {appointment.loyalty_free ? (
                                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-amber-200">
                                      <Gift className="h-3.5 w-3.5 text-amber-300" />
                                      <span>
                                        {appointment.loyalty_redeemed
                                          ? "🎁 نوبت رایگان (کارت وفاداری)"
                                          : "🎁 نوبت رایگان (تولد)"}
                                      </span>
                                    </div>
                                  ) : null}

                                  {appointment.reminder_sent_at ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                                      <CheckCircle className="h-3 w-3 text-emerald-400" />
                                      پیامک یادآوری ارسال شد
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.06] bg-neutral-950/70 px-2.5 py-1 text-[11px] text-neutral-400">
                                      <Bell className="h-3 w-3 text-amber-400/80" />
                                      یادآوری ۳۰ دقیقه قبل
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Right/End Actions */}
                          <div className="flex md:flex-col items-center md:items-end justify-end gap-2 shrink-0 border-t md:border-t-0 border-white/[0.06] pt-3 md:pt-0">
                            <a
                              href={`/admin?tab=sms&phone=${appointment.phone}`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-neutral-950/80 px-3.5 py-2 text-xs font-semibold text-neutral-200 hover:border-amber-400/40 hover:text-white transition"
                            >
                              <MessageSquare className="h-3.5 w-3.5 text-amber-400" />
                              پیامک
                            </a>

                            {isConfirmingCancel ? (
                              <div className="flex items-center gap-1.5">
                                <form action={cancelAppointment}>
                                  <input type="hidden" name="id" value={appointment.id} />
                                  <button
                                    type="submit"
                                    className="rounded-xl bg-red-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-400 transition"
                                  >
                                    تأیید لغو
                                  </button>
                                </form>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(null)}
                                  aria-label="انصراف از لغو"
                                  className="rounded-xl border border-neutral-700 bg-neutral-800 p-2 text-neutral-300 hover:text-white transition"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(appointment.id)}
                                className="rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/20 transition"
                              >
                                لغو نوبت
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Quick Phone / Walk-in Reservation Modal */}
      <AdminQuickBookModal
        key={quickBookOpen ? `open-${quickBookDate}-${quickBookTime}` : "closed"}
        open={quickBookOpen}
        onClose={() => setQuickBookOpen(false)}
        todayDate={todayDate}
        customers={customers}
        initialDate={quickBookDate}
        initialTime={quickBookTime}
      />
    </div>
  );
}
