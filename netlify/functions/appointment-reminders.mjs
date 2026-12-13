// Netlify runs this on the published deployment at :00, :10, …, :50 UTC.
export const config = { schedule: "*/10 * * * *" };

export default async function appointmentReminders() {
  const secret = process.env.CRON_SECRET;
  if (!secret?.trim()) throw new Error("Missing CRON_SECRET");
  const url = new URL("/api/cron/reminders", process.env.URL);
  if (url.protocol !== "https:") throw new Error("HTTPS required");

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${secret}` },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error(`Reminder endpoint returned HTTP ${response.status}`);
  const { ok, result } = await response.json();
  if (ok !== true || !Number.isInteger(result?.sentCount)) {
    throw new Error("Invalid reminder response");
  }
  // The endpoint also returns customer details. Keep those out of function logs.
  console.info("Reminder check completed", {
    checkedAt: result.checkedAt,
    candidates: result.candidatesCount,
    sent: result.sentCount,
    skipped: result.skippedCount,
  });
}
