# Verification

Read this guide before selecting checks or reusing earlier evidence. It owns repository-specific commands and evidence requirements. Brain's incremental-implementation skill owns check scheduling within the task lifecycle.

## Runtime and commands

Use **Bun 1.5.0**, as enforced by the [runtime policy](../../scripts/release-policy.ts), [.bun-version](../../.bun-version) and [package manifest](../../package.json). Put the selected Bun executable's directory on `PATH` so nested commands use it too. Run repository commands from the repository root. This is a Bun project; Node-compatible imports do not select a Node runtime.

Tests use `bun:test` and live beside their source:

```text
<source-directory>/__tests__/<original-filename>.test.ts
```

Use the affected test files for focused checks. The full unit command is:

```sh
bun test
```

Generation dependencies run in this order. Documentation needs the built runtime; tooling needs documentation and metadata.

```sh
bun run split
bun run build
bun run docs
bun run build:tooling
```

| Purpose | Command | Scope |
|---|---|---|
| Static checks | `bun run check:static` | Oxlint/Ultracite, Stylelint and Oxfmt checks |
| Build | `bun run check:build` | The four producers above, in order, then generated source for drift |
| Types | `bun run check:types` | Root strict types and the check runner's runtime/verification script program |
| Types from a clean checkout | `bun run typecheck` | Build, then types |
| Unit tests from a clean checkout | `bun run test` | Build, then `bun test` |
| Required browsers | `bun run test:browser` | Built site and validated coordinated packages; requires prepared archives and browser installation |
| Local archives | `bun run release:prepare` | Coordinated package preparation with source identity |
| Archive validation | `bun run release:validate` | Prepared archive set, versions, metadata and contents |
| Release checks | `bun run release:verify` | Release smoke and trust checks |
| Complete gate | `bun run check` | Static, build, types, unit, dependency audit, packages, browser installation, browsers and release checks |

The shared checks of the organization run the scripts `lint` and `format:check` of the package manifest. The `sharedChecks` field of that manifest leaves the types and the tests to the quality workflow, which builds the library once for both. The `verify` job of that workflow must therefore stay required for main. The scripts `typecheck` and `test` build first, so that each works in a clean checkout.

The [check runner](../../scripts/check.ts) owns the stage list and required browser plan. Its build stage checks generated source for tracked, staged and untracked drift. Select affected producers and packages from the [repository map](repository.md).

The root [TypeScript configuration](../../tsconfig.json) covers source, reference tools and site code. The check runner adds a strict program for check, component-browser, declaration, audit and release scripts, plus every TypeScript file under `scripts/verification/`. This includes relocated drivers and their fixtures. A changed script outside both programs still needs an explicit strict typecheck. Preserve the applicable JSX and decorator settings, including experimental decorators and disabled define semantics for class fields. Apply lint/style checks to changed authored files as well.

On Peter's Mac the verified browser runtime is `/Users/peterkloss/Library/Caches/acme-design-system/browser-checks`. Set `ACME_BROWSER_RUNTIME` to it for a local browser check, and verify the path before use.

## Build cache in CI

CI restores the output of `bun run build` when an earlier run built the same inputs. The [cache module](../../scripts/build-cache.ts) computes the key from every tracked file, except a short list of files that this build never reads, plus the Bun version and platform. Documentation, tooling and the generated-source check always run. A tagged release never uses the cache.

A new file counts as a build input until that list names it. Before you add a name to the list, build once without the excluded files and compare the output with a full build: every byte must match. The [cache proof](../verification/ci-duration/build-cache.md) records the first comparison.

## Reused results in CI

CI skips the types, the unit tests and each browser job when an earlier run passed with the same inputs ([DEC-119](../decisions/DEC-119-reuse-job-results.md)). The [reuse module](../../scripts/reuse.ts) owns the inputs of each job. The log of the `build` job names the run that each result comes from. A tag reuses results only when its commit is on main, and it still builds its archives from source. Start the quality workflow by hand to check everything again.

Each job runs without the files that its key leaves out. A job that fails on such a file needs a change of the rules in that module. A new folder below `scripts/verification/` needs its check in `checkDirectories`.

## Evidence and browser requirements

Reuse evidence only when revision, relevant inputs and scope still match. An earlier green release does not make a changed checkout green. A partial or failed run remains partial or failed.

Each acceptance record identifies:

- Source revision and dirty or clean state; relevant input and archive identities.
- Exact commands, runtime and output paths.
- Planned and completed coverage, outcomes and failing cases.
- Required versus manual checks, inspected artifacts and unperformed limits.

Unit fixtures use Happy DOM and test shims. Browser checks must establish the actual outcome: a submission completes, focus moves correctly, a selected item changes, or copied code runs. Metadata equality and a screenshot alone do not prove these results.

Use the runner's complete browser plan for the full gate. It includes component engines, packed consumers, React, native forms, documentation, scoped module/CDN modes, Flow distributions and bundle identity. The current plan expands to 31 checks. Do not reduce it through diagnostic suite or engine filters when claiming the complete gate.

CI splits that plan over parallel jobs. `browserShards` in the [check runner](../../scripts/check.ts) names the checks of each job, and the [quality workflow](../../.github/workflows/quality.yml) runs the jobs of that list that have no reusable result. One job alone never proves the gate: the `browser-report` stage reads the record of every job and fails when a check is missing, repeated, failed, or ran against other archives. A reused record counts when its archives have the same digests. Run one job locally with its name:

```sh
bun scripts/check.ts install-browsers --shard=webkit-1
bun scripts/check.ts browser --shard=webkit-1
```

Required engine coverage is Chromium and WebKit ([DEC-117](../decisions/DEC-117-browser-engines.md)). [One module](../../scripts/verification/engines.ts) owns that list. The runner uses matching Playwright browsers. Its verified browser runtime policy currently requires Playwright 1.63.0. Packed checks use the coordinated archives and a fresh consumer. Source-mode success does not establish package success. The runner records all outcomes and rejects an empty plan.

Runnable profiles live under [scripts/verification](../../scripts/verification/). Their durable summaries live under [verification evidence](../verification/systematization/). Keep manual appearance, action-label, table-isolation, inspector, workspace/install and fresh React type checks distinct from the required plan. Run them when their covered behavior changes. Write new captures to scratch output; preserve historical captures and their provenance.

## Limits and closure evidence

Regeneration can affect registration, exports, declarations, CEM, styles, site examples, consumer skills and tool packages. Verify each affected consumer through its actual delivery path. Keep controller registrations and live-collection behavior covered by applicable tests.

A local browser pass does not diagnose an earlier CI failure. In particular, later local Hover Card success does not establish the cause of the earlier Linux CI failure. Dated evidence owns each observed result.

Automated WebKit is not an actual Safari session. Genuine OS IME, dictation, autofill, assistive technology and background-window behavior need their named platform checks. Record them as unperformed until evidence exists. For screenshots, record whether inspection occurred and who performed it. Agent image review and human inspection are distinct evidence.

Local dirty preparation, a clean committed candidate, published package validation and actual host sessions are different scopes. Retain that distinction in acceptance records. Credential rotation is an owner-controlled follow-up; release success does not close it. The [migration runtime report](../verification/workflow-migration/task-08.json) is evidence for its stated preparation scope, not a permanent green baseline.
