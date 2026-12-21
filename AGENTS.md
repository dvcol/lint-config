# Working on lint-config

- Use the Node and pnpm versions pinned in `.node-version` and `package.json`. Install with `pnpm install --frozen-lockfile`.
- Keep each tool in its own subpath. Preserve lazy peer installation and use local sources for this repository's native configs. See [ARCHITECTURE.md](ARCHITECTURE.md) before changing rules.
- For a rule change, exercise one valid and one failing consumer case. Check formatting fixes twice. Preserve strict type checks, warnings as errors, and scoped exceptions.
- Run `pnpm run lint` and `pnpm run test:unit` for source changes. Run `pnpm run verify:package` for changes to exports, presets, peers or packing.
- Keep each tool in a separate script. Use pnpm for local sequences, Turbo dependencies for CI, and public version tags for GitHub Actions.
- Validate workflow changes with actionlint. Rehearse versioning with the release CLI in dry-run mode. Keep release credentials out of validation jobs.
- Start new packages at `1.0.0`. Apply version increments only after the first release tag exists.
- Keep generated output out of source control. Use [RELEASING.md](RELEASING.md) only for an explicitly authorized release.
- Write repository scripts and test logic in TypeScript. Run them directly with the pinned Node version. Use package scripts, hook launchers and workflow steps to invoke tools. Keep branching, parsing, file manipulation and validation out of shell commands.

## Choosing between conflicting rules

- Reproduce the conflict with a small example and check the effective configuration. Prefer the idiom that protects correctness, makes control flow clear and fits the target runtime. For example, prefer `async`/`await` over `.then()` chains and keep checks for floating and misused promises.
- Explain every disabled rule, disabled fix, exception and override in a comment beside the setting. Name the concrete problem, the preferred practice and why the scope is appropriate. A reference to a preset or a passing build alone is insufficient.
- Keep the strictest compatible checks. Limit exceptions to the affected files or runtime. Verify a valid example and a failing one so the surrounding protections remain effective.
