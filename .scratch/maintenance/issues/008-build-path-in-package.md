# The published component manifest contains the folder of the build machine

Status: needs-triage
Type: bug
Owner: maintainer investigation

## Observed result

`dist/custom-elements.json` holds the absolute path of the build folder in 8 lines, inside inferred types such as `import("<build folder>/src/index").FlowPort`. Two source maps under `dist/bundle/` hold the path too. The same source therefore gives other bytes in another folder. Nothing fails because of it, but the types in the manifest point to a file that no consumer has.

Found 2026-12-19, when the [cache proof](../../../docs/verification/ci-duration/build-cache.md) compared builds in two folders.

## Completion

The manifest and the source maps hold package paths only, and a test fails for an absolute path. The change alters published bytes, so it belongs in a release.
