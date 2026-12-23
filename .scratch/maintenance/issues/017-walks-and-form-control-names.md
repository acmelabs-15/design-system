# Older walks over the page can loop in a form with special control names

Status: needs-triage
Type: bug
Owner: maintainer investigation

## Observed result

A form hides its own DOM properties behind controls with such names. With `<input name="parentElement">` a walk goes from the form to that control and back without an end, so the page hangs. The review of 2026-12-23 found it in new code. The shared step `composedParent` in `src/shared/composed-tree.ts` is safe since then.

Three older places still take their own steps, as in release 0.3.5. Read in the source, not tried:

- `src/shared/action-submitter.ts`, two loops over `parentElement`
- `src/shared/stack-separators.ts`, the ancestors of a Stack with `separator`
- `src/shared/style-renderer.ts`, its own `composedParent`

## Completion

These places use the shared step, and a test with such a form passes for a submit Button and for a Stack with separators.
