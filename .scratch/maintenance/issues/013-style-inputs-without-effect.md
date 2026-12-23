# The styleInputs directive has no effect on Text and Button

Status: needs-triage
Type: bug
Owner: maintainer investigation

## Observed result

`styleInputs` sets values on layout elements. On Text and Button it does nothing and gives no warning, because these elements have no controller for it. The value waits forever. Found on 2026-12-22, release 0.3.5; [evidence](../../../docs/verification/component-performance/responsive-values.md), part 1.

## Open question

Should the directive support these elements, or warn that they do not accept it?

## Completion

The selected behavior is in the specification and has a test.
