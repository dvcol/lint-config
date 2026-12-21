import { defineImportOrder, defineOxfmtConfig } from './src/oxfmt.ts';

export default defineOxfmtConfig({
  ignorePatterns: ['pnpm-lock.yaml'],
  overrides: [{ files: ['src/**/*.ts'], options: { sortImports: defineImportOrder() } }],
});
