"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { bookAppointment, getCustomerLoyalty } from "./actions";
import {
  SERVICES,
  cleanIranPhone,
  normalizeDigits,
  getSlotsForService,
  getIranDateTime,
  formatPersianDate,
  toPersianDigits,
  getRollingDays,
  type RollingDayInfo,
  type BookedAppointmentInfo,
  type UnavailableSlotInfo,
  type SlotOption,
  type IranTimeInfo,
  isHaircutService,
} from "@/lib/booking";
import {
  getSavedCustomerProfile,
  getCustomerProfileServerSnapshot,
  subscribeCustomerProfile,
  saveCustomerProfile,
  type CustomerProfile,
} from "@/lib/customerCache";
import {
  Calendar,
  Scissors,
  Clock,
  User,
  Gift,
  CheckCircle2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  ArrowRight,
  Ban,
  Info,
  Check,
  Edit2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { checkBirthdayStatus } from "@/lib/birthday";
import CustomerOnboardingModal from "./CustomerOnboardingModal";
import BirthdayPicker from "./BirthdayPicker";
import { trackClientEvent } from "@/lib/analytics-client";
import type { LoyaltyStatus } from "@/lib/loyalty";

type Step = 1 | 2 | 3 | 4;

interface AvailabilityEntry {
  status: "ready" | "error";
  appointments: BookedAppointmentInfo[];
  unavailable: UnavailableSlotInfo[];
  isAllDayUnavailable: boolean;
  allDayNote: string | null;
}

function getCurrentMinuteKey(): string {
  const info = getIranDateTime();
  return `${info.date}_${info.hour}_${info.minute}`;
}

function parseMinuteKey(key: string | null, fallbackDate: string): IranTimeInfo {
  if (!key) {
    return { date: fallbackDate, hour: -1, minute: 0 };
  }
  const [date, hourStr, minuteStr] = key.split("_");
  return {
    date: date || fallbackDate,
    hour: Number(hourStr ?? -1),
    minute: Number(minuteStr ?? 0),
  };
}

function subscribeMinuteTick(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  let lastKey = getCurrentMinuteKey();
  const id = window.setInterval(() => {
    const nextKey = getCurrentMinuteKey();
    if (nextKey !== lastKey) {
      lastKey = nextKey;
      onChange();
    }
  }, 15_000);
  return () => window.clearInterval(id);
}

function subscribeUrlSearch(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

function getUrlServiceSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  const candidate = new URLSearchParams(window.location.search).get("service");
  if (!candidate) return null;
  return SERVICES.some((s) => s.id === candidate) ? candidate : null;
}

function isNextRedirectError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const digest = (error as { digest?: unknown }).digest;
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT");
}

function SlotGroup({
  title,
  slots,
  activeSelectedTime,
  disabledAll,
  onSelect,
}: {
  title: string;
  slots: SlotOption[];
  activeSelectedTime: string;
  disabledAll: boolean;
  onSelect: (time: string) => void;
}) {
  if (slots.length === 0) return null;
  const freeCount = slots.filter((s) => !s.isBooked && !s.isPassed && !s.isUnavailable).length;

  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-2 text-xs font-bold text-neutral-300">
        <span>{title}</span>
        <span className="font-mono text-[11px] font-medium text-neutral-400">
          {freeCount > 0 ? `${toPersianDigits(String(freeCount))} نوبت خالی` : "تکمیل"}
        </span>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
        {slots.map((slot) => {
          const isSelected = activeSelectedTime === slot.time;
          const isSlotDisabled =
            slot.isBooked || slot.isPassed || slot.isUnavailable || disabledAll;

          return (
            <button
              key={slot.hour}
              type="button"
              disabled={isSlotDisabled}
              aria-pressed={isSelected}
              onClick={() => onSelect(slot.time)}
              className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border p-2 font-mono text-xs transition-all ${
                isSelected
                  ? "border-white bg-white font-bold text-black shadow-[0_0_15px_rgba(255,255,255,0.3)] scale-105"
                  : slot.isUnavailable
                  ? "border-red-500/20 bg-red-500/5 text-neutral-400 line-through cursor-not-allowed opacity-50"
                  : slot.isBooked
                  ? "border-white/10 bg-transparent text-neutral-500 line-through cursor-not-allowed opacity-45"
                  : slot.isPassed
                  ? "border-white/10 bg-transparent text-neutral-500 line-through cursor-not-allowed opacity-45"
                  : "border-white/15 bg-white/[0.03] text-neutral-100 hover:border-white/35 hover:bg-white/[0.08] cursor-pointer"
              }`}
            >
              <span>{slot.time}</span>
              {slot.isUnavailable ? (
                <span className="no-underline text-[9px] text-red-300 font-sans mt-0.5">
                  عدم حضور
                </span>
              ) : slot.isBooked ? (
                <span className="no-underline text-[9px] text-neutral-400 font-sans mt-0.5">
                  رزرو شده
                </span>
              ) : slot.isPassed ? (
                <span className="no-underline text-[9px] text-neutral-400 font-sans mt-0.5">
                  گذشته
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function BookingForm({ minDate }: { minDate: string }) {
  const iranMinuteKey = useSyncExternalStore(
    subscribeMinuteTick,
    getCurrentMinuteKey,
    () => null
  );
  const iranNow = useMemo(
    () => parseMinuteKey(iranMinuteKey, minDate),
    [iranMinuteKey, minDate]
  );
  const effectiveMinDate =
    minDate && minDate >= iranNow.date ? minDate : iranNow.date;

  // Wizard Step: 1 = Date, 2 = Service, 3 = Time, 4 = Details
  const [step, setStep] = useState<Step>(1);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);

  // Step 1: Rolling 7-day selection
  const [weekOffset, setWeekOffset] = useState(0);
  const [date, setDate] = useState(() => minDate);
  const activeDate = date >= effectiveMinDate ? date : effectiveMinDate;

  // Step 2: Service selection (supports optional ?service= query preselection)
  const urlService = useSyncExternalStore(
    subscribeUrlSearch,
    getUrlServiceSnapshot,
    () => null
  );
  const [userSelectedService, setUserSelectedService] = useState<string | null>(null);
  const selectedService = userSelectedService ?? urlService ?? "haircut";

  // Step 3: Time slot selection
  const [selectedTime, setSelectedTime] = useState("");

  // Customer state (hydration-safe via useSyncExternalStore)
  const profile = useSyncExternalStore(
    subscribeCustomerProfile,
    getSavedCustomerProfile,
    getCustomerProfileServerSnapshot
  );
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Guest inputs
  const [inputName, setInputName] = useState("");
  const [inputPhone, setInputPhone] = useState("");
  const [inputBirthday, setInputBirthday] = useState("");
  const [showBirthdayPicker, setShowBirthdayPicker] = useState(false);
  const [formError, setFormError] = useState("");
  const [loyalty, setLoyalty] = useState<{ phone: string; status: LoyaltyStatus } | null>(null);
  const activeLoyalty =
    loyalty && loyalty.phone === profile.phone ? loyalty.status : null;
  const [isPending, startTransition] = useTransition();

  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const hasSavedProfile = Boolean(profile.name && profile.phone);

  const goToStep = (nextStep: Step) => {
    setFormError("");
    setStep(nextStep);
    window.requestAnimationFrame(() => {
      stepHeadingRef.current?.focus({ preventScroll: true });
    });
  };

  // Availability cache & fetching
  const [availabilityByDate, setAvailabilityByDate] = useState<
    Record<string, AvailabilityEntry>
  >({});
  const inFlightPrefetch = useRef<Record<string, Promise<AvailabilityEntry | null> | undefined>>({});

  const fetchAvailabilityEntry = async (
    targetDate: string,
    signal?: AbortSignal
  ): Promise<AvailabilityEntry | null> => {
    const existingInFlight = inFlightPrefetch.current[targetDate];
    if (existingInFlight) {
      return existingInFlight;
    }

    const task = (async (): Promise<AvailabilityEntry | null> => {
      try {
        const response = await fetch(
          `/api/availability?date=${encodeURIComponent(targetDate)}`,
          { signal }
        );
        if (!response.ok) {
          return {
            status: "error",
            appointments: [],
            unavailable: [],
            isAllDayUnavailable: false,
            allDayNote: null,
          };
        }
        const data = await response.json();
        return {
          status: "ready",
          appointments: data.appointments || [],
          unavailable: data.unavailable || [],
          isAllDayUnavailable: Boolean(data.isAllDayUnavailable),
          allDayNote: data.allDayNote || null,
        };
      } catch (error) {
        if ((error as Error).name === "AbortError") return null;
        return {
          status: "error",
          appointments: [],
          unavailable: [],
          isAllDayUnavailable: false,
          allDayNote: null,
        };
      } finally {
        delete inFlightPrefetch.current[targetDate];
      }
    })();

    inFlightPrefetch.current[targetDate] = task;
    return task;
  };

  const prefetchAvailability = (targetDate: string) => {
    if (!targetDate || availabilityByDate[targetDate] || inFlightPrefetch.current[targetDate]) {
      return;
    }
    void fetchAvailabilityEntry(targetDate).then((entry) => {
      if (!entry || entry.status === "error") return;
      setAvailabilityByDate((prev) =>
        prev[targetDate] ? prev : { ...prev, [targetDate]: entry }
      );
    });
  };

  const currentAvailability = availabilityByDate[activeDate];
  const isLoadingAvailability = !currentAvailability;
  const hasAvailabilityError = currentAvailability?.status === "error";

  // Fetch availability when activeDate changes and is not yet cached
  useEffect(() => {
    if (!activeDate || currentAvailability) return;

    const controller = new AbortController();
    let active = true;

    void fetchAvailabilityEntry(activeDate, controller.signal).then((entry) => {
      if (!active || !entry) return;
      setAvailabilityByDate((prev) => ({
        ...prev,
        [activeDate]: entry,
      }));
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [activeDate, currentAvailability]);

  // Fetch the customer's loyalty card whenever a saved profile is available.
  useEffect(() => {
    if (!hasSavedProfile || !profile.phone) return;

    let active = true;
    getCustomerLoyalty(profile.phone)
      .then((result) => {
        if (active) {
          setLoyalty(result ? { phone: profile.phone, status: result } : null);
        }
      })
      .catch(() => {
        if (active) setLoyalty(null);
      });

    return () => {
      active = false;
    };
  }, [hasSavedProfile, profile.phone]);

  const handleRetryAvailability = () => {
    setAvailabilityByDate((prev) => {
      const next = { ...prev };
      delete next[activeDate];
      return next;
    });
  };

  // Rolling days for current weekOffset
  const rollingDays: RollingDayInfo[] = useMemo(() => {
    return getRollingDays(weekOffset, effectiveMinDate);
  }, [weekOffset, effectiveMinDate]);

  // Selected day info
  const selectedDayInfo = useMemo(() => {
    return rollingDays.find((d) => d.isoDate === activeDate) || null;
  }, [rollingDays, activeDate]);

  // Selected service object
  const currentServiceObj = useMemo(() => {
    return SERVICES.find((s) => s.id === selectedService) || SERVICES[0];
  }, [selectedService]);

  // Available slots for selected service & date
  const slots: SlotOption[] = useMemo(() => {
    const entry = currentAvailability;
    const currentAppointments = entry?.status === "ready" ? entry.appointments : [];
    const currentUnavailable = entry?.status === "ready" ? entry.unavailable : [];
    return getSlotsForService(
      selectedService,
      currentAppointments,
      currentUnavailable,
      activeDate,
      iranNow
    );
  }, [selectedService, currentAvailability, activeDate, iranNow]);

  const activeSelectedTime =
    currentAvailability?.status === "ready" &&
    slots.some(
      (s) =>
        s.time === selectedTime && !s.isBooked && !s.isPassed && !s.isUnavailable
    )
      ? selectedTime
      : "";

  // Group slots into Morning and Evening
  const morningSlots = useMemo(() => {
    return slots.filter((s) => {
      const h = Number(normalizeDigits(s.hour));
      return h >= 9 && h < 14;
    });
  }, [slots]);

  const eveningSlots = useMemo(() => {
    return slots.filter((s) => {
      const h = Number(normalizeDigits(s.hour));
      return h >= 14 && h <= 22;
    });
  }, [slots]);

  const activeBirthday = hasSavedProfile ? profile.birthday : inputBirthday;
  const birthdayStatus = activeBirthday
    ? checkBirthdayStatus(activeBirthday, activeDate || undefined)
    : null;

  const handleSelectDate = (isoDate: string) => {
    setDate(isoDate);
    setSelectedTime("");
    setFormError("");
    trackClientEvent("date_select", { date: isoDate });
  };

  const handleSelectService = (serviceId: string) => {
    setUserSelectedService(serviceId);
    setSelectedTime("");
    setFormError("");
    trackClientEvent("service_select", { serviceId });
  };

  const handleSelectTime = (time: string) => {
    setSelectedTime(time);
    setFormError("");
    trackClientEvent("slot_select", {
      service: selectedService,
      date: activeDate,
      time,
    });
  };

  const handleSelectTomorrow = () => {
    const tomorrow = rollingDays[1]?.isoDate ?? getRollingDays(0, effectiveMinDate)[1]?.isoDate;
    if (tomorrow) {
      setWeekOffset(0);
      handleSelectDate(tomorrow);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const nameToUse = hasSavedProfile ? profile.name : inputName.trim();
    const phoneToUse = cleanIranPhone(
      hasSavedProfile ? profile.phone : inputPhone.trim()
    );
    const birthdayToUse =
      (hasSavedProfile ? profile.birthday : inputBirthday.trim()) || "";

    if (!activeDate) {
      setFormError("لطفاً یک روز را انتخاب کنید.");
      goToStep(1);
      return;
    }
    if (!selectedService) {
      setFormError("لطفاً یک خدمت را انتخاب کنید.");
      goToStep(2);
      return;
    }
    if (!activeSelectedTime) {
      setFormError("لطفاً ساعت نوبت را انتخاب کنید.");
      goToStep(3);
      return;
    }
    if (nameToUse.length < 2) {
      setFormError("لطفاً نام و نام خانوادگی (حداقل ۲ نویسه) را وارد کنید.");
      nameInputRef.current?.focus();
      return;
    }
    if (!/^09\d{9}$/.test(phoneToUse)) {
      setFormError(
        "لطفاً شماره موبایل ۱۱ رقمی معتبر (مثل ۰۹۱۲۳۴۵۶۷۸۹) وارد کنید."
      );
      phoneInputRef.current?.focus();
      return;
    }

    // Save profile locally for future visits
    const updatedProfile: CustomerProfile = {
      name: nameToUse,
      phone: phoneToUse,
      birthday: birthdayToUse,
      isSubscribed: true,
    };
    saveCustomerProfile(updatedProfile);

    const formData = new FormData();
    formData.set("service", selectedService);
    formData.set("date", activeDate);
    formData.set("time", activeSelectedTime);
    formData.set("name", nameToUse);
    formData.set("phone", phoneToUse);
    formData.set("birthday", birthdayToUse);

    trackClientEvent("booking_attempt", {
      service: selectedService,
      date: activeDate,
      time: activeSelectedTime,
    });

    startTransition(async () => {
      try {
        await bookAppointment(formData);
      } catch (error) {
        if (isNextRedirectError(error)) {
          throw error;
        }
        setFormError(
          "خطا در برقراری ارتباط با سرور برای ثبت نوبت. لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید."
        );
      }
    });
  };

  const stepsMeta = [
    { num: 1 as Step, label: "انتخاب روز" },
    { num: 2 as Step, label: "انتخاب خدمت" },
    { num: 3 as Step, label: "انتخاب ساعت" },
    { num: 4 as Step, label: "مشخصات و ثبت" },
  ];

  const isAllDayUnavailable =
    currentAvailability?.status === "ready" &&
    currentAvailability.isAllDayUnavailable;

  return (
    <>
      <CustomerOnboardingModal
        isOpenExternal={isModalOpen}
        onCloseExternal={() => setIsModalOpen(false)}
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-3xl border border-white/10 bg-[#0c0c0c]/90 p-4 sm:p-7 shadow-2xl backdrop-blur-2xl"
      >
        {/* Wizard Header & Breadcrumbs */}
        <div className="mb-6 border-b border-white/10 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <span
                className="flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                aria-hidden="true"
              />
              <h2 className="text-sm sm:text-base font-bold text-white tracking-wide">
                رزرو آنلاین نوبت
              </h2>
            </div>
            <span className="text-xs text-neutral-300 font-mono">
              مرحله {toPersianDigits(String(step))} از ۴
            </span>
          </div>

          {/* Stepper Progress Bar */}
          <nav aria-label="مراحل رزرو نوبت" className="grid grid-cols-4 gap-2">
            {stepsMeta.map((s) => {
              const isCurrent = step === s.num;
              const isCompleted = step > s.num;

              return (
                <button
                  key={s.num}
                  type="button"
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => {
                    if (s.num < step) goToStep(s.num);
                  }}
                  disabled={s.num > step}
                  className={`group relative flex items-center justify-center sm:justify-start gap-2 rounded-xl px-2 sm:px-3 py-2 text-xs transition-all ${
                    isCurrent
                      ? "bg-white text-black font-bold shadow-[0_0_15px_rgba(255,255,255,0.25)]"
                      : isCompleted
                      ? "bg-white/10 text-white hover:bg-white/15 cursor-pointer"
                      : "bg-white/[0.02] text-neutral-400 cursor-not-allowed opacity-60"
                  }`}
                >
                  <div
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-mono ${
                      isCurrent
                        ? "bg-black text-white font-bold"
                        : isCompleted
                        ? "bg-white/20 text-white"
                        : "bg-white/5 text-neutral-400"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-2.5 w-2.5" aria-hidden="true" />
                    ) : (
                      toPersianDigits(String(s.num))
                    )}
                  </div>
                  <span className="hidden sm:inline truncate">{s.label}</span>
                  <span className="sr-only sm:hidden">{s.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* ========================================================================= */}
        {/* STEP 1: Rolling 7-Day Calendar Strip */}
        {/* ========================================================================= */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-sm font-bold text-white flex items-center gap-2 outline-none"
                >
                  <Calendar className="h-4 w-4 text-white" aria-hidden="true" />
                  <span>روز مناسب را انتخاب کنید</span>
                </h3>
                <p className="text-[11px] text-neutral-400 mt-1">
                  روزهای قابل رزرو: {rollingDays[0]?.dayMonth} تا {rollingDays[6]?.dayMonth}
                </p>
              </div>

              {/* Week switcher */}
              <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.02] p-1">
                {weekOffset > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setWeekOffset(0);
                        handleSelectDate(effectiveMinDate);
                      }}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-white/5 transition"
                    >
                      امروز
                    </button>
                    <div className="h-3 w-[1px] bg-white/10" aria-hidden="true" />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
                  disabled={weekOffset === 0}
                  className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-neutral-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>هفته قبل</span>
                </button>
                <div className="h-3 w-[1px] bg-white/10" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => Math.min(4, w + 1))}
                  disabled={weekOffset >= 4}
                  className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-neutral-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition"
                >
                  <span>هفته بعد</span>
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* 7-Day Rolling Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              {rollingDays.map((d) => {
                const isSelected = activeDate === d.isoDate;
                const isBirthdayOnDay =
                  hasSavedProfile &&
                  Boolean(profile.birthday) &&
                  checkBirthdayStatus(profile.birthday, d.isoDate).isBirthdayToday;

                return (
                  <button
                    key={d.isoDate}
                    type="button"
                    aria-pressed={isSelected}
                    onMouseEnter={() => prefetchAvailability(d.isoDate)}
                    onFocus={() => prefetchAvailability(d.isoDate)}
                    onClick={() => handleSelectDate(d.isoDate)}
                    className={`relative flex flex-col items-center justify-center rounded-2xl border p-3.5 text-center transition-all ${
                      isSelected
                        ? "border-white bg-white text-black font-bold shadow-[0_0_20px_rgba(255,255,255,0.25)] scale-[1.02]"
                        : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/30 hover:bg-white/[0.06]"
                    }`}
                  >
                    {/* Badge for Today / Tomorrow / Birthday */}
                    {d.isToday && (
                      <span
                        className={`mb-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isSelected
                            ? "bg-black text-white"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        }`}
                      >
                        امروز{isBirthdayOnDay ? " 🎂" : ""}
                      </span>
                    )}
                    {d.isTomorrow && (
                      <span
                        className={`mb-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isSelected
                            ? "bg-black text-white"
                            : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                        }`}
                      >
                        فردا{isBirthdayOnDay ? " 🎂" : ""}
                      </span>
                    )}
                    {!d.isToday && !d.isTomorrow && isBirthdayOnDay && (
                      <span
                        className={`mb-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isSelected
                            ? "bg-purple-700 text-white"
                            : "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                        }`}
                      >
                        🎂 تولد
                      </span>
                    )}

                    <span
                      className={`text-xs ${
                        isSelected ? "font-bold text-black" : "text-neutral-300"
                      }`}
                    >
                      {d.weekday}
                    </span>

                    <span
                      className={`mt-1 font-mono text-sm ${
                        isSelected ? "font-extrabold text-black" : "font-bold text-white"
                      }`}
                    >
                      {d.dayMonth}
                    </span>

                    {isSelected && (
                      <div
                        className="absolute top-2 left-2 flex h-4 w-4 items-center justify-center rounded-full bg-black text-white"
                        aria-hidden="true"
                      >
                        <Check className="h-2.5 w-2.5" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Date Summary & Next Button */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/10">
              <div className="text-xs text-neutral-300">
                روز انتخاب شده:{" "}
                <span className="font-bold text-white">
                  {selectedDayInfo?.fullPersian || formatPersianDate(activeDate)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => goToStep(2)}
                disabled={!activeDate}
                className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-xs font-bold text-black shadow-lg hover:bg-neutral-200 transition active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <span>مرحله بعد: انتخاب خدمت</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 2: Service Selection */}
        {/* ========================================================================= */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-sm font-bold text-white flex items-center gap-2 outline-none"
                >
                  <Scissors className="h-4 w-4 text-white" aria-hidden="true" />
                  <span>خدمت موردنظر را انتخاب کنید</span>
                </h3>
                <p className="text-[11px] text-neutral-400 mt-1">
                  نوبت برای:{" "}
                  <span className="text-white font-medium">
                    {selectedDayInfo?.fullPersian || formatPersianDate(activeDate)}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => goToStep(1)}
                className="flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white transition"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تغییر تاریخ</span>
              </button>
            </div>

            {/* Services Radio Group */}
            <fieldset className="space-y-5">
              <legend className="sr-only">انتخاب نوع خدمت پیرایش</legend>
              {(() => {
                const HAIRCUT_ORDER = ["haircut", "vip", "vip-package", "beard", "lineup"];
                const haircutServices = HAIRCUT_ORDER.map((id) =>
                  SERVICES.find((s) => s.id === id)
                ).filter((s): s is (typeof SERVICES)[number] => Boolean(s));
                const otherServices = SERVICES.filter(
                  (s) => !HAIRCUT_ORDER.includes(s.id)
                );

                const renderServiceCard = (service: (typeof SERVICES)[number]) => {
                  const isSelected = selectedService === service.id;
                  return (
                    <label
                      key={service.id}
                      className={`group relative flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition-all duration-200 focus-within:ring-2 focus-within:ring-white ${
                        isSelected
                          ? "border-white bg-white/[0.08] shadow-[0_0_20px_rgba(255,255,255,0.06)]"
                          : "border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.04]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="service"
                        value={service.id}
                        checked={isSelected}
                        onChange={() => handleSelectService(service.id)}
                        className="sr-only"
                      />
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                            isSelected ? "border-white" : "border-neutral-500"
                          }`}
                          aria-hidden="true"
                        >
                          {isSelected && (
                            <div className="h-2 w-2 rounded-full bg-white" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">{service.name}</p>
                          {service.duration ? (
                            <p className="mt-0.5 text-[11px] text-neutral-400">
                              مدت زمان: {service.duration}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <span className="font-mono text-xs font-bold text-white shrink-0 text-left mr-2">
                        {service.price}
                      </span>
                    </label>
                  );
                };

                return (
                  <>
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-neutral-400 px-1">
                        اصلاح مو و ریش
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {haircutServices.map(renderServiceCard)}
                      </div>
                    </div>

                    {otherServices.length > 0 && (
                      <div className="space-y-2.5 pt-2 border-t border-white/10">
                        <h3 className="text-xs font-semibold text-neutral-400 px-1">
                          سایر خدمات
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {otherServices.map(renderServiceCard)}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </fieldset>

            {/* Navigation buttons */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-neutral-300 hover:text-white hover:bg-white/[0.06] transition"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مرحله قبل</span>
              </button>

              <button
                type="button"
                onClick={() => goToStep(3)}
                className="flex items-center gap-2 rounded-xl bg-white px-6 py-2.5 text-xs font-bold text-black shadow-lg hover:bg-neutral-200 transition active:scale-95"
              >
                <span>مرحله بعد: انتخاب ساعت</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 3: Time Slot Selection */}
        {/* ========================================================================= */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-sm font-bold text-white flex items-center gap-2 outline-none"
                >
                  <Clock className="h-4 w-4 text-white" aria-hidden="true" />
                  <span>انتخاب ساعت نوبت</span>
                </h3>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-neutral-400">
                  <span>{selectedDayInfo?.fullPersian || formatPersianDate(activeDate)}</span>
                  <span aria-hidden="true">•</span>
                  <span>{currentServiceObj.name}</span>
                </div>
              </div>

              {isLoadingAvailability && (
                <span
                  role="status"
                  className="text-xs text-neutral-300 font-mono motion-safe:animate-pulse"
                >
                  در حال بررسی نوبت‌ها...
                </span>
              )}
            </div>

            {isLoadingAvailability ? (
              <div
                role="status"
                aria-label="در حال بارگذاری ساعت‌های خالی"
                className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2"
              >
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-12 rounded-xl border border-white/10 bg-white/[0.04] motion-safe:animate-pulse"
                  />
                ))}
              </div>
            ) : hasAvailabilityError ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center space-y-3"
              >
                <AlertCircle className="h-6 w-6 text-rose-300" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-rose-200">
                    دریافت زمان‌های آزاد ناموفق بود
                  </p>
                  <p className="text-xs text-neutral-300">
                    لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRetryAvailability}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-neutral-200 transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>تلاش مجدد</span>
                </button>
              </div>
            ) : isAllDayUnavailable ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/5 p-6 text-center space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-400">
                  <Ban className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-red-300">
                    آرایشگر در این تاریخ در سالن حضور ندارد
                  </h4>
                  <p className="mt-1 text-xs text-neutral-300">
                    در این تاریخ امکان رزرو ندارید. لطفاً روز دیگری انتخاب کنید.
                  </p>
                </div>
                {currentAvailability?.allDayNote && (
                  <div className="w-full max-w-md rounded-xl border border-white/10 bg-black/60 p-3 text-xs text-neutral-200">
                    <span className="font-bold text-amber-400 block mb-1">
                      یادداشت سالن:
                    </span>
                    <span>{currentAvailability.allDayNote}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 transition"
                >
                  بازگشت به تقویم و انتخاب روز دیگر
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Notice if all today slots have passed */}
                {activeDate === iranNow.date &&
                  slots.length > 0 &&
                  slots.every((s) => s.isBooked || s.isPassed || s.isUnavailable) && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-center sm:text-right text-xs text-amber-200">
                      <span>
                        نوبت‌های امروز یا رزرو شده‌اند یا زمانشان گذشته است.
                      </span>
                      <button
                        type="button"
                        onClick={handleSelectTomorrow}
                        className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-black hover:bg-amber-300 transition"
                      >
                        انتخاب فردا
                      </button>
                    </div>
                  )}

                <SlotGroup
                  title="نوبت‌های صبح (۰۹:۰۰ الی ۱۳:۰۰)"
                  slots={morningSlots}
                  activeSelectedTime={activeSelectedTime}
                  disabledAll={isLoadingAvailability}
                  onSelect={handleSelectTime}
                />

                <SlotGroup
                  title="نوبت‌های عصر و شب (۱۶:۰۰ الی ۲۱:۰۰)"
                  slots={eveningSlots}
                  activeSelectedTime={activeSelectedTime}
                  disabledAll={isLoadingAvailability}
                  onSelect={handleSelectTime}
                />

                {/* Notes for specific blocked hours */}
                {slots.some((s) => s.isUnavailable && s.unavailableNote) && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-amber-400">
                      <Info className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>یادداشت آرایشگر برای ساعات این روز:</span>
                    </div>
                    <div className="space-y-1">
                      {slots
                        .filter((s) => s.isUnavailable && s.unavailableNote)
                        .map((s) => (
                          <div key={s.hour} className="text-neutral-300 text-[11px] flex items-start gap-1">
                            <span className="font-mono text-amber-300 shrink-0">• ساعت {s.time}:</span>
                            <span>{s.unavailableNote}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Navigation buttons */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => goToStep(2)}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-neutral-300 hover:text-white hover:bg-white/[0.06] transition"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مرحله قبل</span>
              </button>

              <button
                type="button"
                onClick={() => goToStep(4)}
                disabled={!activeSelectedTime}
                className="flex items-center gap-2 rounded-xl bg-white px-6 py-2.5 text-xs font-bold text-black shadow-lg hover:bg-neutral-200 transition active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <span>مرحله بعد: مشخصات و ثبت</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 4: Customer Details & Final Confirmation */}
        {/* ========================================================================= */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h3
                ref={stepHeadingRef}
                tabIndex={-1}
                className="text-sm font-bold text-white flex items-center gap-2 outline-none"
              >
                <User className="h-4 w-4 text-white" aria-hidden="true" />
                <span>بررسی و ثبت نوبت</span>
              </h3>
              <p className="text-[11px] text-neutral-400 mt-1">
                جزئیات نوبت را بررسی کنید و شماره همراهتان را برای دریافت پیامک تأیید وارد کنید.
              </p>
            </div>

            {/* Order Summary Slab */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <span className="text-xs font-bold text-white">خلاصه رزرو نوبت</span>
                <span className="font-mono text-xs font-bold text-emerald-400">
                  {currentServiceObj.price}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {/* Service */}
                <div className="flex items-center justify-between sm:flex-col sm:items-start p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-neutral-400 text-[11px]">خدمت:</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-bold text-white">{currentServiceObj.name}</span>
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/10 hover:text-white transition"
                      aria-label="ویرایش خدمت"
                      title="ویرایش خدمت"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Date */}
                <div className="flex items-center justify-between sm:flex-col sm:items-start p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-neutral-400 text-[11px]">تاریخ:</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-bold text-white">
                      {selectedDayInfo?.fullPersian || formatPersianDate(activeDate)}
                    </span>
                    <button
                      type="button"
                      onClick={() => goToStep(1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/10 hover:text-white transition"
                      aria-label="ویرایش تاریخ"
                      title="ویرایش تاریخ"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Time */}
                <div className="flex items-center justify-between sm:flex-col sm:items-start p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-neutral-400 text-[11px]">ساعت:</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-mono font-bold text-white">
                      ساعت {activeSelectedTime}
                    </span>
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/10 hover:text-white transition"
                      aria-label="ویرایش ساعت"
                      title="ویرایش ساعت"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Customer Contact Section */}
            {hasSavedProfile ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <span className="text-sm font-bold text-white">{profile.name}</span>
                    <span className="font-mono text-xs text-neutral-300" dir="ltr">
                      ({profile.phone})
                    </span>
                  </div>

                  {birthdayStatus?.isBirthdayToday && isHaircutService(selectedService) && (
                    <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-purple-300">
                      <Sparkles className="h-3.5 w-3.5 text-purple-400 motion-safe:animate-pulse" aria-hidden="true" />
                      <span>🎂 در روز تولدتان یک اصلاح مو رایگان دارید.</span>
                    </div>
                  )}

                  {activeLoyalty && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                      {activeLoyalty.hasFreeHaircut ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 font-bold text-amber-200">
                          <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                          یک اصلاح رایگان در دسترس است
                        </span>
                      ) : (
                        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-neutral-300">
                          کارت وفاداری: {toPersianDigits(String(activeLoyalty.completedHaircuts % 5))} / ۵
                          {" "}— {activeLoyalty.haircutsUntilFree} نوبت تا اصلاح رایگان
                        </span>
                      )}
                      {activeLoyalty.hasFreeHaircut &&
                        isHaircutService(selectedService) &&
                        !birthdayStatus?.isBirthdayToday && (
                          <span className="font-bold text-amber-300">
                            این نوبت با امتیاز وفاداری رایگان است
                          </span>
                        )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="text-xs text-neutral-300 hover:text-white underline transition"
                >
                  تغییر مشخصات
                </button>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="customer-name"
                      className="block text-xs font-medium text-neutral-200 mb-1"
                    >
                      نام و نام خانوادگی
                    </label>
                    <input
                      ref={nameInputRef}
                      id="customer-name"
                      required
                      type="text"
                      maxLength={80}
                      autoComplete="name"
                      enterKeyHint="next"
                      aria-invalid={Boolean(formError && inputName.trim().length < 2)}
                      value={inputName}
                      onChange={(e) => {
                        setInputName(e.target.value);
                        if (formError) setFormError("");
                      }}
                      placeholder="مثال: علی رضایی"
                      className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-white focus:ring-1 focus:ring-white transition"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="customer-phone"
                        className="block text-xs font-medium text-neutral-200"
                      >
                        شماره موبایل
                      </label>
                      <span id="customer-phone-hint" className="text-[10px] font-mono text-neutral-400" dir="ltr">
                        09123456789
                      </span>
                    </div>
                    <input
                      ref={phoneInputRef}
                      id="customer-phone"
                      required
                      type="tel"
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="tel"
                      enterKeyHint="done"
                      aria-describedby="customer-phone-hint"
                      aria-invalid={Boolean(formError && !/^09\d{9}$/.test(cleanIranPhone(inputPhone)))}
                      value={inputPhone}
                      onChange={(e) => {
                        setInputPhone(e.target.value);
                        if (formError) setFormError("");
                      }}
                      placeholder="09123456789"
                      className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-left font-mono text-sm text-white placeholder-neutral-500 outline-none focus:border-white focus:ring-1 focus:ring-white transition"
                    />
                  </div>
                </div>

                {/* Optional Birthday */}
                <div className="pt-1">
                  {!showBirthdayPicker ? (
                    <button
                      type="button"
                      onClick={() => setShowBirthdayPicker(true)}
                      className="flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white transition"
                    >
                      <Gift className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
                      <span>افزودن تاریخ تولد (اصلاح رایگان در روز تولد)</span>
                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  ) : (
                    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-white flex items-center gap-1.5">
                          <Gift className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
                          تاریخ تولد (اختیاری)
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowBirthdayPicker(false)}
                          className="text-[11px] text-neutral-300 hover:text-white flex items-center gap-1"
                        >
                          <span>بستن</span>
                          <ChevronUp className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                      <BirthdayPicker
                        value={inputBirthday}
                        onChange={(val) => setInputBirthday(val)}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Error Message */}
            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <p className="text-[11px] text-neutral-400 text-center sm:text-right">
              پس از ثبت نوبت، پیامک تأیید دریافت می‌کنید. یادآوری نیز ۳۰ دقیقه پیش از نوبت برایتان فرستاده می‌شود.
            </p>

            {/* Navigation & Submit CTA */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => goToStep(3)}
                className="flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-3 text-xs font-medium text-neutral-300 hover:text-white hover:bg-white/[0.06] transition"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مرحله قبل</span>
              </button>

              <button
                type="submit"
                disabled={isPending || !activeSelectedTime || !activeDate}
                className="flex w-full sm:flex-1 items-center justify-center rounded-2xl bg-white py-3.5 text-sm font-bold text-black shadow-[0_0_25px_rgba(255,255,255,0.2)] hover:bg-neutral-200 active:scale-[0.99] disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                <span>
                  {isPending ? "در حال ثبت نوبت..." : "تأیید و ثبت نوبت"}
                </span>
              </button>
            </div>
          </div>
        )}
      </form>
    </>
  );
}
