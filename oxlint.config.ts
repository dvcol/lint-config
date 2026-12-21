import { defineOxlintConfig } from './src/oxlint.ts';

export default defineOxlintConfig({
  overrides: [
    // Test harnesses need direct filesystem and source access that the shipped presets do not.
    {
      files: ['test/**/*.ts'],
      rules: {
        // Isolated CLI tests must finish each command before inspecting its outputs.
        'node/no-sync': 'off',
        // Tests outside src exercise unbuilt factories and read the package manifest directly.
        'import/no-relative-parent-imports': 'off',
      },
    },
  ],
});
