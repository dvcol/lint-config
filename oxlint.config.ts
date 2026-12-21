import { defineOxlintConfig } from './src/oxlint.ts';

export default defineOxlintConfig({
  overrides: [
    {
      files: ['test/**/*.ts'],
      rules: { 'node/no-sync': 'off', 'import/no-relative-parent-imports': 'off' },
    },
  ],
});
