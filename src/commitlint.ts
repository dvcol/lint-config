import type { UserConfig } from '@commitlint/types';

import { RuleConfigSeverity } from '@commitlint/types';

export interface CommitlintOptions {
  scopes?: readonly [string, ...string[]];
  rules?: UserConfig['rules'];
}

/** Scopes remain optional. Check supplied scopes against the project vocabulary. */
export function defineCommitlintConfig({ scopes, rules }: CommitlintOptions = {}): UserConfig {
  const defaults: UserConfig['rules'] = {};
  // Reject misspelled scopes only when the project provides a vocabulary. Unscoped commits remain valid.
  if (scopes !== undefined) defaults['scope-enum'] = [RuleConfigSeverity.Error, 'always', [...scopes]];
  // Project rules come last so a repository can refine its own commit policy.
  return { extends: ['@commitlint/config-conventional'], rules: { ...defaults, ...rules } };
}
