import type { OxfmtConfig } from 'oxfmt';

/** Opt in only where importing modules in a different order is safe. */
function defineImportOrder(): Exclude<OxfmtConfig['sortImports'], boolean | undefined> {
  return {
    groups: ['type', 'builtin', 'external', ['internal', 'subpath'], ['parent', 'sibling'], 'index', 'style', 'unknown'],
    newlinesBetween: true,
    order: 'asc',
    // Bare imports can register plugins or apply CSS in a specific order even in files that opt into sorting.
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
    // Sorting named imports across bare imports can change which module initializes first.
    sortImports: false,
    // Let each project opt into formatting changes only where its source supports them.
    ...overrides,
  };
}

export { defineImportOrder, defineOxfmtConfig };
