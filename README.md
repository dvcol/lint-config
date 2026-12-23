# @dvcol/lint-config

Use the four independent ESM entry points to configure native tools. Each factory returns a fresh configuration. Your project chooses which tools to install, what to check and when to run them.

## Try a local build

Use Node from `.node-version` and pnpm from `package.json`. In this checkout run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm run verify
```

In a sibling project, install the resulting tarball as a development dependency. The examples below use the versions tested by this checkout.

```sh
pnpm add -D ../lint-config/lint-config.tgz
pnpm add -D oxlint@1.98.0 tsrs@7.1.0 oxfmt@0.83.0 typescript@7.1.2
```

Each tool is an optional peer. Install the peers for the entry points you use. This package targets Node 26 or newer. Browser projects run these tools in Node.

## TypeScript

Set `strict: true` in the project's `tsconfig.json` and include the source files. Add `@types/node` for Node applications. For a Node library use `oxlint.config.ts` with the defaults.

```ts
import { defineOxlintConfig } from '@dvcol/lint-config/oxlint';

export default defineOxlintConfig();
```

For React with the automatic JSX runtime, use the browser profile. Supply your own test globs or use `tests: false` to omit the Vitest override. The default checks `__tests__` directories and `.test` or `.spec` files with `ts`, `tsx`, `mts`, `cts`, `js`, `jsx`, `mjs` or `cjs` extensions.

```ts
import { defineOxlintConfig } from '@dvcol/lint-config/oxlint';

export default defineOxlintConfig({
  runtime: 'browser',
  react: true,
  ignorePatterns: ['src/generated/**'],
  tests: ['**/*.test.{ts,tsx}'],
  overrides: [{ files: ['src/core/**'], rules: { 'no-console': 'error' } }],
});
```

Use `react: 'tailwind'` for components that accept utility classes through `className`. This keeps `style` props, excessive JSX depth, callback allocations and prop spreading under review. `react: true` retains the stricter component prop defaults.

Run `pnpm exec oxlint`. The config activates all six stable categories, denies warnings and unused suppression directives, and requests type-aware rules and compiler diagnostics. Install [tsrs as the type backend](https://oxc.rs/docs/guide/usage/linter/type-aware.html). Set `TSRS_FAST=0` for full checking in CI. Keep `pnpm exec tsc --noEmit` as a separate compatibility check.

## Formatting

The default preserves import order and uses 150 columns, single quotes, semicolons, trailing commas, arrow parentheses and bracket spacing.

In `oxfmt.config.ts`, opt into grouping only where reordering is safe. Even with `sortSideEffects: false`, Oxfmt can move a named import across a bare CSS or initialization import. This example sorts only modules under `src/pure`.

```ts
import { defineImportOrder, defineOxfmtConfig } from '@dvcol/lint-config/oxfmt';

export default defineOxfmtConfig({
  ignorePatterns: ['pnpm-lock.yaml'],
  overrides: [{ files: ['src/pure/**/*.ts'], options: { sortImports: defineImportOrder() } }],
});
```

Call `defineOxfmtConfig({ sortTailwindcss: true })` for class sorting. Native options replace the corresponding top-level defaults. Use `pnpm exec oxfmt --check` to check and `pnpm exec oxfmt --write` to fix. Point editor integrations at the local Oxlint and Oxfmt binaries and open the project directory containing both configs.

## Stylesheets

```sh
pnpm add -D stylelint@18.2.0 stylelint-config-standard@41.1.0 stylelint-order@9.0.0 stylelint-declaration-block-no-ignored-properties@3.1.0 stylelint-group-selectors@1.0.10
pnpm add -D postcss-html@2.0.1
```

The second command is needed only for HTML. Use `stylelint.config.ts` to enable HTML or Tailwind. Both options default to false. Enable Tailwind to allow utility lists such as `@apply p-4` in CSS and require string imports so Tailwind resolves `@import 'tailwindcss' source(none)` before Vite. Unknown directives still fail. CSS Module selectors and `composes` are scoped to `*.module.css`.

```ts
import { defineStylelintConfig } from '@dvcol/lint-config/stylelint';

export default defineStylelintConfig({ html: true, tailwind: true });
```

Run `pnpm exec stylelint "src/**/*.{css,html}" --max-warnings 0` with the globs your project uses. When fixing, run Stylelint before Oxfmt. Stylelint reports property order violations and leaves the declarations in place. Review resets, shorthands and logical properties before reordering them by hand. Other fixes still run. Global `rules` merge by name. File `overrides` are appended after the built-in scopes in both linters.

## Commit messages

```sh
pnpm add -D @commitlint/cli@21.3.0 @commitlint/types@21.3.0 @commitlint/config-conventional@21.3.0
```

Set `commitlint.config.ts` to use Conventional Commits. Omit `scopes` to allow any scope. To require a scope as well, add the `scope-empty` rule.

```ts
import { defineCommitlintConfig } from '@dvcol/lint-config/commitlint';

export default defineCommitlintConfig({ scopes: ['ui', 'api'] });
```

For Husky, put `pnpm exec commitlint --strict --edit "$1"` in the consumer's `.husky/commit-msg`. The package installs no hooks in consumers.

## Development

Run `pnpm run lint` for the sequential source checks or choose `lint:type`, `lint:oxlint`, `lint:oxfmt` or `lint:stylelint` individually. Use `pnpm run lint:commitlint` with a message on stdin. Run `pnpm run test:unit` for the factories.

Run `pnpm run verify:package` to build, pack, check the tarball with Publint and test it in temporary Node and React projects. These consumers can fetch dependencies from the public npm registry. Each underlying script does one job. For example, `pnpm run test:package` alone tests the existing tarball. Run `pnpm run verify` to run the local checks in sequence. Vitest selects the worker count automatically.

The repository includes an architecture guide and a release runbook. The npm tarball contains the compiled exports, manifest, README and MIT license.
