"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import {
  Phone,
  User,
  Gift,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Scissors,
  Lock,
  X,
} from "lucide-react";
import {
  getSavedCustomerProfile,
  getCustomerProfileServerSnapshot,
  subscribeCustomerProfile,
  saveCustomerProfile,
  type CustomerProfile,
} from "@/lib/customerCache";
import { normalizeDigits, cleanIranPhone, toPersianDigits } from "@/lib/booking";
import { registerCustomer } from "./actions";
import { parseBirthday } from "@/lib/birthday";
import BirthdayPicker from "./BirthdayPicker";
import ModalDialog from "./components/ModalDialog";

interface Props {
  onProfileLoaded?: (profile: CustomerProfile) => void;
  isOpenExternal?: boolean;
  onCloseExternal?: () => void;
}

function ModalContent({
  profile,
  onClose,
  onProfileLoaded,
}: {
  profile: CustomerProfile;
  onClose: () => void;
  onProfileLoaded?: (profile: CustomerProfile) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [phoneInput, setPhoneInput] = useState(profile.phone || "");
  const [nameInput, setNameInput] = useState(profile.name || "");
  const [birthdayInput, setBirthdayInput] = useState(profile.birthday || "");
  const [errorMsg, setErrorMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleNextStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = cleanIranPhone(phoneInput);
    if (!/^09\d{9}$/.test(cleanPhone)) {
      setErrorMsg("لطفاً شماره موبایل ۱۱ رقمی معتبر (مثل ۰۹۱۲۳۴۵۶۷۸۹) وارد کنید.");
      return;
    }
    setErrorMsg("");
    setPhoneInput(cleanPhone);
    setStep(2);
  };

  const handleNextStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      setErrorMsg("لطفاً نام و نام خانوادگی معتبر (بین ۲ تا ۸۰ نویسه) وارد کنید.");
      return;
    }
    setErrorMsg("");
    setStep(3);
  };

  const handleCompleteSubscription = () => {
    const cleanPhone = cleanIranPhone(phoneInput);
    const cleanName = nameInput.trim();
    const cleanBirthday = profile.birthday || normalizeDigits(birthdayInput.trim());

    setErrorMsg("");
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("phone", cleanPhone);
        formData.set("name", cleanName);
        formData.set("birthday", cleanBirthday);

        const res = await registerCustomer(formData);
        if (!res?.success) {
          setErrorMsg(res?.error || "خطا در ثبت اطلاعات.");
          return;
        }

        const updated: CustomerProfile = {
          phone: cleanPhone,
          name: cleanName,
          birthday: cleanBirthday,
          isSubscribed: true,
        };

        saveCustomerProfile(updated);
        if (onProfileLoaded) onProfileLoaded(updated);

        onClose();
      } catch {
        setErrorMsg("خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.");
      }
    });
  };

  return (
    <div
      dir="rtl"
      className="relative w-full overflow-hidden rounded-3xl border border-white/15 bg-[#0c0c0c] p-6 shadow-2xl"
    >
      {/* Header & Steps */}
      <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Scissors className="h-4 w-4 text-white" aria-hidden="true" />
          <h1 id="onboarding-modal-title" className="text-xs font-bold text-white">
            ثبت اطلاعات مشتری
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-mono" aria-label={`مرحله ${toPersianDigits(String(step))} از ۳`}>
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                step >= 1 ? "bg-white text-black" : "bg-white/10 text-neutral-400"
              }`}
            >
              ۱
            </span>
            <span className="text-neutral-700" aria-hidden="true">─</span>
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                step >= 2 ? "bg-white text-black" : "bg-white/10 text-neutral-400"
              }`}
            >
              ۲
            </span>
            <span className="text-neutral-700" aria-hidden="true">─</span>
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                step === 3 ? "bg-white text-black" : "bg-white/10 text-neutral-400"
              }`}
            >
              ۳
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره مشخصات"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/5 text-neutral-300 hover:bg-white/15 hover:text-white transition"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-200"
        >
          {errorMsg}
        </div>
      )}

      {/* STEP 1: Phone */}
      {step === 1 && (
        <form onSubmit={handleNextStep1} className="space-y-4">
          <div>
            <div className="mb-1 flex items-center justify-between gap-1.5">
              <label htmlFor="modal-phone" className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Phone className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
                <span>شماره موبایل</span>
              </label>
              <span id="modal-phone-hint" className="text-[11px] font-mono text-neutral-400" dir="ltr">
                09123456789
              </span>
            </div>
            <input
              id="modal-phone"
              required
              autoFocus
              type="tel"
              dir="ltr"
              inputMode="numeric"
              autoComplete="tel"
              enterKeyHint="next"
              aria-describedby="modal-phone-hint"
              aria-invalid={Boolean(errorMsg)}
              placeholder="09123456789"
              value={phoneInput}
              onChange={(e) => {
                setPhoneInput(e.target.value);
                if (errorMsg) setErrorMsg("");
              }}
              className="w-full rounded-xl border border-white/15 bg-black/60 p-3 text-left font-mono text-sm text-white placeholder-neutral-500 outline-none focus:border-white focus:ring-1 focus:ring-white transition"
            />
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white p-3 font-bold text-xs text-black hover:bg-neutral-200 active:scale-[0.99] transition"
          >
            <span>مرحله بعد</span>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>
      )}

      {/* STEP 2: Name */}
      {step === 2 && (
        <form onSubmit={handleNextStep2} className="space-y-4">
          <div>
            <div className="mb-1 flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
              <label htmlFor="modal-name" className="text-xs font-bold text-white">
                نام و نام خانوادگی
              </label>
            </div>
            <input
              id="modal-name"
              required
              autoFocus
              type="text"
              maxLength={80}
              autoComplete="name"
              enterKeyHint="next"
              aria-invalid={Boolean(errorMsg)}
              placeholder="مثال: علی رضایی"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (errorMsg) setErrorMsg("");
              }}
              className="w-full rounded-xl border border-white/15 bg-black/60 p-3 text-sm text-white placeholder-neutral-500 outline-none focus:border-white focus:ring-1 focus:ring-white transition"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStep(1);
              }}
              aria-label="بازگشت به مرحله شماره موبایل"
              className="flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs text-neutral-300 hover:text-white transition"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="submit"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white p-3 font-bold text-xs text-black hover:bg-neutral-200 active:scale-[0.99] transition"
            >
              <span>مرحله بعد</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      )}

      {/* STEP 3: Birthday */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Gift className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
              <span className="text-xs font-bold text-white">
                تاریخ تولد (اختیاری)
              </span>
            </div>
            <span className="text-[10px] text-purple-300 font-semibold">
              اصلاح رایگان در روز تولد
            </span>
          </div>

          {profile.birthday ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-right space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-400">ثبت‌شده:</span>
                <span className="inline-flex items-center gap-1 text-[10px] text-neutral-400">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  قفل شده
                </span>
              </div>
              <p className="font-bold text-sm text-white flex items-center gap-1.5">
                <Gift className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
                {toPersianDigits(parseBirthday(profile.birthday)?.formatted || profile.birthday)}
              </p>
            </div>
          ) : (
            <BirthdayPicker
              value={birthdayInput}
              onChange={(val) => setBirthdayInput(val)}
            />
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStep(2);
              }}
              aria-label="بازگشت به مرحله نام"
              className="flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs text-neutral-300 hover:text-white transition"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleCompleteSubscription}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white p-3 font-bold text-xs text-black hover:bg-neutral-200 transition disabled:opacity-40"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{isPending ? "در حال ثبت..." : "تأیید و ذخیره"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CustomerOnboardingModal({
  onProfileLoaded,
  isOpenExternal,
  onCloseExternal,
}: Props) {
  const profile = useSyncExternalStore(
    subscribeCustomerProfile,
    getSavedCustomerProfile,
    getCustomerProfileServerSnapshot
  );

  const isOpen = Boolean(isOpenExternal);

  return (
    <ModalDialog
      open={isOpen}
      onClose={() => {
        if (onCloseExternal) onCloseExternal();
      }}
      labelledBy="onboarding-modal-title"
      maxWidthClass="max-w-md"
    >
      <ModalContent
        key={profile.phone || "new"}
        profile={profile}
        onClose={() => {
          if (onCloseExternal) onCloseExternal();
        }}
        onProfileLoaded={onProfileLoaded}
      />
    </ModalDialog>
  );
}
