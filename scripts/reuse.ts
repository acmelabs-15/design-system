import fs from "node:fs";
import path from "node:path";
import { contentKey, trackedFiles } from "./build-cache";
import { browserRecords, browserShards } from "./check";
import { repositoryRoot } from "./core-package";

/**
 * A job whose inputs are unchanged since it passed does not run again. Each passing job saves a small artifact named
 * after the job and the key of its inputs, and a later run finds it by that name. A job runs without the files its key
 * leaves out, so a file that it needs but does not declare fails the job instead of hiding a stale result.
 */
const records = /^(?:docs|tasks|\.scratch|specs|\.claude|\.codex|\.vscode)\/|^(?:AGENTS|CLAUDE|GLOSSARY|GLOSSARY-MAP)\.md$/;
const recordNames = /(?:docs|specs|tasks|\.scratch)\/[A-Za-z0-9_./-]+\.[a-z]+/g;
const readsRecords = /^(?:site|scripts\/verification)\/.*\.tsx?$/;

/** Records that the site or a browser check names. Their content or their existence can change a result. */
export function namedRecords(files: Iterable<string>, read: (file: string) => string): Set<string> {
  const named = new Set<string>();
  for (const file of files) {
    if (readsRecords.test(file)) {
      for (const [name] of read(file).matchAll(recordNames)) {
        named.add(name);
      }
    }
  }
  return named;
}

/** The folder below scripts/verification/ that each browser check uses, where it has one. */
const checkDirectories: Record<string, string> = {
  react: "react",
  "react-defaults": "react",
  "docs-pages": "documentation",
  "docs-navigation": "documentation",
  "docs-recipes": "documentation",
  "docs-recipe-accessibility": "documentation",
  "docs-video": "documentation",
  "docs-copied": "documentation",
  "docs-icons": "documentation",
  "packed-consumer": "consumer-tools",
  "package-tools": "consumer-tools",
  "native-history": "native-forms",
  removals: "removals",
  "table-patch": "table",
  "worker-consumer": "table",
  defaults: "public-defaults",
  scoped: "scoped-registration",
  "flow-distributions": "flow",
  bundle: "bundling",
  "component-browsers": "component-browser",
};

/** Which files each job can read. A file counts as an input unless a rule here leaves it out. */
export function jobInputs(files: Iterable<string>, read: (file: string) => string): Record<string, (file: string) => boolean> {
  const named = namedRecords(files, read);
  const code = (file: string) => !records.test(file) || named.has(file);
  const inputs: Record<string, (file: string) => boolean> = { "strict-types": code, unit: code };
  for (const shard of browserShards) {
    const own = new Set(shard.checks.map((check) => checkDirectories[check.split(":")[0]]));
    inputs[shard.name] = (file) => {
      const directory = /^scripts\/verification\/([^/]+)\//.exec(file)?.[1];
      return code(file) && !/\.test\.tsx?$/.test(file) && (directory === undefined || own.has(directory));
    };
  }
  return inputs;
}

export function jobKeys(files: ReadonlyMap<string, string>, read: (file: string) => string, runtime?: string): Record<string, string> {
  return Object.fromEntries(Object.entries(jobInputs(files.keys(), read)).map(([job, include]) => [job, contentKey(files, include, runtime)]));
}

export type Reused = { run: number; artifact: number };
export type Plan = { keys: Record<string, string>; reused: Record<string, Reused>; browser: string[]; types: boolean; unit: boolean; build: boolean };
export function planJobs(keys: Record<string, string>, reused: Record<string, Reused>, needsArtifacts: boolean): Plan {
  const browser = browserShards.map((shard) => shard.name).filter((name) => !reused[name]);
  const types = !reused["strict-types"],
    unit = !reused.unit;
  return { keys, reused, browser, types, unit, build: needsArtifacts || types || unit || browser.length > 0 };
}

/** Every job must pass. A skipped job counts only when this run planned to reuse its earlier result. */
export function verifyJobs(needs: Record<string, { result: string }>, plan: Plan | undefined): void {
  const reusable: Record<string, boolean> = plan ? { "strict-types": !plan.types, unit: !plan.unit, browser: plan.browser.length === 0 } : {};
  const problems = Object.entries(needs).filter(([job, { result }]) => result !== "success" && !(result === "skipped" && reusable[job]));
  if (problems.length) {
    throw new Error("Jobs did not pass: " + problems.map(([job, { result }]) => `${job} (${result})`).join(", "));
  }
}

type Artifact = { id: number; name: string; expired: boolean; workflow_run: { id: number; repository_id: number; head_repository_id: number } };
/** An artifact from a fork never counts, because its author controls what that run uploads. */
export function reusableArtifact(artifacts: readonly Artifact[], name: string): Reused | undefined {
  const found = artifacts.find((artifact) => artifact.name === name && !artifact.expired && artifact.workflow_run.head_repository_id === artifact.workflow_run.repository_id);
  return found && { run: found.workflow_run.id, artifact: found.id };
}

const json = (body: ArrayBuffer) => JSON.parse(Buffer.from(body).toString());
async function github(pathname: string): Promise<ArrayBuffer> {
  const child = Bun.spawn(["gh", "api", `repos/${process.env.GITHUB_REPOSITORY}/${pathname}`], { stdout: "pipe", stderr: "pipe", timeout: 30000 });
  const [body, problem, status] = await Promise.all([new Response(child.stdout).arrayBuffer(), new Response(child.stderr).text(), child.exited]);
  if (status !== 0) {
    throw new Error(`GitHub request failed for ${pathname}: ${problem}`);
  }
  return body;
}

/**
 * A manual run checks everything again. A tag reuses results only when its commit is on main: main accepts a commit
 * only after its `verify` job passed. The build job still builds the archives of a tag from source, and `verify`
 * compares their bytes with the archives that the browser jobs tested.
 */
export async function mayReuse(run: { event?: string; ref?: string }, compareWithMain: () => Promise<string>): Promise<boolean> {
  if (run.event === "workflow_dispatch") {
    return false;
  }
  if (!run.ref?.startsWith("refs/tags/")) {
    return true;
  }
  try {
    return ["identical", "behind"].includes(await compareWithMain());
  } catch (error) {
    // Without an answer every job runs, which is always correct.
    console.warn(String(error));
    return false;
  }
}

const readTracked = (file: string) => fs.readFileSync(path.join(repositoryRoot, file), "utf8");

async function plan(): Promise<void> {
  const keys = jobKeys(trackedFiles(), readTracked);
  const reused: Record<string, Reused> = {};
  const run = { event: process.env.GITHUB_EVENT_NAME, ref: process.env.GITHUB_REF };
  if (await mayReuse(run, async () => json(await github(`compare/main...${process.env.GITHUB_SHA}`)).status)) {
    await Promise.all(
      Object.entries(keys).map(async ([job, key]) => {
        const name = `passed-${job}-${key}`;
        try {
          const answer = json(await github("actions/artifacts?per_page=10&name=" + name)) as { artifacts: Artifact[] };
          const found = reusableArtifact(answer.artifacts, name);
          if (found) {
            reused[job] = found;
          }
        } catch (error) {
          // Without an answer the job runs, which is always correct.
          console.warn(String(error));
        }
      }),
    );
  }
  const result = planJobs(keys, reused, run.event !== "pull_request");
  for (const job of Object.keys(keys)) {
    console.log(reused[job] ? `${job}: reuses run ${reused[job].run}` : job + ": runs");
  }
  const outputs = { plan: result, keys, browser: result.browser, types: result.types, unit: result.unit, build: result.build };
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT!,
    Object.entries(outputs)
      .map(([name, value]) => `${name}=${JSON.stringify(value)}\n`)
      .join(""),
  );
}

/** Delete the files that the key of this job leaves out. Only for the disposable checkout of a CI runner. */
function isolate(job: string): void {
  if (process.env.CI !== "true") {
    throw new Error("Isolation deletes tracked files; it runs only in CI");
  }
  const files = trackedFiles();
  const include = jobInputs(files.keys(), readTracked)[job];
  if (!include) {
    throw new Error("Unknown job: " + job);
  }
  const removed = [...files.keys()].filter((file) => !include(file));
  for (const file of removed) {
    fs.rmSync(path.join(repositoryRoot, file));
  }
  fs.mkdirSync(path.join(repositoryRoot, ".artifacts"), { recursive: true });
  fs.writeFileSync(path.join(repositoryRoot, ".artifacts/passed.json"), JSON.stringify({ job, key: contentKey(files, include) }) + "\n");
  console.log(`${job}: runs without ${removed.length} of ${files.size} tracked files`);
}

async function verify(): Promise<void> {
  const result = process.env.PLAN ? (JSON.parse(process.env.PLAN) as Plan) : undefined;
  verifyJobs(JSON.parse(process.env.NEEDS!), result);
  fs.mkdirSync(browserRecords, { recursive: true });
  for (const { name } of browserShards) {
    const reused = result?.reused[name];
    if (reused) {
      const archive = path.join(browserRecords, name + ".zip");
      await Bun.write(archive, await github(`actions/artifacts/${reused.artifact}/zip`));
      const child = Bun.spawnSync(["unzip", "-p", archive, name + ".json"], { stdout: "pipe", stderr: "pipe" });
      if (child.exitCode !== 0) {
        throw new Error(`Cannot read the reused record of ${name}: ${child.stderr}`);
      }
      await Bun.write(path.join(browserRecords, name + ".json"), child.stdout);
      fs.rmSync(archive);
    }
  }
}

if (import.meta.main) {
  const [command, job] = process.argv.slice(2);
  if (command === "plan") {
    await plan();
  } else if (command === "isolate" && job) {
    isolate(job);
  } else if (command === "verify") {
    await verify();
  } else {
    throw new Error("Choose plan, isolate <job> or verify");
  }
}
