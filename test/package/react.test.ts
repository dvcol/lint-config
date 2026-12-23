import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { useConsumer, TIMEOUT } from './consumer.ts';

const JSX_VIOLATIONS = [
  ['label.tsx', "<p>{'Save'}</p>", 'jsx-curly-brace-presence'],
  ['image.tsx', '<img src="photo.png" />', 'alt-text'],
] as const;

const browser = useConsumer('react');

describe('React application', () => {
  it.each(JSX_VIOLATIONS)('checks %s with the automatic JSX runtime', (file, element, rule) => {
    expect.assertions(1);
    const project = browser();
    project.write(file, `export function Card() { return ${element}; }\n`);
    expect(() => project.check('pnpm', ['exec', 'oxlint', file])).toThrow(rule);
  });

  it(
    'accepts HTML, module selectors and Tailwind only in their intended scopes',
    () => {
      expect.assertions(1);
      const project = browser();
      project.write('demo.html', '<style>.box { color: red; }</style>');
      project.write('card.module.css', readFileSync(new URL('card.module.css', import.meta.url), 'utf8'));
      project.write('theme.css', '@theme { --color-primary: #123; }\n\n.card { @apply p-4; }');
      project.check('pnpm', ['exec', 'stylelint', 'demo.html', 'card.module.css', 'theme.css']);
      project.write('global.css', ':global(.box) { color: red; }');
      expect(() => project.check('pnpm', ['exec', 'stylelint', 'global.css'])).toThrow('selector-pseudo-class-no-unknown');
    },
    TIMEOUT,
  );

  it('requires explicit Tailwind opt-in', () => {
    expect.assertions(1);
    const project = browser();
    project.write(
      'standard.config.ts',
      "import { defineStylelintConfig } from '@dvcol/lint-config/stylelint';\nexport default defineStylelintConfig();\n",
    );
    project.write('standard.css', '.card { @apply p-4; }');
    const args = ['exec', 'stylelint', '--config', 'standard.config.ts', 'standard.css'];
    expect(() => project.check('pnpm', args)).toThrow('at-rule-prelude-no-invalid');
  });

  it.each([
    ['.box { colro: red; }', 'property-no-unknown'],
    ['.box { display: inline; width: 10px; }', 'no-ignored-properties'],
    ['.one { color: red; }\n.two { color: red; }', 'group-selectors'],
    ['.card { @applly p-4; }', 'at-rule-no-unknown'],
    ['@theem { --color-primary: #123; }', 'at-rule-no-unknown'],
  ])('rejects %s', (source, diagnostic) => {
    expect.assertions(1);
    const project = browser();
    project.write('bad.css', source);
    expect(() => project.check('pnpm', ['exec', 'stylelint', 'bad.css'])).toThrow(diagnostic);
  });
});

describe('Tailwind', () => {
  it(
    'accepts className only in the Tailwind profile and still rejects inline styles',
    () => {
      expect.assertions(2);
      const project = browser();
      project.write(
        'tailwind.config.ts',
        "import { defineOxlintConfig } from '@dvcol/lint-config/oxlint';\nexport default defineOxlintConfig({ runtime: 'browser', react: 'tailwind' });\n",
      );
      const label = `import type { ComponentType, HTMLAttributes, ReactElement } from 'react';

export function Card({ Label }: { Label: ComponentType<HTMLAttributes<HTMLSpanElement>> }): ReactElement`;
      const args = ['exec', 'oxlint', '--config', 'tailwind.config.ts', 'labelled.tsx'];
      project.write('labelled.tsx', `${label} { return <Label className="font-bold" />; }\n`);
      expect(() => project.check('pnpm', ['exec', 'oxlint', 'labelled.tsx'])).toThrow('forbid-component-props');
      project.check('pnpm', args);
      project.write('labelled.tsx', `${label} { return <Label style={{ color: 'red' }} />; }\n`);
      expect(() => project.check('pnpm', args)).toThrow('forbid-component-props');
    },
    TIMEOUT,
  );

  it(
    'preserves Tailwind source directives and fixes URL imports once',
    () => {
      expect.assertions(3);
      const project = browser();
      const source = "@import 'tailwindcss' source(none);\n";
      project.write('imports.css', source);
      expect(project.fix('imports.css', 'stylelint')).toMatchObject({ status: 0, source });
      project.write('imports.css', "@import url('tailwindcss') source(none);\n");
      const first = project.fix('imports.css', 'stylelint');
      expect(first).toMatchObject({ status: 0, source });
      expect(project.fix('imports.css', 'stylelint')).toEqual(first);
    },
    TIMEOUT,
  );
});
