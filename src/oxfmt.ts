import type { OxfmtConfig } from 'oxfmt';

/** Keep side effects in evaluation order. Only the formatter sorts imports. */
export function defineOxfmtConfig(overrides: OxfmtConfig = {}): OxfmtConfig {
  return {
    printWidth: 150,
    singleQuote: true,
    semi: true,
    arrowParens: 'always',
    bracketSpacing: true,
    trailingComma: 'all',
    sortImports: {
      groups: [
        'type',
        'builtin',
        'external',
        ['internal', 'subpath'],
        ['parent', 'sibling'],
        'index',
        'style',
        'side_effect',
        'side_effect_style',
        'unknown',
      ],
      newlinesBetween: true,
      order: 'asc',
      sortSideEffects: false,
    },
    ...overrides,
  };
}
