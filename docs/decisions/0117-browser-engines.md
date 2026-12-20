# Verify in Chromium and WebKit

Every browser check runs in Chromium and WebKit. Firefox is not checked, neither the Playwright build nor the official release.

Decided 2026-12-19 by Peter. It supersedes [decision 0011](0011-browser-verification.md).

Peter is the only user of the library at this time. Chromium covers Chrome and Edge. WebKit stands in for Safari on a Mac and for every browser on an iPhone, and the research records a layout boundary that failed only there. Firefox took more than half of the browser time: the Playwright build needed a new browser for each documentation page, and the official release visited the same pages again.

The accepted cost: a defect that only Firefox has stays unknown. The library makes no promise for Firefox.

Firefox was also the only checked engine without native scoped element registries. The fallback for such engines stays in the source, but no browser check covers it, and the polyfill fixture is removed.

To check Firefox again, add it to the [engine list](../../scripts/verification/engines.ts), give it parts in the [check runner](../../scripts/check.ts), and restore the polyfill fixture from the history of this change.
