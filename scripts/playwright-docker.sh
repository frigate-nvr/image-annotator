#!/usr/bin/env sh
# Runs Playwright inside the official Playwright Docker image that matches the
# installed @playwright/test version. Screenshot baselines are only generated
# and checked there, because font rendering differs between machines (see
# docs/tailwind-4.md, step 5).
#
#   npm run test:visual                # check the baselines (tailwind3 host)
#   npm run test:visual:update         # regenerate the baselines
#   npm run test:visual:tailwind4      # compare the tailwind4 host with them
#
# Arguments are passed to `playwright test`. The repository is mounted at
# /work; node_modules live in Docker volumes so that the container's Linux
# binaries never replace the host's.
set -eu

cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./node_modules/@playwright/test/package.json').version")
IMAGE="mcr.microsoft.com/playwright:v${VERSION}-noble"

exec docker run --rm --init --ipc=host \
  -v "$PWD":/work \
  -v image-annotator-node-modules:/work/node_modules \
  -v image-annotator-tw3-node-modules:/work/test/hosts/tailwind3/node_modules \
  -v image-annotator-tw4-node-modules:/work/test/hosts/tailwind4/node_modules \
  -w /work \
  -e CI=1 -e VISUAL=1 -e VISUAL_TAILWIND4="${VISUAL_TAILWIND4:-}" \
  "$IMAGE" \
  sh -c 'npm ci && npm run build && npm run hosts:install && npx playwright test "$@"' \
  playwright "$@"
