# Configuration boundaries

Each `src/<tool>.ts` owns its tool’s configuration and imports only that tool's types or runtime. The project config files import these sources directly, so a clean checkout can lint before building. TypeScript emits ESM and declarations into `dist`. The manifest exposes four subpaths. There is no root barrel or bundled CLI.

The consumer owns the installation of optional peers. Stylelint resolves presets, plugins and syntax from its native project config. Commitlint resolves its conventional preset the same way. The package imports the commitlint severity enum to keep numeric rule values type-safe. Consumers can use only the Oxc tools without pulling in UI dependencies.

## Rule ownership

Follow [dvcol/eslint-config](https://github.com/dvcol/eslint-config/tree/9cb9d0976de8796f2c762ec16460bd376b66ea78/lib/configs) and [dvcol/stylelint-plugin-presets](https://github.com/dvcol/stylelint-plugin-presets/blob/b5ca9251a140b5315412f5f22a1e79967e78c7ac/config/common.js) for competing conventions. Preserve stricter compatible diagnostics. Review the resolved rules on tool upgrades.

| Conflict                                                   | Decision                                                                                                                                                                                                                                               | Evidence                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| Oxlint both requires and forbids named exports             | Named exports in libraries. Native config files allow default exports and Node built-ins. Types can appear next to declarations.                                                                                                                       | Four factories and the project configs                   |
| Ordering competes with side effects and semantic groups    | Preserve import order by default. Opt into Oxfmt grouping for order-independent modules. Keep object keys in policy order and one declaration per statement.                                                                                           | Packed auto-fix case and local commitlint config         |
| Compatibility rules forbid modern syntax                   | Node 26 supports spreads, optional chaining and explicit `undefined` checks. Short ternaries and single-line guards follow the project style.                                                                                                          | Factories and options tests                              |
| Deep readonly parameters conflict with mutable tool types  | Accept native option types, copy caller scopes and build fresh override arrays. Keep unsafe and boolean checks.                                                                                                                                        | Scope mutation and isolation tests                       |
| Browser and Node globals differ                            | Browser applications reject Node built-ins and permit CSS side effects. React enables accessibility and performance rules with the automatic JSX runtime.                                                                                              | Profile tests and JSX diagnostics                        |
| Numeric assertions and fixtures obscure test intent        | Allow 0 and 1 in regular code and numeric test data in test files. Scope Vitest rules to matched files.                                                                                                                                                | Assertion counts, focused tests and Node rejection cases |
| Legacy CSS presets combine syntax, formatting and ordering | Stylelint standard checks correctness. Stylelint-order checks common properties from positioning through animation. Disable only its property ordering fix to preserve the cascade. Keep grouping and ignored-property plugins. Oxfmt owns formatting. | CSS failures and two-pass convergence                    |
| Unknown selectors and at-rules may hide typos              | Allow CSS Modules by extension and selected Tailwind directives by opt-in. Preserve unknown selector, property and at-rule errors elsewhere.                                                                                                           | Module, HTML, Tailwind and typo fixtures                 |

The package's own test helpers use synchronous child processes for deterministic CLI checks and relative imports of the source. The package config scopes those exceptions locally. Vitest creates each integration project in a temporary directory, verifies the packed entry points, and disposes it on completion or failure.

## Resolving conflicting restrictions

Use async functions for promise-returning operations. The restriction on async syntax conflicts with `typescript/promise-function-async`. The untyped `require-await` rejects a direct promise return while `typescript/return-await` rejects a redundant await. Use the type-aware `typescript/require-await` to distinguish a returned promise from an unnecessary async function. Keep floating and misused promise checks enabled.

Node ESM entry points can await work directly. Explicit CommonJS extensions keep the top-level await restriction. Strict TypeScript handles definite assignment, so a typed variable can start without a value and avoid a redundant `= undefined`. Declaration files accept both ambient scripts and empty exports for global augmentation. React accepts literal text children and still checks for unnecessary braces.

## Verification and release

Locally, pnpm runs the steps of `lint`, `verify:package` and `verify` in sequence and stops on the first failure. In CI, Turbo groups the source checks under `ci:lint` and runs unit tests and the release rehearsal under `ci:test`. The package job follows `build` → `pack:tarball` → `lint:publint` → `test:package`. Both validators read the same tarball. Commit hooks and CI both use `lint:commitlint`. CI passes the PR title through a temporary file and disables caching for this task so title edits are always checked.

The lockfile pins development tooling. Packed consumers install the pinned direct tool versions independently so a missing peer or accidental source import fails outside the checkout. The package content test lists every allowed path. Keep the TypeScript compiler check alongside Oxlint to detect drift between type backends.

[The release runbook](RELEASING.md) separates read-only verification, GitHub release writes and npm publishing. The two write jobs download the release candidate and the tested tarball by artifact ID. Only read-only jobs install dependencies or build packages.
