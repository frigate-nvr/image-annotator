#!/usr/bin/env sh
# Fails on Tailwind classes that render differently in Tailwind 3 and 4, or
# exist in only one of them (docs/tailwind-4.md, step 7). The library ships
# class names that the host app's Tailwind compiles, so every class must mean
# the same thing in both. This catches the known cases early; the browser
# tests against both test hosts are the real protection.
#
# Classes may carry variant prefixes (focus:, hover:, md:, ...). Use instead:
#   shadow-sm, shadow     -> an arbitrary value, e.g. shadow-[0_1px_2px_0_rgb(0_0_0/0.05)]
#   ring, ring-3          -> ring-[3px]
#   *-opacity-50          -> a colour modifier, e.g. ring-primary-200/50
#   transform             -> nothing (transforms apply without it), or relative
#                            if it was creating a stacking context
#   flex-shrink-*, flex-grow-* -> shrink-*, grow-*
#   rounded-sm/-xs, blur, blur-sm/-xs, drop-shadow*, backdrop-blur*,
#   outline, outline-none/-hidden -> arbitrary values or a deliberate choice
set -eu
cd "$(dirname "$0")/.."

CLASSES='transform|shadow|shadow-sm|shadow-xs|rounded-sm|rounded-xs|ring|ring-3|blur|blur-sm|blur-xs|drop-shadow|drop-shadow-sm|drop-shadow-xs|backdrop-blur|backdrop-blur-sm|backdrop-blur-xs|outline|outline-none|outline-hidden|flex-shrink|flex-shrink-[0-9]+|flex-grow|flex-grow-[0-9]+|overflow-ellipsis|decoration-slice|decoration-clone|[a-z]+-opacity-[0-9]+'
PATTERN="(^|[ \"'\`])([a-z0-9-]+:)*($CLASSES)([ \"'\`]|\$)"

if grep -rnE --include='*.tsx' --exclude='*.test.tsx' "$PATTERN" src/components; then
  echo
  echo "These Tailwind classes render differently in Tailwind 3 and 4 (see docs/tailwind-4.md)." >&2
  exit 1
fi
echo "Tailwind classes OK: none that differ between Tailwind 3 and 4."
