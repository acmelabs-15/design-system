# Implementation plan: shorter CI runs

Status: complete. On 2026-12-19 Peter asked to start with the browser tests and to add build caching. His selections of 2026-10-27 in [research 22](../../../docs/research/RES-022-ci-duration.md) set the direction. Current execution state belongs in [STATUS](../../../docs/agents/history/STATUS.md). Task state belongs in [todo.md](todo.md).

## Outcome

The complete verification of a code change takes about 5 minutes, and it checks the same things as before. The last run in one job took 20 to 29 minutes.

## Decisions

| Decision | Reason |
|---|---|
| One build job hands its output to all other jobs | Every check then tests the same bytes, and no job builds twice. |
| The two longest browser checks split by engine, then by part | Together they take about two thirds of the browser stage. WebKit is slower than Chromium, so it gets more parts. |
| One list of checks for local runs and for CI | The complete gate has one definition. A job runs a named part of that list. |
| `verify` proves the complete plan from the records of all jobs | Green jobs alone do not show that a check was left out or tested other archives. |
| Checks run in Chromium and WebKit, not in Firefox | [Decision 0117](../../../docs/decisions/DEC-117-browser-engines.md). It also removes the workaround that opened a new Firefox for each page. |
| The cache key lists what the build does not read | A forgotten file then causes a needless build, never an outdated one. |
| A tagged release never uses the build cache | Its archives must come from the source of the tag alone. `verify` compares them with the tested archives, byte for byte. |
| A tag reuses job results when its commit is on main | Main accepts only commits that passed `verify`. A repeat of the same checks proves nothing new. |
| The shared checks of the organization leave the types and the tests to `quality` | Each of them built the library again to repeat the same check. Peter approved this on 2026-12-19. `verify` becomes required for main in exchange. |
| A job with unchanged inputs reuses its earlier result | [Decision 0119](../../../docs/decisions/DEC-119-reuse-job-results.md). A change then costs only the jobs that it can affect. |
| `quality` does not run on a push to main | `documentation-pages` runs the same verification for that commit. |

## Risks

| Risk | Control |
|---|---|
| A check leaves the plan without notice | Unit tests compare the plan, the jobs and the workflow matrix; `verify` compares the records with the plan. |
| A hidden build input makes the cache outdated | The key includes every file that the list does not name. The [cache proof](../../../docs/verification/ci-duration/build-cache.md) compares both builds. |
| A reused result hides a failure | Each job runs without the files that its key leaves out, so an input that is not declared fails the job. |
| More jobs mean more chances for a slow browser start | One failed job can run again alone; the others keep their result. |
