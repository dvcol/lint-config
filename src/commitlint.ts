import type { UserConfig } from '@commitlint/types';

import { RuleConfigSeverity } from '@commitlint/types';

export interface CommitlintOptions {
  scopes?: readonly [string, ...string[]];
  rules?: UserConfig['rules'];
}

/** Scopes remain optional. Check supplied scopes against the project vocabulary. */
export function defineCommitlintConfig({ scopes, rules }: CommitlintOptions = {}): UserConfig {
  const defaults: UserConfig['rules'] = {};
  if (scopes !== undefined) defaults['scope-enum'] = [RuleConfigSeverity.Error, 'always', [...scopes]];
  return { extends: ['@commitlint/config-conventional'], rules: { ...defaults, ...rules } };
}
