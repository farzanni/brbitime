// One request at a time. An aborted request must never update a later visit.
export function watchAvailability(
  date: string,
  update: (data: Awaited<ReturnType<typeof readSlots>> | null) => void,
  invalidate: () => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | undefined;

  async function refresh() {
    const controller = new AbortController();
    request = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    const data = await readSlots(date, controller.signal).catch(() => null);
    clearTimeout(timeout);
    if (request !== controller) return;
    request = undefined;
    update(data);
    timer = setTimeout(refresh, data ? 10000 : 30000);
  }

  function stop() {
    clearTimeout(timer);
    request?.abort();
    request = undefined;
  }

  function onVisibility() {
    stop();
    if (document.hidden) invalidate();
    else void refresh();
  }

  document.addEventListener("visibilitychange", onVisibility);
  onVisibility();
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    stop();
  };
}

async function readSlots(date: string, signal: AbortSignal) {
  const response = await fetch(`/api/availability?date=${encodeURIComponent(date)}`, {
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error("Availability unavailable");
  const data = await response.json();
  if (!Array.isArray(data.appointments) || !Array.isArray(data.unavailable)) {
    throw new Error("Invalid availability");
  }
  return {
    appointments: data.appointments,
    unavailable: data.unavailable,
    isAllDayUnavailable: Boolean(data.isAllDayUnavailable),
    allDayNote: data.allDayNote ?? null,
  };
}
