"use client";

import { useState, useTransition } from "react";
import { Gift, Plus, CheckCircle2 } from "lucide-react";
import { addCustomerBirthday } from "./actions";
import BirthdayPicker from "./BirthdayPicker";
import { parseBirthday } from "@/lib/birthday";
import { toPersianDigits } from "@/lib/booking";

export default function CustomerBirthdayEditor({
  phone,
  idPrefix,
  onSaved,
}: {
  phone: string;
  idPrefix: string;
  onSaved?: (birthday: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [birthday, setBirthday] = useState("");
  const [savedBirthday, setSavedBirthday] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function save() {
    if (!birthday) {
      setError("لطفاً روز و ماه تولد را انتخاب کنید.");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await addCustomerBirthday(phone, birthday);
      if (!result.success || !result.birthday) {
        setError(result.error || "ثبت تاریخ تولد انجام نشد.");
        return;
      }
      setSavedBirthday(result.birthday);
      setIsOpen(false);
      onSaved?.(result.birthday);
    });
  }

  if (savedBirthday) {
    const formatted = parseBirthday(savedBirthday)?.formatted ?? "";
    return (
      <div className="flex items-center gap-1.5 text-xs text-emerald-300" role="status">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>تولد ثبت شد: {toPersianDigits(formatted)}</span>
      </div>
    );
  }

  return (
    <div>
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/25 bg-purple-500/10 px-3 py-2 text-xs font-semibold text-purple-200 transition hover:bg-purple-500/20"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <Gift className="h-3.5 w-3.5" aria-hidden="true" />
          افزودن تاریخ تولد
        </button>
      ) : (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-3">
          <BirthdayPicker idPrefix={idPrefix} value={birthday} onChange={setBirthday} />
          {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={save}
              disabled={isPending}
              className="rounded-xl bg-purple-400 px-3 py-2 text-xs font-bold text-black transition hover:bg-purple-300 disabled:opacity-50"
            >
              {isPending ? "در حال ثبت…" : "ثبت تاریخ تولد"}
            </button>
            <button
              type="button"
              onClick={() => { setIsOpen(false); setError(""); }}
              disabled={isPending}
              className="rounded-xl border border-white/10 px-3 py-2 text-xs text-neutral-300 hover:bg-white/5 disabled:opacity-50"
            >
              انصراف
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
