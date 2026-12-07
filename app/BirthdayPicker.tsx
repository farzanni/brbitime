"use client";

import { useState } from "react";
import {
  PERSIAN_MONTHS,
  parseBirthday,
  formatNormalizedBirthday,
  checkBirthdayStatus,
} from "@/lib/birthday";
import { toPersianDigits } from "@/lib/booking";
import { Sparkles, Gift } from "lucide-react";

interface BirthdayPickerProps {
  value?: string;
  onChange: (normalizedValue: string) => void;
  className?: string;
}

export default function BirthdayPicker({
  value,
  onChange,
  className = "",
}: BirthdayPickerProps) {
  const initial = parseBirthday(value);

  const [month, setMonth] = useState<number | "">(initial?.month ?? "");
  const [day, setDay] = useState<number | "">(initial?.day ?? "");
  const [year, setYear] = useState<number | "">(initial?.year ?? "");
  const [prevValue, setPrevValue] = useState(value);

  if (value !== prevValue) {
    setPrevValue(value);
    const parsed = parseBirthday(value);
    if (parsed) {
      setMonth(parsed.month);
      setDay(parsed.day);
      setYear(parsed.year ?? "");
    }
  }

  const selectedMonthObj = typeof month === "number" ? PERSIAN_MONTHS[month - 1] : null;
  const maxDays = selectedMonthObj ? selectedMonthObj.days : 31;

  const daysList = Array.from({ length: maxDays }, (_, i) => i + 1);
  const yearsList = Array.from({ length: 69 }, (_, i) => 1330 + i).reverse();

  function handleMonthChange(newMonth: number | "") {
    setMonth(newMonth);
    if (typeof newMonth === "number" && typeof day === "number") {
      const mObj = PERSIAN_MONTHS[newMonth - 1];
      const validDay = day > mObj.days ? mObj.days : day;
      if (validDay !== day) {
        setDay(validDay);
      }
      const normalized = formatNormalizedBirthday(
        newMonth,
        validDay,
        typeof year === "number" ? year : null
      );
      onChange(normalized);
    } else if (newMonth === "") {
      onChange("");
    }
  }

  function handleDayChange(newDay: number | "") {
    setDay(newDay);
    if (typeof month === "number" && typeof newDay === "number") {
      const normalized = formatNormalizedBirthday(
        month,
        newDay,
        typeof year === "number" ? year : null
      );
      onChange(normalized);
    } else if (newDay === "") {
      onChange("");
    }
  }

  function handleYearChange(newYear: number | "") {
    setYear(newYear);
    if (typeof month === "number" && typeof day === "number") {
      const normalized = formatNormalizedBirthday(
        month,
        day,
        typeof newYear === "number" ? newYear : null
      );
      onChange(normalized);
    }
  }

  const normalizedCurrent =
    typeof month === "number" && typeof day === "number"
      ? formatNormalizedBirthday(month, day, typeof year === "number" ? year : null)
      : "";

  const birthdayStatus = normalizedCurrent ? checkBirthdayStatus(normalizedCurrent) : null;

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label
            htmlFor="birthday-day-select"
            className="block text-[11px] text-zinc-400 mb-1.5 font-medium"
          >
            روز تولد
          </label>
          <select
            id="birthday-day-select"
            value={day}
            onChange={(e) => handleDayChange(e.target.value ? Number(e.target.value) : "")}
            className="w-full appearance-none rounded-xl border border-white/15 bg-black/80 px-3 py-2.5 text-center text-xs font-bold text-white shadow-inner focus:border-white focus:outline-none transition cursor-pointer"
          >
            <option value="" className="bg-zinc-950 text-zinc-400">
              روز
            </option>
            {daysList.map((d) => (
              <option key={d} value={d} className="bg-zinc-950 text-white">
                {toPersianDigits(String(d))}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="birthday-month-select"
            className="block text-[11px] text-zinc-400 mb-1.5 font-medium"
          >
            ماه تولد
          </label>
          <select
            id="birthday-month-select"
            value={month}
            onChange={(e) => handleMonthChange(e.target.value ? Number(e.target.value) : "")}
            className="w-full appearance-none rounded-xl border border-white/15 bg-black/80 px-3 py-2.5 text-center text-xs font-bold text-white shadow-inner focus:border-white focus:outline-none transition cursor-pointer"
          >
            <option value="" className="bg-zinc-950 text-zinc-400">
              ماه
            </option>
            {PERSIAN_MONTHS.map((m) => (
              <option key={m.id} value={m.id} className="bg-zinc-950 text-white">
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="birthday-year-select"
            className="block text-[11px] text-zinc-400 mb-1.5 font-medium"
          >
            سال <span className="text-[10px] text-zinc-500">(اختیاری)</span>
          </label>
          <select
            id="birthday-year-select"
            value={year}
            onChange={(e) => handleYearChange(e.target.value ? Number(e.target.value) : "")}
            className="w-full appearance-none rounded-xl border border-white/15 bg-black/80 px-3 py-2.5 text-center text-xs font-bold text-white shadow-inner focus:border-white focus:outline-none transition cursor-pointer"
          >
            <option value="" className="bg-zinc-950 text-zinc-400">
              —
            </option>
            {yearsList.map((y) => (
              <option key={y} value={y} className="bg-zinc-950 text-white">
                {toPersianDigits(String(y))}
              </option>
            ))}
          </select>
        </div>
      </div>

      {birthdayStatus && (
        <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">ثبت باشگاه مشتریان:</span>
            <span className="font-bold text-white flex items-center gap-1.5">
              <Gift className="h-3.5 w-3.5 text-white" aria-hidden="true" />
              {toPersianDigits(birthdayStatus.formattedDate)}
            </span>
          </div>

          {birthdayStatus.isBirthdayWeek ? (
            <div className="carrara-surface mt-2.5 flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-black text-black">
              <Sparkles className="h-3.5 w-3.5 text-black motion-safe:animate-pulse" aria-hidden="true" />
              <span>هفته تولد شماست! ۵۰٪ تخفیف ویژه برای شما فعال شد.</span>
            </div>
          ) : (
            <p className="mt-1.5 text-[11px] text-zinc-400 leading-relaxed">
              در هفته مصادف با {toPersianDigits(birthdayStatus.formattedDate)}، ۵۰٪ تخفیف ویژه روی خدمات سالن به شما تعلق می‌گیرد.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
