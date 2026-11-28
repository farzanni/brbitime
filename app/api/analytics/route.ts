import { NextResponse } from "next/server";
import { recordAnalyticsEvent } from "@/lib/analytics";

export const dynamic = "force-dynamic";

const EVENT_NAME_PATTERN = /^[a-zA-Z0-9_.:-]{1,64}$/;
const MAX_EVENT_DATA_BYTES = 2048;

export async function POST(request: Request) {
  try {
    let body: Record<string, unknown> = {};
    const contentType = request.headers.get("content-type") || "";

    try {
      if (contentType.includes("application/json")) {
        body = (await request.json()) as Record<string, unknown>;
      } else {
        const text = await request.text();
        body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      }
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
    }

    const {
      eventName,
      eventData,
      path,
      referrer,
      utmSource,
      utmMedium,
      utmCampaign,
      deviceType,
      sessionId,
    } = body ?? {};

    if (!eventName || typeof eventName !== "string" || !EVENT_NAME_PATTERN.test(eventName)) {
      return NextResponse.json({ ok: false, error: "Invalid eventName" }, { status: 400 });
    }

    let safeEventData: Record<string, unknown> = {};
    if (typeof eventData === "object" && eventData !== null && !Array.isArray(eventData)) {
      const serialized = JSON.stringify(eventData);
      if (serialized && serialized.length <= MAX_EVENT_DATA_BYTES) {
        safeEventData = eventData as Record<string, unknown>;
      }
    }

    await recordAnalyticsEvent({
      eventName,
      eventData: safeEventData,
      path: typeof path === "string" ? path.slice(0, 255) : "/",
      referrer: typeof referrer === "string" ? referrer.slice(0, 500) : null,
      utmSource: typeof utmSource === "string" ? utmSource.slice(0, 64) : null,
      utmMedium: typeof utmMedium === "string" ? utmMedium.slice(0, 64) : null,
      utmCampaign: typeof utmCampaign === "string" ? utmCampaign.slice(0, 64) : null,
      deviceType: typeof deviceType === "string" ? deviceType.slice(0, 32) : null,
      sessionId: typeof sessionId === "string" ? sessionId.slice(0, 64) : null,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[API Analytics] Error processing event:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
