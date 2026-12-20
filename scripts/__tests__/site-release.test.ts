import { expect, test } from "bun:test";
import { unpublished } from "../site-release";

const packages = [
  { name: "core", version: "2.0.0" },
  { name: "browser", version: "2.0.0" },
];
const answers = (statuses: Record<string, number>) => async (pkg: { name: string }) => ({ status: statuses[pkg.name] });

test("the site deploys when npm serves every package", async () => {
  expect(await unpublished(packages, answers({ core: 200, browser: 200 }))).toEqual([]);
});
test("the site waits while npm still reviews one package", async () => {
  expect(await unpublished(packages, answers({ core: 200, browser: 404 }))).toEqual(["browser@2.0.0"]);
});
test("an unclear answer of npm fails instead of skipping the deployment", async () => {
  await expect(unpublished(packages, answers({ core: 200, browser: 503 }))).rejects.toThrow("browser@2.0.0 is public: HTTP 503");
});
