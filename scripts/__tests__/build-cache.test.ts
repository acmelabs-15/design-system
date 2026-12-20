import { expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { verifyStyleManifest } from "../styles";
import { buildOutputs, libraryKey, loadFiles, readByBuild, saveFiles } from "../build-cache";

function repository(files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "acme-build-cache-"));
  const git = (...args: string[]) => {
    const result = Bun.spawnSync(["git", "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgSign=false", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...args], {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
    });
    expect(result.exitCode).toBe(0);
  };
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  const commit = (changes: Record<string, string>) => {
    for (const [file, text] of Object.entries(changes)) {
      write(file, text);
    }
    git("add", "--all");
    git("commit", "-m", "Fixture");
  };
  git("init");
  commit(files);
  return { root, write, commit, remove: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test("the library key changes with what the build reads, and only with that", () => {
  const repo = repository({ ".gitignore": "dist/\n", "src/button.ts": "1", "bun.lock": "1", "docs/STATUS.md": "1", "site/site.ts": "1" });
  try {
    const key = () => libraryKey(repo.root, "bun-a");
    const first = key();
    repo.commit({ "docs/STATUS.md": "2", "site/site.ts": "2", "src/__tests__/button.test.ts": "2" });
    expect(key()).toBe(first);
    const keys = [first, libraryKey(repo.root, "bun-b")];
    for (const change of [{ "src/button.ts": "2" }, { "bun.lock": "2" }, { "scripts/new-generator.ts": "2" }, { "unknown.json": "2" }] as Record<string, string>[]) {
      repo.commit(change);
      keys.push(key());
    }
    expect(new Set(keys).size).toBe(6);
  } finally {
    repo.remove();
  }
});

test("uncommitted work has no library key", () => {
  const repo = repository({ "src/button.ts": "1" });
  try {
    repo.write("src/button.ts", "2");
    expect(() => libraryKey(repo.root)).toThrow("clean checkout");
  } finally {
    repo.remove();
  }
});

test("a restored build has the same files and package links", async () => {
  const repo = repository({ ".gitignore": "dist\nnode_modules\n.artifacts/\n", "packages/core/package.json": "{}" });
  const target = fs.mkdtempSync(path.join(os.tmpdir(), "acme-build-restore-"));
  try {
    repo.write("dist/button.js", "built");
    repo.write("node_modules/lit/index.js", "dependency");
    repo.write(".artifacts/log.txt", "scratch");
    fs.symlinkSync("../../dist", path.join(repo.root, "packages/core/dist"));
    expect(buildOutputs(repo.root).sort()).toEqual(["dist/", "packages/core/dist"]);
    const archive = path.join(repo.root, ".artifacts/build.tar.zst");
    await saveFiles(archive, buildOutputs(repo.root), repo.root);
    await loadFiles(archive, target);
    expect(fs.readdirSync(target).sort()).toEqual(["dist", "packages"]);
    expect(fs.readlinkSync(path.join(target, "packages/core/dist"))).toBe("../../dist");
    expect(fs.readFileSync(path.join(target, "packages/core/dist/button.js"), "utf8")).toBe("built");
    await expect(saveFiles(archive, [], repo.root)).rejects.toThrow("No build output");
  } finally {
    repo.remove();
    fs.rmSync(target, { recursive: true, force: true });
  }
});

test("the files that run a library build are part of its key", () => {
  for (const file of [
    "scripts/build.ts",
    "scripts/build-modules.ts",
    "scripts/react.ts",
    "scripts/build-cache.ts",
    "packages/react/package.json",
    "patches/a.patch",
    "styles/tokens.css",
    "assets/a.svg",
  ]) {
    expect(readByBuild(file)).toBe(true);
  }
});

test("every recorded source of a generated style is part of the library key", () => {
  const inputs = Object.values(verifyStyleManifest().entries).flatMap((entry) => Object.keys(entry.inputs));
  expect(inputs.length).toBeGreaterThan(0);
  expect(inputs.filter((file) => !readByBuild(file))).toEqual([]);
});
