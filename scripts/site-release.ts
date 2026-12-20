import fs from "node:fs";
import { readCorePackage } from "./core-package";
import { releasePackageNames } from "./release-policy";
import { readRegistryVersion } from "./release-registry";

type PackageVersion = { name: string; version: string };
type Read = (pkg: PackageVersion) => Promise<{ status: number }>;

/**
 * The examples of the site name the version of these packages, so the site waits until npm serves all of them.
 * An answer that says neither yes nor no fails, because a skipped deployment would go unnoticed.
 */
export async function unpublished(packages: readonly PackageVersion[], read: Read = readRegistryVersion): Promise<string[]> {
  const missing = await Promise.all(
    packages.map(async (pkg) => {
      const { status } = await read(pkg);
      if (status !== 200 && status !== 404) {
        throw new Error(`npm does not say whether ${pkg.name}@${pkg.version} is public: HTTP ${status}`);
      }
      return status === 404 ? [`${pkg.name}@${pkg.version}`] : [];
    }),
  );
  return missing.flat();
}

if (import.meta.main) {
  const { version } = readCorePackage();
  const missing = await unpublished(releasePackageNames.map((name) => ({ name, version })));
  console.log(missing.length ? "The site waits. Not on npm yet: " + missing.join(", ") : "npm serves every package that the site names");
  fs.appendFileSync(process.env.GITHUB_OUTPUT!, `public=${missing.length === 0}\n`);
}
