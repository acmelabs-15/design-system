import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { buildOutputs, libraryArchive, libraryKey, loadFiles, saveFiles } from "./build-cache";
import { repositoryRoot } from "./core-package";
import { prepareRelease, validateRelease } from "./release";
import { requireReleaseRuntime, type ReleaseRecord } from "./release-policy";

export const browserChecks = [
  { id: "react", file: "scripts/verification/react/browser-check.ts" },
  { id: "react-defaults", file: "scripts/verification/react/defaults-check.ts" },
  { id: "docs-pages", file: "scripts/verification/documentation/pages.browser-check.ts" },
  { id: "docs-navigation", file: "scripts/verification/documentation/navigation.browser-check.ts" },
  { id: "docs-recipes", file: "scripts/verification/documentation/recipes.browser-check.ts" },
  { id: "docs-recipe-accessibility", file: "scripts/verification/documentation/recipe-accessibility.browser-check.ts" },
  { id: "docs-video", file: "scripts/verification/documentation/video.browser-check.ts" },
  { id: "docs-copied", file: "scripts/verification/documentation/copied.browser-check.ts" },
  { id: "docs-icons", file: "scripts/verification/documentation/icons.browser-check.ts" },
  { id: "tabs", file: "src/components/tabs/__tests__/tabs.browser-check.ts" },
  { id: "packed-consumer", file: "scripts/verification/consumer-tools/packed-browser-check.ts" },
  { id: "package-tools", file: "scripts/verification/consumer-tools/package-check.ts" },
  { id: "managed-forms", file: "examples/forms/__tests__/managed.browser-check.ts" },
  { id: "native-history", file: "scripts/verification/native-forms/history.browser-check.ts" },
  { id: "removals", file: "scripts/verification/removals/check.ts" },
  { id: "table-patch", file: "scripts/verification/table/declaration-patch-check.ts" },
  { id: "defaults", file: "scripts/verification/public-defaults/browser-check.ts" },
  { id: "scoped", file: "scripts/verification/scoped-registration/browser-check.ts" },
  { id: "flow-distributions", file: "scripts/verification/flow/distributions.browser-check.ts" },
  { id: "bundle", file: "scripts/verification/bundling/browser-check.ts" },
  { id: "worker-consumer", file: "scripts/verification/table/worker-consumer.browser-check.ts" },
  { id: "component-browsers", file: "scripts/component-browser-checks.ts" },
  { id: "official-firefox", file: "scripts/official-firefox-checks.ts" },
] as const;
export type BrowserCheckEntry = { id: (typeof browserChecks)[number]["id"]; file: string };
export type BrowserCheck = { id: string; file: string; args: string[]; environment: Record<string, string | undefined> };
export type BrowserCheckResult = { id: string; file: string; args: string[]; passed: boolean; exitCode: number | null; seconds: number; error?: string };
export const browserEngines = ["chromium", "firefox", "webkit"] as const;
export type BrowserEngine = (typeof browserEngines)[number];
/** The two longest checks run once per engine, in this many parts, so that parallel jobs take a similar time. */
export const engineParts: Record<BrowserEngine, number> = { chromium: 2, firefox: 6, webkit: 3 };
const enginePartList = browserEngines.flatMap((engine) => Array.from({ length: engineParts[engine] }, (_, index) => ({ engine, part: `${index + 1}/${engineParts[engine]}`, number: index + 1 })));
const enginePartId = (id: string, engine: BrowserEngine, number: number) => `${id}:${engine}-${number}`;
/** One parallel job: the browsers it installs and the checks it runs. */
export type BrowserShard = { name: string; engines: readonly BrowserEngine[]; officialFirefox: boolean; checks: readonly string[] };
export const browserShards: readonly BrowserShard[] = [
  ...enginePartList.map(({ engine, number }) => ({
    name: `${engine}-${number}`,
    engines: [engine],
    officialFirefox: false,
    checks: [enginePartId("docs-pages", engine, number), enginePartId("component-browsers", engine, number)],
  })),
  // Playwright installs the system libraries that the official Firefox needs too.
  { name: "official-firefox", engines: ["firefox"], officialFirefox: true, checks: ["official-firefox"] },
  { name: "react", engines: browserEngines, officialFirefox: false, checks: ["react", "react-defaults", "docs-copied", "tabs", "managed-forms"] },
  { name: "documentation", engines: browserEngines, officialFirefox: false, checks: ["docs-navigation", "docs-recipes", "docs-recipe-accessibility", "docs-video"] },
  {
    name: "packages",
    engines: browserEngines,
    officialFirefox: false,
    checks: ["docs-icons", "packed-consumer", "package-tools", "native-history", "removals", "table-patch", "defaults"],
  },
  { name: "delivery", engines: browserEngines, officialFirefox: false, checks: ["scoped:module", "scoped:cdn", "flow-distributions", "bundle", "worker-consumer"] },
];
export function browserShard(name: string): BrowserShard {
  const shard = browserShards.find((entry) => entry.name === name);
  if (!shard) {
    throw new Error("Unknown browser shard: " + name);
  }
  return shard;
}
/** What one job ran, against which archives. */
export type BrowserRecord = {
  shard: string;
  date: string;
  commit: string;
  version: string;
  archives: Record<string, string>;
  planned: string[];
  complete: boolean;
  results: BrowserCheckResult[];
};
const archiveDigests = (release: ReleaseRecord) => Object.fromEntries(release.packages.map((pkg) => [pkg.name, pkg.sha512]));
/** Parallel jobs count as the complete gate only when their records cover the whole plan, once, for one release. */
export function verifyBrowserRecords(records: readonly BrowserRecord[], plan: readonly string[], release: ReleaseRecord): void {
  const problems: string[] = [];
  if (!plan.length) {
    problems.push("the plan is empty");
  }
  const expected = JSON.stringify(Object.entries(archiveDigests(release)).sort());
  const runs = new Map<string, number>();
  for (const record of records) {
    if (record.commit !== release.commit || record.version !== release.version || JSON.stringify(Object.entries(record.archives).sort()) !== expected) {
      problems.push(record.shard + " checked another release");
    }
    if (!record.complete) {
      problems.push(record.shard + " did not finish");
    }
    for (const result of record.results) {
      runs.set(result.id, (runs.get(result.id) ?? 0) + 1);
      if (!result.passed) {
        problems.push(`${result.id} failed in ${record.shard}`);
      }
    }
  }
  for (const id of plan) {
    const count = runs.get(id) ?? 0;
    if (count !== 1) {
      problems.push(count ? `${id} ran ${count} times` : id + " did not run");
    }
    runs.delete(id);
  }
  problems.push(...[...runs.keys()].map((id) => id + " is not in the plan"));
  if (problems.length) {
    throw new Error("The browser gate is incomplete:\n" + problems.join("\n"));
  }
}
export class CheckCommandError extends Error {
  constructor(
    args: string[],
    readonly exitCode: number,
  ) {
    super("Check failed: bun " + args.join(" "));
    this.name = "CheckCommandError";
  }
}
export async function executeBrowserChecks(
  plan: readonly BrowserCheck[],
  execute: (check: BrowserCheck) => Promise<void>,
  save: (results: readonly BrowserCheckResult[], complete: boolean) => Promise<void>,
): Promise<void> {
  if (!plan.length) {
    throw new Error("No browser checks configured");
  }
  const results: BrowserCheckResult[] = [];
  for (const check of plan) {
    const started = performance.now();
    const record = (outcome: Pick<BrowserCheckResult, "passed" | "exitCode" | "error">) =>
      results.push({ id: check.id, file: check.file, args: check.args, seconds: Math.round((performance.now() - started) / 100) / 10, ...outcome });
    try {
      await execute(check);
      record({ passed: true, exitCode: 0 });
    } catch (error) {
      record({ passed: false, exitCode: error instanceof CheckCommandError ? error.exitCode : null, error: String(error) });
    }
    await save(results, false);
  }
  await save(results, true);
  const failures = results.filter((result) => !result.passed);
  if (failures.length) {
    throw new AggregateError(
      failures.map((result) => new Error(result.id + ": " + result.error)),
      `${failures.length}/${plan.length} browser checks failed`,
    );
  }
}
export function browserCheckPlan(release: ReleaseRecord, consumer: string, runtime: string, root = repositoryRoot, entries: readonly BrowserCheckEntry[] = browserChecks): BrowserCheck[] {
  const archives = path.join(root, ".artifacts/release/archives");
  const archive = (name: string) => {
    const entry = release.packages.find((item) => item.name === name);
    if (!entry) {
      throw new Error("Missing reviewed archive: " + name);
    }
    return path.join(archives, entry.filename);
  };
  const core = archive("@acmelabs/design-system");
  const react = archive("@acmelabs/design-system-react");
  const results = path.join(root, ".artifacts/checks");
  const environment = {
    ACME_BROWSER_RUNTIME: runtime,
    ACME_RELEASE_CONSUMER: consumer,
    ACME_BROWSER_PACKAGE: path.join(consumer, "node_modules/@acmelabs/design-system-browser"),
    ACME_REACT_CONSUMER: consumer,
    ACME_COMPONENT_SUITES: undefined,
    ACME_COMPONENT_ENGINES: undefined,
    ACME_COMPONENT_RESULTS: undefined,
    ACME_PAGES_ENGINE: undefined,
    ACME_PAGES_RESULTS: undefined,
    ACME_CHECK_PART: undefined,
    ACME_AUDIT_SOURCE: "0",
    ACME_SCOPED_SOURCE: "0",
    ACME_SCOPED_RED_IMPERATIVE: "0",
    ACME_SCOPED_PACKAGE: path.join(consumer, "node_modules/@acmelabs/design-system"),
    ACME_SCOPED_WORK: path.join(results, "scoped"),
    ACME_SCOPED_CDN: "0",
    ACME_CORE_ARCHIVE: core,
    ACME_BUNDLE_CONSUMER: undefined,
    ACME_KEEP_BUNDLE_CONSUMER: "0",
    ACME_BUNDLE_VARIANT: "reviewed-release",
    ACME_BUNDLE_RESULTS: path.join(results, "bundle.json"),
    ACME_WORKER_RESULTS: path.join(results, "worker.json"),
    ACME_HISTORY_RESULTS: path.join(results, "history.json"),
    ACME_FLOW_DISTRIBUTIONS_RESULTS: path.join(results, "flow-distributions.json"),
    ACME_BUN: process.execPath,
  };
  return entries.flatMap(({ id, file }): BrowserCheck[] => {
    if (id === "scoped") {
      return ["module", "cdn"].map((mode) => ({
        id: "scoped:" + mode,
        file,
        args: [],
        environment: { ...environment, ACME_SCOPED_CDN: mode === "cdn" ? "1" : "0", ACME_SCOPED_RESULTS: path.join(results, "scoped-" + mode + ".json") },
      }));
    }
    if (id === "docs-pages" || id === "component-browsers") {
      return enginePartList.map(({ engine, part, number }) => ({
        id: enginePartId(id, engine, number),
        file,
        args: [],
        environment: {
          ...environment,
          ACME_CHECK_PART: part,
          ...(id === "docs-pages"
            ? { ACME_PAGES_ENGINE: engine, ACME_PAGES_RESULTS: path.join(results, `docs-pages-${engine}-${number}.json`) }
            : { ACME_COMPONENT_ENGINES: engine, ACME_COMPONENT_RESULTS: path.join(results, `components/results-${engine}-${number}.json`) }),
        },
      }));
    }
    const audit = id === "defaults" || id === "removals" || id === "table-patch" ? id : undefined;
    return [{ id, file, args: id === "worker-consumer" ? [core, react] : [], environment: { ...environment, ...(audit ? { ACME_AUDIT_RESULTS: path.join(results, audit + ".json") } : {}) } }];
  });
}
export const checkStages = ["static", "build", "types", "unit", "audit", "packages", "install-browsers", "browser", "browser-report", "release"] as const;
export type CheckStage = (typeof checkStages)[number];
const generatedPaths = ["src/generated", "src/define", "src/internal/define", "src/register", "src/internal/register", "src/all.ts", "packages/core/package.json"];
export function generatedChanges(root = repositoryRoot): string[] {
  const result = Bun.spawnSync(["git", "status", "--porcelain=v1", "--untracked-files=all", "--", ...generatedPaths], { cwd: root, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) {
    throw new Error("Cannot verify generated source: " + result.stderr.toString());
  }
  return result.stdout.toString().split(/\r?\n/).filter(Boolean);
}
export function checkEnvironment(overrides: Record<string, string | undefined> = {}): Record<string, string | undefined> & { PATH: string } {
  const environment = { ...process.env, ...overrides };
  return { ...environment, PATH: path.dirname(process.execPath) + path.delimiter + (environment.PATH ?? "") };
}
async function command(args: string[], cwd = repositoryRoot, env?: Record<string, string | undefined>) {
  const child = Bun.spawn([process.execPath, ...args], {
    cwd,
    env: checkEnvironment(env),
    stdout: "inherit",
    stderr: "inherit",
  });
  const status = await child.exited;
  if (status !== 0) {
    throw new CheckCommandError(args, status);
  }
}
function browserRuntime() {
  const runtime = path.join(repositoryRoot, ".artifacts/browser-runtime"),
    modules = path.join(runtime, "node_modules");
  fs.mkdirSync(runtime, { recursive: true });
  if (!fs.existsSync(modules)) {
    fs.symlinkSync(path.join(repositoryRoot, "node_modules"), modules, "dir");
  }
  if (fs.realpathSync(modules) !== fs.realpathSync(path.join(repositoryRoot, "node_modules"))) {
    throw new Error("Unexpected browser runtime dependency directory");
  }
  return runtime;
}
const releaseDirectory = path.join(repositoryRoot, ".artifacts/release");
const browserRecords = path.join(repositoryRoot, ".artifacts/checks/browser");
/** Build the library, or restore the output of an earlier build from the same inputs. */
async function buildLibrary(key: string | undefined) {
  const archive = key && libraryArchive(key);
  if (archive && fs.existsSync(archive)) {
    await loadFiles(archive);
    console.log("library: restored from the build cache " + key);
    return;
  }
  await command(["run", "build"]);
  if (archive) {
    await saveFiles(archive, buildOutputs());
  }
}
export async function checkStage(stage: CheckStage, shard?: BrowserShard) {
  requireReleaseRuntime();
  if (stage === "static") {
    await command(["scripts/lint.ts", "check"]);
    await command(["scripts/lint.ts", "format"]);
  } else if (stage === "build") {
    const key = process.env.ACME_BUILD_CACHE === "1" ? libraryKey() : undefined;
    await command(["run", "split"]);
    await buildLibrary(key);
    await command(["run", "docs"]);
    await command(["run", "build:tooling"]);
    const changes = generatedChanges();
    if (changes.length) {
      throw new Error("Generated source is stale; review and commit regenerated output:\n" + changes.join("\n"));
    }
  } else if (stage === "types") {
    await command(["node_modules/typescript/bin/tsc", "--noEmit"]);
    await command([
      "node_modules/typescript/bin/tsc",
      "--noEmit",
      "--strict",
      "--experimentalDecorators",
      "--useDefineForClassFields",
      "false",
      "--target",
      "ES2022",
      "--module",
      "ESNext",
      "--moduleResolution",
      "bundler",
      "--skipLibCheck",
      "--types",
      "bun,node",
      "--jsx",
      "react-jsx",
      "scripts/check.ts",
      "scripts/component-browser-checks.ts",
      "scripts/declarations.ts",
      "scripts/dependency-audit.ts",
      ...new Bun.Glob("scripts/release*.ts").scanSync(repositoryRoot),
      ...new Bun.Glob("scripts/verification/**/*.{ts,tsx}").scanSync(repositoryRoot),
    ]);
  } else if (stage === "unit") {
    await command(["test"]);
  } else if (stage === "audit") {
    await command(["scripts/dependency-audit.ts"]);
  } else if (stage === "packages") {
    await prepareRelease();
    await validateRelease(releaseDirectory);
  } else if (stage === "install-browsers") {
    const metadata = JSON.parse(fs.readFileSync(path.join(repositoryRoot, "node_modules/playwright/package.json"), "utf8"));
    if (metadata.version !== "1.63.0") {
      throw new Error("Unexpected Playwright version");
    }
    await command(["node_modules/playwright/cli.js", "install", ...(process.platform === "linux" ? ["--with-deps"] : []), ...(shard?.engines ?? browserEngines)], repositoryRoot, {
      PLAYWRIGHT_BROWSERS_PATH: path.join(browserRuntime(), "browsers"),
    });
    if (shard?.officialFirefox ?? true) {
      await command(["scripts/official-firefox-checks.ts", "install"], repositoryRoot, { ACME_BROWSER_RUNTIME: browserRuntime() });
    }
  } else if (stage === "browser") {
    const release = await validateRelease(releaseDirectory);
    const consumer = fs.mkdtempSync(path.join(os.tmpdir(), "acme-ci-consumer-"));
    const runtime = process.env.ACME_BROWSER_RUNTIME ?? browserRuntime();
    const dependencies = Object.fromEntries(release.packages.map((pkg) => [pkg.name, "file:" + path.join(repositoryRoot, ".artifacts/release/archives", pkg.filename)]));
    await Bun.write(
      path.join(consumer, "package.json"),
      JSON.stringify({
        name: "release-acceptance",
        private: true,
        type: "module",
        dependencies: { ...dependencies, react: "19.3.0", "react-dom": "19.3.0", lit: "3.3.3" },
      }),
    );
    const site = path.join(repositoryRoot, "_site");
    let server: Bun.Server<undefined> | undefined;
    try {
      server = Bun.serve({
        hostname: "127.0.0.1",
        port: 4180,
        async fetch(request) {
          const url = new URL(request.url),
            relative = decodeURIComponent(url.pathname).replace(/^\//, "");
          const file = path.resolve(site, relative || "index.html");
          if (file !== site && !file.startsWith(site + path.sep)) {
            return new Response("Invalid path", { status: 400 });
          }
          const asset = Bun.file(file);
          if (await asset.exists()) {
            return new Response(asset);
          }
          if (path.extname(relative)) {
            return new Response("Not found", { status: 404 });
          }
          return new Response(Bun.file(path.join(site, "index.html")), {
            headers: { "Content-Type": "text/html" },
          });
        },
      });
      await command(["install", "--ignore-scripts"], consumer);
      const plan = browserCheckPlan(release, consumer, runtime).filter((check) => !shard || shard.checks.includes(check.id));
      const name = shard?.name ?? "all";
      const report = path.join(browserRecords, name + ".json");
      // A whole local run replaces earlier records; parallel jobs each write their own.
      if (!shard) {
        fs.rmSync(browserRecords, { recursive: true, force: true });
      }
      fs.mkdirSync(browserRecords, { recursive: true });
      await executeBrowserChecks(
        plan,
        (check) => command([check.file, ...check.args], repositoryRoot, check.environment),
        async (results, complete) => {
          const record: BrowserRecord = {
            shard: name,
            date: new Date().toISOString(),
            commit: release.commit,
            version: release.version,
            archives: archiveDigests(release),
            planned: plan.map((check) => check.id),
            complete,
            results: [...results],
          };
          await Bun.write(report + ".tmp", JSON.stringify(record, null, 2) + "\n");
          fs.renameSync(report + ".tmp", report);
        },
      );
    } finally {
      server?.stop(true);
      const saved = path.join(repositoryRoot, ".artifacts/checks/consumer");
      fs.mkdirSync(saved, { recursive: true });
      for (const file of new Bun.Glob("*{results,result}.json").scanSync(consumer)) {
        fs.copyFileSync(path.join(consumer, file), path.join(saved, file));
      }
      fs.rmSync(consumer, { recursive: true, force: true });
    }
  } else if (stage === "browser-report") {
    const release = await validateRelease(releaseDirectory);
    const records = await Promise.all([...new Bun.Glob("*.json").scanSync(browserRecords)].map((file) => Bun.file(path.join(browserRecords, file)).json() as Promise<BrowserRecord>));
    const plan = browserCheckPlan(release, "", "").map((check) => check.id);
    verifyBrowserRecords(records, plan, release);
    for (const record of records) {
      console.log(record.shard, Math.round(record.results.reduce((total, result) => total + result.seconds, 0)) + " s");
    }
    console.log(`${plan.length} browser checks passed, each once, for ${release.commit}`);
  } else if (stage === "release") {
    await command(["scripts/release-smoke.ts"]);
    await command(["scripts/release-trust.ts"]);
  }
}
/** The build job hands its output to the jobs that run after it. */
const transferArchive = path.join(repositoryRoot, ".artifacts/transfer/build.tar.zst");
if (import.meta.main) {
  const { positionals, values } = parseArgs({ args: process.argv.slice(2), allowPositionals: true, options: { shard: { type: "string" }, list: { type: "boolean" } } });
  const stage = positionals[0];
  const shard = values.shard === undefined ? undefined : browserShard(values.shard);
  if (shard && stage !== "browser" && stage !== "install-browsers") {
    throw new Error("Only the browser stages take a shard");
  }
  if (values.list) {
    console.log(checkStages.join("\n"));
  } else if (stage === "save-build") {
    await saveFiles(transferArchive, [...buildOutputs(), ".artifacts/release/archives", ".artifacts/release/release.json"]);
  } else if (stage === "load-build") {
    await loadFiles(transferArchive);
  } else if (stage === "all") {
    for (const item of checkStages) {
      await checkStage(item);
    }
  } else if ((checkStages as readonly string[]).includes(stage)) {
    await checkStage(stage as CheckStage, shard);
  } else {
    throw new Error("Choose a check stage: " + [...checkStages, "save-build", "load-build"].join(", "));
  }
}
