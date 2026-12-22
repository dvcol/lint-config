import type { Consumer } from './consumer.ts';

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { env } from 'node:process';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import manifest from '../../package.json' with { type: 'json' };

import { createConsumer } from './consumer.ts';

const VIOLATIONS = [
  ['type.ts', "export const greeting: number = 'Hello';\n", /2322/u],
  ['console.ts', "console.log('hello');\n", /no-console/u],
  ['suppression.ts', "// oxlint-disable-next-line no-console\nexport const greeting = 'Hello';\n", /unused.*directive/iu],
  ['unnecessary-async.ts', "export async function label(): Promise<string> { return 'Hello'; }\n", /require-await/u],
  ['unassigned.ts', 'let count: number;\nexport const total = count + 1;\n', /2454/u],
  ['misused.ts', "export const active = Promise.resolve(true) ? 'yes' : 'no';\n", /no-misused-promises/u],
  ['promise.ts', "Promise.resolve('hello');\n", /no-floating-promises/u],
  ['common.cts', "await fetch('/health');\n", /1309|no-top-level-await/u],
] as const;

const JSX_VIOLATIONS = [
  ['label.tsx', "<p>{'Save'}</p>", 'jsx-curly-brace-presence'],
  ['image.tsx', '<img src="photo.png" />', 'alt-text'],
] as const;

const TIMEOUT = 120_000;
const IMPORTS = `import './reset.css';
import './bootstrap';
import { render } from './entry';
import './overrides.css';
import { join } from 'node:path';
import type { Stats } from 'node:fs';`;
const MIXED_MODULE = `${IMPORTS}
export const paths=(file: Stats)=>join("src", String(file.size))
render();`;

const IMPORT_CASES = [
  ['imports.ts', MIXED_MODULE, IMPORTS],
  [
    'pure.ts',
    "import { join } from 'node:path';\nimport type { Stats } from 'node:fs';\n",
    "import type { Stats } from 'node:fs';\n\nimport { join } from 'node:path';",
  ],
] as const;

const SAMPLES = {
  node: {
    filename: 'library.ts',
    source: `let pending: Promise<Response> | undefined;
async function load(url: string): Promise<Response> {
  pending ??= fetch(url);
  return pending;
}
async function status(url: string): Promise<number> {
  const response = await load(url);
  return response.status;
}
const initial = await status('/health');
export { initial, load, status };
`,
  },
  react: {
    filename: 'card.tsx',
    source: `import type { ReactElement } from 'react';

export function Card(): ReactElement { return <article aria-label="Card">Save</article>; }
`,
  },
};

/** Install once per suite and check a valid consumer before writing invalid fixtures. */
function useConsumer(profile: keyof typeof SAMPLES): () => Consumer {
  let project: Consumer;
  beforeAll(() => {
    project = createConsumer();
    project.install(profile);
    const { filename, source } = SAMPLES[profile];
    project.write(filename, source);
    project.check('pnpm', ['exec', 'tsc', '--noEmit']);
    project.check('pnpm', ['exec', 'oxlint', filename]);
  }, TIMEOUT);
  afterAll(() => {
    project[Symbol.dispose]();
  });
  return () => project;
}

describe('packed package', () => {
  it('packs the checked-out package name and version with public access', () => {
    expect.assertions(2);
    const packed: unknown = JSON.parse(execFileSync('tar', ['-xOf', 'lint-config.tgz', 'package/package.json'], { encoding: 'utf8' }));
    expect(packed).toMatchObject({ name: manifest.name, version: manifest.version });
    expect(packed).toEqual(expect.objectContaining({ publishConfig: { access: 'public' } }));
  });

  if (env.RELEASE_REF !== undefined) {
    it('matches the exact stable release tag', () => {
      expect.assertions(2);
      expect(manifest.version).toMatch(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u);
      expect(env.RELEASE_REF).toBe(`refs/tags/v${manifest.version}`);
    });
  }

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
    'accepts both ambient modules and global augmentations',
    () => {
      expect.assertions(1);
      using project = createConsumer();
      project.install('node');
      project.write('assets.d.ts', "declare module '*.svg' { const url: string; export default url; }\n");
      project.write('global.d.mts', 'export {};\ndeclare global { interface Window { flag: string; } }\n');
      expect(project.run('pnpm', ['exec', 'oxlint', 'assets.d.ts', 'global.d.mts'])).toMatchObject({ status: 0 });
    },
    TIMEOUT,
  );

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
  const library = useConsumer('node');
  const commit = (subject: string): string => library().check('pnpm', ['exec', 'commitlint', '--strict'], subject);

  it('does not need UI peers', () => {
    expect.assertions(2);
    const project = library();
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
    'rejects invalid %s',
    (filename, source, diagnostic) => {
      expect.assertions(1);
      const project = library();
      project.write(filename, source);
      expect(() => project.check('pnpm', ['exec', 'oxlint', filename])).toThrow(diagnostic);
    },
    TIMEOUT,
  );

  it.each(['focused.test.ts', 'focused.spec.mts', 'focused.test.cts', 'focused.test.mjs', 'focused.spec.cjs'])(
    'checks focused tests in %s',
    (filename) => {
      expect.assertions(1);
      const project = library();
      project.write(filename, "it.only('focused', () => {});\n");
      expect(() => project.check('pnpm', ['exec', 'oxlint', filename])).toThrow('no-focused-tests');
    },
    TIMEOUT,
  );
});

describe('React application', () => {
  const browser = useConsumer('react');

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

describe('auto-fix', () => {
  const browser = useConsumer('react');

  it.each(IMPORT_CASES)('only groups imports for explicitly selected files in %s', (file, source, expected) => {
    expect.assertions(5);
    const project = browser();
    project.write(file, source);
    expect(project.run('pnpm', ['exec', 'oxfmt', '--check', file]).status).toBe(1);
    const first = project.fix(file, 'oxfmt');
    expect(first.status).toBe(0);
    expect(first.source).toContain(expected);
    const second = project.fix(file, 'oxfmt');
    expect(second.status).toBe(0);
    expect(second.source).toBe(first.source);
  });

  it.each(['all: unset; color: red; display: block;', 'background-color: red; background: green;', 'inline-size: 4px; color: red; width: 10px;'])(
    'reports ordering without moving %s',
    (declarations) => {
      expect.assertions(4);
      const project = browser();
      const source = `.card { ${declarations} }\n`;
      project.write('cascade.css', source);
      const first = project.fix('cascade.css', 'stylelint');
      expect(first.status).toBe(2);
      expect(first.output).toContain('order/properties-order');
      expect(first.source).toBe(source);
      expect(project.fix('cascade.css', 'stylelint')).toEqual(first);
    },
    TIMEOUT,
  );

  it('still applies unrelated Stylelint fixes', () => {
    expect.assertions(3);
    const project = browser();
    project.write('color.css', '.card { color: #ffffff; }\n');
    const first = project.fix('color.css', 'stylelint');
    expect(first.status).toBe(0);
    expect(first.source).toContain('#fff;');
    expect(project.fix('color.css', 'stylelint')).toEqual(first);
  });
});
