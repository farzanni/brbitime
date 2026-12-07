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
import BrandLogo from "@/app/BrandLogo";
import AdminQuickBookModal, { type QuickBookCustomer } from "./AdminQuickBookModal";
import {
  Bell,
  Calendar,
  Camera,
  CheckCircle,
  Clock,
  Crown,
  FileText,
  Gift,
  LayoutGrid,
  LayoutList,
  Maximize2,
  MessageSquare,
  Minimize2,
  Monitor,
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
  shopName?: string;
  shopTagline?: string;
  shopInstagram?: string;
  shopPhone?: string;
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

function getIranSeconds(): string {
  try {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: "Asia/Tehran",
      second: "2-digit",
    }).formatToParts(new Date());
    const sec = parts.find((p) => p.type === "second")?.value ?? "00";
    return toPersianDigits(sec.padStart(2, "0"));
  } catch {
    return toPersianDigits(String(new Date().getSeconds()).padStart(2, "0"));
  }
}

function getPublicFirstName(fullName: string): string {
  const cleaned = fullName.trim();
  if (!cleaned) return "مهمان ویژه";
  const parts = cleaned.split(/\s+/);
  return parts[0] || cleaned;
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
  shopName = "مو کات",
  shopTagline = "خانه پیرایش تخصصی",
  shopInstagram,
  shopPhone,
}: AdminDeskPanelProps) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();

  const [showcaseMode, setShowcaseMode] = useState(false);
  const [quickBookOpen, setQuickBookOpen] = useState(false);
  const [quickBookDate, setQuickBookDate] = useState<string>(todayDate);
  const [quickBookTime, setQuickBookTime] = useState<string>("");
  const [filter, setFilter] = useState<DateFilter>("all");
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [iranNow, setIranNow] = useState<IranTimeInfo>(() => getIranDateTime());
  const [liveSeconds, setLiveSeconds] = useState<string>(() => getIranSeconds());

  const tomorrowDate = useMemo(() => addDaysToYmd(todayDate, 1), [todayDate]);

  // Live clock + auto-refresh every 45s so online bookings appear automatically on the desk laptop
  useEffect(() => {
    const secondTimer = window.setInterval(() => {
      setLiveSeconds(getIranSeconds());
    }, 1_000);

    const clockTimer = window.setInterval(() => {
      setIranNow(getIranDateTime());
    }, 10_000);

    const syncTimer = window.setInterval(() => {
      startRefresh(() => {
        router.refresh();
      });
    }, 45_000);

    return () => {
      window.clearInterval(secondTimer);
      window.clearInterval(clockTimer);
      window.clearInterval(syncTimer);
    };
  }, [router]);

  // Esc key exits Desk Showcase Mode cleanly
  useEffect(() => {
    if (!showcaseMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowcaseMode(false);
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showcaseMode]);

  const enterShowcaseMode = (withFullscreen = false) => {
    setShowcaseMode(true);
    if (withFullscreen && typeof document !== "undefined" && !document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  const exitShowcaseMode = () => {
    setShowcaseMode(false);
    if (typeof document !== "undefined" && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  };

  const handleManualRefresh = () => {
    setIranNow(getIranDateTime());
    setLiveSeconds(getIranSeconds());
    startRefresh(() => {
      router.refresh();
    });
  };

  const openQuickBook = (targetDate: string, targetTime = "") => {
    setQuickBookDate(targetDate);
    setQuickBookTime(targetTime);
    setQuickBookOpen(true);
  };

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

  const todayAppointments = useMemo(
    () => sortedAppointments.filter((a) => a.appointment_date === todayDate),
    [sortedAppointments, todayDate]
  );

  const tomorrowAppointments = useMemo(
    () => sortedAppointments.filter((a) => a.appointment_date === tomorrowDate),
    [sortedAppointments, tomorrowDate]
  );

  const birthdayWeekCount = useMemo(
    () =>
      sortedAppointments.filter((a) => {
        if (!a.customer_birthday) return false;
        return Boolean(
          checkBirthdayStatus(a.customer_birthday, a.appointment_date)?.isBirthdayWeek
        );
      }).length,
    [sortedAppointments]
  );

  const nextUpAppointment = useMemo(() => {
    const nowMinutes = iranNow.hour * 60 + iranNow.minute;
    const todayNext = todayAppointments.find(
      (a) => parseAppointmentMinutes(a.appointment_time) >= nowMinutes - 30
    );
    return todayNext ?? todayAppointments[0] ?? sortedAppointments[0] ?? null;
  }, [sortedAppointments, todayAppointments, iranNow]);

  const upcomingTodayForShowcase = useMemo(() => {
    const nowMinutes = iranNow.hour * 60 + iranNow.minute;
    return todayAppointments
      .filter((a) => parseAppointmentMinutes(a.appointment_time) >= nowMinutes - 30)
      .slice(0, 5);
  }, [todayAppointments, iranNow]);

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

  const openSlotsTodayCount = useMemo(
    () =>
      todayHourlyMap.filter((s) => s.appointments.length === 0 && !s.isPast).length,
    [todayHourlyMap]
  );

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
  const cleanInstagram = shopInstagram ? shopInstagram.replace(/^@+/, "").trim() : "";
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
      {/* ===================================================================== */}
      {/* FULL-VIEWPORT DESK ART-PIECE SHOWCASE MODE (CUSTOMER-FACING LAPTOP)  */}
      {/* Privacy-smart: hides customer phones & private barber notes          */}
      {/* ===================================================================== */}
      {showcaseMode && (
        <div
          dir="rtl"
          role="dialog"
          aria-label="نمای ویترین میز آرایشگر"
          className="marble-stage fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto p-5 sm:p-8 lg:p-12 text-white"
        >
          {/* Ambient drifting gallery sheen */}
          <div
            aria-hidden="true"
            className="marble-ambient-drift pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_10%,rgba(255,255,255,0.12),transparent_70%),radial-gradient(ellipse_40%_40%_at_20%_85%,rgba(255,255,255,0.06),transparent_65%)]"
          />

          {/* Top Showcase Bar */}
          <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="marble-slab flex h-12 w-12 items-center justify-center rounded-2xl p-1.5">
                <BrandLogo size="sm" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-lg sm:text-xl font-black tracking-tight text-white">
                    {shopName}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-0.5 text-[11px] font-bold text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    پذیرش زنده
                  </span>
                </div>
                <p className="text-xs text-zinc-400">{shopTagline}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => openQuickBook(todayDate)}
                className="carrara-btn inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-black transition active:scale-95"
              >
                <Plus className="h-4 w-4" />
                <span>رزرو سریع</span>
              </button>
              <button
                type="button"
                onClick={exitShowcaseMode}
                className="marble-slab inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-zinc-200 hover:border-white/40 hover:text-white transition"
              >
                <Minimize2 className="h-4 w-4" />
                <span>بازگشت به میز کار</span>
              </button>
            </div>
          </div>

          {/* Center Architectural Art Piece Composition */}
          <div className="relative z-10 mx-auto my-auto grid w-full max-w-7xl grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 py-8 items-stretch">
            {/* Left/Right Monumental Marble Clock & Crest */}
            <div className="marble-slab relative lg:col-span-7 flex flex-col justify-between overflow-hidden rounded-[36px] p-7 sm:p-10 lg:p-12">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-vein" />

              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-4 py-1.5 text-xs font-bold text-zinc-200">
                  <Sparkles className="h-3.5 w-3.5 text-white" />
                  <span>خوش آمدید به {shopName}</span>
                </span>
                <span className="text-xs font-semibold text-zinc-400">
                  {formatPersianDate(todayDate)}
                </span>
              </div>

              <div className="my-8 sm:my-10 space-y-3">
                <div className="flex items-baseline gap-3 font-mono tabular-nums">
                  <span className="text-6xl sm:text-8xl xl:text-[108px] font-black leading-none tracking-tight text-white drop-shadow-[0_12px_40px_rgba(255,255,255,0.16)]">
                    {liveClock}
                  </span>
                  <span className="text-2xl sm:text-4xl font-bold text-zinc-500">
                    :{liveSeconds}
                  </span>
                </div>
                <div className="h-px w-full hairline-vein opacity-70" />
                <p className="pt-2 text-sm sm:text-base text-zinc-300 leading-relaxed">
                  {openSlotsTodayCount > 0
                    ? `امروز ${toPersianDigits(String(openSlotsTodayCount))} نوبت آزاد برای رزرو آنلاین باقی مانده است.`
                    : "تمامی نوبت‌های امروز تکمیل شده‌اند — رزرو برای فردا و روزهای آینده باز است."}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
                <div className="flex items-center gap-4">
                  <span>
                    نوبت‌های امروز:{" "}
                    <strong className="font-mono text-white">
                      {toPersianDigits(String(todayAppointments.length))}
                    </strong>
                  </span>
                  <span className="text-white/20">•</span>
                  <span>
                    آزاد امروز:{" "}
                    <strong className="font-mono text-white">
                      {toPersianDigits(String(openSlotsTodayCount))}
                    </strong>
                  </span>
                </div>
                {cleanInstagram && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-zinc-300" dir="ltr">
                    <Camera className="h-3.5 w-3.5 text-white" />@{cleanInstagram}
                  </span>
                )}
              </div>
            </div>

            {/* Sculptural Carrara White Marble Guest Spotlight Monolith */}
            <div className="carrara-surface relative lg:col-span-5 flex flex-col justify-between overflow-hidden rounded-[36px] p-7 sm:p-10 text-black">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-black px-4 py-1.5 text-xs font-black text-white">
                  <Scissors className="h-3.5 w-3.5" />
                  <span>
                    {nextUpAppointment?.appointment_date === todayDate
                      ? "مهمان روی صندلی / بعدی"
                      : "نوبت پیش‌رو"}
                  </span>
                </span>
                {nextUpTiming && (
                  <span className="rounded-full border border-black/15 bg-black/[0.06] px-3 py-1 text-xs font-black text-black">
                    {nextUpTiming.label}
                  </span>
                )}
              </div>

              {nextUpAppointment ? (
                <div className="my-8 space-y-4">
                  <div className="font-mono text-5xl sm:text-6xl font-black tracking-tight text-black tabular-nums">
                    {nextUpAppointment.appointment_time}
                  </div>
                  <div className="h-px w-20 bg-black/20" />
                  <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-black leading-tight">
                    {getPublicFirstName(nextUpAppointment.customer_name)} عزیز
                  </h2>
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-black/15 bg-black/[0.06] px-4 py-2 text-sm font-bold text-black">
                    {isVipService(nextUpAppointment.service) ? (
                      <Crown className="h-4 w-4 text-black" />
                    ) : (
                      <Scissors className="h-4 w-4 text-black" />
                    )}
                    <span>{getServiceName(nextUpAppointment.service)}</span>
                  </div>
                </div>
              ) : (
                <div className="my-10 space-y-3">
                  <h2 className="text-3xl sm:text-4xl font-black text-black">
                    صندلی آماده پذیرایی
                  </h2>
                  <p className="text-sm font-medium text-zinc-700 leading-relaxed">
                    در حال حاضر صندلی آزاد است. می‌توانید حضوری یا آنلاین نوبت خود را ثبت نمایید.
                  </p>
                </div>
              )}

              <div className="border-t border-black/12 pt-4 flex items-center justify-between text-xs font-bold text-zinc-700">
                <span>رزرو آنلاین بدون معطلی</span>
                {shopPhone && (
                  <span className="font-mono text-black" dir="ltr">
                    {shopPhone}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Minimalist Stone Queue Ticker */}
          <div className="relative z-10 mx-auto w-full max-w-7xl">
            <div className="marble-slab rounded-[28px] p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-black text-white">صف نوبت‌های امروز</span>
                <span className="text-zinc-400">
                  به‌روزرسانی خودکار زنده
                </span>
              </div>
              {upcomingTodayForShowcase.length === 0 ? (
                <div className="py-3 text-center text-xs text-zinc-400">
                  صف امروز خلوت است — زمان‌های آزاد برای پذیرش در دسترس هستند.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {upcomingTodayForShowcase.map((appt, idx) => (
                    <div
                      key={appt.id}
                      className={`rounded-2xl border p-3.5 transition ${
                        idx === 0
                          ? "carrara-surface text-black"
                          : "border-white/12 bg-white/[0.04] text-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-lg font-black tabular-nums">
                          {appt.appointment_time}
                        </span>
                        {idx === 0 && (
                          <span className="rounded-full bg-black px-2 py-0.5 text-[10px] font-black text-white">
                            بعدی
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 truncate text-sm font-black">
                        {getPublicFirstName(appt.customer_name)}
                      </div>
                      <div
                        className={`mt-0.5 truncate text-[11px] ${
                          idx === 0 ? "text-zinc-700 font-semibold" : "text-zinc-400"
                        }`}
                      >
                        {getServiceName(appt.service)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* DEFAULT DESK ART-PIECE STAGE + WORK COMMAND BAR                       */}
      {/* ===================================================================== */}
      <section
        aria-label="ویترین زنده میز کار"
        className="marble-stage relative overflow-hidden rounded-[34px] border border-white/16 p-5 sm:p-7 lg:p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_28px_80px_rgba(0,0,0,0.75)]"
      >
        <div
          aria-hidden="true"
          className="marble-ambient-drift pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_75%_0%,rgba(255,255,255,0.12),transparent_65%)]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-vein" />

        {/* Top Command Ribbon */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-white/12">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-black/75 px-4 py-2.5 backdrop-blur-xl">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
              <Clock className="h-4.5 w-4.5 text-white" />
              <span className="font-mono text-2xl font-black tracking-tight text-white tabular-nums">
                {liveClock}
              </span>
              <span className="font-mono text-xs text-zinc-400 tabular-nums">:{liveSeconds}</span>
              <span className="hidden sm:inline text-white/20">|</span>
              <span className="hidden sm:inline text-xs font-semibold text-zinc-300">
                {formatPersianDate(todayDate)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              title="بروزرسانی لیست نوبت‌ها"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/14 bg-black/70 px-3.5 py-3 text-xs font-bold text-zinc-200 hover:border-white/35 hover:text-white transition"
            >
              <RefreshCw className={`h-4 w-4 text-white ${isRefreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">{isRefreshing ? "همگام‌سازی..." : "بروزرسانی"}</span>
            </button>

            <form action={triggerManualReminders}>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/14 bg-black/70 px-3.5 py-3 text-xs font-bold text-zinc-200 hover:border-white/35 hover:text-white transition"
              >
                <Bell className="h-4 w-4 text-white" />
                <span className="hidden md:inline">یادآوری ۳۰ دقیقه قبل</span>
              </button>
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => enterShowcaseMode(true)}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-white/[0.08] px-4 py-3 text-xs sm:text-sm font-black text-white backdrop-blur-xl hover:bg-white hover:text-black active:scale-95 transition"
              title="حالت تمام‌صفحه ویترین سنگ مرمر برای قرار دادن لپ‌تاپ روبه‌روی مشتریان"
            >
              <Monitor className="h-4 w-4" />
              <span>نمای ویترین میز</span>
              <Maximize2 className="h-3.5 w-3.5 opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => openQuickBook(todayDate)}
              className="carrara-btn inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs sm:text-sm font-black active:scale-[0.98] transition"
            >
              <Plus className="h-4.5 w-4.5 stroke-[2.75]" />
              <span>ثبت رزرو تلفنی / حضوری</span>
            </button>
          </div>
        </div>

        {/* Sculptural Dual-Stone Centerpiece (Next Guest Monolith + Salon Stage) */}
        <div className="relative z-10 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Carrara White Marble Spotlight Monolith */}
          {nextUpAppointment ? (
            <div className="carrara-surface lg:col-span-8 relative overflow-hidden rounded-[28px] p-6 sm:p-7 text-black">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black px-3.5 py-1.5 text-xs font-black text-white">
                    <Sparkles className="h-3.5 w-3.5" />
                    {nextUpAppointment.appointment_date === todayDate
                      ? "نفر بعدی روی میز کار"
                      : "نوبت پیش‌رو"}
                  </span>
                  {nextUpTiming && (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-black ${
                        nextUpTiming.tone === "live"
                          ? "bg-emerald-600 text-white"
                          : "border border-black/15 bg-black/[0.06] text-black"
                      }`}
                    >
                      {nextUpTiming.label}
                    </span>
                  )}
                </div>

                <span className="rounded-xl border border-black/12 bg-black/[0.05] px-3 py-1 font-mono text-xs font-bold text-black">
                  {formatPersianDate(nextUpAppointment.appointment_date)}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                  <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl bg-black px-6 py-4 text-center text-white shadow-xl">
                    <span className="text-[10px] font-semibold text-zinc-400">ساعت نوبت</span>
                    <span className="mt-0.5 font-mono text-4xl sm:text-5xl font-black tracking-tight tabular-nums">
                      {nextUpAppointment.appointment_time}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-black">
                        {nextUpAppointment.customer_name}
                      </h2>
                      {typeof nextUpAppointment.customer_total_visits === "number" &&
                        nextUpAppointment.customer_total_visits > 0 && (
                          <span className="rounded-xl border border-black/15 bg-black/[0.06] px-2.5 py-1 text-xs font-black text-black">
                            مراجعه {toPersianDigits(String(nextUpAppointment.customer_total_visits))}
                          </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-sm">
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3 py-1.5 text-xs font-bold text-white">
                        {isVipService(nextUpAppointment.service) ? (
                          <Crown className="h-3.5 w-3.5" />
                        ) : (
                          <Scissors className="h-3.5 w-3.5" />
                        )}
                        {getServiceName(nextUpAppointment.service)}
                      </span>

                      <a
                        href={`tel:${nextUpAppointment.phone}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-black/15 bg-black/[0.06] px-3 py-1.5 font-mono text-xs font-bold text-black hover:bg-black hover:text-white transition"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {nextUpAppointment.phone}
                      </a>
                    </div>

                    {nextUpAppointment.customer_notes && (
                      <div className="inline-flex items-start gap-2 rounded-xl border border-black/12 bg-black/[0.05] px-3.5 py-2 text-xs font-semibold text-zinc-800">
                        <FileText className="h-3.5 w-3.5 shrink-0 mt-0.5 text-black" />
                        <span>یادداشت: {nextUpAppointment.customer_notes}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                  <a
                    href={`/admin?tab=sms&phone=${nextUpAppointment.phone}`}
                    className="inline-flex items-center gap-2 rounded-2xl bg-black px-4 py-3 text-xs font-black text-white hover:bg-zinc-800 transition"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>ارسال پیامک</span>
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="carrara-surface lg:col-span-8 flex flex-col sm:flex-row items-center justify-between gap-6 rounded-[28px] p-7 text-black">
              <div className="space-y-2 text-center sm:text-right">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black px-3.5 py-1 text-xs font-black text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>وضعیت سالن</span>
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-black">
                  صندلی آماده پذیرایی است
                </h2>
                <p className="text-xs sm:text-sm font-medium text-zinc-700">
                  در حال حاضر نوبت پیش‌رویی در صف نیست. می‌توانید رزرو تلفنی یا حضوری ثبت کنید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openQuickBook(todayDate)}
                className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-black px-6 py-3.5 text-xs sm:text-sm font-black text-white hover:bg-zinc-800 transition"
              >
                <Plus className="h-4 w-4" />
                <span>ثبت اولین نوبت</span>
              </button>
            </div>
          )}

          {/* Nero Marquina Brand Crest & Quick Stats Plinth */}
          <div className="marble-slab lg:col-span-4 flex flex-col justify-between rounded-[28px] p-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-zinc-400">نمای کلی امروز</span>
                <h3 className="text-lg font-black text-white">{shopName}</h3>
              </div>
              <BrandLogo size="sm" />
            </div>

            <div className="my-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-black/60 p-3.5">
                <span className="block text-[11px] text-zinc-400">نوبت‌های امروز</span>
                <span className="mt-1 block font-mono text-3xl font-black text-white tabular-nums">
                  {toPersianDigits(String(todayAppointments.length))}
                </span>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/60 p-3.5">
                <span className="block text-[11px] text-zinc-400">ساعت آزاد امروز</span>
                <span className="mt-1 block font-mono text-3xl font-black text-white tabular-nums">
                  {toPersianDigits(String(openSlotsTodayCount))}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-3.5 text-xs text-zinc-400">
              <span>کل صف پیش‌رو: {toPersianDigits(String(sortedAppointments.length))}</span>
              <span>فردا: {toPersianDigits(String(tomorrowAppointments.length))}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Monochrome Marble KPI Quartet */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="marble-slab rounded-[24px] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span>نوبت‌های امروز</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 font-mono text-4xl font-black text-white tabular-nums">
            {toPersianDigits(String(todayAppointments.length))}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400">
            {todayAppointments.length === 0 ? "امروز نوبتی ثبت نشده" : "نوبت ثبت‌شده برای امروز"}
          </div>
        </div>

        <div className="marble-slab rounded-[24px] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span>مشتری بعدی</span>
            <div className="carrara-surface flex h-8 w-8 items-center justify-center rounded-xl text-black">
              <User className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 truncate text-2xl sm:text-3xl font-black text-white">
            {nextUpAppointment ? nextUpAppointment.customer_name : "آزاد"}
          </div>
          <div className="mt-1.5 font-mono text-xs font-semibold text-zinc-300">
            {nextUpAppointment
              ? `ساعت ${nextUpAppointment.appointment_time} • ${
                  nextUpAppointment.appointment_date === todayDate
                    ? "امروز"
                    : formatPersianDate(nextUpAppointment.appointment_date)
                }`
              : "نوبت پیش‌رویی وجود ندارد"}
          </div>
        </div>

        <div className="marble-slab rounded-[24px] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span>کل صف پیش‌رو</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 font-mono text-4xl font-black text-white tabular-nums">
            {toPersianDigits(String(sortedAppointments.length))}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400">
            فردا: {toPersianDigits(String(tomorrowAppointments.length))} نوبت
          </div>
        </div>

        <div className="marble-slab rounded-[24px] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span>تولدهای هفته</span>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                birthdayWeekCount > 0
                  ? "carrara-surface text-black"
                  : "border border-white/10 bg-white/[0.04] text-zinc-500"
              }`}
            >
              <Gift className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 font-mono text-4xl font-black text-white tabular-nums">
            {toPersianDigits(String(birthdayWeekCount))}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400">
            {birthdayWeekCount > 0 ? "مشمول ۵۰٪ تخفیف تولد" : "مشتری تولدی در صف نیست"}
          </div>
        </div>
      </div>

      {/* Today's Interactive Hourly Marble Timeline */}
      <section
        aria-label="خط زمانی ساعت‌های امروز"
        className="marble-slab rounded-[28px] p-4 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-black text-white">
              نمای ساعتی امروز ({formatPersianDate(todayDate)})
            </span>
            <span className="text-[11px] text-zinc-400">
              • روی هر ساعت آزاد کلیک کنید تا سریع رزرو شود
            </span>
          </div>
          <span className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-bold text-white">
            {toPersianDigits(String(todayAppointments.length))} ساعت پر از{" "}
            {toPersianDigits(String(WORK_HOURS.length))}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5">
          {todayHourlyMap.map((slot) => {
            const hasAppt = slot.appointments.length > 0;
            const firstAppt = slot.appointments[0];

            if (hasAppt) {
              return (
                <div
                  key={slot.hour}
                  className={`relative flex flex-col justify-between rounded-2xl border p-3 transition ${
                    slot.isCurrent
                      ? "carrara-surface text-black"
                      : "border-white/25 bg-white/[0.1] text-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-black">{slot.slotLabel}</span>
                    {slot.isCurrent && (
                      <span className="rounded bg-black px-1.5 py-0.5 text-[9px] font-black text-white">
                        الان
                      </span>
                    )}
                  </div>
                  <div className="mt-2 truncate text-xs font-black">
                    {firstAppt.customer_name}
                  </div>
                  <div
                    className={`mt-0.5 truncate text-[10px] ${
                      slot.isCurrent ? "text-zinc-700 font-semibold" : "text-zinc-300"
                    }`}
                  >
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
                    ? "border-emerald-400/55 bg-emerald-500/12 hover:bg-emerald-500/20"
                    : slot.isPast
                    ? "border-white/[0.05] bg-black/45 opacity-50 hover:opacity-100 hover:border-white/20"
                    : "border-white/10 bg-black/60 hover:border-white/45 hover:bg-white/[0.08]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-zinc-300 group-hover:text-white">
                    {slot.slotLabel}
                  </span>
                  <Plus className="h-3.5 w-3.5 text-zinc-500 group-hover:text-white transition" />
                </div>
                <div className="mt-2 text-[11px] font-semibold text-emerald-400">
                  {slot.isPast ? "گذشته (آزاد)" : "آزاد • رزرو"}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter, Search & Layout Mode Bar */}
      <div className="marble-slab flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl p-3">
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
                    ? "carrara-btn font-black"
                    : "border border-white/10 bg-black/60 text-zinc-300 hover:border-white/30 hover:text-white"
                }`}
              >
                {item.label} ({toPersianDigits(String(item.count))})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-72">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نام، شماره یا خدمت..."
              className="w-full rounded-xl border border-white/12 bg-black/75 py-2.5 pr-10 pl-3 text-xs sm:text-sm text-white placeholder-zinc-500 outline-none focus:border-white"
            />
          </div>

          <div
            role="group"
            aria-label="حالت نمایش لیست"
            className="flex items-center rounded-xl border border-white/12 bg-black/75 p-1"
          >
            <button
              type="button"
              onClick={() => setLayoutMode("list")}
              title="لیست جعبه‌های بزرگ (ترتیب زمانی)"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                layoutMode === "list"
                  ? "bg-white text-black"
                  : "text-zinc-400 hover:text-white"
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
                  ? "bg-white text-black"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">شبکه‌ای</span>
            </button>
          </div>
        </div>
      </div>

      {/* Incoming Reservations — Chronological Marble Slabs */}
      {groupedByDate.length === 0 ? (
        <div className="marble-slab rounded-[32px] p-14 text-center space-y-4">
          <p className="text-base font-medium text-zinc-400">
            {searchQuery || filter !== "all"
              ? "نوبتی با این فیلتر یافت نشد."
              : "در حال حاضر نوبت فعالی ثبت نشده است."}
          </p>
          <button
            type="button"
            onClick={() => openQuickBook(filter === "tomorrow" ? tomorrowDate : todayDate)}
            className="carrara-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-black transition"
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
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3.5">
                  <div className="flex items-center gap-3">
                    {isToday && (
                      <span className="carrara-surface rounded-xl px-3 py-1 text-xs font-black text-black">
                        امروز
                      </span>
                    )}
                    {isTomorrow && (
                      <span className="rounded-xl border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold text-white">
                        فردا
                      </span>
                    )}
                    <h3 className="text-lg sm:text-xl font-black text-white">
                      {formatPersianDate(dateStr)}
                    </h3>
                    <span className="rounded-xl border border-white/12 bg-black/60 px-3 py-1 font-mono text-xs font-semibold text-zinc-300">
                      {toPersianDigits(String(dayAppointments.length))} نوبت به ترتیب ساعت
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openQuickBook(dateStr)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.06] px-3.5 py-2 text-xs font-bold text-white hover:bg-white hover:text-black transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    افزودن نوبت به این روز
                  </button>
                </div>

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
                        className={`marble-slab marble-slab-hover group relative overflow-hidden rounded-[28px] ${
                          isNextUp ? "border-white/40" : ""
                        } ${layoutMode === "list" ? "p-5 sm:p-6 lg:p-7" : "p-5 sm:p-6"}`}
                      >
                        <div
                          className={`absolute right-0 top-5 bottom-5 w-1.5 rounded-l-full ${
                            timing.tone === "live"
                              ? "bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.8)]"
                              : isNextUp || timing.tone === "soon"
                              ? "bg-white shadow-[0_0_16px_rgba(255,255,255,0.75)]"
                              : timing.tone === "past"
                              ? "bg-zinc-700"
                              : "bg-white/35"
                          }`}
                        />

                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pr-2">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-5 flex-1 min-w-0">
                            {/* Time Monolith Box */}
                            <div
                              className={`flex shrink-0 flex-col items-center justify-center rounded-2xl border px-5 py-3.5 text-center ${
                                layoutMode === "list" ? "sm:min-w-[128px]" : "min-w-[96px]"
                              } ${
                                isNextUp
                                  ? "carrara-surface text-black"
                                  : "border-white/12 bg-black/75 text-white"
                              }`}
                            >
                              <span
                                className={`text-[10px] font-semibold ${
                                  isNextUp ? "text-zinc-600" : "text-zinc-500"
                                }`}
                              >
                                نوبت {toPersianDigits(String(idx + 1))}
                              </span>
                              <span
                                className={`mt-0.5 font-mono font-black tracking-tight tabular-nums ${
                                  layoutMode === "list" ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl"
                                } ${
                                  isNextUp
                                    ? "text-black"
                                    : timing.tone === "past"
                                    ? "text-zinc-500"
                                    : "text-white"
                                }`}
                              >
                                {appointment.appointment_time}
                              </span>
                              <span
                                className={`mt-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  timing.tone === "live"
                                    ? "bg-emerald-500 text-black"
                                    : isNextUp
                                    ? "bg-black text-white"
                                    : timing.tone === "past"
                                    ? "bg-zinc-800 text-zinc-400"
                                    : "bg-white/10 text-zinc-200"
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
                                  <span className="carrara-surface rounded-lg px-2.5 py-0.5 text-[11px] font-black text-black">
                                    نفر بعدی
                                  </span>
                                )}

                                {typeof appointment.customer_total_visits === "number" &&
                                  appointment.customer_total_visits > 0 && (
                                    <span className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-xs font-bold text-zinc-200">
                                      {toPersianDigits(String(appointment.customer_total_visits))} مراجعه
                                    </span>
                                  )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-bold ${
                                    vip
                                      ? "carrara-surface text-black"
                                      : "border-white/12 bg-black/65 text-zinc-100"
                                  }`}
                                >
                                  {vip ? (
                                    <Crown className="h-4 w-4 text-black" />
                                  ) : (
                                    <Scissors className="h-4 w-4 text-white" />
                                  )}
                                  {service}
                                </span>

                                <a
                                  href={`tel:${appointment.phone}`}
                                  dir="ltr"
                                  className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-black/65 px-3 py-1.5 font-mono text-xs sm:text-sm font-semibold text-zinc-200 hover:border-white/40 hover:text-white transition"
                                >
                                  <Phone className="h-3.5 w-3.5 text-zinc-400" />
                                  {appointment.phone}
                                </a>
                              </div>

                              {(appointment.customer_notes ||
                                bStatus ||
                                appointment.reminder_sent_at !== undefined) && (
                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                  {appointment.customer_notes && (
                                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs text-zinc-100">
                                      <FileText className="h-3.5 w-3.5 text-white shrink-0" />
                                      <span>{appointment.customer_notes}</span>
                                    </div>
                                  )}

                                  {bStatus?.isBirthdayWeek ? (
                                    <div className="carrara-surface inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black text-black">
                                      <Sparkles className="h-3.5 w-3.5 text-black" />
                                      <span>
                                        هفته تولد ({bStatus.formattedDate}) — ۵۰٪ تخفیف
                                      </span>
                                    </div>
                                  ) : bStatus ? (
                                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs text-zinc-300">
                                      <Gift className="h-3.5 w-3.5 text-white" />
                                      <span>تولد: {toPersianDigits(bStatus.formattedDate)}</span>
                                    </div>
                                  ) : null}

                                  {appointment.reminder_sent_at ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                                      <CheckCircle className="h-3 w-3 text-emerald-400" />
                                      پیامک یادآوری ارسال شد
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/60 px-2.5 py-1 text-[11px] text-zinc-400">
                                      <Bell className="h-3 w-3 text-zinc-300" />
                                      یادآوری ۳۰ دقیقه قبل
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Row Actions */}
                          <div className="flex md:flex-col items-center md:items-end justify-end gap-2 shrink-0 border-t md:border-t-0 border-white/10 pt-3 md:pt-0">
                            <a
                              href={`/admin?tab=sms&phone=${appointment.phone}`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-white/14 bg-black/75 px-3.5 py-2 text-xs font-bold text-zinc-200 hover:border-white/40 hover:text-white transition"
                            >
                              <MessageSquare className="h-3.5 w-3.5 text-white" />
                              پیامک
                            </a>

                            {isConfirmingCancel ? (
                              <div className="flex items-center gap-1.5">
                                <form action={cancelAppointment}>
                                  <input type="hidden" name="id" value={appointment.id} />
                                  <button
                                    type="submit"
                                    className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500 transition"
                                  >
                                    تایید لغو
                                  </button>
                                </form>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(null)}
                                  aria-label="انصراف از لغو"
                                  className="rounded-xl border border-white/15 bg-white/10 p-2 text-zinc-300 hover:text-white transition"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(appointment.id)}
                                className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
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
