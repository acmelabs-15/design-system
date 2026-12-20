# The Resizable collapse animation check fails sometimes in Firefox

Status: wontfix
Type: task
Owner: maintainer investigation

## Evidence

Main revision f59049310 has a failing quality run, [50574471710](https://github.com/acmelabs-15/design-system/actions/runs/50574471710), and a passing documentation-pages run with the same checks. The failing Firefox case is "collapse animation stays bounded and leaves an unrelated pane fixed" in the Resizable suite: `AssertionError: false == true`. The case passed in the two complete runs of pull request 17 on the same day.

The cause is unverified. The case samples an animation, so the speed of the runner is one possible cause.

## Completion

Completion needs a supported cause, a check that detects it, and passing browser checks in CI. Keep the assertion. A passing rerun alone does not close the issue.

## Comments

2026-12-19: closed. Firefox is no longer checked ([decision 0117](../../../docs/decisions/0117-browser-engines.md)). The cause stays unverified; reopen the issue if the case fails in Chromium or WebKit.
