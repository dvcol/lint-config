import { spawnSync } from 'node:child_process';
import { mkdtempDisposableSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { expect, it } from 'vitest';

const RELEASE_NOTES = '## 1.0.0\n\n### Features\n\n* **oxlint:** add a React profile\n';

// Run the repository config against identical Markdown without touching the actual release history.
it('preserves generated release notes while checking authored Markdown', () => {
  expect.assertions(3);
  using sandbox = mkdtempDisposableSync(path.join(tmpdir(), 'lint-release-'));
  const cwd = sandbox.path;
  symlinkSync(path.resolve('oxfmt.config.ts'), path.join(cwd, 'oxfmt.config.ts'));
  writeFileSync(path.join(cwd, 'CHANGELOG.md'), RELEASE_NOTES);
  writeFileSync(path.join(cwd, 'README.md'), RELEASE_NOTES);
  const check = spawnSync('oxfmt', ['--check'], { cwd, encoding: 'utf8' });
  expect(check.status).toBe(1);
  expect(check.stdout).toContain('README.md');
  expect(check.stdout).not.toContain('CHANGELOG.md');
});
