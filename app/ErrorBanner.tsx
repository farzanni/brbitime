"use client";

import { useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";

/**
 * Reads the ?error= flag from the URL on the client so that the home page
 * itself stays statically renderable (a server-side `await searchParams`
 * would opt the whole route into dynamic rendering and disable edge caching).
 */
export default function ErrorBanner() {
  const error = useSearchParams().get("error");

  let message = "";
  if (error === "slot-taken") {
    message = "این ساعت به‌تازگی رزرو شده است. لطفاً زمان دیگری انتخاب کنید.";
  } else if (error === "slot-passed") {
    message = "زمان انتخابی گذشته است. لطفاً زمان دیگری انتخاب کنید.";
  } else if (error === "invalid") {
    message = "اطلاعات واردشده معتبر نیست. لطفاً فرم را بررسی و دوباره ارسال کنید.";
  }

  if (!message) return null;

  return (
    <div
      role="alert"
      className="mb-6 flex items-center gap-2.5 rounded-2xl border border-red-500/30 bg-red-950/50 p-4 text-sm text-red-200"
    >
      <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
