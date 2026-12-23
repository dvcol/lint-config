import type { Config } from 'stylelint';

export interface StylelintOptions {
  html?: boolean;
  tailwind?: boolean;
  rules?: Config['rules'];
  overrides?: Config['overrides'];
}

/** Group related declarations and leave unlisted properties unordered. */
const PROPERTY_ORDER = [
  'position',
  'inset',
  'top',
  'right',
  'bottom',
  'left',
  'z-index',
  'display',
  'flex',
  'flex-direction',
  'flex-wrap',
  'grid-template-columns',
  'align-items',
  'justify-content',
  'gap',
  'box-sizing',
  'width',
  'min-width',
  'max-width',
  'height',
  'min-height',
  'max-height',
  'margin',
  'padding',
  'overflow',
  'font',
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'text-align',
  'color',
  'background',
  'background-color',
  'border',
  'border-radius',
  'box-shadow',
  'opacity',
  'transform',
  'transition',
  'animation',
];

/** Match CSS Modules by extension and opt in to embedded CSS and Tailwind syntax. */
export function defineStylelintConfig({ html = false, tailwind = false, rules, overrides = [] }: StylelintOptions = {}): Config {
  const syntax: Config['overrides'] = [
    {
      // Restrict CSS Modules syntax to filenames handled by the module loader.
      files: ['**/*.module.css'],
      rules: {
        // The module loader resolves composes to other class names before the browser sees the CSS.
        'property-no-unknown': [true, { ignoreProperties: ['composes'] }],
        // The loader rewrites these scoping and export markers. Keep checking ordinary pseudo-classes.
        'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['global', 'local', 'export', 'import'] }],
      },
    },
  ];
  // Parse style blocks with the HTML parser only in projects that install and enable it.
  if (html) syntax.push({ files: ['**/*.html'], customSyntax: 'postcss-html' });
  if (tailwind) {
    const directives = ['apply', 'config', 'custom-variant', 'plugin', 'reference', 'source', 'theme', 'utility', 'variant'];
    syntax.push({
      // Tailwind expands these directives only in stylesheets processed by its compiler.
      files: ['**/*.css'],
      rules: {
        // Tailwind resolves string imports before Vite. With url(), source(none) becomes an invalid media query.
        'import-notation': 'string',
        // Allow the known directives by name so misspellings still fail.
        'at-rule-no-unknown': [true, { ignoreAtRules: directives }],
        // The utility list after @apply follows Tailwind syntax rather than a standard CSS prelude.
        'at-rule-prelude-no-invalid': [true, { ignoreAtRules: ['apply'] }],
      },
    });
  }
  return {
    extends: ['stylelint-config-standard'],
    plugins: ['stylelint-order', 'stylelint-declaration-block-no-ignored-properties', 'stylelint-group-selectors'],
    rules: {
      // Report order for known properties, but never move a reset or shorthand past the properties it overrides.
      'order/properties-order': [[...PROPERTY_ORDER], { unspecified: 'ignore', disableFix: true }],
      // Catch declarations the browser ignores in the current layout mode.
      'plugin/declaration-block-no-ignored-properties': true,
      // Flag identical declaration blocks so related selectors can be maintained together.
      'plugin/stylelint-group-selectors': true,
      // Allow project rules to refine the base checks without replacing the plugin list.
      ...rules,
    },
    // Apply narrower project syntax exceptions after the shared file scopes.
    overrides: [...syntax, ...overrides],
  };
}
