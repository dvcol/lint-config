import type { OxlintConfig, OxlintOverride } from 'oxlint';

export interface OxlintOptions {
  runtime?: 'node' | 'browser';
  react?: boolean;
  tests?: string[] | false;
  rules?: OxlintConfig['rules'];
  overrides?: OxlintOverride[];
  ignorePatterns?: string[];
}

/** Allow explicit absence checks, keyed configuration and native ESM named exports. */
function baseRules(): NonNullable<OxlintConfig['rules']> {
  return {
    curly: ['error', 'multi-line'],
    'func-style': ['error', 'declaration', { allowArrowFunctions: true }],
    'no-console': ['error', { allow: ['info', 'warn', 'error'] }],
    'one-var': ['error', 'never'],
    'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
    'no-undefined': 'off',
    'no-ternary': 'off',
    'no-magic-numbers': ['error', { ignore: [0, 1] }],
    // Promise-returning functions must be async. Only the type-aware rule recognizes a returned Promise.
    'oxc/no-async-await': 'off',
    'require-await': 'off',
    'typescript/require-await': 'error',
    'oxc/no-optional-chaining': 'off',
    'sort-imports': 'off',
    'sort-keys': 'off',
    'import/no-named-export': 'off',
    'import/prefer-default-export': 'off',
    'import/exports-last': 'off',
    'oxc/no-rest-spread-properties': 'off',
    'typescript/prefer-readonly-parameter-types': 'off',
  };
}

const VITEST_RULES = {
  'no-magic-numbers': 'off',
  'vitest/no-focused-tests': 'error',
  'vitest/expect-expect': 'error',
  'vitest/prefer-expect-assertions': 'error',
  'vitest/valid-expect': 'error',
} satisfies OxlintConfig['rules'];

/** Keep the exceptions for TypeScript, declaration files and Node entry points separate. */
function moduleScopes(runtime: 'node' | 'browser'): OxlintOverride[] {
  const scopes: OxlintOverride[] = [
    // Strict TypeScript checks definite assignment and permits an initially absent value.
    { files: ['**/*.{ts,tsx,mts,cts}'], rules: { 'init-declarations': 'off' } },
    // Global declarations can be scripts or use an empty export to mark an augmentation.
    { files: ['**/*.d.{ts,mts,cts}'], rules: { 'import/unambiguous': 'off', 'unicorn/require-module-specifiers': 'off' } },
    {
      files: ['**/*.config.{ts,js,mts,mjs,cts,cjs}'],
      env: { node: true, browser: false },
      rules: { 'import/no-default-export': 'off', 'import/no-nodejs-modules': 'off' },
    },
  ];
  if (runtime === 'node') {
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
  if (react) plugins.push('react', 'react-perf', 'jsx-a11y');

  const scopes = moduleScopes(runtime);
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
      ...baseRules(),
      'import/no-nodejs-modules': runtime === 'node' ? 'off' : 'error',
      ...(runtime === 'browser' && { 'import/no-unassigned-import': ['error', { allow: ['**/*.css'] }] }),
      ...(react && {
        'react/react-in-jsx-scope': 'off',
        'react/jsx-no-literals': 'off',
        'react/jsx-filename-extension': ['error', { extensions: ['.tsx', '.jsx'] }],
      }),
      ...rules,
    },
    ignorePatterns,
    overrides: [...scopes, ...overrides],
  };
}
