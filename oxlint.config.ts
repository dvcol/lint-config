import { defineOxlintConfig } from './src/oxlint.ts';

export default defineOxlintConfig({
  overrides: [
    // The test runner assigns each isolated project in beforeAll.
    { files: ['test/package/*.test.ts'], rules: { 'init-declarations': 'off' } },
    {
      files: ['test/**/*.ts'],
      rules: { 'node/no-sync': 'off', 'import/no-relative-parent-imports': 'off' },
    },
  ],
});
