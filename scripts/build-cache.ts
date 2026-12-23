import fs from "node:fs";
import path from "node:path";
import { repositoryRoot } from "./core-package";

/**
 * Tracked files that the library build (scripts/build.ts) never reads. Every other tracked file is part of the cache
 * key, so a new file invalidates the cache until someone proves that the build ignores it.
 */
const unreadByBuild = [
  /^(?:docs|tasks|\.scratch|\.github|\.claude|\.codex|\.vscode|specs|site|examples|skills)\//,
  /(?:^|\/)__tests__\//,
  /^scripts\/verification\//,
  /^(?:AGENTS|CLAUDE|GLOSSARY|GLOSSARY-MAP|README)\.md$/,
  /^scripts\/(?:check|lint|lint-[a-z-]+|component-browser-checks|dependency-audit|dev|release(?:-[a-z-]+)?|reuse|package|package-contents|tooling|docs-icons|consumer-skills|workflow-migration|test-setup|test-internals)\.ts$/,
];
export const readByBuild = (file: string): boolean => !unreadByBuild.some((pattern) => pattern.test(file));

function git(root: string, args: string[]): string[] {
  const result = Bun.spawnSync(["git", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) {
    throw new Error("Cannot list repository files: " + result.stderr.toString());
  }
  return result.stdout.toString().split("\0").filter(Boolean);
}

/** Every tracked file with its mode and content hash. Only a clean checkout matches what Git has recorded. */
export function trackedFiles(root = repositoryRoot): Map<string, string> {
  if (git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]).length) {
    throw new Error("A content key needs a clean checkout");
  }
  return new Map(git(root, ["ls-files", "--stage", "-z"]).map((entry) => [entry.slice(entry.indexOf("\t") + 1), entry]));
}
const currentRuntime = `${Bun.version}-${process.platform}-${process.arch}`;
/** One key for the runtime and the selected files. A change of content, mode or name changes it. */
export function contentKey(files: ReadonlyMap<string, string>, include: (file: string) => boolean, runtime = currentRuntime): string {
  const hasher = new Bun.CryptoHasher("sha256").update(runtime);
  for (const [file, entry] of files) {
    if (include(file)) {
      hasher.update("\0" + entry);
    }
  }
  return hasher.digest("hex");
}
export const libraryKey = (root = repositoryRoot, runtime = currentRuntime): string => contentKey(trackedFiles(root), readByBuild, runtime);

/** Generated files that Git ignores, without dependencies and scratch output. */
export function buildOutputs(root = repositoryRoot): string[] {
  return git(root, ["ls-files", "--others", "--ignored", "--exclude-standard", "--directory", "-z"]).filter((file) => !/(?:^|\/)node_modules\/?$/.test(file) && file !== ".artifacts/");
}

async function tar(root: string, args: string[], input?: string) {
  const child = Bun.spawn(["tar", "--zstd", ...args], { cwd: root, stdin: input === undefined ? "ignore" : Buffer.from(input), stdout: "inherit", stderr: "inherit" });
  if ((await child.exited) !== 0) {
    throw new Error("tar failed: " + args.join(" "));
  }
}

/** One archive keeps the links between packages and dist/, which separate file uploads lose. */
export async function saveFiles(archive: string, files: readonly string[], root = repositoryRoot): Promise<void> {
  if (!files.length) {
    throw new Error("No build output to save");
  }
  fs.mkdirSync(path.dirname(archive), { recursive: true });
  await tar(root, ["-cf", archive + ".tmp", "-T", "-"], files.join("\n") + "\n");
  fs.renameSync(archive + ".tmp", archive);
}
export async function loadFiles(archive: string, root = repositoryRoot): Promise<void> {
  await tar(root, ["-xf", archive]);
}

export const libraryArchive = (key: string, root = repositoryRoot): string => path.join(root, ".artifacts/build-cache", key + ".tar.zst");

if (import.meta.main) {
  console.log(libraryKey());
}
