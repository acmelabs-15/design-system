import type { DefaultsResult } from "./fixtures/defaults";
import { browserEngines } from "../engines";

const dir = process.env.ACME_REACT_CONSUMER;
if (!dir) {
  throw new Error("Set ACME_REACT_CONSUMER to a fresh package consumer");
}
await Bun.write(dir + "/defaults.ts", Bun.file(new URL("./fixtures/defaults.ts", import.meta.url)));
const build = await Bun.build({ entrypoints: [dir + "/defaults.ts"], outdir: dir + "/defaults-out", target: "browser", format: "esm", splitting: true });
if (!build.success) {
  throw new AggregateError(build.logs, "React defaults fixture build failed");
}
const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const p = new URL(request.url).pathname;
    if (p === "/") {
      return new Response('<!doctype html><script type="module" src="/defaults.js"></script>', { headers: { "Content-Type": "text/html" } });
    }
    const file = Bun.file(p === "/manifest.json" ? dir + "/node_modules/@acmelabs/design-system/dist/custom-elements.json" : dir + "/defaults-out" + p);
    return (await file.exists()) ? new Response(file) : new Response("Missing", { status: 404 });
  },
});
const runtime = process.env.ACME_BROWSER_RUNTIME;
if (!runtime) {
  throw new Error("Set ACME_BROWSER_RUNTIME");
}
process.env.PLAYWRIGHT_BROWSERS_PATH = runtime + "/browsers";
const pw = await import(runtime + "/node_modules/playwright/index.mjs");
const results = [];
try {
  for (const engine of browserEngines) {
    const browser = await pw[engine].launch({ headless: true, ...(engine === "chromium" && process.env.ACME_CHROMIUM_PATH ? { executablePath: process.env.ACME_CHROMIUM_PATH } : {}) });
    const page = await browser.newPage(),
      errors: string[] = [];
    page.on("pageerror", (e: Error) => errors.push(String(e)));
    await page.goto(server.url.href);
    await page.waitForFunction(() => window.auditDefaults);
    const data: DefaultsResult = await page.evaluate(() => window.auditDefaults());
    results.push({ engine, ...data, pageErrors: errors });
    console.log(engine, data.elements, data.fields, data.failures.length, data.errors.length, errors.length);
    await browser.close();
  }
} finally {
  server.stop(true);
}
await Bun.write(new URL("../../../.artifacts/checks/react/defaults-results.json", import.meta.url), JSON.stringify(results, null, 2));

if (results.some((result) => result.failures.length || result.errors.length || result.pageErrors.length)) {
  process.exitCode = 1;
}
