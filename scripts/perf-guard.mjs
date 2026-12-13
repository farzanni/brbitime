const BASE = (process.argv[2] ?? "https://moocutt.ir").replace(/\/$/, "");

const TTFB_BUDGET_MS = Number(process.env.PERF_TTFB_BUDGET_MS ?? 1200);

const results = [];
let failed = 0;

function check(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failed += 1;
}

function iranToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

async function timedFetch(url, init) {
  const started = performance.now();
  const response = await fetch(url, init);
  const body = await response.text();
  return { response, body, ms: performance.now() - started };
}

const first = await timedFetch(`${BASE}/`);
const second = await timedFetch(`${BASE}/`);
const headers = second.response.headers;
const cache = headers.get("cache-status") ?? "";
const cf = headers.get("cf-cache-status");
check("homepage prerendered", headers.get("x-nextjs-prerender") === "1", second.response.status);
check("homepage cached", cf === "HIT" || /"Netlify (Edge|Durable)"; hit/i.test(cache), cache || cf);
check("booking form", first.body.includes('id="booking"'), first.response.status);
check("canonical domain", second.body.includes('rel="canonical" href="https://moocutt.ir'), BASE);
const availability = await timedFetch(`${BASE}/api/availability?date=${iranToday()}`);
const slots = JSON.parse(availability.body);
const h = availability.response.headers;
check("fresh availability", availability.response.ok && Array.isArray(slots.appointments)
  && Array.isArray(slots.unavailable) && /no-store/i.test(h.get("cache-control"))
  && !/HIT|STALE|UPDATING/.test(h.get("cf-cache-status"))
  && !/; hit/i.test(h.get("cache-status")), h.get("cache-control"));
check(
  `homepage TTFB under ${TTFB_BUDGET_MS}ms`,
  second.ms < TTFB_BUDGET_MS,
  `${Math.round(second.ms)}ms`,
);

// --- 2. Functions execute in fra1, next to the Neon database ---
// --- Report ---
console.log(`\nbrbitime performance guard — ${BASE}\n`);
for (const { name, ok, detail } of results) {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}\n        ${detail}`);
}
console.log(
  `\n${failed === 0 ? "All guards passed." : `${failed} guard(s) failed.`}` +
    ` (${results.length - failed}/${results.length})\n`,
);

process.exit(failed === 0 ? 0 : 1);
