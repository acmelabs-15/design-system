import fs from "node:fs";
import path from "node:path";

const portable = (file: string) => file.split(path.sep).join("/");
const definition = 'import "../index";\nimport "../generated/icons/index";\nexport {};\n';
const registration = 'import "../index";\nimport "../generated/icons/index";\nexport declare function register(registry: CustomElementRegistry): void;\n';
const transpiler = new Bun.Transpiler({ loader: "ts" });

/**
 * Generated modules whose types are the same for every component or icon share one declaration. Their source must
 * keep the interface that the shared declaration names.
 */
function sharesDeclaration(file: string, source: string): boolean {
  const requireInterface = (kind: string, exports: string[], text?: string) => {
    if (JSON.stringify(transpiler.scan(source).exports) !== JSON.stringify(exports) || /^\s*export\s+(?:declare\s+)?(?:type|interface)\b/m.test(source) || (text && !source.includes(text))) {
      throw new Error(`${kind} has a new public interface: ${file}`);
    }
    return true;
  };
  if (file.startsWith("define/")) {
    return requireInterface("Definition", []);
  }
  if (file.startsWith("register/")) {
    return requireInterface("Registration", ["register"], "export function register(registry: CustomElementRegistry): void {");
  }
  if (file.startsWith("generated/icons/artwork/")) {
    return requireInterface("Artwork", ["artwork"], `"../../../records/${path.basename(file, ".ts")}"`);
  }
  if (file.startsWith("generated/icons/families/") || file === "all.ts" || file === "generated/icons/all.ts") {
    return requireInterface("Aggregation", []);
  }
  return false;
}

/** Files that no other file imports. Bun writes a declaration for each entry point and for every file it reaches. */
function entryPoints(sources: ReadonlyMap<string, string>): string[] {
  const imported = new Set<string>();
  for (const [file, source] of sources) {
    for (const [, specifier] of source.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*"(\.[^"]+)"/g)) {
      const target = path.posix.join(path.posix.dirname(file), specifier);
      imported
        .add(target + ".ts")
        .add(target + "/index.ts")
        .add(target);
    }
  }
  return [...sources.keys()].filter((file) => !imported.has(file)).sort();
}

/** Type check the entry points and everything they import, and return their declarations by output path. */
export async function buildDeclarations(entrypoints: readonly string[], root: string): Promise<Map<string, string>> {
  const result = await Bun.build({ entrypoints: [...entrypoints], root, target: "browser", packages: "external", dts: true, throw: false });
  if (!result.success) {
    throw new AggregateError(result.logs, "Declarations have type errors:\n" + result.logs.slice(0, 30).map(String).join("\n"));
  }
  const declarations = result.outputs.filter((output) => output.kind === "declaration");
  return new Map(await Promise.all(declarations.map(async (output) => [portable(path.normalize(output.path)), await output.text()] as const)));
}

/** Write the public declarations of the library, and one shared declaration for modules that only differ by name. */
export async function emitPackageDeclarations(files: readonly string[], sourceRoot: string, dist: string): Promise<void> {
  const sources = new Map<string, string>();
  for (const file of files) {
    const relative = portable(path.relative(sourceRoot, file));
    const source = fs.readFileSync(file, "utf8");
    if (!sharesDeclaration(relative, source)) {
      sources.set(relative, source);
    }
  }
  const declarations = await buildDeclarations(
    entryPoints(sources).map((file) => path.join(sourceRoot, file)),
    sourceRoot,
  );
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dist, file)), { recursive: true });
    fs.writeFileSync(path.join(dist, file), text);
  };
  const missing: string[] = [];
  for (const file of sources.keys()) {
    const output = file.replace(/\.ts$/, ".d.ts");
    const text = declarations.get(output);
    if (text === undefined) {
      missing.push(file);
    } else {
      write(output, text);
    }
  }
  if (missing.length) {
    throw new Error(`No declaration for ${missing.length} files: ${missing.slice(0, 10).join(", ")}`);
  }
  for (const file of files) {
    const relative = portable(path.relative(sourceRoot, file));
    if (relative.startsWith("generated/icons/families/")) {
      write(relative.replace(/\.ts$/, ".d.ts"), "export {};\n");
    } else if (relative === "all.ts" || relative === "generated/icons/all.ts") {
      write(relative.replace(/\.ts$/, ".d.ts"), `import "${relative === "all.ts" ? "./" : "../../"}types/definition";\nexport {};\n`);
    }
  }
  write("types/definition.d.ts", definition);
  write("types/registration.d.ts", registration);
}
