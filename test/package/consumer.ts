import { spawnSync } from 'node:child_process';
import { mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import manifest from '../../package.json' with { type: 'json' };

interface CommandResult {
  status: number;
  output: string;
}

export interface Consumer extends Disposable {
  path: string;
  write: (file: string, text: string) => void;
  run: (command: string, args: string[], input?: string) => CommandResult;
  check: (command: string, args: string[], input?: string) => string;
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

/** Write native configs without telling the CLI where to find them. */
function configure(write: Consumer['write'], browser: boolean): void {
  const options = browser ? "{ runtime: 'browser', react: true }" : '';
  write('oxlint.config.ts', `import { defineOxlintConfig } from '@dvcol/lint-config/oxlint';\nexport default defineOxlintConfig(${options});\n`);
  write('oxfmt.config.ts', "import { defineOxfmtConfig } from '@dvcol/lint-config/oxfmt';\nexport default defineOxfmtConfig();\n");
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
export function createConsumer(): Consumer {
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

  function install(profile: 'node' | 'react'): void {
    const browser = profile === 'react';
    const tools = browser ? [...COMMON, ...BROWSER] : COMMON;
    const dependencies = Object.fromEntries(tools.map((name) => [name, manifest.devDependencies[name]]));
    dependencies[manifest.name] = `file:${path.resolve('lint-config.tgz')}`;
    write('package.json', JSON.stringify({ private: true, type: 'module', packageManager: manifest.packageManager, dependencies }));
    write(
      'tsconfig.json',
      JSON.stringify({ compilerOptions: { strict: true, module: 'NodeNext', target: 'ES2025', jsx: 'react-jsx', types: ['node'] } }),
    );
    check('pnpm', ['install', '--prefer-offline', '--no-frozen-lockfile', '--ignore-scripts', '--registry=https://registry.npmjs.org/']);
    configure(write, browser);
  }

  return {
    path: directory.path,
    write,
    run,
    check,
    install,
    [Symbol.dispose]: (): void => {
      directory.remove();
    },
  };
}
