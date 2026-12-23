# A Dialog that a Menu Item opened keeps old colors in Safari after a change of the Theme

Status: needs-triage
Type: bug
Owner: maintainer investigation

## Observed result

A Menu Item opens a Dialog, the Menu closes, and then the Theme changes. A settings Dialog with a Theme Switcher does this. In WebKit the Dialog keeps the old colors until it opens again. Seen on 2026-12-23 in release 0.3.5 and in the component performance work. Chromium shows the new colors.

The Dialog reads its tokens at its opener, the Menu Item. WebKit answers with old custom properties for every element inside a closed popover. The popover element itself has the new values. One short check of a plain page in both engines showed that.

A repair could read the tokens at the Menu Content and add what differs at the Menu Item.

## Completion

The case `dialogFromMenuItem` of the Theme suite checks the new appearance in WebKit too, without its condition `readsClosedPopovers`.
