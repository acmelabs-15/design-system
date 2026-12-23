# Tasks: shorter CI runs

Status: complete. The [plan](plan.md) owns decisions and risks. Current execution state belongs in [STATUS](../../../docs/agents/history/STATUS.md).

## Checklist

- [x] 1. Parallel jobs after one build, with proof of the complete plan
- [x] 2. Library build cache
- [x] 3. Shared checks without a second and a third build
- [x] 4. Build and type check with Bun 1.5
- [x] 5. A tag reuses the results of its commit
- [x] 6. Reuse of job results with unchanged inputs

## Task 1: Parallel jobs after one build

**Acceptance criteria:**
- [x] Every check of the plan has one ID and belongs to exactly one job.
- [x] The last job fails when a check is missing, repeated, failed or unfinished, or used other archives.
- [x] The complete run passes in GitHub Actions, and [its duration](../../../docs/verification/ci-duration/parallel-jobs.md) is recorded.

**Verification:** `bun test scripts/__tests__/check.test.ts scripts/__tests__/release-workflows.test.ts scripts/verification/__tests__/check-part.test.ts`; a complete quality run.

## Task 2: Library build cache

**Acceptance criteria:**
- [x] A build from only the files of the key gives the same bytes as a build from every file ([proof](../../../docs/verification/ci-duration/build-cache.md)).
- [x] A tagged release builds from source.
- [x] A run whose library inputs did not change restores the library.

**Verification:** `bun test scripts/__tests__/build-cache.test.ts`; the proof run; a quality run with a cache hit.

## Task 3: Shared checks without extra builds

**Acceptance criteria:**
- [x] The shared workflow skips a check that `sharedChecks` leaves to a workflow of the repository.
- [x] A ruleset requires `verify` for main.
- [x] A pull request runs the types and the tests once.

**Dependencies:** the ruleset comes before the merge of the `sharedChecks` field.

## Task 4: Build and type check with Bun 1.5

**Acceptance criteria:**
- [x] The manifest has the same bytes as before.
- [x] The unit tests pass, and a TypeScript 5.9 consumer accepts the new declarations.
- [x] The complete run passes in GitHub Actions: 4 min 45 s without the build cache.
- [x] Peter approves the merge.

**Verification:** `bun run build`; `bun scripts/check.ts types`; `bun test`; a complete quality run.

## Task 5: A tag reuses the results of its commit

**Acceptance criteria:**
- [x] A tag reuses results only when its commit is on main; any other answer of GitHub makes every job run.
- [x] The archives of a tag come from source, and `verify` compares their bytes with the tested archives.
- [x] A GitHub release does not start the publication a second time.
- [x] The complete run passes in GitHub Actions: 3 min 37 s.
- [x] Peter approves the merge.
- [x] The next release confirms it: the checks of the tag v0.3.5 took [1 min 31 s](../../../docs/releases/0.3.5.md#verification).

**Verification:** `bun test scripts/__tests__/reuse.test.ts scripts/__tests__/release-workflows.test.ts`; a complete quality run; the publish run of the next release.

## Task 6: Reuse of job results with unchanged inputs

**Acceptance criteria:**
- [x] Every job has a key from the files that it can read, and it runs without all other files.
- [x] `verify` accepts a skipped job only when the plan reuses its result, and it still proves the complete browser plan.
- [x] A manual run reuses nothing. Task 5 covers releases.
- [x] The complete run passes in GitHub Actions, each job without the files that its key leaves out.
- [x] A change of documentation alone reuses every result, and [its duration](../../../docs/verification/ci-duration/reused-results.md) is recorded.
- [x] Peter approves the merge.

**Verification:** `bun test scripts/__tests__/reuse.test.ts scripts/__tests__/check.test.ts scripts/__tests__/release-workflows.test.ts`; two quality runs, the second with only a changed record.
