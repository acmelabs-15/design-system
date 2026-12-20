import assert from "node:assert/strict";
import { registryVersionState, type ArchiveRecord } from "./release-policy";

type RegistryVersion = { status: number; metadata?: unknown };
type ConfirmationOptions = {
  attempts?: number;
  wait?: () => Promise<void>;
  read?: (archive: ArchiveRecord) => Promise<RegistryVersion>;
};

function object(value: unknown): Record<string, unknown> {
  assert.ok(value && typeof value === "object" && !Array.isArray(value), "Invalid public package metadata");
  return value as Record<string, unknown>;
}

export async function readRegistryVersion(archive: Pick<ArchiveRecord, "name" | "version">): Promise<RegistryVersion> {
  const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(archive.name)}/${archive.version}`, {
    headers: { "Cache-Control": "no-cache" },
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  return { status: response.status, metadata: response.status === 200 ? await response.json() : undefined };
}

/** npm reviews each upload before it serves it. The longest review so far took about 25 minutes, so this waits up to an hour. */
export async function waitForPublishedArchive(archive: ArchiveRecord, options: ConfirmationOptions = {}): Promise<void> {
  const { attempts = 240, wait = () => Bun.sleep(15000), read = readRegistryVersion } = options;
  assert.ok(Number.isInteger(attempts) && attempts > 0, "Publication confirmation requires at least one attempt");
  let problem = "";
  for (let attempt = 0; attempt < attempts; attempt++) {
    const response = await read(archive).catch((error) => ({ status: 0, metadata: undefined, error: String(error) }));
    problem = "";
    if (response.status === 0 || response.status >= 500) {
      // A registry that does not answer for a moment says nothing about the package.
      problem = " Last answer: " + ("error" in response ? response.error : "HTTP " + response.status);
    } else if (response.status === 200) {
      const metadata = object(response.metadata);
      assert.equal(metadata.name, archive.name, "Published package name differs");
      assert.equal(metadata.version, archive.version, "Published version differs");
      const dist = object(metadata.dist);
      registryVersionState(response.status, dist.integrity, archive.sha512);
      if (dist.attestations !== undefined) {
        const attestations = object(dist.attestations);
        if (attestations.url !== undefined) {
          assert.equal(typeof attestations.url, "string", "Invalid public provenance URL");
          const url = new URL(attestations.url as string);
          assert.equal(url.origin, "https://registry.npmjs.org", "Unexpected public provenance origin");
          assert.equal(decodeURIComponent(url.pathname), `/-/npm/v1/attestations/${archive.name}@${archive.version}`, "Provenance link names another package or version");
          assert.equal(url.username + url.password + url.search + url.hash, "", "Unexpected public provenance URL fields");
          return;
        }
      }
    } else {
      registryVersionState(response.status, undefined, archive.sha512);
    }
    if (attempt + 1 < attempts) {
      await wait();
    }
  }
  throw new Error(
    `${archive.name}@${archive.version} is not yet publicly available with matching integrity and provenance. npm may still be validating the upload; inspect its status before retrying.${problem}`,
  );
}

/**
 * A restarted job can upload a version that npm holds already, in review or public. npm refuses that upload, and the
 * version still counts as uploaded: the confirmation compares its bytes with the reviewed archive.
 */
export function uploadAccepted({ status, stderr }: { status: number; stderr: string }): boolean {
  return status === 0 || /cannot publish over (?:the )?previously (?:staged|published) version/i.test(stderr);
}

type PublicationSteps = { upload: (archive: ArchiveRecord) => Promise<void>; confirm: (archive: ArchiveRecord) => Promise<void> };
/**
 * Upload each package when every package that it requires is public, so no consumer gets a package whose exact core
 * version does not exist yet. The other packages do not wait, so npm reviews them at the same time.
 * List a package after the packages that it requires.
 */
export async function publishInDependencyOrder(packages: readonly { archive: ArchiveRecord; requires: readonly string[] }[], published: ReadonlySet<string>, steps: PublicationSteps): Promise<void> {
  const live = new Map<string, Promise<void>>();
  for (const { archive, requires } of packages) {
    const required = requires.map((name) => {
      const other = live.get(name);
      assert.ok(other, `${archive.name} is listed before ${name}`);
      return other.catch(() => {
        throw new Error(`${archive.name} is not uploaded, because ${name} is not public`);
      });
    });
    live.set(
      archive.name,
      Promise.all(required).then(async () => {
        if (!published.has(archive.name)) {
          await steps.upload(archive);
        }
        await steps.confirm(archive);
      }),
    );
  }
  const results = await Promise.allSettled(live.values());
  const errors = results.flatMap((result) => (result.status === "rejected" ? [result.reason] : []));
  if (errors.length) {
    throw new AggregateError(errors, `${errors.length} of ${packages.length} packages are not published:\n` + errors.map(String).join("\n"));
  }
}
