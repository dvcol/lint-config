import { defineImportOrder, defineOxfmtConfig } from './src/oxfmt.ts';

export default defineOxfmtConfig({
  ignorePatterns: [
    // Let pnpm manage the lockfile format so installs produce stable diffs.
    'pnpm-lock.yaml',
    // Preserve the asterisk bullets that commit-and-tag-version writes to the root changelog. Keep checking authored Markdown.
    '/CHANGELOG.md',
  ],
  // Only the preset factories have order-independent imports. Keep test and config initialization in source order.
  overrides: [{ files: ['src/**/*.ts'], options: { sortImports: defineImportOrder() } }],
});
