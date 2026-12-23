# @acmelabs/design-system

Lit web components and shared design tokens for consistent interfaces. Built with [Lit](https://lit.dev), using Google Sans Flex and Google Sans Code, one directory per element, shadow DOM and a shared global stylesheet.

Docs: <https://acmelabs-15.github.io/design-system/>

## Use it from a CDN

No build step. Import the elements the page uses:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400..700&family=Google+Sans+Code:wght@400..700&display=swap">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@acmelabs/design-system-browser@0.3.6/styles/tokens.css">
<script type="module">
  import "https://cdn.jsdelivr.net/npm/@acmelabs/design-system-browser@0.3.6/dist/define/button.js";
  import "https://cdn.jsdelivr.net/npm/@acmelabs/design-system-browser@0.3.6/dist/define/badge.js";
</script>

<acme-button>Deploy</acme-button>
<acme-badge variant="green" contrast="low">Ready</acme-badge>
```

A host that admits a script from a CDN but no stylesheet from one (the Claude artifact CSP is one)
can use the browser bootstrap, which installs `tokens.css` into the document on import:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@acmelabs/design-system-browser@0.3.6/dist/standalone.js"></script>
```

`tokens.css` is the global layer: the color scales, the semantic tokens, the reset, the type
classes and the layout utilities. Selective entries share runtime chunks and register their owned
component dependencies. The browser package's `dist/all.js` entry registers the component library and includes the
heavy component packages. The standalone bundle also installs tokens. `dashboard.css` carries the page-level recipes
the Vercel dashboard composes in light DOM. Import configuration helpers from the browser package's `dist/configure.js`. The bootstrap, configuration helpers, definitions and optional artwork share one runtime graph.

The browser package's `bundle/design-system.standalone.min.js` loads the component library and tokens. Keep its generated chunks and assets beside it: Flow Diagram loads its layout engine and worker on demand; textured Book loads its packaged image when used. Use the shared CDN graph when adding optional icons or artwork.

## Install from npm

```sh
bun add @acmelabs/design-system
```

```ts
import "@acmelabs/design-system/define/button";
import "@acmelabs/design-system/styles/tokens.css";
```

The unbundled build under `dist/` keeps Lit as a dependency, so one copy of Lit serves the whole
app. Use `@acmelabs/design-system/define/<name>` to register an element and its owned dependencies.
Use `@acmelabs/design-system/all` for component registration. Import classes from
`@acmelabs/design-system/components/<name>` or the package root for explicit or scoped registration;
these entries do not register elements or change the document.

The package publishes its element API as `@acmelabs/design-system/custom-elements.json`.
The build generates this standard manifest from the element declarations and templates. The
website and Markdown reference read the same manifest.

## Scoped registration

Import `register` from `@acmelabs/design-system/register/<name>` and call it with the application's registry. This registers the component and its owned dependencies, including private parts. Importing the module alone does not register anything. Repeating the call is safe. An existing subclass of the component is preserved; an unrelated constructor under the same name produces a `TypeError`.

This example uses native scoped registries:

```ts
import { register } from "@acmelabs/design-system/register/button";

const registry = new CustomElementRegistry();
register(registry);
const host = document.createElement("div");
document.body.append(host);
const root = host.attachShadow({ mode: "open", customElementRegistry: registry });
root.innerHTML = "<acme-button loading>Save</acme-button>";
```

Register each component used in the application's markup. Its owned children are included automatically; sibling or slotted components supplied by the application need their own registration calls. The browser package exposes the same operation at `dist/register/<name>.js`. Use `components/<name>` when supplying an application subclass before calling `register`.

When rendering a Lit template into a native scoped root, pass a `creationScope` whose `importNode` uses that root's current `ownerDocument` and registry. The component handles its own internal rendering; the application configures its outer Lit render. In a Lit app, replace the root.innerHTML assignment above with this call:

```ts
import { html, render } from "lit";

render(html`<acme-button>Save</acme-button>`, root, {
  creationScope: {
    importNode: (node, deep = false) =>
      root.ownerDocument.importNode(node, { customElementRegistry: registry, selfOnly: !deep }),
  },
});
```

For a browser without native scoped registries, the tested compatibility path uses `@webcomponents/scoped-custom-element-registry` version `0.0.10`. Install and load it before importing component classes or registration modules. Use its `attachShadow({ mode: "open", customElements: registry })` option and pass the resulting shadow root as Lit's `creationScope`. The library does not install a global polyfill automatically. With this polyfill, define elements before adopting them into another document: upgrading a previously undefined element after adoption does not work. Same-origin active-document adoption is tested; inert and cross-origin documents are outside that verification.

## Another window

A component can move to another window of the same origin, such as a pop-out or an iframe, and back. Load the design system on one page and create the components with the `document` of that page. Then append them in the other window. Load the token stylesheet there too.

That window does not know the components. An element stays empty when that window creates it, for example with its own `document.createElement` or with `innerHTML`.

## React

Install matching core and React package versions. Individual wrappers register their component and expose typed properties, custom-event callbacks and an element ref.

```tsx
import { Button } from "@acmelabs/design-system-react/components/button";
import "@acmelabs/design-system/styles/tokens.css";

export function SaveAction() {
  return <Button onClick={() => console.log("Save requested")}>Save</Button>;
}
```

React retains ownership of rendered content. The same Lit component owns forms, selection, overlays and motion. Wrappers register in the global registry. Use the documented render-content inputs for lazy content. The packages target browsers; server rendering is outside their contract.

## Agent guidance and development tools

The core package includes seven task-specific skills under `skills/`. Their generated references match the package version and the website/API source. Use the installed release, not an unversioned latest reference. TanStack Intent can discover and load this package's skills; installation does not modify global agent configuration.

`@acmelabs/design-system-mcp` provides a local, read-only Bun stdio documentation server. Run its packaged `acme-design-system-mcp` entry with Bun. Its tools require an exact core/CDN version and explicit framework; unavailable versions or recipes return errors. It does not access running applications or execute examples.

`@acmelabs/design-system-devtools` is an optional read-only inspector. Keep it outside production entry graphs:

```ts
import { createDesignSystemInspector } from "@acmelabs/design-system-devtools";
const inspector = createDesignSystemInspector({ root: document.querySelector("#app")! });
inspector.mount(document.querySelector("#inspector")!);
// When this development view closes:
inspector.dispose();
```

It reports public component inputs, effective theme, declared states and bounded recent events within the supplied root. Sensitive values are redacted by default. Lit and React use the same inspector; it does not edit component state, persist settings or send telemetry.

| Core release | Browser | React | MCP | Devtools |
|---|---|---|---|---|
| 0.3.6 | 0.3.6 | 0.3.6 | 0.3.6 | 0.3.6 |

## SVG icons

Import each icon definition explicitly. The component entry includes its required icons; the optional catalog stays separate.

```ts
import "@acmelabs/design-system/define/home-icon";
import "@acmelabs/design-system/icons/artwork/sharp/filled/home";
import { configureIcons } from "@acmelabs/design-system";
configureIcons({ family: "sharp", filled: true });
```

Use `<acme-home-icon label="Home"></acme-home-icon>`. Omit `label` for decorative artwork inside a named control. Rounded, unfilled artwork is the default. Explicit `family` and `filled` properties override library defaults. Import another style before using it; missing artwork has an explicit marker and never starts a network request.

Class-only imports use `@acmelabs/design-system/icons/home`. In the browser package, definition entries use `dist/define/home-icon.js` and artwork entries use `dist/generated/icons/artwork/sharp/filled/home.js`. `icons/all` explicitly registers the entire catalog, and `icons/families/<family>/<filled|unfilled>` installs an entire style. These are larger, optional imports.

The complete pinned catalog has 4,135 symbols and all six baseline family/fill combinations. `@acmelabs/design-system/icons/catalog` exposes its source revision, asset hashes and licensing facts. SVG size scales the fixed 24px artwork; it is not a variable-font axis.

## Numeric spacing and sizes

The token stylesheet supplies 35 spacing steps and 35 independent size steps. A step defaults
to its key multiplied by 0.25rem. For example, `--acme-spacing-4` is 1rem and
`--acme-size-8` is 2rem. Decimal keys use a hyphen: `--acme-spacing-0-5` is 0.125rem.

Overriding a spacing variable does not change the matching size variable. Use
`calc(var(--acme-spacing-2) * -1)` for a negative spacing value where CSS permits it.
The `@acmelabs/design-system/tokens.json` export maps 413 theme keys across colors, fonts,
font sizes, font weights, line heights, spacing, sizes, radii, shadows and motion. Numeric
spacing and size entries include their independent defaults. Each entry identifies its CSS
property, grammar and source role.

## Theme scopes

Use `acme-theme` around a page or section. Nested omitted settings inherit. Explicit
`appearance="auto"` follows the system; explicit `density="normal"` overrides compact density.
Native `lang` and `dir` remain native attributes. Applications own preference persistence.

```html
<acme-theme appearance="dark">
  <acme-button>Dark section</acme-button>
  <acme-theme appearance="light">Light section</acme-theme>
</acme-theme>
```

Register a named definition before selecting it. With declarative named-theme markup, register
before loading the definition entry; the class entry is inert:

```js
import { registerTheme } from "@acmelabs/design-system";
registerTheme("brand", {
  colors: { "ds-blue-700": "#0068d6" },
  fonts: { "acme-font-sans": "serif" },
  spacing: { 2: "0.75rem" },
});
await import("@acmelabs/design-system/define/theme");
```

A partial definition inherits the default design-system theme. Repeating the same registration is harmless;
changing an existing definition fails. Ordinary CSS custom properties supply local overrides.
The Theme Switcher emits `acme-request` with `{ action: "appearance", value }`; handle it in
the application and update the switcher's `value` and the relevant theme scope's `appearance`.

## Working on this repository

Use Bun 1.5.0, as selected by the repository's `.bun-version` and package manager field.
Start with the [maintainer instructions](https://github.com/acmelabs-15/design-system/blob/main/AGENTS.md)
and [current handoff](https://github.com/acmelabs-15/design-system/blob/main/docs/STATUS.md).
Installed brain skills own the maintainer workflow; the seven packaged skills above remain consumer guidance.

Before changing source or generated files, read the
[repository and producer map](https://github.com/acmelabs-15/design-system/blob/main/docs/agents/repository.md).
It owns package boundaries, authored inputs, generated outputs and delivery links.
Use the [verification guide](https://github.com/acmelabs-15/design-system/blob/main/docs/agents/verification.md)
to select checks and decide whether earlier evidence still applies.

Component CSS intermediates stay in the repository. The package's style directory contains document styles and maps.
The unminified browser bundle includes CSS debugger maps; production JavaScript bundles omit them.

## Scripts

| Command | What it does |
|---|---|
| `bun run build` | Compiles the shared runtime, declarations, metadata and browser delivery from verified source inputs |
| `bun run docs` | Builds the docs site into `_site/` |
| `bun run dev` | Rebuilds on change and serves the docs at <http://localhost:4180> |
| `bun test` | Unit tests plus a render test of every docs page |
| `bun run lint` | Oxlint with the reviewed Ultracite preset and Stylelint CSS checks |
| `bun run format:check` | Check authored JavaScript/TypeScript formatting with Oxfmt |
| `bun run check` | Run the complete build, types, tests, browser and release verification sequence |
| `bun run build:tooling` | Build the optional MCP and inspector packages |
| `bun run release:prepare` | Create version-coordinated archives and their digest record without publishing |
| `bun run split` | Compiles base/component CSS into committed CSS, maps and Lit modules |
| `bun run manifest` | Generates the standard element API manifest used by documentation |
| `bun run entries` | Generates selective and full registration entries |
| `bun run pack` | Packs built outputs with production metadata into `.artifacts/packages/`; keeps development patch/configuration private |

## Release

The five packages use coordinated versions. `bun run release:prepare` creates their archive set and source/digest record. `bun run pack` stages the public core package alone. Archives contain self-contained files, with development overrides, patches and scripts excluded. Follow the [verification guide](https://github.com/acmelabs-15/design-system/blob/main/docs/agents/verification.md) for the required build, archive and consumer checks.

Publication uses the reviewed GitHub workflow and npm trusted publishing with provenance. Local package creation does not publish or change GitHub Pages. Release workflow verification is part of the repository's release checks.

## Conventions

- Every element is `acme-*`. Use the generated element API for its properties, attributes and
  explicitly supported JSON inputs. Event propagation and cancellation are declared per event.
- Use the documented component tokens, theme roles and styling properties.
- The type families are Google Sans Flex for text and Google Sans Code for numbers,
  labels and code. Custom themes can replace those families.
- State is TanStack Store. Theme scopes own their canonical settings and use Lit context to
  deliver read-only sources; `createToastStore()` creates an explicit notification scope. An element's own state is a store created per
  instance, the way TanStack Form creates one per form and per field. Virtualization is TanStack virtual, syntax highlighting
  TanStack highlight, markdown TanStack markdown, forms TanStack form, charts TanStack charts,
  hotkeys TanStack hotkeys, and rate limiting TanStack pacer.
- Overlay placement is `@floating-ui/dom`, scroll lock `@zag-js/remove-scroll`, and dates
  `@internationalized/date`. Overlays use the native `<dialog>` element and the Popover API.
- Labs packages in use: `@lit-labs/router` (the docs app) and `@lit-labs/compiler` (build-time
  template compilation). `@lit-labs/motion` and the shared Lit Motion integration own animation.
  `@lit-labs/testing` is not used: the package does not support SSR.
