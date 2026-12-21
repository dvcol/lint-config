import { defineImportOrder, defineOxfmtConfig } from './src/oxfmt.ts';

export default defineOxfmtConfig({
  // Let pnpm manage the lockfile format so installs produce stable diffs.
  ignorePatterns: ['pnpm-lock.yaml'],
  // Only the preset factories have order-independent imports. Keep test and config initialization in source order.
  overrides: [{ files: ['src/**/*.ts'], options: { sortImports: defineImportOrder() } }],
});
