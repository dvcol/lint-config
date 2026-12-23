import type { OxlintConfig, OxlintOverride } from 'oxlint';

export interface OxlintOptions {
  runtime?: 'node' | 'browser';
  react?: boolean | 'tailwind';
  tests?: string[] | false;
  rules?: OxlintConfig['rules'];
  overrides?: OxlintOverride[];
  ignorePatterns?: string[];
}

type Rules = NonNullable<OxlintConfig['rules']>;

/** Allow explicit absence checks, keyed configuration and native ESM named exports. */
function baseRules(runtime: 'node' | 'browser'): Rules {
  const rules: Rules = {
    // Keep short guards on one line and require braces when a body spans lines.
    curly: ['error', 'multi-line'],
    // Use declarations for named operations and allow arrows for callbacks and lexical this.
    'func-style': ['error', 'declaration', { allowArrowFunctions: true }],
    // Permit intentional progress and error reporting while catching leftover debug logs.
    'no-console': ['error', { allow: ['info', 'warn', 'error'] }],
    // Separate bindings so each declaration can change independently.
    'one-var': ['error', 'never'],
    // Separate type-only imports from runtime imports so erasure and side effects stay visible.
    'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
    // Explicit undefined checks distinguish missing values from valid false, zero or empty strings.
    'no-undefined': 'off',
    // A short conditional expression can initialize a const without a mutable intermediate.
    'no-ternary': 'off',
    // Zero and one are clear for offsets, initial counts and increments.
    'no-magic-numbers': ['error', { ignore: [0, 1] }],
    // Prefer async/await over .then() chains so errors follow ordinary try/catch control flow.
    'oxc/no-async-await': 'off',
    // The syntax-only rule forces a redundant await when an async function returns a promise directly.
    'require-await': 'off',
    // Check the return type to catch unnecessary async functions while accepting direct promise returns.
    'typescript/require-await': 'error',
    // Use native optional chaining to stop at absent values without discarding falsy ones.
    'oxc/no-optional-chaining': 'off',
    // Reordering imports can change initialization order. Opt into Oxfmt sorting only in safe modules.
    'sort-imports': 'off',
    // Keep related options together and preserve insertion order for consumers that iterate keys.
    'sort-keys': 'off',
    // Named exports give consumers a consistent symbol to import and refactor.
    'import/no-named-export': 'off',
    // Keep a single export named so adding another export does not require changing callers.
    'import/prefer-default-export': 'off',
    // Exporting a type at its declaration keeps its public contract next to its definition.
    'import/exports-last': 'off',
    // Native object spread merges defaults and overrides without mutating caller options.
    'oxc/no-rest-spread-properties': 'off',
    // Tool APIs accept mutable option types. Copy inputs before modifying them to preserve caller state.
    'typescript/prefer-readonly-parameter-types': 'off',
    // Only Node code can rely on built-ins such as node:fs without a browser polyfill.
    'import/no-nodejs-modules': runtime === 'node' ? 'off' : 'error',
  };
  // Bundlers load CSS for its side effects. Keep other unassigned imports under review.
  if (runtime === 'browser') rules['import/no-unassigned-import'] = ['error', { allow: ['**/*.css'] }];
  return rules;
}

const VITEST_RULES = {
  // Literal inputs and expected counts keep test cases readable without one-use constants.
  'no-magic-numbers': 'off',
  // A committed focused test can silently skip the rest of the suite.
  'vitest/no-focused-tests': 'error',
  // Require each test to check an observable result.
  'vitest/expect-expect': 'error',
  // Assertion counts catch callbacks and conditional branches that never run.
  'vitest/prefer-expect-assertions': 'error',
  // Reject incomplete matcher calls that would leave a test passing without a check.
  'vitest/valid-expect': 'error',
} satisfies OxlintConfig['rules'];

/** Keep the standard React profile strict unless a project opts into Tailwind classes. */
function reactRules(profile: NonNullable<OxlintOptions['react']>): Rules {
  if (profile === false) return {};

  const rules: Rules = {
    // The automatic JSX transform imports the runtime. A manual React import would be unused.
    'react/react-in-jsx-scope': 'off',
    // Allow plain text children so authors can follow jsx-curly-brace-presence without inventing constants.
    'react/jsx-no-literals': 'off',
    // Reserve JSX syntax for extensions that select a JSX parser in both JavaScript and TypeScript.
    'react/jsx-filename-extension': ['error', { extensions: ['.tsx', '.jsx'] }],
  };
  // Tailwind components accept utility classes through className. Keep inline style props forbidden.
  if (profile === 'tailwind') rules['react/forbid-component-props'] = ['error', { forbid: ['style'] }];
  return rules;
}

/** Keep the exceptions for TypeScript, declaration files and Node entry points separate. */
function moduleScopes(runtime: 'node' | 'browser'): OxlintOverride[] {
  const scopes: OxlintOverride[] = [
    // Strict TypeScript checks definite assignment and permits an initially absent value.
    { files: ['**/*.{ts,tsx,mts,cts}'], rules: { 'init-declarations': 'off' } },
    // Only declaration files need both forms of ambient typing.
    {
      files: ['**/*.d.{ts,mts,cts}'],
      rules: {
        // Ambient modules such as declare module '*.svg' must remain scripts to introduce new module names.
        'import/unambiguous': 'off',
        // An empty export marks the file as a module so declare global can augment existing types.
        'unicorn/require-module-specifiers': 'off',
      },
    },
    {
      // Native configuration files run in Node even for browser projects.
      files: ['**/*.config.{ts,js,mts,mjs,cts,cjs}'],
      env: { node: true, browser: false },
      rules: {
        // Tool loaders read the default export to discover their configuration.
        'import/no-default-export': 'off',
        // Node-based tools can resolve paths with built-ins even when client code cannot.
        'import/no-nodejs-modules': 'off',
      },
    },
  ];
  if (runtime === 'node') {
    // Prefer top-level await over a floating async wrapper in Node modules. Keep explicit CommonJS extensions excluded.
    scopes.push({ files: ['**/*.{js,jsx,mjs,ts,tsx,mts}'], rules: { 'node/no-top-level-await': 'off' } });
  }
  return scopes;
}

/** TypeScript is the baseline. Enable React checks for both hooks and JSX. */
export function defineOxlintConfig({
  runtime = 'node',
  react = false,
  tests = ['**/*.{test,spec}.{ts,tsx,mts,cts,js,jsx,mjs,cjs}', '**/__tests__/**'],
  rules,
  overrides = [],
  ignorePatterns = [],
}: OxlintOptions = {}): OxlintConfig {
  const plugins: NonNullable<OxlintConfig['plugins']> = ['eslint', 'typescript', 'unicorn', 'oxc', 'import', 'promise'];
  if (runtime === 'node') plugins.push('node');
  if (react !== false) plugins.push('react', 'react-perf', 'jsx-a11y');

  const scopes = moduleScopes(runtime);
  // Scope Vitest assertion checks to tests so production code keeps its own rules.
  if (tests !== false) {
    scopes.push({
      files: tests,
      plugins: [...plugins, 'vitest'],
      rules: { ...VITEST_RULES },
    });
  }

  return {
    plugins,
    env: { node: runtime === 'node', browser: runtime === 'browser' },
    options: { denyWarnings: true, reportUnusedDisableDirectives: 'error', typeAware: true, typeCheck: true },
    categories: { correctness: 'error', suspicious: 'error', pedantic: 'error', perf: 'error', style: 'error', restriction: 'error' },
    rules: {
      ...baseRules(runtime),
      ...reactRules(react),
      // Explicit project rules take precedence over shared defaults for the same key.
      ...rules,
    },
    // Only the consumer knows which paths hold generated output or vendored dependencies.
    ignorePatterns,
    // Append project scopes last so a narrow project exception can override a matching preset scope.
    overrides: [...scopes, ...overrides],
  };
}
