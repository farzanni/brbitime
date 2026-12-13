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
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [iranNow, setIranNow] = useState<IranTimeInfo>(() => getIranDateTime());

  const tomorrowDate = useMemo(() => addDaysToYmd(todayDate, 1), [todayDate]);

  // Live clock + auto-refresh every 45s so online bookings appear automatically on the desk laptop
  useEffect(() => {
    const clockTimer = window.setInterval(() => {
      setIranNow(getIranDateTime());
    }, 15_000);

    let lastSync = Date.now();
    const sync = () => {
      if (document.hidden || Date.now() - lastSync < 44000) return;
      lastSync = Date.now();
      startRefresh(() => {
        router.refresh();
      });
    };
    const syncTimer = window.setInterval(sync, 45_000);
    document.addEventListener("visibilitychange", sync);

    return () => {
      window.clearInterval(clockTimer);
      document.removeEventListener("visibilitychange", sync);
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
    const nowMinutes = iranNow.hour * 60 + iranNow.minute;

    return appointments
      .filter((appointment) => {
        if (appointment.appointment_date > iranNow.date) return true;
        if (appointment.appointment_date < iranNow.date) return false;

        // Keep the customer on the live desk during a short arrival grace period,
        // then let the queue move on automatically.
        return parseAppointmentMinutes(appointment.appointment_time) >= nowMinutes - 30;
      })
      .sort((a, b) => {
        if (a.appointment_date !== b.appointment_date) {
          return a.appointment_date.localeCompare(b.appointment_date);
        }
        const diff =
          parseAppointmentMinutes(a.appointment_time) -
          parseAppointmentMinutes(b.appointment_time);
        return diff !== 0 ? diff : a.id - b.id;
      });
  }, [appointments, iranNow]);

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

  // The next customer is always the first person left in the live queue.
  const nextUpAppointment = useMemo(() => {
    return sortedAppointments[0] ?? null;
  }, [sortedAppointments]);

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
    <div className="admin-desk-panel space-y-6">
      <section
        aria-label="نمای کلی میز کار"
        className="admin-desk-screen flex min-h-[calc(100svh-13rem)] flex-col justify-center gap-4 py-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-neutral-900/80 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="relative flex h-2.5 w-2.5" aria-label="همگام با سایت">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            <Clock className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <span className="font-mono text-2xl font-black tabular-nums text-white">{liveClock}</span>
            <span className="hidden text-sm text-neutral-400 sm:inline">{formatPersianDate(iranNow.date)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm font-bold text-neutral-200 transition hover:bg-white/5 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 text-amber-400 ${isRefreshing ? "animate-spin" : ""}`} aria-hidden="true" />
              {isRefreshing ? "در حال همگام‌سازی" : "به‌روزرسانی"}
            </button>
            <form action={triggerManualReminders}>
              <button type="submit" className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm font-bold text-neutral-200 transition hover:bg-white/5">
                <Bell className="h-4 w-4 text-amber-400" aria-hidden="true" /> یادآوری پیامکی
              </button>
            </form>
            <button
              type="button"
              onClick={() => openQuickBook(todayDate)}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-neutral-950 transition hover:bg-amber-300"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> رزرو دستی
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
          <section aria-label="مشتری بعدی" className="relative flex min-h-64 flex-col justify-between overflow-hidden rounded-3xl border border-amber-400/30 bg-gradient-to-br from-amber-400/10 via-neutral-900 to-neutral-950 p-5 sm:p-7">
            <div className="pointer-events-none absolute -left-20 -top-20 h-52 w-52 rounded-full bg-amber-400/10 blur-3xl" />
            <div className="relative flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-3 py-1.5 text-xs font-black text-neutral-950">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {nextUpAppointment ? "مشتری بعدی" : "صف خالی است"}
              </span>
              {nextUpTiming && <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-200">{nextUpTiming.label}</span>}
            </div>
            {nextUpAppointment ? (
              <div className="relative mt-5 flex flex-wrap items-end justify-between gap-5">
                <div className="min-w-0">
                  <div className="font-mono text-5xl font-black tracking-tight text-amber-300 tabular-nums sm:text-6xl">{nextUpAppointment.appointment_time}</div>
                  <h2 className="mt-2 truncate text-3xl font-black text-white sm:text-4xl">{nextUpAppointment.customer_name}</h2>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-neutral-200">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5"><Scissors className="h-4 w-4 text-amber-400" aria-hidden="true" />{getServiceName(nextUpAppointment.service)}</span>
                    <a href={`tel:${nextUpAppointment.phone}`} dir="ltr" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 font-mono hover:text-amber-300"><Phone className="h-4 w-4 text-amber-400" aria-hidden="true" />{nextUpAppointment.phone}</a>
                    {nextUpAppointment.appointment_date !== todayDate && <span className="text-neutral-400">{formatPersianDate(nextUpAppointment.appointment_date)}</span>}
                  </div>
                  {nextUpAppointment.customer_notes && <p className="mt-3 max-w-xl text-sm text-amber-100"><FileText className="ml-1 inline h-4 w-4 text-amber-400" aria-hidden="true" />{nextUpAppointment.customer_notes}</p>}
                </div>
                <a href={`/admin?tab=sms&phone=${encodeURIComponent(nextUpAppointment.phone)}`} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-neutral-950/70 px-4 py-3 text-sm font-bold text-white transition hover:border-amber-400/40">
                  <MessageSquare className="h-4 w-4 text-amber-400" aria-hidden="true" /> ارسال پیامک به مشتری
                </a>
              </div>
            ) : (
              <div className="relative mt-5">
                <p className="text-3xl font-black text-white">نوبت‌های امروز تمام شده‌اند</p>
                <p className="mt-2 text-neutral-400">نوبت بعدی در فهرست پایین نمایش داده می‌شود؛ همچنین می‌توانید نوبت جدیدی ثبت کنید.</p>
                <button type="button" onClick={() => openQuickBook(todayDate)} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-neutral-950"><Plus className="h-4 w-4" aria-hidden="true" />ثبت نوبت بعدی</button>
              </div>
            )}
          </section>

          <div className="grid grid-cols-2 gap-3">
            <article className="rounded-2xl border border-white/10 bg-neutral-900/80 p-4">
              <div className="flex items-center gap-2 text-sm text-neutral-400"><Calendar className="h-4 w-4 text-amber-400" aria-hidden="true" />باقی‌مانده امروز</div>
              <div className="mt-2 font-mono text-4xl font-black text-white tabular-nums">{toPersianDigits(String(todayAppointments.length))}</div>
              <div className="mt-1 text-xs text-neutral-500">{formatPersianDate(todayDate)}</div>
            </article>
            <article className="rounded-2xl border border-white/10 bg-neutral-900/80 p-4">
              <div className="flex items-center gap-2 text-sm text-neutral-400"><Users className="h-4 w-4 text-amber-400" aria-hidden="true" />کل صف پیش‌رو</div>
              <div className="mt-2 font-mono text-4xl font-black text-white tabular-nums">{toPersianDigits(String(sortedAppointments.length))}</div>
              <div className="mt-1 text-xs text-neutral-500">فردا: {toPersianDigits(String(tomorrowAppointments.length))} نوبت</div>
            </article>
            <article className={`col-span-2 rounded-2xl border p-4 ${birthdayTodayCount ? "border-purple-400/30 bg-purple-500/10" : "border-white/10 bg-neutral-900/80"}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-neutral-300"><Gift className="h-4 w-4 text-purple-300" aria-hidden="true" />تولد مشتریان امروز</div>
                <span className="font-mono text-2xl font-black text-white tabular-nums">{toPersianDigits(String(birthdayTodayCount))}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-500">{birthdayTodayCount ? "هدیهٔ اصلاح رایگان را یادآوری کنید" : "امروز تولدی در صف نیست"}</p>
            </article>
            <div className="col-span-2 grid grid-cols-5 gap-2 sm:grid-cols-10">
              {todayHourlyMap.map((slot) => {
                const hasAppt = slot.appointments.length > 0;
                const firstAppt = slot.appointments[0];
                return hasAppt ? (
                  <div key={slot.hour} className={`min-w-0 rounded-xl border px-2 py-2 text-center ${slot.isCurrent ? "border-amber-400/50 bg-amber-400/10" : "border-white/10 bg-neutral-900/80"}`}>
                    <div className="font-mono text-sm font-black text-amber-300">{slot.slotLabel}</div>
                    <div className="mt-1 truncate text-[10px] text-neutral-300">{firstAppt.customer_name}</div>
                    {slot.appointments.length > 1 && <div className="text-[9px] text-neutral-500">+{toPersianDigits(String(slot.appointments.length - 1))}</div>}
                  </div>
                ) : (
                  <button key={slot.hour} type="button" disabled={slot.isPast} onClick={() => openQuickBook(todayDate, slot.slotLabel)} className="min-w-0 rounded-xl border border-white/10 bg-neutral-950/70 px-2 py-2 text-center transition hover:border-amber-400/50 hover:bg-amber-400/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/10 disabled:hover:bg-neutral-950/70" aria-label={`${slot.isPast ? "ساعت گذشته" : "رزرو ساعت"} ${slot.slotLabel}`}>
                    <div className="font-mono text-sm font-bold text-neutral-300">{slot.slotLabel}</div>
                    <div className={`mt-1 text-[10px] ${slot.isPast ? "text-neutral-500" : "text-emerald-300"}`}>{slot.isPast ? "گذشته" : <>آزاد <Plus className="inline h-3 w-3" aria-hidden="true" /></>}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-center gap-2 text-xs text-neutral-500"><span>برای دیدن فهرست نوبت‌ها به پایین بروید</span><span aria-hidden="true">↓</span></div>
      </section>

      <section aria-label="صف مشتریان" className="admin-desk-screen flex h-[calc(100svh-13rem)] min-h-[calc(100svh-13rem)] flex-col overflow-hidden scroll-mt-4 py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-neutral-900/80 p-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black text-white"><Users className="h-5 w-5 text-amber-400" aria-hidden="true" />صف نوبت‌ها</h2>
            <p className="mt-1 text-xs text-neutral-400">نوبت‌ها بر اساس زمان مرتب شده‌اند؛ نوبت‌های گذشته در این فهرست نمایش داده نمی‌شوند.</p>
          </div>
          <button type="button" onClick={() => openQuickBook(todayDate)} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-neutral-950"><Plus className="h-4 w-4" aria-hidden="true" />رزرو دستی</button>
        </div>

        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: "all", label: "همه", count: sortedAppointments.length },
              { id: "today", label: "امروز", count: todayAppointments.length },
              { id: "tomorrow", label: "فردا", count: tomorrowAppointments.length },
              { id: "upcoming", label: "روزهای بعد", count: sortedAppointments.filter((a) => a.appointment_date > tomorrowDate).length },
            ] as const).map((item) => (
              <button key={item.id} type="button" onClick={() => setFilter(item.id)} aria-pressed={filter === item.id} className={`rounded-lg px-3 py-2 text-xs font-bold transition ${filter === item.id ? "bg-amber-400 text-neutral-950" : "border border-white/10 bg-neutral-950/70 text-neutral-300 hover:bg-neutral-900"}`}>
                {item.label} · {toPersianDigits(String(item.count))}
              </button>
            ))}
          </div>
          <div className="relative min-w-56 flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" aria-hidden="true" />
            <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="جستجوی نام، شماره یا خدمت" aria-label="جستجوی صف" className="w-full rounded-xl border border-white/10 bg-neutral-950/80 py-2.5 pr-9 pl-3 text-sm text-white placeholder-neutral-500 outline-none focus:border-amber-400" />
          </div>
        </div>

        {groupedByDate.length === 0 ? (
          <div role="status" className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
            <p className="text-lg font-bold text-neutral-300">{searchQuery || filter !== "all" ? "نوبتی با این جست‌وجو یا فیلتر پیدا نشد." : "هنوز نوبتی ثبت نشده است."}</p>
            <button type="button" onClick={() => openQuickBook(filter === "tomorrow" ? tomorrowDate : todayDate)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-neutral-950"><Plus className="h-4 w-4" aria-hidden="true" />ثبت نوبت دستی</button>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
            {groupedByDate.map(([dateStr, dayAppointments]) => (
              <section key={dateStr} className="space-y-3">
                <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-[#080808]/95 py-2 backdrop-blur">
                  <h3 className="font-bold text-white">{dateStr === todayDate ? "امروز" : dateStr === tomorrowDate ? "فردا" : formatPersianDate(dateStr)} <span className="mr-1 text-xs font-normal text-neutral-500">{toPersianDigits(String(dayAppointments.length))} نوبت</span></h3>
                  <button type="button" onClick={() => openQuickBook(dateStr)} className="inline-flex items-center gap-1 rounded-lg border border-amber-400/25 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-400/10"><Plus className="h-3.5 w-3.5" aria-hidden="true" />افزودن نوبت</button>
                </div>
                <ol className="space-y-2">
                  {dayAppointments.map((appointment, idx) => {
                    const vip = isVipService(appointment.service);
                    const bStatus = appointment.customer_birthday ? checkBirthdayStatus(appointment.customer_birthday, appointment.appointment_date) : null;
                    const timing = getRelativeTimingBadge(appointment.appointment_date, appointment.appointment_time, todayDate, tomorrowDate, iranNow);
                    const isNextUp = nextUpAppointment?.id === appointment.id;
                    return (
                      <li key={appointment.id}>
                        <article className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 sm:p-4 ${isNextUp ? "border-amber-400/50 bg-amber-400/[0.07]" : "border-white/10 bg-neutral-900/70"}`}>
                          <div className="min-w-20 rounded-xl border border-white/10 bg-neutral-950 px-3 py-2 text-center">
                            <div className="font-mono text-xl font-black text-amber-300 tabular-nums">{appointment.appointment_time}</div>
                            <div className="mt-0.5 text-[10px] text-neutral-500">نوبت {toPersianDigits(String(idx + 1))}</div>
                          </div>
                          <div className="min-w-40 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-lg font-black text-white">{appointment.customer_name}</h4>
                              {isNextUp && <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-black text-neutral-950">بعدی</span>}
                              {appointment.customer_total_visits ? <span className="text-xs text-neutral-500">{toPersianDigits(String(appointment.customer_total_visits))} مراجعه</span> : null}
                              {timing.tone === "live" && <span className="rounded-md bg-emerald-400/10 px-2 py-0.5 text-xs font-bold text-emerald-300">در نوبت</span>}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-300">
                              <span className={vip ? "text-amber-300" : "text-neutral-300"}><Scissors className="ml-1 inline h-3.5 w-3.5" aria-hidden="true" />{getServiceName(appointment.service)}</span>
                              <a href={`tel:${appointment.phone}`} dir="ltr" className="font-mono text-neutral-400 hover:text-white">{appointment.phone}</a>
                              {appointment.loyalty_free && <span className="text-amber-200"><Gift className="ml-1 inline h-3.5 w-3.5" aria-hidden="true" />نوبت رایگان</span>}
                              {bStatus?.isBirthdayToday && <span className="text-purple-300">🎂 تولد امروز</span>}
                              {appointment.reminder_sent_at && <span className="text-emerald-300">یادآوری ارسال شد</span>}
                            </div>
                            {appointment.customer_notes && <p className="mt-1 truncate text-xs text-amber-100/80">یادداشت: {appointment.customer_notes}</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            <a aria-label={`پیامک به ${appointment.customer_name}`} href={`/admin?tab=sms&phone=${encodeURIComponent(appointment.phone)}`} className="rounded-lg border border-white/10 p-2 text-neutral-300 transition hover:border-amber-400/40 hover:text-amber-300"><MessageSquare className="h-4 w-4" aria-hidden="true" /></a>
                            {confirmCancelId === appointment.id ? (
                              <>
                                <form action={cancelAppointment}><input type="hidden" name="id" value={appointment.id} /><button type="submit" className="rounded-lg bg-red-500 px-3 py-2 text-xs font-bold text-white">تأیید لغو</button></form>
                                <button type="button" onClick={() => setConfirmCancelId(null)} aria-label="انصراف از لغو" className="rounded-lg border border-white/10 p-2 text-neutral-300"><X className="h-4 w-4" aria-hidden="true" /></button>
                              </>
                            ) : (
                              <button type="button" onClick={() => setConfirmCancelId(appointment.id)} className="rounded-lg border border-red-500/20 px-3 py-2 text-xs font-bold text-red-300 transition hover:bg-red-500/10">لغو</button>
                            )}
                          </div>
                        </article>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        )}
      </section>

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
