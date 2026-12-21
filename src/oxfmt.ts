import type { OxfmtConfig } from 'oxfmt';

/** Opt in only where importing modules in a different order is safe. */
function defineImportOrder(): Exclude<OxfmtConfig['sortImports'], boolean | undefined> {
  return {
    groups: ['type', 'builtin', 'external', ['internal', 'subpath'], ['parent', 'sibling'], 'index', 'style', 'unknown'],
    newlinesBetween: true,
    order: 'asc',
    sortSideEffects: false,
  };
}

/** Named imports can cross bare imports even with sortSideEffects disabled. */
function defineOxfmtConfig(overrides: OxfmtConfig = {}): OxfmtConfig {
  return {
    printWidth: 150,
    singleQuote: true,
    semi: true,
    arrowParens: 'always',
    bracketSpacing: true,
    trailingComma: 'all',
    sortImports: false,
    ...overrides,
  };
}

export { defineImportOrder, defineOxfmtConfig };
