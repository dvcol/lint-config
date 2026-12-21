import { defineStylelintConfig } from './src/stylelint.ts';

// Exercise embedded styles and Tailwind fixtures with the optional parsers installed in this repository.
export default defineStylelintConfig({ html: true, tailwind: true });
