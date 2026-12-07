"use client";

import { useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";

export default function ErrorBanner() {
  const error = useSearchParams().get("error");

  let message = "";
  if (error === "slot-taken") {
    message = "این ساعت همین الان توسط شخص دیگری رزرو شد. لطفاً ساعت دیگری انتخاب کنید.";
  } else if (error === "slot-passed") {
    message = "زمان انتخابی شما گذشته است. لطفاً ساعت دیگری انتخاب کنید.";
  } else if (error === "invalid") {
    message = "اطلاعات واردشده معتبر نیست. لطفاً فرم را بررسی کنید.";
  }

  if (!message) return null;

  return (
    <div
      role="alert"
      className="mb-6 flex items-center gap-3 rounded-2xl border border-rose-500/35 bg-rose-950/55 p-4 text-sm font-medium text-rose-200 shadow-xl backdrop-blur-xl"
    >
      <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
