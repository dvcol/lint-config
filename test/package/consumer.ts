import { spawnSync } from 'node:child_process';
import { mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll } from 'vitest';

import manifest from '../../package.json' with { type: 'json' };

interface CommandResult {
  status: number;
  output: string;
}

interface FixResult extends CommandResult {
  source: string;
}

export interface Consumer extends Disposable {
  path: string;
  write: (file: string, text: string) => void;
  run: (command: string, args: string[], input?: string) => CommandResult;
  check: (command: string, args: string[], input?: string) => string;
  fix: (file: string, tool: 'oxfmt' | 'stylelint') => FixResult;
  install: (profile: 'node' | 'react') => void;
}

const COMMON = [
  'oxfmt',
  'oxlint',
  'tsrs',
  'typescript',
  '@types/node',
  '@commitlint/cli',
  '@commitlint/types',
  '@commitlint/config-conventional',
] as const;
const BROWSER = [
  'react',
  '@types/react',
  'stylelint',
  'stylelint-config-standard',
  'stylelint-order',
  'stylelint-declaration-block-no-ignored-properties',
  'stylelint-group-selectors',
  'postcss-html',
] as const;
const PROCESS_TIMEOUT = 60_000;

/** Pin the standalone dependencies to the tool versions under test. */
function writeProjectFiles(write: Consumer['write'], browser: boolean): void {
  const tools = browser ? [...COMMON, ...BROWSER] : COMMON;
  const dependencies = Object.fromEntries(tools.map((name) => [name, manifest.devDependencies[name]]));
  dependencies[manifest.name] = `file:${path.resolve('lint-config.tgz')}`;
  write('package.json', JSON.stringify({ private: true, type: 'module', packageManager: manifest.packageManager, dependencies }));
  write(
    'tsconfig.json',
    JSON.stringify({ compilerOptions: { strict: true, module: 'NodeNext', target: 'ES2025', jsx: 'react-jsx', types: ['node'] } }),
  );
}

/** Write native configs without telling the CLI where to find them. */
function configure(write: Consumer['write'], browser: boolean): void {
  const options = browser ? "{ runtime: 'browser', react: true }" : '';
  write('oxlint.config.ts', `import { defineOxlintConfig } from '@dvcol/lint-config/oxlint';\nexport default defineOxlintConfig(${options});\n`);
  write(
    'oxfmt.config.ts',
    `import { defineImportOrder, defineOxfmtConfig } from '@dvcol/lint-config/oxfmt';

// Only the pure fixture can reorder imports without changing CSS or startup behavior.
export default defineOxfmtConfig({ overrides: [{ files: ['pure.ts'], options: { sortImports: defineImportOrder() } }] });
`,
  );
  write(
    'commitlint.config.ts',
    "import { defineCommitlintConfig } from '@dvcol/lint-config/commitlint';\nexport default defineCommitlintConfig({ scopes: ['ui'] });\n",
  );
  if (browser) {
    write(
      'stylelint.config.ts',
      "import { defineStylelintConfig } from '@dvcol/lint-config/stylelint';\nexport default defineStylelintConfig({ html: true, tailwind: true });\n",
    );
  }
}

/** Use a real isolated install so module resolution cannot fall back to the repository. */
function createConsumer(): Consumer {
  const directory = mkdtempDisposableSync(path.join(tmpdir(), 'lint-config-'));

  function write(file: string, text: string): void {
    writeFileSync(path.join(directory.path, file), text);
  }

  /** Capture both streams because the tools disagree on where diagnostics go. */
  function run(command: string, args: string[], input = ''): CommandResult {
    const result = spawnSync(command, args, { cwd: directory.path, input, encoding: 'utf8', timeout: PROCESS_TIMEOUT });
    if (result.error !== undefined) throw result.error;
    const output = result.stdout + result.stderr;
    if (result.status === null) throw new Error(`${command} terminated: ${output}`);
    return { status: result.status, output };
  }

  function check(command: string, args: string[], input = ''): string {
    const result = run(command, args, input);
    if (result.status === 0) return result.output;
    throw new Error(`${command} ${args.join(' ')} failed: ${result.output}`);
  }

  /** Capture the written file even when unresolved diagnostics make the tool exit with an error. */
  function fix(file: string, tool: 'oxfmt' | 'stylelint'): FixResult {
    const flag = tool === 'oxfmt' ? '--write' : '--fix';
    const result = run('pnpm', ['exec', tool, flag, file]);
    return { ...result, source: readFileSync(path.join(directory.path, file), 'utf8') };
  }

  function install(profile: 'node' | 'react'): void {
    const browser = profile === 'react';
    writeProjectFiles(write, browser);
    check('pnpm', ['install', '--prefer-offline', '--no-frozen-lockfile', '--ignore-scripts', '--registry=https://registry.npmjs.org/']);
    configure(write, browser);
  }

  return {
    path: directory.path,
    write,
    run,
    check,
    fix,
    install,
    [Symbol.dispose]: (): void => {
      directory.remove();
    },
  };
}

const TIMEOUT = 120_000;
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

export { createConsumer, useConsumer, TIMEOUT };
