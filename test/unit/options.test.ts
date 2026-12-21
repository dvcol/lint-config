import { RuleConfigSeverity } from '@commitlint/types';
import { describe, expect, it } from 'vitest';

import { defineCommitlintConfig } from '../../src/commitlint.ts';
import { defineOxfmtConfig } from '../../src/oxfmt.ts';
import { defineOxlintConfig } from '../../src/oxlint.ts';
import { defineStylelintConfig } from '../../src/stylelint.ts';

describe('consumer configuration', () => {
  it('keeps test overrides scoped and puts consumer overrides last', () => {
    expect.assertions(5);
    const files = ['spec/**/*.ts'];
    const override = { files, rules: { 'no-console': 'error' } } as const;
    const project = defineOxlintConfig({ tests: files, overrides: [override] });
    expect(project.overrides?.at(-1)).toEqual(override);
    expect(project.overrides?.at(-2)?.files).toEqual(files);
    expect(project.overrides?.at(-2)?.plugins).toContain('vitest');
    expect(defineOxlintConfig({ tests: false }).overrides?.some((scope) => scope.plugins?.includes('vitest') === true)).toBe(false);
    expect(defineOxlintConfig().plugins).not.toContain('vitest');
  });

  it('isolates React, CSS syntax and formatting options between projects', () => {
    expect.assertions(6);
    const browser = defineOxlintConfig({ runtime: 'browser', react: true });
    expect(browser.plugins).toEqual(expect.arrayContaining(['react', 'react-perf', 'jsx-a11y']));
    expect(browser.plugins).not.toContain('node');
    expect(defineOxlintConfig().plugins).not.toContain('react');
    expect(defineStylelintConfig().overrides).toHaveLength(1);
    expect(defineOxfmtConfig({ sortTailwindcss: true }).sortTailwindcss).toBe(true);
    expect(defineOxfmtConfig().sortTailwindcss).toBeUndefined();
  });

  it('preserves project rules and copies the scope list', () => {
    expect.assertions(2);
    const scopes: [string, ...string[]] = ['ui'];
    const config = defineCommitlintConfig({ scopes, rules: { 'scope-empty': [RuleConfigSeverity.Error, 'never'] } });
    scopes.push('api');
    expect(config.rules?.['scope-enum']).toEqual([2, 'always', ['ui']]);
    expect(config.rules?.['scope-empty']).toEqual([2, 'never']);
  });
});
