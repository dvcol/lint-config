import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { env } from 'node:process';

import { describe, expect, it } from 'vitest';

import manifest from '../../package.json' with { type: 'json' };

import { createConsumer, useConsumer, TIMEOUT } from './consumer.ts';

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
