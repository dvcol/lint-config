# Working on lint-config

- Use the Node and pnpm versions pinned in `.node-version` and `package.json`. Install with `pnpm install --frozen-lockfile`.
- Keep each tool in its own subpath. Preserve lazy peer installation and use local sources for this repository's native configs. See [ARCHITECTURE.md](ARCHITECTURE.md) before changing rules.
- For a rule change, exercise one valid and one failing consumer case. Check formatting fixes twice. Preserve strict type checks, warnings as errors, and scoped exceptions.
- Run `pnpm run lint` and `pnpm run test:unit` for source changes. Run `pnpm exec turbo run test:package` for changes to exports, presets, peers or packing.
- Keep each tool in a separate script. Use pnpm for local sequences, Turbo dependencies for CI, and public version tags for GitHub Actions.
- For release changes, run `actionlint .github/workflows/*.yml`, `shellcheck scripts/*.sh test/release.sh`, and `pnpm run test:release`. Keep release credentials out of validation jobs.
- Start new packages at `1.0.0`. Apply version increments only after the first release tag exists.
- Keep generated output out of source control. Use [RELEASING.md](RELEASING.md) only for an explicitly authorized release.
