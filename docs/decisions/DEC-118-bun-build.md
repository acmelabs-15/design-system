---
id: DEC-118
migrated: 0.8
kind: architecture
decided: 2026-12-19
---
# Build and type check with Bun 1.5

Bun 1.5.0 checks the types, writes the declarations and strips the types of the generated modules. TypeScript 5.9 stays for two steps that Bun does not offer: the Lit template compiler, which is a TypeScript transformer, and the analysis behind the component manifest and the entry modules.

Decided 2026-12-19 by Peter. It replaces the TypeScript compiler check that [decision 0053](0053-lint-toolchain.md) kept until a native checker proved equivalent.

## Evidence

Measured on the same source, on two CPU cores with 8 GB:

| Step | TypeScript 5.9, Bun 1.4.2 | Bun 1.5.0 |
| --- | --- | --- |
| Library build | 323 s | 60 s |
| Both type checks | 37 to 54 s in CI | 5.8 s |

- A sample of 8,757 declarations had the same content as before in all but 41 files. The five files that were opened differ in the order of properties and in one newer browser type. Relative imports in declarations now end in `.js`.
- The authored modules keep their bytes. Generated modules lose their comment line and change spacing.
- `bun check` follows TypeScript 7.1. It found one real difference: the browser types now declare `customElementRegistry` on every element.
- A test compiles a consumer with TypeScript 5.9 against the declarations that Bun writes.

## The generated icons

4,135 icon classes differ only by name. The entry modules and the manifest now analyze one of them and copy the result. An icon whose source does not match the exact template, or that an authored module imports, is still analyzed itself. The manifest has the same bytes as before this change.

## Consequences

- The published files change, so the change reaches consumers with the next release.
- Consumers that check with TypeScript 5.9 keep working. The declarations use the browser types of the consumer.
- Bun's fast path cannot compile modules with decorators for a browser: it adds an import that only Bun has. The build stops if a generated module ever needs it.
