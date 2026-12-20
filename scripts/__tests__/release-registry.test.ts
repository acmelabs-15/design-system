import { expect, test } from "bun:test";
import { publishInDependencyOrder, uploadAccepted, waitForPublishedArchive } from "../release-registry";
import type { ArchiveRecord } from "../release-policy";

const archive: ArchiveRecord = { name: "@acmelabs/design-system-react", version: "0.3.0", filename: "acmelabs-design-system-react-0.3.0.tgz", sha512: "a".repeat(128), blockers: [] };
const metadata = () => ({
  name: archive.name,
  version: archive.version,
  dist: {
    integrity: "sha512-" + Buffer.from(archive.sha512, "hex").toString("base64"),
    attestations: { url: "https://registry.npmjs.org/-/npm/v1/attestations/@acmelabs%2fdesign-system-react@0.3.0" },
  },
});
const noWait = async () => {};

test("accepted uploads wait for matching public metadata and provenance", async () => {
  const pending = metadata();
  delete (pending.dist as { attestations?: unknown }).attestations;
  const responses = [{ status: 404 }, { status: 200, metadata: pending }, { status: 200, metadata: metadata() }];
  let waits = 0;
  await expect(
    waitForPublishedArchive(archive, {
      attempts: 3,
      wait: async () => {
        waits++;
      },
      read: async () => responses.shift()!,
    }),
  ).resolves.toBeUndefined();
  expect(responses).toHaveLength(0);
  expect(waits).toBe(2);
});

test("an upload held in npm review cannot be reported as published", async () => {
  await expect(waitForPublishedArchive(archive, { attempts: 2, wait: noWait, read: async () => ({ status: 404 }) })).rejects.toThrow("not yet publicly available");
});

test("matching package metadata without provenance cannot be reported as published", async () => {
  for (const attestations of [undefined, {}]) {
    const pending = metadata();
    (pending.dist as { attestations?: unknown }).attestations = attestations;
    await expect(waitForPublishedArchive(archive, { attempts: 2, wait: noWait, read: async () => ({ status: 200, metadata: pending }) })).rejects.toThrow("not yet publicly available");
  }
});

test("publication confirmation rejects conflicting bytes, package identity and provenance links", async () => {
  for (const change of [
    (value: ReturnType<typeof metadata>) => {
      value.dist.integrity = "sha512-other";
    },
    (value: ReturnType<typeof metadata>) => {
      value.name = "@acmelabs/other";
    },
    (value: ReturnType<typeof metadata>) => {
      value.version = "0.4.0";
    },
    (value: ReturnType<typeof metadata>) => {
      value.dist.attestations.url = "https://other.invalid/attestation";
    },
    (value: ReturnType<typeof metadata>) => {
      value.dist.attestations.url = "https://registry.npmjs.org/-/npm/v1/attestations/other@0.3.0";
    },
  ]) {
    const value = metadata();
    change(value);
    await expect(waitForPublishedArchive(archive, { attempts: 1, wait: noWait, read: async () => ({ status: 200, metadata: value }) })).rejects.toThrow();
  }
});

test("registry errors and invalid retry bounds cannot pass publication confirmation", async () => {
  await expect(waitForPublishedArchive(archive, { attempts: 1, wait: noWait, read: async () => ({ status: 503 }) })).rejects.toThrow("HTTP 503");
  await expect(waitForPublishedArchive(archive, { attempts: 0, wait: noWait, read: async () => ({ status: 200, metadata: metadata() }) })).rejects.toThrow();
});

const core = { ...archive, name: "@acmelabs/design-system" };
const react = archive;
const mcp = { ...archive, name: "@acmelabs/design-system-mcp" };
const browser = { ...archive, name: "@acmelabs/design-system-browser" };
const family = [
  { archive: core, requires: [] },
  { archive: react, requires: [core.name] },
  { archive: mcp, requires: [core.name] },
  { archive: browser, requires: [] },
];
/** Records each step; a package becomes public when the test says so. */
function registry() {
  const steps: string[] = [];
  const reviews = new Map(family.map(({ archive: item }) => [item.name, Promise.withResolvers<boolean>()]));
  const short = (item: ArchiveRecord) => item.name.replace("@acmelabs/design-system", "") || "core";
  return {
    steps,
    review: (item: ArchiveRecord) => reviews.get(item.name)!,
    upload: async (item: ArchiveRecord) => {
      steps.push("upload " + short(item));
    },
    confirm: async (item: ArchiveRecord) => {
      await reviews.get(item.name)!.promise;
      steps.push("public " + short(item));
    },
  };
}

test("a package uploads when the packages it requires are public, without waiting for the others", async () => {
  const npm = registry();
  const done = publishInDependencyOrder(family, new Set(), npm);
  await Bun.sleep(1);
  expect(npm.steps).toEqual(["upload core", "upload -browser"]);
  npm.review(core).resolve(true);
  await Bun.sleep(1);
  expect(npm.steps.slice(2)).toEqual(["public core", "upload -react", "upload -mcp"]);
  for (const item of [browser, mcp, react]) {
    npm.review(item).resolve(true);
  }
  await done;
  expect(npm.steps.slice(5).sort()).toEqual(["public -browser", "public -mcp", "public -react"]);
});

test("a package that npm already has is confirmed, not uploaded again", async () => {
  const npm = registry();
  family.forEach(({ archive: item }) => npm.review(item).resolve(true));
  await publishInDependencyOrder(family, new Set([core.name, browser.name]), npm);
  expect(npm.steps.filter((step) => step.startsWith("upload"))).toEqual(["upload -react", "upload -mcp"]);
  expect(npm.steps).toContain("public core");
});

test("a failed package stops only the packages that require it, and the release fails", async () => {
  const npm = registry();
  npm.review(core).reject(new Error("core was refused"));
  npm.review(browser).resolve(true);
  await expect(publishInDependencyOrder(family, new Set(), npm)).rejects.toThrow("3 of 4 packages are not published");
  expect(npm.steps).toEqual(["upload core", "upload -browser", "public -browser"]);
});

test("a registry that does not answer for a moment does not end the wait", async () => {
  const answers = [async () => ({ status: 503 }), () => Promise.reject(new Error("network")), async () => ({ status: 200, metadata: metadata() })];
  await expect(waitForPublishedArchive(archive, { attempts: 3, wait: noWait, read: () => answers.shift()!() })).resolves.toBeUndefined();
});

test("only a version that npm already holds counts as uploaded after a refused upload", () => {
  const refused = (text: string) => uploadAccepted({ status: 1, stderr: "npm error code E409\nnpm error 409 Conflict - PUT https://registry.npmjs.org/ - " + text });
  expect(uploadAccepted({ status: 0, stderr: "" })).toBe(true);
  expect(refused("Cannot publish over previously staged version")).toBe(true);
  expect(uploadAccepted({ status: 1, stderr: "npm error You cannot publish over the previously published versions: 0.3.4." })).toBe(true);
  expect(refused("Failed to save packument")).toBe(false);
  expect(uploadAccepted({ status: 1, stderr: "npm error code E401" })).toBe(false);
});
