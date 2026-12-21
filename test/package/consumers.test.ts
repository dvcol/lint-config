import type { Consumer } from './consumer.ts';

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createConsumer } from './consumer.ts';

const VIOLATIONS = [
  ['type', "export const greeting: number = 'Hello';\n", /2322/u],
  ['console', "console.log('hello');\n", /no-console/u],
  ['suppression', "// oxlint-disable-next-line no-console\nexport const greeting = 'Hello';\n", /unused.*directive/iu],
  ['focused.test', "import { it } from 'vitest';\n\nit.only('focused', () => {});\n", /no-focused-tests/u],
  ['promise', "Promise.resolve('hello');\n", /no-floating-promises/u],
] as const;

const TIMEOUT = 120_000;
const IMPORTS = `import 'z-init';
import 'a-init';
import { join } from 'node:path';
import type { Stats } from 'node:fs';
export const paths=(file: Stats)=>join("src", String(file.size))`;

function writeUnformattedFiles(project: Consumer): void {
  project.write('imports.ts', IMPORTS);
  project.write('card.css', '.card { color: red; display: block; }');
}

/** Check convergence across both formatters using the same real files. */
function fix(project: Consumer): string[] {
  project.check('pnpm', ['exec', 'stylelint', '--fix', 'card.css']);
  project.check('pnpm', ['exec', 'oxfmt', '--write', 'imports.ts', 'card.css']);
  return ['imports.ts', 'card.css'].map((file) => readFileSync(path.join(project.path, file), 'utf8'));
}

describe('packed package', () => {
  it('ships only the four JavaScript entry points with declarations and public metadata', () => {
    expect.assertions(1);
    const files = execFileSync('tar', ['-tzf', 'lint-config.tgz'], { encoding: 'utf8' }).trim().split('\n');
    const tools = ['commitlint', 'oxfmt', 'oxlint', 'stylelint'];
    const entries = tools.flatMap((tool) => [`package/dist/${tool}.js`, `package/dist/${tool}.d.ts`]);
    expect(files.toSorted()).toEqual(['package/LICENSE', 'package/README.md', 'package/package.json', ...entries].toSorted());
  });
});

describe('declarations', () => {
  it(
    'rejects invalid options from a typed project',
    () => {
      expect.assertions(1);
      using project = createConsumer();
      project.install('node');
      project.write('invalid.ts', "import { defineOxlintConfig } from '@dvcol/lint-config/oxlint';\n\ndefineOxlintConfig({ runtime: 'invalid' });\n");
      expect(() => project.check('pnpm', ['exec', 'tsc', '--noEmit'])).toThrow(/invalid.*not assignable/iu);
    },
    TIMEOUT,
  );
});

describe('Node library', () => {
  let project: Consumer;
  const commit = (subject: string): string => project.check('pnpm', ['exec', 'commitlint', '--strict'], subject);
  beforeAll(() => {
    project = createConsumer();
    project.install('node');
    project.write('library.ts', "export const greeting = 'Hello';\n");
    project.check('pnpm', ['exec', 'tsc', '--noEmit']);
    project.check('pnpm', ['exec', 'oxlint', 'library.ts']);
  }, TIMEOUT);
  afterAll(() => {
    project[Symbol.dispose]();
  });

  it('does not need UI peers', () => {
    expect.assertions(2);
    expect(existsSync(path.join(project.path, 'node_modules/react'))).toBe(false);
    expect(existsSync(path.join(project.path, 'node_modules/stylelint'))).toBe(false);
  });

  it(
    'requires conventional commits and rejects unknown scopes',
    () => {
      expect.assertions(2);
      commit('feat(ui): add toolbar\n');
      expect(() => commit('feat(api): add toolbar\n')).toThrow('scope-enum');
      expect(() => commit('bad commit\n')).toThrow('type-empty');
    },
    TIMEOUT,
  );

  it.each(VIOLATIONS)(
    'rejects a %s violation',
    (name, source, diagnostic) => {
      expect.assertions(1);
      const filename = `${name}.ts`;
      project.write(filename, source);
      expect(() => project.check('pnpm', ['exec', 'oxlint', filename])).toThrow(diagnostic);
    },
    TIMEOUT,
  );
});

describe('React application', () => {
  let project: Consumer;
  beforeAll(() => {
    project = createConsumer();
    project.install('react');
    project.write(
      'card.tsx',
      'import type { ReactElement } from \'react\';\n\nexport function Card(): ReactElement { return <article aria-label="Card" />; }\n',
    );
    project.check('pnpm', ['exec', 'tsc', '--noEmit']);
    project.check('pnpm', ['exec', 'oxlint', 'card.tsx']);
  }, TIMEOUT);
  afterAll(() => {
    project[Symbol.dispose]();
  });

  it('checks accessibility with the automatic JSX runtime', () => {
    expect.assertions(1);
    project.write('image.tsx', 'export function Card() { return <img src="photo.png" />; }\n');
    expect(() => project.check('pnpm', ['exec', 'oxlint', 'image.tsx'])).toThrow('alt-text');
  });

  it(
    'accepts HTML, module selectors and Tailwind only in their intended scopes',
    () => {
      expect.assertions(1);
      project.write('demo.html', '<style>.box { color: red; }</style>');
      project.write('card.module.css', readFileSync(new URL('card.module.css', import.meta.url), 'utf8'));
      project.write('theme.css', '@theme { --color-primary: #123; }');
      project.check('pnpm', ['exec', 'stylelint', 'demo.html', 'card.module.css', 'theme.css']);
      project.write('global.css', ':global(.box) { color: red; }');
      expect(() => project.check('pnpm', ['exec', 'stylelint', 'global.css'])).toThrow('selector-pseudo-class-no-unknown');
    },
    TIMEOUT,
  );

  it.each([
    ['.box { colro: red; }', 'property-no-unknown'],
    ['.box { display: inline; width: 10px; }', 'no-ignored-properties'],
    ['.one { color: red; }\n.two { color: red; }', 'group-selectors'],
    ['@theem { --color-primary: #123; }', 'at-rule-no-unknown'],
  ])('rejects %s', (source, diagnostic) => {
    expect.assertions(1);
    project.write('bad.css', source);
    expect(() => project.check('pnpm', ['exec', 'stylelint', 'bad.css'])).toThrow(diagnostic);
  });
});

describe('auto-fix', () => {
  it(
    'fixes order once and preserves the order of side effects',
    () => {
      expect.assertions(5);
      using project = createConsumer();
      project.install('react');
      writeUnformattedFiles(project);
      expect(project.run('pnpm', ['exec', 'oxfmt', '--check', 'imports.ts']).status).not.toBe(0);
      const first = fix(project);
      expect(first[0]).toMatch(/'z-init';\s*import 'a-init'/u);
      expect(first[0]).toMatch(/import type .*'node:fs';\s*import .*'node:path';/u);
      expect(first[1]).toMatch(/display: block;\s*color: red;/u);
      expect(fix(project)).toEqual(first);
    },
    TIMEOUT,
  );
});
