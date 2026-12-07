"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { bookAppointment } from "./actions";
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
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#e6e1d6]">
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[#d4b982]" aria-hidden="true" />
          {title}
        </span>
        <span className="rounded-full border border-[#d4b982]/20 bg-[#d4b982]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#e7cfa0]">
          {freeCount > 0 ? `${toPersianDigits(String(freeCount))} نوبت خالی` : "تکمیل"}
        </span>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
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
              className={`flex min-h-[52px] flex-col items-center justify-center rounded-2xl border p-2.5 font-mono text-xs transition-all ${
                isSelected
                  ? "champagne-btn border-[#f0dcaf] font-black scale-[1.03]"
                  : slot.isUnavailable
                  ? "border-rose-500/20 bg-rose-500/5 text-[#7c7870] line-through cursor-not-allowed opacity-50"
                  : slot.isBooked
                  ? "border-white/5 bg-white/[0.01] text-[#68645d] line-through cursor-not-allowed opacity-45"
                  : slot.isPassed
                  ? "border-white/5 bg-white/[0.01] text-[#68645d] line-through cursor-not-allowed opacity-45"
                  : "border-[#d4b982]/18 bg-[#15151a] text-[#f4f1ea] hover:border-[#d4b982]/55 hover:bg-[#1c1c23] hover:text-[#e7cfa0] cursor-pointer"
              }`}
            >
              <span className="text-sm font-bold">{slot.time}</span>
              {slot.isUnavailable ? (
                <span className="no-underline text-[9px] text-rose-300 font-sans mt-0.5">
                  عدم حضور
                </span>
              ) : slot.isBooked ? (
                <span className="no-underline text-[9px] text-[#8d8980] font-sans mt-0.5">
                  رزرو شده
                </span>
              ) : slot.isPassed ? (
                <span className="no-underline text-[9px] text-[#8d8980] font-sans mt-0.5">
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
  const inFlightPrefetch = useRef<
    Record<string, Promise<AvailabilityEntry | null> | undefined>
  >({});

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
    if (
      !targetDate ||
      availabilityByDate[targetDate] ||
      inFlightPrefetch.current[targetDate]
    ) {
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

  const handleRetryAvailability = () => {
    setAvailabilityByDate((prev) => {
      const next = { ...prev };
      delete next[activeDate];
      return next;
    });
  };

  const rollingDays: RollingDayInfo[] = useMemo(() => {
    return getRollingDays(weekOffset, effectiveMinDate);
  }, [weekOffset, effectiveMinDate]);

  const selectedDayInfo = useMemo(() => {
    return rollingDays.find((d) => d.isoDate === activeDate) || null;
  }, [rollingDays, activeDate]);

  const currentServiceObj = useMemo(() => {
    return SERVICES.find((s) => s.id === selectedService) || SERVICES[0];
  }, [selectedService]);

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
    const tomorrow =
      rollingDays[1]?.isoDate ?? getRollingDays(0, effectiveMinDate)[1]?.isoDate;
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
      setFormError("لطفاً نام و نام خانوادگی (حداقل ۲ حرف) را وارد کنید.");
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
        className="luxury-card relative overflow-hidden rounded-3xl p-4 sm:p-8 backdrop-blur-2xl"
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-gold"
          aria-hidden="true"
        />

        {/* Wizard Header & Editorial Stepper */}
        <div className="mb-6 border-b border-[#d4b982]/15 pb-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.85)]"
                aria-hidden="true"
              />
              <h3 className="text-sm sm:text-base font-black text-[#f8f5ee] tracking-wide">
                سامانه رزرو آنلاین
              </h3>
            </div>
            <span className="rounded-full border border-[#d4b982]/25 bg-[#d4b982]/10 px-3 py-1 text-xs text-[#e7cfa0] font-bold">
              مرحله {toPersianDigits(String(step))} از ۴
            </span>
          </div>

          {/* Stepper Progress Bar */}
          <nav aria-label="مراحل رزرو نوبت" className="grid grid-cols-4 gap-2 sm:gap-3">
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
                  className={`group relative flex items-center justify-center sm:justify-start gap-2 rounded-2xl px-2.5 sm:px-3.5 py-2.5 text-xs transition-all ${
                    isCurrent
                      ? "champagne-btn font-black"
                      : isCompleted
                      ? "border border-[#d4b982]/30 bg-[#d4b982]/10 text-[#e7cfa0] font-bold hover:bg-[#d4b982]/18 cursor-pointer"
                      : "border border-white/[0.06] bg-white/[0.02] text-[#7c7870] cursor-not-allowed"
                  }`}
                >
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-mono ${
                      isCurrent
                        ? "bg-[#0a0a0b] text-[#e7cfa0] font-bold"
                        : isCompleted
                        ? "bg-[#d4b982] text-[#0a0a0b]"
                        : "bg-white/5 text-[#7c7870]"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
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

          {/* Live Concierge Selection Summary Ribbon */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d4b982]/15 bg-[#0d0d10]/85 px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[#c7c2b7]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                <strong className="text-[#f8f5ee]">
                  {selectedDayInfo?.fullPersian || formatPersianDate(activeDate)}
                </strong>
              </span>
              <span className="text-[#d4b982]/30" aria-hidden="true">•</span>
              <span className="inline-flex items-center gap-1.5">
                <Scissors className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                <strong className="text-[#f8f5ee]">{currentServiceObj.name}</strong>
              </span>
              {activeSelectedTime && (
                <>
                  <span className="text-[#d4b982]/30" aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                    <strong className="font-mono text-[#e7cfa0]">
                      ساعت {activeSelectedTime}
                    </strong>
                  </span>
                </>
              )}
            </div>
            <span className="font-mono text-xs font-black text-[#e7cfa0]">
              {currentServiceObj.price}
            </span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* STEP 1: Rolling 7-Day Calendar Strip */}
        {/* ========================================================================= */}
        {step === 1 && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-base font-black text-[#f8f5ee] flex items-center gap-2 outline-none"
                >
                  <Calendar className="h-4.5 w-4.5 text-[#d4b982]" aria-hidden="true" />
                  <span>روز مورد نظر خود را انتخاب کنید</span>
                </h4>
                <p className="text-xs text-[#9e9a92] mt-1">
                  بازه {rollingDays[0]?.dayMonth} تا {rollingDays[6]?.dayMonth}
                </p>
              </div>

              {/* Week switcher */}
              <div className="flex items-center gap-1.5 rounded-xl border border-[#d4b982]/20 bg-[#0d0d10] p-1">
                {weekOffset > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setWeekOffset(0);
                        handleSelectDate(effectiveMinDate);
                      }}
                      className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-[#e7cfa0] hover:bg-[#d4b982]/10 transition"
                    >
                      امروز
                    </button>
                    <div className="h-3.5 w-[1px] bg-white/10" aria-hidden="true" />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
                  disabled={weekOffset === 0}
                  className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#c7c2b7] hover:text-[#e7cfa0] disabled:opacity-30 disabled:cursor-not-allowed transition"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>هفته قبل</span>
                </button>
                <div className="h-3.5 w-[1px] bg-white/10" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => Math.min(4, w + 1))}
                  disabled={weekOffset >= 4}
                  className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#c7c2b7] hover:text-[#e7cfa0] disabled:opacity-30 disabled:cursor-not-allowed transition"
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
                  profile.birthday &&
                  checkBirthdayStatus(profile.birthday, d.isoDate).discountEligible;

                return (
                  <button
                    key={d.isoDate}
                    type="button"
                    aria-pressed={isSelected}
                    onMouseEnter={() => prefetchAvailability(d.isoDate)}
                    onFocus={() => prefetchAvailability(d.isoDate)}
                    onClick={() => handleSelectDate(d.isoDate)}
                    className={`relative flex flex-col items-center justify-center rounded-2xl border p-4 text-center transition-all ${
                      isSelected
                        ? "champagne-btn border-[#f0dcaf] scale-[1.03]"
                        : "border-white/10 bg-[#15151a] text-[#c7c2b7] hover:border-[#d4b982]/45 hover:bg-[#1b1b22]"
                    }`}
                  >
                    {d.isToday && (
                      <span
                        className={`mb-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isSelected
                            ? "bg-[#0a0a0b] text-[#e7cfa0]"
                            : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        }`}
                      >
                        امروز
                      </span>
                    )}
                    {d.isTomorrow && (
                      <span
                        className={`mb-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isSelected
                            ? "bg-[#0a0a0b] text-[#e7cfa0]"
                            : "bg-[#d4b982]/15 text-[#e7cfa0] border border-[#d4b982]/30"
                        }`}
                      >
                        فردا
                      </span>
                    )}
                    {!d.isToday && !d.isTomorrow && isBirthdayOnDay && (
                      <span
                        className={`mb-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isSelected
                            ? "bg-[#0a0a0b] text-[#f0dcaf]"
                            : "bg-purple-500/20 text-purple-200 border border-purple-500/35"
                        }`}
                      >
                        ۵۰٪ تولد
                      </span>
                    )}

                    <span
                      className={`text-xs ${
                        isSelected ? "font-bold text-[#0a0a0b]" : "text-[#a8a49c]"
                      }`}
                    >
                      {d.weekday}
                    </span>

                    <span
                      className={`mt-1 font-mono text-sm ${
                        isSelected ? "font-black text-[#0a0a0b]" : "font-bold text-[#f8f5ee]"
                      }`}
                    >
                      {d.dayMonth}
                    </span>

                    {isSelected && (
                      <div
                        className="absolute top-2 left-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#0a0a0b] text-[#e7cfa0]"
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
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#d4b982]/15">
              <div className="text-xs text-[#a8a49c]">
                روز انتخاب شده:{" "}
                <span className="font-bold text-[#f8f5ee]">
                  {selectedDayInfo?.fullPersian || formatPersianDate(activeDate)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => goToStep(2)}
                disabled={!activeDate}
                className="champagne-btn flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-xs sm:text-sm font-black transition active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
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
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-base font-black text-[#f8f5ee] flex items-center gap-2 outline-none"
                >
                  <Scissors className="h-4.5 w-4.5 text-[#d4b982]" aria-hidden="true" />
                  <span>انتخاب نوع خدمت</span>
                </h4>
                <p className="text-xs text-[#9e9a92] mt-1">
                  نوبت برای:{" "}
                  <span className="text-[#e7cfa0] font-semibold">
                    {selectedDayInfo?.fullPersian || formatPersianDate(activeDate)}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => goToStep(1)}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-[#c7c2b7] hover:border-[#d4b982]/35 hover:text-[#e7cfa0] transition"
              >
                <Calendar className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                <span>تغییر تاریخ</span>
              </button>
            </div>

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
                      className={`group relative flex cursor-pointer items-center justify-between rounded-2xl border p-4 sm:p-5 transition-all duration-200 focus-within:ring-2 focus-within:ring-[#d4b982] ${
                        isSelected
                          ? "border-[#d4b982] bg-[#d4b982]/[0.1] shadow-[0_0_24px_rgba(212,185,130,0.12)]"
                          : "border-white/10 bg-[#15151a] hover:border-[#d4b982]/40 hover:bg-[#1b1b22]"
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
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                            isSelected
                              ? "border-[#d4b982] bg-[#d4b982]/20"
                              : "border-[#68645d]"
                          }`}
                          aria-hidden="true"
                        >
                          {isSelected && (
                            <div className="h-2.5 w-2.5 rounded-full bg-[#e7cfa0]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-black text-[#f8f5ee]">
                            {service.name}
                          </p>
                          {service.duration ? (
                            <p className="mt-1 text-[11px] text-[#9e9a92]">
                              مدت زمان تقریبی: {service.duration}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <span
                        className={`font-mono text-xs sm:text-sm font-black shrink-0 text-left mr-3 ${
                          isSelected ? "text-[#f0dcaf]" : "text-[#d4b982]"
                        }`}
                      >
                        {service.price}
                      </span>
                    </label>
                  );
                };

                return (
                  <>
                    <div className="space-y-3">
                      <h5 className="text-xs font-bold text-[#d4b982] px-1">
                        اصلاح مو و ریش
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {haircutServices.map(renderServiceCard)}
                      </div>
                    </div>

                    {otherServices.length > 0 && (
                      <div className="space-y-3 pt-3 border-t border-[#d4b982]/15">
                        <h5 className="text-xs font-bold text-[#d4b982] px-1">
                          سایر خدمات تخصصی
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {otherServices.map(renderServiceCard)}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </fieldset>

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#d4b982]/15">
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-3 text-xs font-semibold text-[#c7c2b7] hover:border-[#d4b982]/35 hover:text-white transition"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مرحله قبل</span>
              </button>

              <button
                type="button"
                onClick={() => goToStep(3)}
                className="champagne-btn flex items-center gap-2 rounded-2xl px-7 py-3 text-xs sm:text-sm font-black transition active:scale-95"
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
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-base font-black text-[#f8f5ee] flex items-center gap-2 outline-none"
                >
                  <Clock className="h-4.5 w-4.5 text-[#d4b982]" aria-hidden="true" />
                  <span>انتخاب ساعت نوبت</span>
                </h4>
                <div className="flex items-center gap-2 mt-1 text-xs text-[#9e9a92]">
                  <span>
                    {selectedDayInfo?.fullPersian || formatPersianDate(activeDate)}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="text-[#e7cfa0]">{currentServiceObj.name}</span>
                </div>
              </div>

              {isLoadingAvailability && (
                <span
                  role="status"
                  className="text-xs text-[#d4b982] font-medium motion-safe:animate-pulse"
                >
                  در حال بررسی ساعت‌های خالی...
                </span>
              )}
            </div>

            {isLoadingAvailability ? (
              <div
                role="status"
                aria-label="در حال بارگذاری ساعت‌های خالی"
                className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5"
              >
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-13 rounded-2xl border border-[#d4b982]/10 bg-white/[0.04] motion-safe:animate-pulse"
                  />
                ))}
              </div>
            ) : hasAvailabilityError ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-950/30 p-6 text-center space-y-3"
              >
                <AlertCircle className="h-6 w-6 text-rose-300" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-rose-200">
                    دریافت لیست ساعت‌های خالی ناموفق بود
                  </p>
                  <p className="text-xs text-[#c7c2b7]">
                    لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRetryAvailability}
                  className="champagne-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>تلاش مجدد</span>
                </button>
              </div>
            ) : isAllDayUnavailable ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-950/20 p-7 text-center space-y-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-400">
                  <Ban className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h5 className="font-bold text-sm text-rose-200">
                    آرایشگر در این تاریخ در سالن حضور ندارد
                  </h5>
                  <p className="mt-1 text-xs text-[#b8b3a8]">
                    امکان رزرو نوبت برای این تاریخ وجود ندارد. لطفاً روز دیگری را انتخاب نمایید.
                  </p>
                </div>
                {currentAvailability?.allDayNote && (
                  <div className="w-full max-w-md rounded-xl border border-[#d4b982]/20 bg-[#0b0b0d] p-3.5 text-xs text-[#e6e1d6]">
                    <span className="font-bold text-[#e7cfa0] block mb-1">
                      پیام آرایشگر:
                    </span>
                    <span>{currentAvailability.allDayNote}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="rounded-xl border border-[#d4b982]/35 bg-[#d4b982]/10 px-5 py-2.5 text-xs font-bold text-[#e7cfa0] hover:bg-[#d4b982]/20 transition"
                >
                  بازگشت به تقویم و انتخاب روز دیگر
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {activeDate === iranNow.date &&
                  slots.length > 0 &&
                  slots.every((s) => s.isBooked || s.isPassed || s.isUnavailable) && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-[#d4b982]/30 bg-[#d4b982]/10 p-4 text-center sm:text-right text-xs text-[#f0dcaf]">
                      <span>
                        تمامی نوبت‌های امروز به پایان رسیده یا رزرو شده‌اند.
                      </span>
                      <button
                        type="button"
                        onClick={handleSelectTomorrow}
                        className="champagne-btn shrink-0 rounded-xl px-4 py-2 text-xs font-black transition"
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

                {slots.some((s) => s.isUnavailable && s.unavailableNote) && (
                  <div className="rounded-2xl border border-[#d4b982]/20 bg-[#0d0d10] p-4 text-xs space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-[#e7cfa0]">
                      <Info className="h-3.5 w-3.5 text-[#d4b982]" aria-hidden="true" />
                      <span>یادداشت آرایشگر برای ساعات این روز:</span>
                    </div>
                    <div className="space-y-1">
                      {slots
                        .filter((s) => s.isUnavailable && s.unavailableNote)
                        .map((s) => (
                          <div
                            key={s.hour}
                            className="text-[#c7c2b7] text-[11px] flex items-start gap-1.5"
                          >
                            <span className="font-mono text-[#d4b982] shrink-0">
                              • ساعت {s.time}:
                            </span>
                            <span>{s.unavailableNote}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#d4b982]/15">
              <button
                type="button"
                onClick={() => goToStep(2)}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-3 text-xs font-semibold text-[#c7c2b7] hover:border-[#d4b982]/35 hover:text-white transition"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مرحله قبل</span>
              </button>

              <button
                type="button"
                onClick={() => goToStep(4)}
                disabled={!activeSelectedTime}
                className="champagne-btn flex items-center gap-2 rounded-2xl px-7 py-3 text-xs sm:text-sm font-black transition active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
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
          <div className="space-y-6 animate-fadeIn">
            <div>
              <h4
                ref={stepHeadingRef}
                tabIndex={-1}
                className="text-base font-black text-[#f8f5ee] flex items-center gap-2 outline-none"
              >
                <User className="h-4.5 w-4.5 text-[#d4b982]" aria-hidden="true" />
                <span>مشخصات و ثبت نهایی نوبت</span>
              </h4>
              <p className="text-xs text-[#9e9a92] mt-1">
                اطلاعات نوبت خود را بررسی و مشخصات تماس را جهت دریافت پیامک تایید وارد نمایید.
              </p>
            </div>

            {/* Order Summary Slab */}
            <div className="rounded-2xl border border-[#d4b982]/25 bg-[#0d0d10] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between border-b border-[#d4b982]/15 pb-3">
                <span className="text-xs font-black text-[#f8f5ee]">خلاصه رزرو نوبت</span>
                <span className="font-mono text-sm font-black text-[#e7cfa0]">
                  {currentServiceObj.price}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="flex items-center justify-between sm:flex-col sm:items-start p-3 rounded-xl bg-[#15151a] border border-white/[0.06]">
                  <span className="text-[#9e9a92] text-[11px]">خدمت انتخابی</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-bold text-[#f8f5ee]">{currentServiceObj.name}</span>
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#c7c2b7] hover:bg-[#d4b982]/15 hover:text-[#e7cfa0] transition"
                      aria-label="ویرایش خدمت"
                      title="ویرایش خدمت"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:flex-col sm:items-start p-3 rounded-xl bg-[#15151a] border border-white/[0.06]">
                  <span className="text-[#9e9a92] text-[11px]">تاریخ نوبت</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-bold text-[#f8f5ee]">
                      {selectedDayInfo?.fullPersian || formatPersianDate(activeDate)}
                    </span>
                    <button
                      type="button"
                      onClick={() => goToStep(1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#c7c2b7] hover:bg-[#d4b982]/15 hover:text-[#e7cfa0] transition"
                      aria-label="ویرایش تاریخ"
                      title="ویرایش تاریخ"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:flex-col sm:items-start p-3 rounded-xl bg-[#15151a] border border-white/[0.06]">
                  <span className="text-[#9e9a92] text-[11px]">ساعت نوبت</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-mono font-bold text-[#e7cfa0]">
                      ساعت {activeSelectedTime}
                    </span>
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#c7c2b7] hover:bg-[#d4b982]/15 hover:text-[#e7cfa0] transition"
                      aria-label="ویرایش ساعت"
                      title="ویرایش ساعت"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Customer Profile or Guest Input */}
            {hasSavedProfile ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d4b982]/25 bg-[#15151a] p-4 sm:p-5">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" aria-hidden="true" />
                    <span className="text-sm font-black text-[#f8f5ee]">{profile.name}</span>
                    <span className="font-mono text-xs text-[#a8a49c]" dir="ltr">
                      ({profile.phone})
                    </span>
                  </div>

                  {birthdayStatus?.discountEligible && (
                    <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#f0dcaf]">
                      <Sparkles className="h-3.5 w-3.5 text-[#d4b982] motion-safe:animate-pulse" aria-hidden="true" />
                      <span>۵۰٪ تخفیف هفته تولد برای این نوبت فعال است!</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="text-xs font-semibold text-[#d4b982] hover:text-[#f0dcaf] underline underline-offset-4 transition"
                >
                  تغییر مشخصات
                </button>
              </div>
            ) : (
              <div className="space-y-4 rounded-2xl border border-[#d4b982]/20 bg-[#15151a] p-4 sm:p-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="customer-name"
                      className="block text-xs font-bold text-[#e6e1d6] mb-1.5"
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
                      className="w-full rounded-xl border border-[#d4b982]/20 bg-[#0b0b0d] px-4 py-3 text-sm text-[#f4f1ea] placeholder-[#68645d] outline-none focus:border-[#d4b982] focus:ring-1 focus:ring-[#d4b982] transition"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="customer-phone"
                        className="block text-xs font-bold text-[#e6e1d6]"
                      >
                        شماره موبایل
                      </label>
                      <span
                        id="customer-phone-hint"
                        className="text-[11px] font-mono text-[#8d8980]"
                        dir="ltr"
                      >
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
                      aria-invalid={Boolean(
                        formError && !/^09\d{9}$/.test(cleanIranPhone(inputPhone))
                      )}
                      value={inputPhone}
                      onChange={(e) => {
                        setInputPhone(e.target.value);
                        if (formError) setFormError("");
                      }}
                      placeholder="09123456789"
                      className="w-full rounded-xl border border-[#d4b982]/20 bg-[#0b0b0d] px-4 py-3 text-left font-mono text-sm text-[#f4f1ea] placeholder-[#68645d] outline-none focus:border-[#d4b982] focus:ring-1 focus:ring-[#d4b982] transition"
                    />
                  </div>
                </div>

                {/* Optional Birthday */}
                <div className="pt-1">
                  {!showBirthdayPicker ? (
                    <button
                      type="button"
                      onClick={() => setShowBirthdayPicker(true)}
                      className="flex items-center gap-2 text-xs font-semibold text-[#e7cfa0] hover:text-[#f5e3ba] transition"
                    >
                      <Gift className="h-4 w-4 text-[#d4b982]" aria-hidden="true" />
                      <span>افزودن تاریخ تولد (۵۰٪ تخفیف هفته تولد)</span>
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    <div className="rounded-2xl border border-[#d4b982]/20 bg-[#0d0d10] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#f8f5ee] flex items-center gap-1.5">
                          <Gift className="h-4 w-4 text-[#d4b982]" aria-hidden="true" />
                          تاریخ تولد (اختیاری)
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowBirthdayPicker(false)}
                          className="text-[11px] text-[#c7c2b7] hover:text-white flex items-center gap-1"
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

            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <p className="text-xs text-[#9e9a92] text-center sm:text-right">
              تاییدیه نوبت و یادآوری ۳۰ دقیقه قبل به شماره موبایل شما پیامک می‌شود.
            </p>

            {/* Navigation & Submit CTA */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#d4b982]/15">
              <button
                type="button"
                onClick={() => goToStep(3)}
                className="flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.03] px-5 py-3.5 text-xs font-semibold text-[#c7c2b7] hover:border-[#d4b982]/35 hover:text-white transition"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مرحله قبل</span>
              </button>

              <button
                type="submit"
                disabled={isPending || !activeSelectedTime || !activeDate}
                className="champagne-btn flex w-full sm:flex-1 items-center justify-center rounded-2xl py-4 text-sm font-black active:scale-[0.99] disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                <span>
                  {isPending ? "در حال ثبت نوبت..." : "تایید و ثبت نهایی نوبت"}
                </span>
              </button>
            </div>
          </div>
        )}
      </form>
    </>
  );
}
