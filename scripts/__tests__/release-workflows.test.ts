/* oxlint-disable no-template-curly-in-string -- GitHub expressions use the same characters. */
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { browserChecks, checkStages } from "../check";

type Workflow = {
  name: string;
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<
    string,
    {
      if?: string;
      permissions?: Record<string, string>;
      needs?: string | string[];
      env?: Record<string, string>;
      strategy?: { "fail-fast": boolean; matrix: { shard: string } };
      uses?: string;
      steps?: { uses?: string; run?: string; if?: string; env?: Record<string, string>; with?: Record<string, string> }[];
    }
  >;
};
const root = path.resolve(import.meta.dir, "../..");
const workflow = (name: string) => Bun.YAML.parse(fs.readFileSync(path.join(root, ".github/workflows", name + ".yml"), "utf8")) as Workflow;
const allSteps = (file: Workflow) => Object.values(file.jobs).flatMap((job) => job.steps ?? []);
test("quality workflow runs every defined gate under the pinned Bun runtime", () => {
  const quality = workflow("quality"),
    steps = allSteps(quality);
  expect(quality.permissions).toEqual({ contents: "read", actions: "read" });
  for (const stage of checkStages) {
    expect(steps.some((step) => step.run?.split(" --shard=")[0] === `bun scripts/check.ts ${stage}`)).toBe(true);
  }
  for (const job of Object.values(quality.jobs)) {
    expect(job.steps?.some((step) => step.run === "bun install --frozen-lockfile --ignore-scripts")).toBe(true);
    expect(job.steps?.find((step) => step.uses?.startsWith("oven-sh/setup-bun@"))?.with?.["bun-version"]).toBe("1.5.0");
  }
  for (const step of steps) {
    if (step.uses) {
      expect(step.uses).toMatch(/@[a-f0-9]{40}$/);
    }
  }
  expect(steps.some((step) => /\b(?:node|npx|npm)\s/.test(step.run ?? ""))).toBe(false);
  for (const { file } of browserChecks) {
    expect(fs.existsSync(path.join(root, file))).toBe(true);
  }
});
test("the verify job fails unless every other job passes, and every browser job runs to its end", () => {
  const { verify, ...others } = workflow("quality").jobs;
  expect([verify.needs].flat().sort()).toEqual(Object.keys(others).sort());
  expect(verify.if).toBe("always()");
  expect(verify.steps?.find((step) => step.run === "bun scripts/reuse.ts verify")?.env).toMatchObject({
    NEEDS: "${{ toJSON(needs) }}",
    PLAN: "${{ needs.build.outputs.plan }}",
  });
  // The record of a job is saved and loaded at the same folder; another one hides every record from the last check.
  expect(verify.steps?.find((step) => step.with?.pattern)?.with).toMatchObject({ path: ".artifacts/" });
  expect(others.browser.strategy).toEqual({ "fail-fast": false, matrix: { shard: "${{ fromJSON(needs.build.outputs.browser) }}" } });
});
test("a job saves a reusable result only after it passed without the files that its key leaves out", () => {
  const { jobs } = workflow("quality");
  const checks = { "strict-types": ["types", "strict-types"], unit: ["unit", "unit"], browser: ["browser --shard=${{ matrix.shard }}", "${{ matrix.shard }}"] };
  for (const [job, [stage, name]] of Object.entries(checks)) {
    const steps = jobs[job].steps!;
    const isolated = steps.findIndex((step) => step.run === "bun scripts/reuse.ts isolate " + name);
    const checked = steps.findIndex((step) => step.run === "bun scripts/check.ts " + stage);
    const saved = steps.findIndex((step) => step.with?.name?.startsWith(`passed-${name}-`));
    expect(isolated).toBeGreaterThan(0);
    expect(checked).toBeGreaterThan(isolated);
    expect(saved).toBe(checked + 1);
    expect(steps[saved].if).toBeUndefined();
  }
});
test("a tag starts the publication once", () => {
  // A GitHub release for an existing tag must not check and publish the same version again.
  expect(Object.keys(workflow("publish-package").on).sort()).toEqual(["push", "workflow_dispatch"]);
});
test("the checks that the shared workflow leaves to this repository run in the quality workflow", async () => {
  const { sharedChecks } = await Bun.file(path.join(root, "package.json")).json();
  expect(sharedChecks).toEqual({ types: "quality.yml", tests: "quality.yml" });
  const { jobs } = workflow("quality");
  expect(jobs["strict-types"].steps?.some((step) => step.run === "bun scripts/check.ts types")).toBe(true);
  expect(jobs.unit.steps?.some((step) => step.run === "bun scripts/check.ts unit")).toBe(true);
});
test("a release never uses the build cache", () => {
  const { build } = workflow("quality").jobs;
  expect(build.env?.ACME_BUILD_CACHE).toContain("startsWith(github.ref, 'refs/tags/') && '0' || '1'");
  const cacheSteps = build.steps!.filter((step) => step.uses?.startsWith("actions/cache/"));
  expect(cacheSteps).toHaveLength(2);
  for (const step of cacheSteps) {
    expect(step.if).toContain("env.ACME_BUILD_CACHE == '1'");
  }
});
test("the site deploys by itself once npm serves the version that it names", () => {
  const pages = workflow("pages");
  // GitHub starts this run on the newest commit of main, so a commit that landed during the publication deploys too.
  expect(pages.on.workflow_run).toEqual({ workflows: [workflow("publish-package").name], types: ["completed"] });
  const { verify, released, deploy } = pages.jobs;
  expect(verify.if).toBe("github.event_name != 'workflow_run' || github.event.workflow_run.conclusion == 'success'");
  expect(released.if).toBe(verify.if);
  expect(released.steps?.some((step) => step.run === "bun scripts/site-release.ts")).toBe(true);
  expect(deploy.needs).toEqual(["verify", "released"]);
  expect(deploy.if).toBe("needs.released.outputs.public == 'true' && github.ref == 'refs/heads/main'");
});
test("publication and Pages deployment remain explicitly gated after verification", () => {
  const publishing = workflow("publish-package"),
    pages = workflow("pages");
  expect(publishing.jobs.verify.uses).toBe("./.github/workflows/quality.yml");
  expect(publishing.jobs.publish.needs).toBe("verify");
  expect(publishing.jobs.publish.if).toContain("vars.ACME_RELEASE_ENABLED == 'true'");
  expect(publishing.jobs.publish.if).toContain("refs/tags/v");
  expect(publishing.jobs.publish.permissions?.["id-token"]).toBe("write");
  expect(pages.jobs.deploy.needs).toContain("verify");
  expect(pages.jobs.deploy.permissions?.pages).toBe("write");
  expect(publishing.permissions).toEqual({ contents: "read" });
  expect(pages.permissions).toEqual({ contents: "read" });
});
test("first-publication preparation signs the checked archives without publishing", () => {
  const job = workflow("publish-package").jobs.publish;
  expect(job.if).toBe("(vars.ACME_RELEASE_ENABLED == 'true' || inputs.prepare_only == true) && startsWith(github.ref, 'refs/tags/v')");
  const steps = job.steps!;
  expect(steps.find((step) => step.run === "bun scripts/release.ts publish")?.if).toBe("inputs.prepare_only != true");
  expect(steps.find((step) => step.run === "bun scripts/release-attest.ts sign")?.if).toBe("inputs.prepare_only == true");
  const upload = steps.find((step) => step.uses?.startsWith("actions/upload-artifact@"));
  expect(upload?.if).toBe("inputs.prepare_only == true");
  expect(upload?.with?.name).toMatch(/^signed-release-\$\{\{ github\.sha \}\}$/);
  expect(upload?.with?.path).toContain(".artifacts/release/archives/");
  expect(upload?.with?.path).toContain(".artifacts/release/provenance/");
});
