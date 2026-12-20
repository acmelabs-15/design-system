import type * as Playwright from "playwright";
import type { Nav } from "../../../site/site";
import assert from "node:assert/strict";
import { takePart } from "../check-part";
import { browserEngines } from "../engines";

const runtime = process.env.ACME_BROWSER_RUNTIME;
if (!runtime) {
  throw new Error("Set ACME_BROWSER_RUNTIME");
}
process.env.PLAYWRIGHT_BROWSERS_PATH = runtime + "/browsers";
const pw: typeof Playwright = await import(runtime + "/node_modules/playwright/index.mjs");
type NavigationWindow = typeof window & { __docsNav: Nav };
const results = [];
const selected = process.env.ACME_PAGES_ENGINE;
const engines = browserEngines.filter((engine) => !selected || engine === selected);
assert.ok(engines.length > 0, "Unknown engine: " + selected);
for (const engine of engines) {
  const browser = await pw[engine].launch({ headless: true, ...(engine === "chromium" && process.env.ACME_CHROMIUM_PATH ? { executablePath: process.env.ACME_CHROMIUM_PATH } : {}) });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const errors: string[] = [];
  await page.route("https://fonts.googleapis.com/**", (route: { abort(): Promise<void> }) => route.abort());
  await page.route("https://fonts.gstatic.com/**", (route: { abort(): Promise<void> }) => route.abort());
  page.on("pageerror", (error: Error) => errors.push(String(error)));
  await page.goto("http://localhost:4180/", { waitUntil: "domcontentloaded" });
  await page.locator("main h1").waitFor();
  const routes = takePart(await page.evaluate(() => (window as NavigationWindow).__docsNav.flatMap((group) => group.items).map((item) => item.href)), process.env.ACME_CHECK_PART);
  assert.ok(routes.length > 0);
  for (const route of routes) {
    errors.length = 0;
    try {
      await page.goto("http://localhost:4180/" + (route === "index" ? "" : route), { waitUntil: "domcontentloaded" });
      await page.locator("main h1").waitFor();
      await page.waitForFunction(() => [...document.querySelectorAll(".showcase .preview acme-button")].every((element) => element.shadowRoot));
      const failures = await page.locator("[data-example-error]:not([hidden])").allTextContents();
      const unknown = await page.evaluate(() => [
        ...new Set(
          [...document.querySelectorAll("main .preview *")]
            .filter((element) => element.namespaceURI === "http://www.w3.org/1999/xhtml" && element.localName.includes("-") && !element.matches(":defined"))
            .map((element) => element.localName),
        ),
      ]);
      assert.deepEqual(failures, []);
      assert.deepEqual(unknown, []);
      assert.deepEqual(errors, []);
      results.push({ engine, browser: browser.version(), route, pass: true });
    } catch (error) {
      results.push({ engine, browser: browser.version(), route, pass: false, error: String(error), errors: [...errors] });
      console.log(engine, "FAIL", route, String(error));
    }
  }
  console.log(engine, "checked", routes.length, "pages");
  await browser.close();
}
await Bun.write(process.env.ACME_PAGES_RESULTS ?? ".artifacts/m23-docs/fullsite-results.json", JSON.stringify(results, null, 2));
if (results.some((result) => !result.pass)) {
  process.exitCode = 1;
}
