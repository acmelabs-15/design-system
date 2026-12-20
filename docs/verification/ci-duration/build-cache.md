# Build cache proof, 2026-12-19

Question: does the key of the library cache name everything that `bun run build` reads?

Method: GitHub run [50577261523](https://github.com/acmelabs-15/design-system/actions/runs/50577261523) builds the library from every tracked file. Then, in the same folder, it removes the output and every file that `readByBuild` in [build-cache.ts](../../../scripts/build-cache.ts) leaves out of the key, and builds again.

| Measure | Result |
| --- | --- |
| Tracked files, files left out of the key | 70,424; 1,805 |
| Output files and links compared | 161,705 |
| Different bytes | None |

The comparison found one mistake before it passed: the build checks the recorded sources of the generated styles, and some of them are in `tools/`. That folder is part of the key now, and a unit test compares the key with those records.

Both builds need the same folder. The component manifest and two source maps contain its path ([issue 008](../../../.scratch/maintenance/issues/008-build-path-in-package.md)). CI always uses one folder.

Limit: the proof holds for the current build scripts. Repeat it before a file joins the list of files that the build does not read.
