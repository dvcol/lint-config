#!/usr/bin/env bash
# ================= 🏷️ Release candidate =================
set -euo pipefail

case "$1" in
  patch|minor|major) ;;
  *) echo "Choose patch, minor or major." >&2; exit 1 ;;
esac

# The first release uses the initial manifest version and the entire commit history.
previous=$(node -p "require('./package.json').version")
releases=$(git tag --list 'v[0-9]*.[0-9]*.[0-9]*')
if [[ -z "$releases" ]]; then
  if [[ "$previous" != 1.0.0 ]]; then
    echo "The first release must be 1.0.0." >&2
    exit 1
  fi
  range=HEAD
else
  # Apply the requested increment only after the manifest version has been tagged.
  git show-ref --verify --quiet "refs/tags/v$previous" || {
    echo "Missing release tag v$previous." >&2
    exit 1
  }
  range="v$previous..HEAD"
  npm version "$1" --no-git-tag-version --ignore-scripts --package-lock=false
fi

tag="v$(node -p "require('./package.json').version")"
if git show-ref --verify --quiet "refs/tags/$tag"; then
  echo "Release tag $tag already exists." >&2
  exit 1
fi

# Use the same notes for the GitHub release and the repository changelog.
git log --no-merges --format='- %s (%h)' "$range" > "$RUNNER_TEMP/notes.md"
test -s "$RUNNER_TEMP/notes.md"
next=$(mktemp "$RUNNER_TEMP/next-changelog.XXXXXXXX")
{
  printf '## %s\n\n' "$tag"
  cat "$RUNNER_TEMP/notes.md"
  if [[ -f CHANGELOG.md ]]; then
    printf '\n'
    cat CHANGELOG.md
  fi
} > "$next"
mv "$next" CHANGELOG.md
