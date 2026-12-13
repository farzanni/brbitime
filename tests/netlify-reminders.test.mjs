import { afterEach, expect, test } from "bun:test";
import run, { config } from "../netlify/functions/appointment-reminders.mjs";

const original = { fetch, info: console.info, secret: process.env.CRON_SECRET, url: process.env.URL };
afterEach(() => {
  globalThis.fetch = original.fetch;
  console.info = original.info;
  for (const [key, value] of [["CRON_SECRET", original.secret], ["URL", original.url]]) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("Netlify runs every ten minutes and logs only aggregate counts", async () => {
  expect(config.schedule).toBe("*/10 * * * *");
  process.env.URL = "https://example.org";
  process.env.CRON_SECRET = "test-only";
  let report;
  console.info = (...args) => { report = JSON.stringify(args); };
  globalThis.fetch = async (url, options) => {
    expect(url.href).toBe("https://example.org/api/cron/reminders");
    expect(options.headers.Authorization).toBe("Bearer test-only");
    expect(options.redirect).toBe("error");
    return Response.json({ ok: true, result: { sentCount: 0, details: ["private-record"] } });
  };
  await run();
  expect(report).toContain('"sent":0');
  expect(report).not.toContain("private-record");
});

test("Missing credentials, endpoint errors and invalid responses fail the invocation", async () => {
  process.env.URL = "https://example.org";
  delete process.env.CRON_SECRET;
  globalThis.fetch = async () => new Response(null, { status: 401 });
  await expect(run()).rejects.toThrow("Missing CRON_SECRET");
  process.env.CRON_SECRET = "test-only";
  await expect(run()).rejects.toThrow("HTTP 401");
  globalThis.fetch = async () => Response.json({ ok: false });
  await expect(run()).rejects.toThrow("Invalid reminder response");
});
