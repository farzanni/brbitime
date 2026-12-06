"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  formatPersianDate,
  getIranDateTime,
  getServiceName,
  normalizeDigits,
  toPersianDigits,
} from "@/lib/booking";
import { checkBirthdayStatus } from "@/lib/birthday";
import { cancelAppointment, triggerManualReminders } from "@/app/actions";
import AdminQuickBookModal, { type QuickBookCustomer } from "./AdminQuickBookModal";
import {
  Bell,
  Calendar,
  CheckCircle,
  Clock,
  FileText,
  Gift,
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

function formatIranClock(): string {
  const info = getIranDateTime();
  const hh = String(info.hour).padStart(2, "0");
  const mm = String(info.minute).padStart(2, "0");
  return toPersianDigits(`${hh}:${mm}`);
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
  const [filter, setFilter] = useState<DateFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [liveClock, setLiveClock] = useState<string>(() => formatIranClock());

  const tomorrowDate = useMemo(() => addDaysToYmd(todayDate, 1), [todayDate]);

  // Live clock + auto-refresh every 45s so online bookings appear automatically on the desk laptop
  useEffect(() => {
    const clockTimer = window.setInterval(() => {
      setLiveClock(formatIranClock());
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
    setLiveClock(formatIranClock());
    startRefresh(() => {
      router.refresh();
    });
  };

  const openQuickBookForDate = (targetDate: string) => {
    setQuickBookDate(targetDate);
    setQuickBookOpen(true);
  };

  // Stats
  const todayAppointments = useMemo(
    () => appointments.filter((a) => a.appointment_date === todayDate),
    [appointments, todayDate]
  );

  const tomorrowAppointments = useMemo(
    () => appointments.filter((a) => a.appointment_date === tomorrowDate),
    [appointments, tomorrowDate]
  );

  const birthdayWeekCount = useMemo(
    () =>
      appointments.filter((a) => {
        if (!a.customer_birthday) return false;
        return Boolean(
          checkBirthdayStatus(a.customer_birthday, a.appointment_date)?.isBirthdayWeek
        );
      }).length,
    [appointments]
  );

  // Next up customer (prefer today's next/current appointment within 30 min grace)
  const nextUpAppointment = useMemo(() => {
    const iranNow = getIranDateTime();
    const nowMinutes = iranNow.hour * 60 + iranNow.minute;

    const todayNext = todayAppointments.find(
      (a) => parseAppointmentMinutes(a.appointment_time) >= nowMinutes - 30
    );
    return todayNext ?? todayAppointments[0] ?? appointments[0] ?? null;
  }, [appointments, todayAppointments]);

  // Filtered appointments
  const filteredAppointments = useMemo(() => {
    const q = normalizeDigits(searchQuery.trim().toLowerCase());

    return appointments.filter((a) => {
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
  }, [appointments, filter, searchQuery, todayDate, tomorrowDate]);

  // Group by date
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

  return (
    <div className="space-y-6">
      {/* Desk Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-neutral-800 bg-neutral-900/80 p-4 sm:p-5 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5 rounded-2xl border border-neutral-800 bg-neutral-950 px-4 py-2.5">
            <Clock className="h-5 w-5 text-amber-400" />
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-xl font-black text-white">{liveClock}</span>
              <span className="text-xs text-neutral-400">{formatPersianDate(todayDate)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            title="بروزرسانی لیست نوبت‌ها"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-neutral-800 bg-neutral-950 px-3.5 py-2.5 text-xs font-semibold text-neutral-300 hover:border-neutral-700 hover:text-white transition"
          >
            <RefreshCw className={`h-4 w-4 text-amber-400 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>{isRefreshing ? "در حال بروزرسانی..." : "بروزرسانی"}</span>
          </button>

          <form action={triggerManualReminders}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20 transition"
            >
              <Bell className="h-4 w-4" />
              <span>ارسال یادآوری ۳۰ دقیقه قبل</span>
            </button>
          </form>
        </div>

        <button
          type="button"
          onClick={() => openQuickBookForDate(todayDate)}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 px-5 py-3 text-sm font-black text-neutral-950 shadow-lg shadow-amber-500/20 hover:from-amber-300 hover:to-amber-400 active:scale-[0.98] transition"
        >
          <Plus className="h-5 w-5 stroke-[2.5]" />
          <span>ثبت رزرو تلفنی / حضوری</span>
        </button>
      </div>

      {/* Desk KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-3xl border border-neutral-800 bg-neutral-900/60 p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>نوبت‌های امروز</span>
            <Calendar className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-black text-white">
            {toPersianDigits(String(todayAppointments.length))}
          </div>
          <div className="mt-1 text-[11px] text-neutral-500">
            {todayAppointments.length === 0 ? "امروز نوبتی ثبت نشده" : "مشتری در صف امروز"}
          </div>
        </div>

        <div className="rounded-3xl border border-neutral-800 bg-neutral-900/60 p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>مشتری بعدی</span>
            <User className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 truncate text-xl sm:text-2xl font-black text-emerald-300">
            {nextUpAppointment ? nextUpAppointment.customer_name : "آزاد"}
          </div>
          <div className="mt-1 font-mono text-xs text-neutral-400">
            {nextUpAppointment
              ? `ساعت ${nextUpAppointment.appointment_time} • ${
                  nextUpAppointment.appointment_date === todayDate
                    ? "امروز"
                    : formatPersianDate(nextUpAppointment.appointment_date)
                }`
              : "نوبت پیش‌رویی وجود ندارد"}
          </div>
        </div>

        <div className="rounded-3xl border border-neutral-800 bg-neutral-900/60 p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>کل نوبت‌های پیش‌رو</span>
            <Users className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-black text-white">
            {toPersianDigits(String(appointments.length))}
          </div>
          <div className="mt-1 text-[11px] text-neutral-500">
            فردا: {toPersianDigits(String(tomorrowAppointments.length))} نوبت
          </div>
        </div>

        <div
          className={`rounded-3xl border p-4 sm:p-5 ${
            birthdayWeekCount > 0
              ? "border-purple-500/40 bg-purple-500/10"
              : "border-neutral-800 bg-neutral-900/60"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>تولدهای هفته</span>
            <Gift className={`h-4 w-4 ${birthdayWeekCount > 0 ? "text-purple-400" : "text-neutral-500"}`} />
          </div>
          <div className="mt-2 font-mono text-3xl font-black text-white">
            {toPersianDigits(String(birthdayWeekCount))}
          </div>
          <div className="mt-1 text-[11px] text-neutral-400">
            {birthdayWeekCount > 0 ? "مشمول ۵۰٪ تخفیف تولد" : "مشتری تولدی در صف نیست"}
          </div>
        </div>
      </div>

      {/* Spotlight: Next Incoming Customer */}
      {nextUpAppointment && (
        <section
          aria-label="مشتری بعدی در نوبت"
          className="relative overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-br from-amber-500/10 via-neutral-900/90 to-neutral-950 p-5 sm:p-7 shadow-xl"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-3.5 py-1 text-xs font-black text-neutral-950">
              <Sparkles className="h-3.5 w-3.5" />
              {nextUpAppointment.appointment_date === todayDate ? "مشتری بعدی امروز" : "نوبت پیش‌رو"}
            </span>
            <span className="font-mono text-xs text-amber-200/80">
              {formatPersianDate(nextUpAppointment.appointment_date)}
            </span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              {/* Huge Time Block */}
              <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-amber-400/30 bg-neutral-950/90 px-6 py-4 text-center">
                <span className="text-[11px] text-neutral-400">ساعت</span>
                <span className="font-mono text-3xl sm:text-4xl font-black text-amber-400">
                  {nextUpAppointment.appointment_time}
                </span>
              </div>

              {/* Customer Details */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl sm:text-3xl font-black text-white">
                    {nextUpAppointment.customer_name}
                  </h2>
                  {typeof nextUpAppointment.customer_total_visits === "number" &&
                    nextUpAppointment.customer_total_visits > 0 && (
                      <span className="rounded-xl border border-neutral-700 bg-neutral-800/80 px-2.5 py-1 text-xs font-bold text-amber-300">
                        مراجعه {toPersianDigits(String(nextUpAppointment.customer_total_visits))}
                      </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-200">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Scissors className="h-4 w-4 text-amber-400" />
                    {getServiceName(nextUpAppointment.service)}
                  </span>
                  <a
                    href={`tel:${nextUpAppointment.phone}`}
                    dir="ltr"
                    className="inline-flex items-center gap-1.5 font-mono text-neutral-300 hover:text-amber-300 transition"
                  >
                    <Phone className="h-4 w-4 text-neutral-400" />
                    {nextUpAppointment.phone}
                  </a>
                </div>

                {nextUpAppointment.customer_notes && (
                  <div className="mt-2 inline-flex items-start gap-2 rounded-xl border border-amber-400/20 bg-neutral-950/70 px-3.5 py-2 text-xs text-amber-100">
                    <FileText className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                    <span>یادداشت آرایشگر: {nextUpAppointment.customer_notes}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={`/admin?tab=sms&phone=${nextUpAppointment.phone}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-neutral-200 hover:bg-neutral-800 transition"
              >
                <MessageSquare className="h-4 w-4 text-amber-400" />
                پیامک
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "همه نوبت‌ها", count: appointments.length },
              { id: "today", label: "امروز", count: todayAppointments.length },
              { id: "tomorrow", label: "فردا", count: tomorrowAppointments.length },
              {
                id: "upcoming",
                label: "روزهای بعد",
                count: appointments.filter((a) => a.appointment_date > tomorrowDate).length,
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
                    ? "bg-amber-400 text-neutral-950"
                    : "border border-neutral-800 bg-neutral-900/70 text-neutral-300 hover:bg-neutral-800"
                }`}
              >
                {item.label} ({toPersianDigits(String(item.count))})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی نام، شماره یا خدمت..."
            className="w-full rounded-xl border border-neutral-800 bg-neutral-900/80 py-2.5 pr-10 pl-3 text-xs sm:text-sm text-white placeholder-neutral-500 outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Appointments List Grouped by Date */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-neutral-800 bg-neutral-900/30 p-12 text-center space-y-4">
          <p className="text-sm sm:text-base text-neutral-400">
            {searchQuery || filter !== "all"
              ? "نوبتی با این فیلتر یافت نشد."
              : "در حال حاضر نوبت فعالی ثبت نشده است."}
          </p>
          <button
            type="button"
            onClick={() => openQuickBookForDate(filter === "tomorrow" ? tomorrowDate : todayDate)}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-black text-neutral-950 hover:bg-amber-300 transition"
          >
            <Plus className="h-4 w-4" />
            ثبت اولین رزرو تلفنی
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByDate.map(([dateStr, dayAppointments]) => {
            const isToday = dateStr === todayDate;
            const isTomorrow = dateStr === tomorrowDate;

            return (
              <section key={dateStr} className="space-y-4">
                {/* Day Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    {isToday && (
                      <span className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-black text-neutral-950">
                        امروز
                      </span>
                    )}
                    {isTomorrow && (
                      <span className="rounded-lg bg-neutral-800 px-2.5 py-1 text-xs font-bold text-amber-300">
                        فردا
                      </span>
                    )}
                    <h3 className="text-base sm:text-lg font-black text-white">
                      {formatPersianDate(dateStr)}
                    </h3>
                    <span className="rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-0.5 font-mono text-xs text-neutral-400">
                      {toPersianDigits(String(dayAppointments.length))} نوبت
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openQuickBookForDate(dateStr)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-400/20 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    افزودن نوبت به این روز
                  </button>
                </div>

                {/* Big Readable Cards Grid */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {dayAppointments.map((appointment) => {
                    const service = getServiceName(appointment.service);
                    const bStatus = appointment.customer_birthday
                      ? checkBirthdayStatus(
                          appointment.customer_birthday,
                          appointment.appointment_date
                        )
                      : null;
                    const isConfirmingCancel = confirmCancelId === appointment.id;

                    return (
                      <article
                        key={appointment.id}
                        className="group rounded-3xl border border-neutral-800/90 bg-neutral-900/75 p-5 sm:p-6 backdrop-blur-sm transition hover:border-neutral-700"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            {/* Large Time Pill */}
                            <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-center min-w-[84px]">
                              <span className="text-[10px] text-neutral-500">ساعت</span>
                              <span className="font-mono text-2xl font-black text-amber-400">
                                {appointment.appointment_time}
                              </span>
                            </div>

                            {/* Customer Main Info */}
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-xl font-black text-white">
                                  {appointment.customer_name}
                                </h4>
                                {typeof appointment.customer_total_visits === "number" &&
                                  appointment.customer_total_visits > 0 && (
                                    <span className="rounded-lg bg-neutral-800 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                                      {toPersianDigits(String(appointment.customer_total_visits))} مراجعه
                                    </span>
                                  )}
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-300">
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                  <Scissors className="h-4 w-4 text-amber-400/80" />
                                  {service}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 text-sm text-neutral-300">
                                <Phone className="h-3.5 w-3.5 text-neutral-500" />
                                <a
                                  href={`tel:${appointment.phone}`}
                                  dir="ltr"
                                  className="font-mono hover:text-amber-300 transition"
                                >
                                  {appointment.phone}
                                </a>
                              </div>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                            {isConfirmingCancel ? (
                              <div className="flex items-center gap-1.5">
                                <form action={cancelAppointment}>
                                  <input type="hidden" name="id" value={appointment.id} />
                                  <button
                                    type="submit"
                                    className="rounded-xl bg-red-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-400 transition"
                                  >
                                    تایید لغو
                                  </button>
                                </form>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(null)}
                                  aria-label="انصراف از لغو"
                                  className="rounded-xl border border-neutral-700 bg-neutral-800 p-1.5 text-neutral-300 hover:text-white transition"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(appointment.id)}
                                className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/20 transition"
                              >
                                لغو نوبت
                              </button>
                            )}

                            <a
                              href={`/admin?tab=sms&phone=${appointment.phone}`}
                              className="inline-flex items-center gap-1 rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-[11px] text-neutral-300 hover:border-neutral-700 hover:text-white transition"
                            >
                              <MessageSquare className="h-3 w-3 text-amber-400" />
                              پیامک
                            </a>
                          </div>
                        </div>

                        {/* Barber Note & Badges Footer */}
                        {(appointment.customer_notes || bStatus || appointment.reminder_sent_at !== undefined) && (
                          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-800/80 pt-3">
                            {appointment.customer_notes && (
                              <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/20 bg-amber-400/5 px-3 py-1.5 text-xs text-amber-100">
                                <FileText className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                <span>{appointment.customer_notes}</span>
                              </div>
                            )}

                            {bStatus?.isBirthdayWeek ? (
                              <div className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-500/20 px-3 py-1.5 text-xs font-bold text-purple-200">
                                <Sparkles className="h-3.5 w-3.5 text-purple-300" />
                                <span>🎂 هفته تولد ({bStatus.formattedDate}) — ۵۰٪ تخفیف</span>
                              </div>
                            ) : bStatus ? (
                              <div className="flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-800/60 px-2.5 py-1 text-xs text-neutral-300">
                                <Gift className="h-3.5 w-3.5 text-purple-400" />
                                <span>تولد: {toPersianDigits(bStatus.formattedDate)}</span>
                              </div>
                            ) : null}

                            {appointment.reminder_sent_at ? (
                              <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                                <CheckCircle className="h-3 w-3 text-emerald-400" />
                                پیامک یادآوری ارسال شد
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-950 px-2.5 py-1 text-[11px] text-neutral-400">
                                <Bell className="h-3 w-3 text-amber-400/80" />
                                یادآوری ۳۰ دقیقه قبل
                              </span>
                            )}
                          </div>
                        )}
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
        key={quickBookOpen ? `open-${quickBookDate}` : "closed"}
        open={quickBookOpen}
        onClose={() => setQuickBookOpen(false)}
        todayDate={todayDate}
        customers={customers}
        initialDate={quickBookDate}
      />
    </div>
  );
}
