# A component that moves to another document before its first render throws

Status: needs-triage
Type: bug
Owner: maintainer investigation

## Observed result

Chromium 153 reports one error in the random test of the component performance work, 2026-12-22:

```text
NotSupportedError: Failed to execute 'importNode' on 'Document': The registry provided is a global registry from another document.
```

The component gets its shadow root and its registry in the first document. Then it moves to an iframe before Lit renders it. `src/shared/scoped-render-root.ts` then calls `importNode` of the new document with the registry of the old one. The performance work did not change that file; it is the same in release 0.3.5. Read in the source, and seen once in the test. No separate test exists.

## Completion

A component that moves to another document before its first render shows its content there. A test in a browser shows it.
