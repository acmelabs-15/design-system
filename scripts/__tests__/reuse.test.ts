import { expect, test } from "bun:test";
import path from "node:path";
import { browserChecks, browserShards } from "../check";
import { jobInputs, jobKeys, mayReuse, planJobs, reusableArtifact, verifyJobs } from "../reuse";

const contents: Record<string, string> = {
  "src/button.ts": "export {};",
  "src/__tests__/button.test.ts": "test",
  "site/recipes.ts": 'const references = ["specs/layout.md#stack"];',
  "specs/layout.md": "1",
  "specs/other.md": "1",
  "docs/STATUS.md": "1",
  "scripts/verification/engines.ts": "1",
  "scripts/verification/react/browser-check.ts": "1",
  "scripts/verification/flow/browser-check.ts": "1",
  ".github/workflows/quality.yml": "1",
  "README.md": "1",
  "scripts/migration.ts": 'const example = "docs/STATUS.md";',
};
const keysWith = (changes: Record<string, string> = {}) => {
  const changed = { ...contents, ...changes };
  return jobKeys(new Map(Object.entries(changed).map(([file, text]) => [file, `100644 ${Bun.hash(text)} 0\t${file}`])), (file) => changed[file], "bun");
};
const rerun = (changes: Record<string, string>) => {
  const before = keysWith(),
    after = keysWith(changes);
  return Object.keys(before).filter((job) => before[job] !== after[job]);
};
const everyBrowserJob: string[] = browserShards.map((shard) => shard.name);
const everyJob = ["strict-types", "unit", ...everyBrowserJob];

test("a record that neither the site nor a browser check names reruns no job", () => {
  expect(rerun({ "docs/STATUS.md": "2", "specs/other.md": "2" })).toEqual([]);
});
test("source, a workflow, the README and a record that code names rerun every job", () => {
  for (const file of ["src/button.ts", "site/recipes.ts", ".github/workflows/quality.yml", "README.md", "specs/layout.md", "scripts/verification/engines.ts"]) {
    expect(rerun({ [file]: contents[file] + " " })).toEqual(everyJob);
  }
});
test("a unit test reruns only the types and the unit tests", () => {
  expect(rerun({ "src/__tests__/button.test.ts": "2" })).toEqual(["strict-types", "unit"]);
});
test("a browser check reruns only the browser job that uses it", () => {
  expect(rerun({ "scripts/verification/react/browser-check.ts": "2" })).toEqual(["strict-types", "unit", "react"]);
});
test("the file of every browser check is an input of the job that runs it", () => {
  const inputs = jobInputs([], () => "");
  for (const shard of browserShards) {
    for (const check of shard.checks) {
      const { file } = browserChecks.find((entry) => entry.id === check.split(":")[0])!;
      expect([check, inputs[shard.name](file)]).toEqual([check, true]);
    }
  }
});

const keys = Object.fromEntries(everyJob.map((job) => [job, "key"]));
const reuse = (jobs: string[]) => Object.fromEntries(jobs.map((job) => [job, { run: 1, artifact: 2 }]));
test("a pull request that reuses every result builds nothing; main still builds its site and archives", () => {
  expect(planJobs(keys, reuse(everyJob), false)).toMatchObject({ browser: [], types: false, unit: false, build: false });
  expect(planJobs(keys, reuse(everyJob), true).build).toBe(true);
});
test("a job without an earlier result runs", () => {
  expect(planJobs(keys, reuse(everyJob.filter((job) => job !== "react")), false)).toMatchObject({ browser: ["react"], types: false, unit: false, build: true });
});

const results = (changes: Record<string, string> = {}) =>
  Object.fromEntries(Object.entries({ static: "success", build: "success", "strict-types": "success", unit: "success", browser: "success", ...changes }).map(([job, result]) => [job, { result }]));
test("a skipped job passes only when the plan reuses its result", () => {
  const skipped = results({ unit: "skipped", browser: "skipped" });
  expect(() => verifyJobs(skipped, planJobs(keys, reuse(["unit", ...everyBrowserJob]), false))).not.toThrow();
  expect(() => verifyJobs(skipped, planJobs(keys, reuse(["unit"]), false))).toThrow("browser (skipped)");
  expect(() => verifyJobs(skipped, undefined)).toThrow("unit (skipped), browser (skipped)");
});
test("a failed or cancelled job never passes", () => {
  const plan = planJobs(keys, reuse(everyJob), false);
  expect(() => verifyJobs(results({ unit: "failure" }), plan)).toThrow("unit (failure)");
  expect(() => verifyJobs(results({ static: "skipped" }), plan)).toThrow("static (skipped)");
  expect(() => verifyJobs(results({ browser: "cancelled" }), plan)).toThrow("browser (cancelled)");
});

test("an expired result, one from a fork and one with another name do not count", () => {
  const artifact = { id: 5, name: "passed-unit-key", expired: false, workflow_run: { id: 9, repository_id: 1, head_repository_id: 1 } };
  expect(reusableArtifact([artifact], "passed-unit-key")).toEqual({ run: 9, artifact: 5 });
  expect(reusableArtifact([{ ...artifact, expired: true }], "passed-unit-key")).toBeUndefined();
  expect(reusableArtifact([{ ...artifact, workflow_run: { id: 9, repository_id: 1, head_repository_id: 2 } }], "passed-unit-key")).toBeUndefined();
  expect(reusableArtifact([artifact], "passed-unit-other")).toBeUndefined();
});

test("a tag reuses results only when its commit is on main", async () => {
  const run = (event: string, ref: string, status?: string) => mayReuse({ event, ref }, async () => status ?? Promise.reject(new Error("GitHub was asked")));
  expect(await run("push", "refs/tags/v0.4.0", "identical")).toBe(true);
  expect(await run("push", "refs/tags/v0.4.0", "behind")).toBe(true);
  expect(await run("push", "refs/tags/v0.4.0", "ahead")).toBe(false);
  expect(await run("push", "refs/tags/v0.4.0", "diverged")).toBe(false);
  expect(await run("push", "refs/tags/v0.4.0")).toBe(false);
});
test("main and pull requests reuse results, a manual run never does", async () => {
  const compare = () => Promise.reject(new Error("GitHub was asked"));
  expect(await mayReuse({ event: "push", ref: "refs/heads/main" }, compare)).toBe(true);
  expect(await mayReuse({ event: "pull_request", ref: "refs/pull/1/merge" }, compare)).toBe(true);
  expect(await mayReuse({ event: "workflow_dispatch", ref: "refs/heads/main" }, compare)).toBe(false);
  expect(await mayReuse({ event: "workflow_dispatch", ref: "refs/tags/v0.4.0" }, async () => "identical")).toBe(false);
});

test("the step that deletes files refuses to run outside CI", () => {
  const child = Bun.spawnSync([process.execPath, path.join(import.meta.dir, "../reuse.ts"), "isolate", "unit"], { env: { ...process.env, CI: "" }, stdout: "pipe", stderr: "pipe" });
  expect(child.exitCode).toBe(1);
  expect(child.stderr.toString()).toContain("it runs only in CI");
});
