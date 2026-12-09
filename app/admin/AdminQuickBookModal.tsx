"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DayPicker, faIR } from "@daypicker/persian";
import "@daypicker/react/style.css";
import {
  SERVICES,
  getSlotsForService,
  formatPersianDate,
  toPersianDigits,
  normalizeDigits,
  getIranDateTime,
  type BookedAppointmentInfo,
  type UnavailableSlotInfo,
} from "@/lib/booking";
import { createAdminAppointment } from "@/app/actions";
import ModalDialog from "@/app/components/ModalDialog";
import {
  Calendar,
  Clock,
  Phone,
  Scissors,
  User,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  FileText,
  MessageSquare,
  Ban,
} from "lucide-react";

export interface QuickBookCustomer {
  id: number;
  name: string;
  phone: string;
  notes: string | null;
  total_visits: number;
}

interface AdminQuickBookModalProps {
  open: boolean;
  onClose: () => void;
  todayDate: string;
  customers: QuickBookCustomer[];
  initialDate?: string;
  initialTime?: string;
}

function addDaysToYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export default function AdminQuickBookModal({
  open,
  onClose,
  todayDate,
  customers,
  initialDate,
  initialTime,
}: AdminQuickBookModalProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [service, setService] = useState<string>(SERVICES[0]?.id ?? "haircut");
  const [date, setDate] = useState<string>(initialDate || todayDate);
  const [showFullCalendar, setShowFullCalendar] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string>(initialTime || "");
  const [name, setName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [sendSms, setSendSms] = useState<boolean>(true);
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");

  const [availabilityState, setAvailabilityState] = useState<{
    date: string;
    appointments: BookedAppointmentInfo[];
    unavailable: UnavailableSlotInfo[];
    isAllDayUnavailable: boolean;
    allDayNote: string | null;
  } | null>(null);

  const availabilityLoading = open && availabilityState?.date !== date;
  const isAllDayUnavailable =
    availabilityState?.date === date ? availabilityState.isAllDayUnavailable : false;
  const allDayNote =
    availabilityState?.date === date ? availabilityState.allDayNote : null;

  // Fetch live availability whenever modal is open or date changes
  useEffect(() => {
    if (!open || !date) return;
    let cancelled = false;

    fetch(`/api/availability?date=${encodeURIComponent(date)}&_=${Date.now()}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setAvailabilityState({
          date,
          appointments: Array.isArray(data.appointments) ? data.appointments : [],
          unavailable: Array.isArray(data.unavailable) ? data.unavailable : [],
          isAllDayUnavailable: Boolean(data.isAllDayUnavailable),
          allDayNote: data.allDayNote ?? null,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setAvailabilityState({
          date,
          appointments: [],
          unavailable: [],
          isAllDayUnavailable: false,
          allDayNote: null,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [open, date]);

  const slots = useMemo(() => {
    const bookedAppointments =
      availabilityState?.date === date ? availabilityState.appointments : [];
    const unavailableSlots =
      availabilityState?.date === date ? availabilityState.unavailable : [];

    return getSlotsForService(
      service,
      bookedAppointments,
      unavailableSlots,
      date,
      getIranDateTime()
    );
  }, [service, availabilityState, date]);

  const effectiveSelectedTime = useMemo(() => {
    if (!selectedTime) return "";
    const match = slots.find((s) => s.time === selectedTime);
    return match && !match.isBooked ? selectedTime : "";
  }, [slots, selectedTime]);

  const quickDates = useMemo(
    () => [
      { label: "امروز", value: todayDate },
      { label: "فردا", value: addDaysToYmd(todayDate, 1) },
      { label: "پس‌فردا", value: addDaysToYmd(todayDate, 2) },
    ],
    [todayDate]
  );

  const matchingCustomers = useMemo(() => {
    const query = normalizeDigits(name.trim().toLowerCase());
    const phoneQuery = normalizeDigits(phone.trim());
    if (!query && !phoneQuery) return customers.slice(0, 5);
    return customers
      .filter((c) => {
        const cName = c.name.toLowerCase();
        const cPhone = normalizeDigits(c.phone);
        return (
          (query && cName.includes(query)) ||
          (phoneQuery && cPhone.includes(phoneQuery))
        );
      })
      .slice(0, 6);
  }, [customers, name, phone]);

  const selectedDayObj = useMemo(() => {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(y, m - 1, d);
  }, [date]);

  const handleSelectCustomer = (c: QuickBookCustomer) => {
    setName(c.name);
    setPhone(c.phone);
    if (c.notes && !notes) {
      setNotes(c.notes);
    }
    setShowCustomerSuggestions(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!effectiveSelectedTime) {
      setErrorMsg("لطفاً یکی از ساعت‌های خالی را انتخاب کنید.");
      return;
    }

    const fd = new FormData();
    fd.set("service", service);
    fd.set("date", date);
    fd.set("time", effectiveSelectedTime);
    fd.set("name", name.trim());
    fd.set("phone", phone.trim());
    fd.set("notes", notes.trim());
    fd.set("sendSms", sendSms ? "true" : "false");

    startTransition(async () => {
      const res = await createAdminAppointment(fd);
      if (!res.ok) {
        setErrorMsg(res.error || "خطا در ثبت نوبت.");
        return;
      }

      setSuccessMsg(`نوبت ${name.trim()} برای ساعت ${effectiveSelectedTime} ثبت شد و در سایت به‌روزرسانی گردید.`);
      setSelectedTime("");
      setName("");
      setPhone("");
      setNotes("");
      router.refresh();

      setTimeout(() => {
        setSuccessMsg("");
        onClose();
      }, 900);
    });
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      ariaLabel="ثبت رزرو تلفنی یا حضوری"
      maxWidthClass="max-w-3xl"
    >
      <div
        dir="rtl"
        className="max-h-[90vh] overflow-y-auto rounded-3xl border border-neutral-800 bg-neutral-950 p-5 sm:p-7 text-white shadow-2xl"
      >
        {/* Header */}
        <div className="mb-5 flex items-center justify-between border-b border-neutral-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-400 border border-amber-400/25">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white">
                ثبت رزرو تلفنی / حضوری
              </h2>
              <p className="text-xs text-neutral-400">
                ساعت انتخابی بلافاصله در تقویم آنلاین سایت هم رزرو و مسدود می‌شود
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-neutral-400 hover:text-white hover:border-neutral-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-5 flex items-center gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs sm:text-sm text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mb-5 flex items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs sm:text-sm font-semibold text-emerald-300"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Step 1: Customer Info with Instant Autocomplete */}
          <div className="rounded-2xl border border-neutral-800/90 bg-neutral-900/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-bold text-amber-400">
                <User className="h-4 w-4" />
                ۱. مشخصات مشتری
              </span>
              {customers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCustomerSuggestions((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-amber-300 transition"
                >
                  <Search className="h-3 w-3" />
                  <span>{showCustomerSuggestions ? "بستن لیست مشتریان" : "انتخاب از مشتریان قبلی"}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="quick-name" className="mb-1 block text-xs text-neutral-300">
                  نام و نام خانوادگی
                </label>
                <input
                  id="quick-name"
                  required
                  value={name}
                  onFocus={() => {
                    if (customers.length > 0) setShowCustomerSuggestions(true);
                  }}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (customers.length > 0) setShowCustomerSuggestions(true);
                  }}
                  placeholder="مثلاً: علی رضایی"
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3.5 py-3 text-sm text-white placeholder-neutral-500 outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label htmlFor="quick-phone" className="mb-1 block text-xs text-neutral-300">
                  شماره موبایل
                </label>
                <input
                  id="quick-phone"
                  required
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09123456789"
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3.5 py-3 text-left font-mono text-sm text-white placeholder-neutral-500 outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {showCustomerSuggestions && matchingCustomers.length > 0 && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-2 space-y-1 max-h-40 overflow-y-auto">
                <p className="px-2 py-1 text-[10px] font-semibold text-neutral-500">
                  مشتریان ثبت‌شده (برای تکمیل خودکار فرم کلیک کنید):
                </p>
                {matchingCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCustomer(c)}
                    className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-right text-xs hover:bg-neutral-900 transition"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{c.name}</span>
                      {c.total_visits > 0 && (
                        <span className="rounded bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                          {toPersianDigits(String(c.total_visits))} مراجعه
                        </span>
                      )}
                    </div>
                    <span dir="ltr" className="font-mono text-neutral-400">
                      {c.phone}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Service */}
          <div className="space-y-2.5">
            <span className="flex items-center gap-2 text-xs font-bold text-amber-400">
              <Scissors className="h-4 w-4" />
              ۲. انتخاب خدمت
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SERVICES.map((s) => {
                const active = service === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setService(s.id)}
                    className={`rounded-xl border p-2.5 text-right transition ${
                      active
                        ? "border-amber-400 bg-amber-400/15 text-white shadow-sm shadow-amber-400/10"
                        : "border-neutral-800 bg-neutral-900/70 text-neutral-300 hover:border-neutral-700"
                    }`}
                  >
                    <div className="text-xs font-bold leading-snug">{s.name}</div>
                    {s.duration && (
                      <div className="mt-1 text-[10px] text-neutral-400">{s.duration}</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Date */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-bold text-amber-400">
                <Calendar className="h-4 w-4" />
                ۳. انتخاب تاریخ ({formatPersianDate(date)})
              </span>
              <button
                type="button"
                onClick={() => setShowFullCalendar((v) => !v)}
                className="text-xs font-semibold text-neutral-300 hover:text-amber-300 underline-offset-4 hover:underline transition"
              >
                {showFullCalendar ? "بستن تقویم" : "انتخاب از تقویم کامل"}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {quickDates.map((d) => {
                const active = date === d.value;
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => {
                      setDate(d.value);
                      setShowFullCalendar(false);
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-center transition ${
                      active
                        ? "border-amber-400 bg-amber-400 text-neutral-950 font-black"
                        : "border-neutral-800 bg-neutral-900 text-neutral-200 hover:border-neutral-700 font-semibold"
                    }`}
                  >
                    <div className="text-sm">{d.label}</div>
                    <div className={`text-[10px] mt-0.5 ${active ? "text-neutral-800" : "text-neutral-400"}`}>
                      {formatPersianDate(d.value)}
                    </div>
                  </button>
                );
              })}
            </div>

            {showFullCalendar && (
              <div className="flex justify-center rounded-2xl border border-neutral-800 bg-neutral-900/60 p-3">
                <DayPicker
                  mode="single"
                  locale={faIR}
                  dir="rtl"
                  selected={selectedDayObj}
                  onSelect={(day) => {
                    if (!day) return;
                    const y = day.getFullYear();
                    const m = String(day.getMonth() + 1).padStart(2, "0");
                    const dNum = String(day.getDate()).padStart(2, "0");
                    setDate(`${y}-${m}-${dNum}`);
                    setShowFullCalendar(false);
                  }}
                  disabled={{
                    before: new Date(`${todayDate}T00:00:00`),
                  }}
                />
              </div>
            )}
          </div>

          {/* Step 4: Time Slot */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-bold text-amber-400">
                <Clock className="h-4 w-4" />
                ۴. انتخاب ساعت
              </span>
              {availabilityLoading && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                  در حال بررسی ساعت‌های خالی...
                </span>
              )}
            </div>

            {isAllDayUnavailable ? (
              <div className="flex items-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
                <Ban className="h-4 w-4 shrink-0" />
                <span>
                  کل این روز مسدود شده است{allDayNote ? `: ${allDayNote}` : "."}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {slots.map((slot) => {
                  const isSelected = effectiveSelectedTime === slot.time;
                  const disabled = slot.isBooked;

                  return (
                    <button
                      key={slot.hour}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedTime(slot.time)}
                      className={`relative rounded-xl border py-2.5 px-2 text-center transition ${
                        disabled
                          ? "border-neutral-800/60 bg-neutral-900/30 text-neutral-600 cursor-not-allowed line-through"
                          : isSelected
                          ? "border-amber-400 bg-amber-400 text-neutral-950 font-black shadow-lg shadow-amber-400/20"
                          : "border-neutral-800 bg-neutral-900 text-white hover:border-amber-400/50 hover:bg-neutral-800 font-bold"
                      }`}
                    >
                      <div className="font-mono text-base">{slot.time}</div>
                      <div className="mt-0.5 text-[10px]">
                        {slot.isUnavailable ? (
                          <span className="text-red-400">مسدود</span>
                        ) : slot.isBooked ? (
                          <span className="text-neutral-500">پر شده</span>
                        ) : slot.isPassed ? (
                          <span className={isSelected ? "text-neutral-800" : "text-amber-400/80"}>
                            گذشته (آزاد)
                          </span>
                        ) : (
                          <span className={isSelected ? "text-neutral-900" : "text-emerald-400"}>
                            خالی
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Optional Note & SMS Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-3.5">
            <div>
              <label htmlFor="quick-note" className="mb-1 flex items-center gap-1.5 text-xs text-neutral-300">
                <FileText className="h-3.5 w-3.5 text-neutral-400" />
                یادداشت کوتاه (اختیاری)
              </label>
              <input
                id="quick-note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="مثلاً: فید متوسط، رزرو تلفنی..."
                className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-white placeholder-neutral-500 outline-none focus:border-amber-400"
              />
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer rounded-xl border border-neutral-800 bg-neutral-950 px-3.5 py-2.5 text-xs text-neutral-200 hover:border-neutral-700 transition sm:mt-5">
              <input
                type="checkbox"
                checked={sendSms}
                onChange={(e) => setSendSms(e.target.checked)}
                className="h-4 w-4 rounded accent-amber-400"
              />
              <MessageSquare className="h-4 w-4 text-amber-400 shrink-0" />
              <span>ارسال پیامک تأیید برای مشتری</span>
            </label>
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-neutral-800 bg-neutral-900 px-5 py-3 text-sm font-semibold text-neutral-300 hover:bg-neutral-800 transition"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isPending || !effectiveSelectedTime || isAllDayUnavailable}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-black text-neutral-950 shadow-lg shadow-amber-400/20 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed transition active:scale-[0.99]"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>در حال ثبت...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>ثبت نهایی نوبت</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
