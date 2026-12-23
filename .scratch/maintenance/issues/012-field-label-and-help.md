# Field and Checkbox Group hide a label or help text

Status: needs-triage
Type: bug
Owner: maintainer investigation

## Observed result

Found on 2026-12-22 in Chromium, release 0.3.5; [evidence](../../../docs/verification/component-performance/page-watchers.md), last lines:

- A label or help text that arrives in a Field after its first render stays hidden. `field.ts:156-198` does not render again.
- Checkbox Group drops the help text of its Field, because `checkbox-group.ts:153` replaces the inherited description.

## Completion

A late label and a late help text are visible and belong to the control. A Checkbox Group in a Field has the help text of the Field as its description. Tests in a browser show both.
