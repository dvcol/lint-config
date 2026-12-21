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

  const scopes: OxlintOverride[] = [
    {
      files: ['**/*.config.{ts,js,mts,mjs,cts,cjs}'],
      env: { node: true, browser: false },
      rules: { 'import/no-default-export': 'off', 'import/no-nodejs-modules': 'off' },
    },
  ];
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
        'react/jsx-filename-extension': ['error', { extensions: ['.tsx', '.jsx'] }],
      }),
      ...rules,
    },
    ignorePatterns,
    overrides: [...scopes, ...overrides],
  };
}
