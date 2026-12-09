import { SHOP } from "@/lib/shop";
import { formatPersianDate, normalizeDigits, toPersianDigits } from "@/lib/booking";

export const SMS_SITE_URL = process.env.SMS_SITE_URL?.trim() || "moocutt.ir";

export interface BookingSmsPayload {
  customerName: string;
  customerPhone: string;
  serviceName: string;
  date: string;
  time: string;
  notifyBarber?: boolean;
}

export type SmsProvider = "kavenegar" | "farazsms" | "mock";

function getProvider(): SmsProvider {
  const envProvider = (process.env.SMS_PROVIDER ?? "").toLowerCase();
  if (envProvider === "kavenegar" || process.env.KAVENEGAR_API_KEY) return "kavenegar";
  if (envProvider === "farazsms" || process.env.FARAZSMS_API_KEY || process.env.IPPANEL_API_KEY) return "farazsms";
  return "mock";
}

function getSmsSender(): string | undefined {
  const raw = process.env.SMS_SENDER?.trim();
  if (!raw) return undefined;
  const normalized = normalizeDigits(raw);
  return normalized || undefined;
}

/**
 * Returns barber notification phone numbers.
 * Defaults to 09376802989 (allowed account number) for test/notifications. Supports comma-separated list.
 */
export function getBarberPhones(): string[] {
  const raw = process.env.BARBER_PHONE?.trim() || "09376802989";
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

async function sendKavenegarSms(apiKey: string, receptor: string, message: string, sender?: string) {
  try {
    const params = new URLSearchParams({
      receptor,
      message,
      ...(sender && { sender }),
    });
    const res = await fetch(`https://api.kavenegar.com/v1/${apiKey}/sms/send.json`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json().catch(() => null)) as {
      return?: { status: number; message: string };
      entries?: Array<{ messageid: number; status: number; statustext: string; receptor: string }>;
    } | null;

    if (!res.ok || (json && json.return && json.return.status !== 200)) {
      console.error(
        `[Kavenegar SMS Error] Status ${json?.return?.status ?? res.status} for ${receptor}:`,
        json?.return?.message ?? "Unknown error"
      );
      return { ok: false, error: json?.return?.message ?? `HTTP ${res.status}` };
    } else {
      console.log(`[Kavenegar SMS Success] Sent to ${receptor} (ID: ${json?.entries?.[0]?.messageid})`);
      return { ok: true, messageId: json?.entries?.[0]?.messageid };
    }
  } catch (error) {
    console.error(`[Kavenegar SMS Network Error] Failed to send to ${receptor}:`, error);
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export interface PatternSmsTokens {
  token: string;
  token2?: string;
  token3?: string;
  token10?: string;
  token20?: string;
}

/**
 * Kavenegar verify/lookup rejects spaces, newlines, and underscores in token/token2/token3 (error 431).
 */
export function sanitizeLookupToken(raw: string): string {
  const cleaned = raw
    .replace(/[\s_\u200c\r\n]+/g, ".")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+|\.+$/g, "");
  return cleaned || "-";
}

/**
 * Kavenegar token10 allows up to 5 spaces and token20 allows up to 8 spaces.
 */
export function sanitizeLookupSpacedToken(raw: string, maxSpaces: number): string {
  const normalized = raw.replace(/[_\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (!normalized) return "-";
  const words = normalized.split(" ");
  if (words.length <= maxSpaces + 1) return normalized;
  return [...words.slice(0, maxSpaces), words.slice(maxSpaces).join(".")].join(" ");
}

async function sendKavenegarLookup(
  apiKey: string,
  receptor: string,
  template: string,
  tokens: PatternSmsTokens
): Promise<{ ok: boolean; error?: string; messageId?: number | string }> {
  try {
    const body = new URLSearchParams({
      receptor,
      template: template.trim(),
      token: sanitizeLookupToken(tokens.token),
    });
    if (tokens.token2?.trim()) body.set("token2", sanitizeLookupToken(tokens.token2));
    if (tokens.token3?.trim()) body.set("token3", sanitizeLookupToken(tokens.token3));
    if (tokens.token10?.trim()) body.set("token10", sanitizeLookupSpacedToken(tokens.token10, 5));
    if (tokens.token20?.trim()) body.set("token20", sanitizeLookupSpacedToken(tokens.token20, 8));

    const res = await fetch(`https://api.kavenegar.com/v1/${apiKey}/verify/lookup.json`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json().catch(() => null)) as {
      return?: { status: number; message: string };
      entries?: Array<{ messageid: number; status: number; statustext: string; receptor: string }>;
    } | null;

    if (!res.ok || (json && json.return && json.return.status !== 200)) {
      console.error(
        `[Kavenegar Lookup Error] Status ${json?.return?.status ?? res.status} for ${receptor} (${template}):`,
        json?.return?.message ?? "Unknown error"
      );
      return { ok: false, error: json?.return?.message ?? `HTTP ${res.status}` };
    }

    console.log(`[Kavenegar Lookup Success] Sent to ${receptor} via "${template}" (ID: ${json?.entries?.[0]?.messageid})`);
    return { ok: true, messageId: json?.entries?.[0]?.messageid };
  } catch (error) {
    console.error(`[Kavenegar Lookup Network Error] Failed for ${receptor}:`, error);
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Sends a pattern/lookup SMS (no dedicated line needed on Kavenegar Advanced Service).
 * Never throws — returns status object.
 */
export async function sendDirectPatternSms(
  phone: string,
  template: string,
  tokens: PatternSmsTokens
): Promise<{ ok: boolean; error?: string; messageId?: number | string }> {
  const provider = getProvider();

  if (provider === "kavenegar") {
    const apiKey = process.env.KAVENEGAR_API_KEY ?? "";
    if (!apiKey) return { ok: false, error: "KAVENEGAR_API_KEY تنظیم نشده است" };
    return await sendKavenegarLookup(apiKey, phone, template, tokens);
  }

  console.log(`[SMS MOCK PATTERN] Receptor: ${phone} | Template: ${template} | Tokens:`, tokens);
  return { ok: true, messageId: `mock-pattern-${Date.now()}` };
}

async function sendFarazSms(apiKey: string, receptor: string, message: string, sender: string) {
  try {
    const res = await fetch("https://edge.ippanel.com/api/v1/sms/send/webservice/single", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `AccessKey ${apiKey}`,
      },
      body: JSON.stringify({
        recipient: [receptor],
        sender: sender,
        message: message,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json().catch(() => null)) as {
      status?: string | number;
      message?: string;
      data?: { message_id?: number | string };
    } | null;

    if (!res.ok) {
      console.error(`[FarazSMS Error] Status ${res.status} for ${receptor}:`, json?.message ?? "Unknown error");
      return { ok: false, error: json?.message ?? `HTTP ${res.status}` };
    }
    return { ok: true, messageId: json?.data?.message_id };
  } catch (error) {
    console.error(`[FarazSMS Network Error] Failed to send to ${receptor}:`, error);
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Sends a single direct SMS using configured provider (Kavenegar, FarazSMS, or Mock).
 * Never throws — returns status object.
 */
export async function sendDirectSms(
  phone: string,
  message: string
): Promise<{ ok: boolean; error?: string; messageId?: number | string }> {
  const provider = getProvider();
  const sender = getSmsSender();

  if (provider === "kavenegar") {
    const apiKey = process.env.KAVENEGAR_API_KEY ?? "";
    const res = await sendKavenegarSms(apiKey, phone, message, sender);
    return res ?? { ok: false, error: "No response from Kavenegar" };
  } else if (provider === "farazsms") {
    const apiKey = process.env.FARAZSMS_API_KEY || process.env.IPPANEL_API_KEY || "";
    const originPhone = sender || "+983000505";
    return await sendFarazSms(apiKey, phone, message, originPhone);
  } else {
    console.log(`[SMS MOCK DIRECT] Receptor: ${phone} | Content: ${message}`);
    return { ok: true, messageId: `mock-${Date.now()}` };
  }
}

/**
 * Sends booking confirmation SMS to customer and notification to barber.
 * Never throws — SMS failure must never fail a confirmed booking.
 */
export async function sendBookingSms(payload: BookingSmsPayload): Promise<void> {
  const provider = getProvider();
  const shopName = SHOP.name || "سالن پیرایش";
  const sender = getSmsSender();
  const barberPhones = getBarberPhones();

  const formattedDate = formatPersianDate(payload.date);

  const customerMessage = `سلام ${payload.customerName} عزیز، نوبت شما در سالن ${shopName} برای خدمت ${payload.serviceName} در تاریخ ${formattedDate} ساعت ${payload.time} با موفقیت ثبت شد.\nمشاهده یا لغو نوبت: ${SMS_SITE_URL}/my`;
  const barberMessage = `نوبت جدید: ${payload.customerName} | ${payload.serviceName} | ${formattedDate} ساعت ${payload.time} | تماس: ${payload.customerPhone}`;
  const shouldNotifyBarber = payload.notifyBarber !== false;

  try {
    if (provider === "kavenegar") {
      const apiKey = process.env.KAVENEGAR_API_KEY ?? "";
      const template = process.env.KAVENEGAR_PATTERN_BOOKING?.trim();
      const barberTemplate = process.env.KAVENEGAR_PATTERN_BARBER_BOOKING?.trim();

      // 1. Send SMS to customer
      if (template) {
        await sendKavenegarLookup(apiKey, payload.customerPhone, template, {
          token: payload.time,
          token10: payload.customerName,
          token20: `${formattedDate} - ${payload.serviceName}`,
        });
      } else {
        await sendKavenegarSms(apiKey, payload.customerPhone, customerMessage, sender);
      }

      // 2. Notify Barber
      if (shouldNotifyBarber) {
        for (const barberPhone of barberPhones) {
          if (barberTemplate) {
            await sendKavenegarLookup(apiKey, barberPhone, barberTemplate, {
              token: payload.customerPhone,
              token10: payload.customerName,
              token20: `${formattedDate} ساعت ${payload.time} (${payload.serviceName})`,
            });
          } else {
            await sendKavenegarSms(apiKey, barberPhone, barberMessage, sender);
          }
        }
      }
    } else if (provider === "farazsms") {
      const apiKey = process.env.FARAZSMS_API_KEY || process.env.IPPANEL_API_KEY || "";
      const patternCode = process.env.FARAZSMS_PATTERN_BOOKING;
      const originPhone = sender || "+983000505";

      if (patternCode) {
        await fetch("https://edge.ippanel.com/api/v1/pattern/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `AccessKey ${apiKey}`,
          },
          body: JSON.stringify({
            pattern_code: patternCode,
            originator: originPhone,
            recipient: payload.customerPhone,
            values: {
              name: payload.customerName,
              service: payload.serviceName,
              date: formattedDate,
              time: payload.time,
            },
          }),
          signal: AbortSignal.timeout(8000),
        });
      } else {
        await fetch("https://edge.ippanel.com/api/v1/sms/send/webservice/single", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `AccessKey ${apiKey}`,
          },
          body: JSON.stringify({
            recipient: [payload.customerPhone],
            sender: originPhone,
            message: customerMessage,
          }),
          signal: AbortSignal.timeout(8000),
        });
      }

      // Notify Barber
      if (shouldNotifyBarber) {
        for (const barberPhone of barberPhones) {
          await fetch("https://edge.ippanel.com/api/v1/sms/send/webservice/single", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `AccessKey ${apiKey}`,
            },
            body: JSON.stringify({
              recipient: [barberPhone],
              sender: originPhone,
              message: barberMessage,
            }),
            signal: AbortSignal.timeout(8000),
          });
        }
      }
    } else {
      console.log(`[SMS MOCK] Customer (${payload.customerPhone}): ${customerMessage}`);
      if (shouldNotifyBarber) {
        for (const barberPhone of barberPhones) {
          console.log(`[SMS MOCK] Barber (${barberPhone}): ${barberMessage}`);
        }
      }
    }
  } catch (err) {
    console.error("SMS notification failed:", err);
  }
}

export interface ReminderSmsPayload {
  customerName: string;
  customerPhone: string;
  serviceName: string;
  date: string;
  time: string;
  minutesUntil?: number;
}

/**
 * Sends a 30-minute appointment reminder SMS to the customer.
 * Never throws — SMS failure must never crash cron or caller.
 */
export async function sendAppointmentReminderSms(payload: ReminderSmsPayload): Promise<boolean> {
  const provider = getProvider();
  const shopName = SHOP.name || "مو کات";
  const sender = getSmsSender();

  const customerMessage = `سلام ${payload.customerName} عزیز،\nیادآوری نوبت: زمان حضور شما در سالن ${shopName} تا ${toPersianDigits(String(payload.minutesUntil ?? 30))} دقیقه دیگر (ساعت ${payload.time}) برای خدمت ${payload.serviceName} می‌باشد. منتظر دیدارتان هستیم.\n${SMS_SITE_URL}`;

  try {
    if (provider === "kavenegar") {
      const apiKey = process.env.KAVENEGAR_API_KEY ?? "";
      const template = process.env.KAVENEGAR_PATTERN_REMINDER?.trim();

      if (template) {
        const res = await sendKavenegarLookup(apiKey, payload.customerPhone, template, {
          token: payload.time,
          token10: payload.customerName,
          token20: payload.serviceName,
        });
        return res.ok;
      } else {
        const res = await sendKavenegarSms(apiKey, payload.customerPhone, customerMessage, sender);
        return res.ok;
      }
    } else if (provider === "farazsms") {
      const apiKey = process.env.FARAZSMS_API_KEY || process.env.IPPANEL_API_KEY || "";
      const patternCode = process.env.FARAZSMS_PATTERN_REMINDER;
      const originPhone = sender || "+983000505";

      if (patternCode) {
        await fetch("https://edge.ippanel.com/api/v1/pattern/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `AccessKey ${apiKey}`,
          },
          body: JSON.stringify({
            pattern_code: patternCode,
            originator: originPhone,
            recipient: payload.customerPhone,
            values: {
              name: payload.customerName,
              service: payload.serviceName,
              time: payload.time,
            },
          }),
          signal: AbortSignal.timeout(8000),
        });
      } else {
        await fetch("https://edge.ippanel.com/api/v1/sms/send/webservice/single", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `AccessKey ${apiKey}`,
          },
          body: JSON.stringify({
            recipient: [payload.customerPhone],
            sender: originPhone,
            message: customerMessage,
          }),
          signal: AbortSignal.timeout(8000),
        });
      }
      return true;
    } else {
      console.log(`[SMS MOCK REMINDER] Customer (${payload.customerPhone}): ${customerMessage}`);
      return true;
    }
  } catch (err) {
    console.error(`[SMS Reminder Error] Failed to send reminder to ${payload.customerPhone}:`, err);
    return false;
  }
}

export interface CancellationSmsPayload {
  customerName: string;
  customerPhone: string;
  serviceName: string;
  date: string;
  time: string;
}

/**
 * Sends a cancellation alert SMS to barber phones.
 * Never throws — SMS failure must not fail a cancellation flow.
 */
export async function sendCancellationSms(payload: CancellationSmsPayload): Promise<void> {
  const provider = getProvider();
  const barberPhones = getBarberPhones();
  const formattedDate = formatPersianDate(payload.date);
  const sender = getSmsSender();

  const message = `⚠️ لغو نوبت: ${payload.customerName} برای ${payload.serviceName} در تاریخ ${formattedDate} ساعت ${payload.time} نوبت خود را لغو کرد.\n📞 تماس: ${payload.customerPhone}`;

  try {
    if (provider === "kavenegar") {
      const apiKey = process.env.KAVENEGAR_API_KEY ?? "";
      const cancelTemplate = process.env.KAVENEGAR_PATTERN_CANCEL?.trim();
      for (const phone of barberPhones) {
        if (cancelTemplate) {
          await sendKavenegarLookup(apiKey, phone, cancelTemplate, {
            token: payload.customerPhone,
            token10: payload.customerName,
            token20: `${formattedDate} ساعت ${payload.time} (${payload.serviceName})`,
          });
        } else {
          await sendKavenegarSms(apiKey, phone, message, sender);
        }
      }
    } else if (provider === "farazsms") {
      const apiKey = process.env.FARAZSMS_API_KEY || process.env.IPPANEL_API_KEY || "";
      const originPhone = sender || "+983000505";
      for (const barberPhone of barberPhones) {
        await fetch("https://edge.ippanel.com/api/v1/sms/send/webservice/single", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `AccessKey ${apiKey}`,
          },
          body: JSON.stringify({
            recipient: [barberPhone],
            sender: originPhone,
            message,
          }),
          signal: AbortSignal.timeout(8000),
        });
      }
    } else {
      for (const phone of barberPhones) {
        console.log(`[SMS MOCK] Barber Cancel Alert (${phone}): ${message}`);
      }
    }
  } catch (err) {
    console.error("Cancellation SMS notification failed:", err);
  }
}

