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
      files: ['**/*.module.css'],
      rules: {
        'property-no-unknown': [true, { ignoreProperties: ['composes'] }],
        'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['global', 'local', 'export', 'import'] }],
      },
    },
  ];
  if (html) syntax.push({ files: ['**/*.html'], customSyntax: 'postcss-html' });
  if (tailwind) {
    const directives = ['apply', 'config', 'custom-variant', 'plugin', 'reference', 'source', 'theme', 'utility', 'variant'];
    syntax.push({
      files: ['**/*.css'],
      rules: {
        'at-rule-no-unknown': [true, { ignoreAtRules: directives }],
        'at-rule-prelude-no-invalid': [true, { ignoreAtRules: ['apply'] }],
      },
    });
  }
  return {
    extends: ['stylelint-config-standard'],
    plugins: ['stylelint-order', 'stylelint-declaration-block-no-ignored-properties', 'stylelint-group-selectors'],
    rules: {
      // Sorting can move a reset or shorthand past the properties it overrides.
      'order/properties-order': [[...PROPERTY_ORDER], { unspecified: 'ignore', disableFix: true }],
      'plugin/declaration-block-no-ignored-properties': true,
      'plugin/stylelint-group-selectors': true,
      ...rules,
    },
    overrides: [...syntax, ...overrides],
  };
}
