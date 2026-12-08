# Tailwind CSS 4 support: handoff

This is a handoff for adding Tailwind CSS 4 support to `@frigate-nvr/image-annotator` (this repository). It assumes nothing beyond this repository. It covers why the change is needed, the exact code changes, and, before any of them, a test suite that proves the library behaves and looks the same afterwards. Line numbers refer to commit `89abb61` (published as 1.0.14).

## Goal

Release **1.1.0**:
- `peerDependencies.tailwindcss` becomes `^3.4.7 || ^4.0.0`.
- Under Tailwind 3 it renders exactly as 1.0.14 does.
- Under Tailwind 4 it works and looks the same.

Because nothing changes for existing Tailwind 3 users, this is a minor release. Apps can upgrade the annotator first and move to Tailwind 4 later, on their own schedule.

## Background

### How the library is styled

The library ships no CSS. Its components carry Tailwind class names, and the **host app's** Tailwind generates the styles. That's why `tailwindcss` is a peer dependency, and why the README tells hosts to scan `node_modules/@frigate-nvr/image-annotator/dist`. Whatever a class means in the host's Tailwind version is what users see.

### What goes wrong under Tailwind 4

In a host app built with Tailwind 4, 1.0.14 breaks in one way and looks different in three. Each class below was compiled with Tailwind 3.4.19 and 4.3.5 and the generated CSS compared.

| Class | Tailwind 3 | Tailwind 4 | Effect under v4 |
| --- | --- | --- | --- |
| `transform` on the dialog panels | an identity transform, which makes the panel a positioned layer drawn above the backdrop | `transform:` with every value empty, so no transform | **The panel is drawn under the full-screen backdrop (`fixed inset-0 bg-black opacity-30`), which catches every click.** The keyboard-shortcut help, the label ("Annotate") dialog and every confirmation (verify, delete image, delete false positive) cannot be used. |
| `shadow-sm` | `0 1px 2px 0 rgb(0 0 0 / 0.05)` | v3's `shadow` (`0 1px 3px 0 …, 0 1px 2px -1px …` at 10%) | Heavier shadow on the label `<select>` and the "Difficult?" checkbox |
| `focus:ring` | 3px ring | 1px ring | Thinner focus ring on the same two controls |
| `focus:ring-opacity-50` | ring colour at 50% | not generated | Fully opaque focus ring |

These generate the same CSS in both versions and need no change: `rounded` (0.25rem), `flex-shrink-0`, `shadow-xl`, `shadow-inner`, `space-x-2`, the `opacity-30` backdrop, and every spacing and sizing class the components use. The `primary-*` colours are the same too, because the host defines them.

### Defaults that Tailwind 4 changed

The components also rely on two of Tailwind's defaults, which Tailwind 4 changed. These are host-wide theme settings, not the library's classes, so no class change can fix them:

- **The default font.** Tailwind 4.3.5's `--font-sans` is `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans", Arial, sans-serif, …`. Tailwind 3's is `ui-sans-serif, system-ui, sans-serif, …`. On many systems these resolve to different fonts, so all text, and the toolbar's layout, changes width. (`--font-mono` is the same in both.)
- **The default palette.** Tailwind 4 redefined its colours in `oklch`, with different values. For example, `red-500` is `oklch(63.7% .237 25.331)` against v3's `rgb(239 68 68)`. The components use `slate`, `gray`, `red`, `green` and `blue`.

Tailwind 4 hosts that want the annotator to look as it does under Tailwind 3 set v3's values for both (see the README changes in step 7). With those settings, the test host's screenshots match Tailwind 3 once step 6 is applied.

Tailwind 4's base styles also stop giving `<button>` a pointer cursor. That is a host-wide change, and hosts restore it with one CSS rule (see the README changes below). The library's buttons work either way.

### Today's state of the repository

| Check | Status |
| --- | --- |
| `npx tsc -p .` | passes |
| `npm run build` | passes |
| `npx storybook build` | passes, with a warning |
| `npm run lint` | **fails**: `.eslintrc.cjs` uses `eslint-plugin-storybook` and `eslint-plugin-react-refresh`, neither of which is in `devDependencies` |

- The Storybook warning is about `.storybook/main.ts`, which lists `@storybook/addon-onboarding`; that isn't installed either.
- There are **no tests**.
- CI (`.github/workflows/`) only publishes Storybook and the npm package; nothing runs on pull requests.
- The stories load their image from `https://github.com/frigate-nvr/image-annotator/blob/main/src/stories/assets/back.jpg?raw=true`, even though the same file is in `src/stories/assets/`.

## Ground rules

- **Tests first.** The test suite (steps 1–5) is written against 1.0.14's behaviour and merged before any class changes (step 6). That way it's a description of "still works", not of the new code.
- **Separate pull requests**, in the order below. Each one leaves `main` green.
- **No behaviour changes** outside step 6. If a test exposes a bug, write the test to describe what happens today, add a comment, and fix the bug in its own pull request with the test updated.
- **Never weaken an assertion** or update a baseline just to make a change pass. A changed Tailwind 3 baseline in step 6 means the change is wrong.
- **Leave the toolchain alone** (Vite 5, Storybook 8, ESLint 8, TypeScript 5) except where a step says otherwise. Upgrading it is separate work.

## Step 1: a working baseline and CI

1. **Make `npm run lint` pass.** Either add `eslint-plugin-storybook` and `eslint-plugin-react-refresh` (versions that support ESLint 8) to `devDependencies`, or remove them from `.eslintrc.cjs`. Then fix any lint errors that appear, without changing behaviour.
2. **Remove `@storybook/addon-onboarding`** from `.storybook/main.ts`, or install it.
3. **Serve the story image locally:** use `import back from "./assets/back.jpg"` in the stories instead of the GitHub URL. Tests must not depend on the network.
4. **Give icon-only controls an accessible name.** The zoom-out and zoom-in buttons in `ImageAnnotator.tsx` (around lines 618–640) contain only an SVG, so tests can't find them by role. Add `aria-label`s ("Zoom out", "Zoom in"). This changes nothing visually.
5. **Add a pull-request workflow** (`.github/workflows/ci.yml`) that runs `npm ci`, `npm run lint`, `npx tsc -p .`, `npm run build` and `npx storybook build`. Later steps add the test jobs to it.

## Step 2: unit and integration tests (Vitest and Testing Library)

**Setup:**
- Add Vitest, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom` and jsdom.
- Add a `test` script (`vitest run`). Keep tests next to the code as `*.test.tsx`, and exclude them from the library build and from `vite-plugin-dts`.

**Things jsdom doesn't do, which these tests must work around:**
- **Layout.** `getBoundingClientRect`, `clientWidth` and `naturalWidth` are 0. `ImageAnnotator` only copies `annotations` and `falsePositives` into its state, and only accepts saves, after the `<img>` fires `load`. Its `resize()` divides by the image's natural size. So in tests, stub `HTMLImageElement.prototype.naturalWidth`/`naturalHeight` and the editor's `clientWidth`/`clientHeight`, then `fireEvent.load(img)` before interacting. Leave anything that depends on pixel positions (drawing, dragging, zoom) to the browser tests in step 4.
- **Debounced resize.** `use-debounce` delays resize handling; use fake timers where that matters.
- **Generated ids.** New boxes get `Date.now()` as their id; fix the clock with `vi.setSystemTime` when asserting on them.
- **Keyboard focus.** Shortcuts are handled by `onKeyDown` on the editor `div` (`tabIndex={0}`), so focus it first.

**`ImageAnnotator` behaviours to pin down.** Assert on the arguments of the `save`, `delete` and `back` callbacks, and on what's rendered. (`nextImage` is accepted but never called; see "Noticed, out of scope".)

- **Saving:**
  - Space after the image has loaded calls `save(annotations, suggestionIds, deleteFalsePositive, verified)`:
    - the boxes as they are
    - every suggestion's id
    - `deleteFalsePositive`: `true` when no false-positive boxes are left
    - `verified`: all `labels`
  - Before the image loads, Space does nothing. "Verify & Save" and the save button next to it are disabled, with the title "Waiting for the image to load".
  - A box without a label (supplied in `annotations`) is not saved. The label dialog opens with that box selected instead. This is the fix from `c8c6d73`; cover it.
- **Keyboard:**
  - `Tab` selects the next box and wraps around.
  - `s` cycles the selected box's label; `Shift+s` cycles backwards.
  - `d` toggles "difficult".
  - `Delete` removes the selected box.
  - `f` hides and shows unselected boxes.
  - `w` toggles create mode, but only when `labels` isn't empty. With no labels the "add box" button is disabled with a title explaining why.
  - `Esc` leaves create mode, or otherwise deselects.
  - `Shift+/` (`?`) opens "Keyboard shortcuts" listing every shortcut.
- **Labels:** the initially selected label is the first label not in `verifiedLabels`, or else the first label.
- **Dialogs:**
  - The verify confirmation leads to a save with every label verified.
  - The delete-image confirmation calls `delete`.
  - Deleting a false positive asks first, then the save reports `deleteFalsePositive`.
  - Cancelling any of them changes nothing.
- **Back:** the back button calls `back`.

**Smaller components:**
- `InfoDialog`, `LabelDialog` and `VerifyDialog` render their title, content and buttons only when `show` is true, and call their handlers.
- `Button`: each variant (`xs`, `sm`, `xl`, `secondary`, `red`, `green`, `full`, `disabled`, `loading`).
- `BoundingBox`: label, difficult and suggestion/false-positive styling, and click selection.

**A class inventory test** guards step 6. One test collects every class string used under `src/components` (or renders each component and reads the `class` attributes) and compares it with a committed snapshot. Step 6 must change this snapshot, and only in the places it lists.

## Step 3: test hosts, consuming the build the way apps do

Storybook compiles `src/` with this repository's own Tailwind 3 config. Apps use `dist/` with **their** Tailwind. To test what apps get, add two minimal host apps that render the built library:

```
test/hosts/tailwind3/   Tailwind 3.4, @tailwindcss/forms, PostCSS; content: ['./index.html', './src/**/*', '../../../dist/**/*.js']
test/hosts/tailwind4/   Tailwind 4, @tailwindcss/vite, @tailwindcss/forms; CSS: @import "tailwindcss"; @plugin "@tailwindcss/forms"; @source "../../../dist";
```

**Setup:**
- Each host is a small Vite app with its own `package.json` holding only its Tailwind packages.
- It imports the library from `dist/` (a Vite alias for `@frigate-nvr/image-annotator`). It takes React, Headless UI and the other dependencies from the repository root, with `resolve.dedupe: ['react', 'react-dom']`, so there is exactly one React.
- Both hosts define the same `primary` palette and font sizes as `tailwind.config.js`, because hosts are expected to provide them.
- The `tailwind4` host also sets Tailwind 3's default font and the v3 values of the palettes the components use, as the README will tell Tailwind 4 hosts to (step 7; see "Defaults that Tailwind 4 changed").
- Neither adds any CSS of its own beyond what the README will tell hosts to add (step 7).

**Scenarios:** each host serves one page per scenario, chosen by a query parameter, with the same fixtures in both. Callbacks record their arguments on `window` (for example `window.__calls`) for the browser tests to read.

- Empty image
- Annotations, including one "difficult" box
- Suggestions
- False positives
- A selected box
- No labels (create mode disabled)
- Each dialog open: help, label, verify, delete image, delete false positive
- The label dialog with the `<select>` focused and with the checkbox focused (these show the changed focus rings)
- Every `Button` variant

Scripts: `npm run build` first, then `npm run host:tw3` and `npm run host:tw4` (dev or preview servers on fixed ports).

## Step 4: browser tests (Playwright) against both hosts

Run the same specs against both hosts as two Playwright projects (`tailwind3`, `tailwind4`). Use Chromium, and add Firefox and WebKit if CI time allows. Find elements by role and accessible name, falling back to stable `data-testid`s; never by Tailwind classes, which step 6 changes.

**Specs:**
- **Drawing:** a box drawn by dragging in create mode is saved with the selected label and normalised coordinates (within a small tolerance). Also cover:
  - a click without a drag adds nothing
  - drawing past the image edge is clamped to 0–1
- **Moving and resizing:**
  - dragging a box moves it, and dragging a handle resizes it (react-rnd)
  - arrow keys move the selected box, and `Shift`+arrows resize it
  - each is reflected in the saved coordinates
- **Zoom:** zoom in with the toolbar, then draw. The saved box must be correct for the zoom level.
- **Every dialog, clicked for real:**
  - open each one and click each of its buttons
  - pick a label in the label dialog's `<select>`, tick "Difficult?", save
  - `Esc` closes each dialog

  These are the tests that fail under Tailwind 4 today.
- **Shortcuts help:** `?` opens it, and it lists every shortcut.
- **Hidden boxes:** `f` hides unselected boxes and shows them again.
- **Resizing the window:** boxes stay aligned with the image.

**Expected failures:** on the `tailwind4` project, mark the dialog-clicking specs `test.fail()`, with a comment linking to this document. They must actually fail against 1.0.14, which shows the tests can see the bug. Step 6 removes the markers.

Add the browser tests to CI: build, start both hosts, run both projects, and upload traces on failure.

## Step 5: visual baselines

**What to capture:** Playwright `toHaveScreenshot` of every scenario from step 3, on the `tailwind3` host, from the local image. That includes:
- the editor with each kind of box
- a selected box
- every dialog open
- the two focused form controls
- the `Button` variants

**Keeping screenshots deterministic:**
- Fixed viewport, `timezoneId` and `locale`.
- Animations disabled; caret hidden.
- Wait for `document.fonts.ready` and for the image to load before each screenshot.
- Generate and check baselines in **one pinned environment**, the official Playwright Docker image matching the installed Playwright version, both locally (through a script) and in CI. Font rendering differs between machines.
- **Use an absolute pixel tolerance (`maxDiffPixels`, about 50), not a ratio.** A ratio such as 0.2% of the page is enough to let a real layout change through, for example text wrapping onto a second line.

**Tailwind 4:** capture the `tailwind4` host too, but **compare it with the `tailwind3` baselines** rather than keeping its own. Do this with a small script, or by pointing the `tailwind4` project at the `tailwind3` snapshot directory.
- The `tailwind4` host sets v3's font and colours (step 3), so the comparison shows only what the library's classes do.
- Against 1.0.14, the dialogs, the shadow and the focus-ring scenarios differ. Record which ones in the pull request.
- After step 6, every Tailwind 4 screenshot should match the Tailwind 3 baselines. Any remaining difference has to be explained, for example placeholder colour, which Tailwind 4 derives from the text colour.

## Step 6: the class changes

All of these generate identical CSS in Tailwind 3 and the intended CSS in Tailwind 4.

**Dialog panels:** in the panel `div` that follows the backdrop, replace `transition-all transform` with `relative`. The files are:
- `src/components/InfoDialog.tsx` line 27
- `src/components/LabelDialog.tsx` line 28
- `src/components/VerifyDialog.tsx` line 33 (inside a template string)

```diff
-<div className="inline-block w-full max-w-3xl p-6 my-8 overflow-hidden bg-white transition-all transform shadow-xl rounded-lg">
+<div className="relative inline-block w-full max-w-3xl p-6 my-8 overflow-hidden bg-white shadow-xl rounded-lg">
```

A positioned element later in the markup is drawn above the fixed backdrop in both versions. `transition-all` did nothing here, so it goes.

**Label dialog controls:** the `<select>` at line 834 and the "Difficult?" checkbox at line 854 of `src/components/ImageAnnotator.tsx`:

| Replace | With | Why |
| --- | --- | --- |
| `shadow-sm` | `shadow-[0_1px_2px_0_rgb(0_0_0/0.05)]` | v3's `shadow-sm`, in both versions. v4's name for it, `shadow-xs`, doesn't exist in v3. |
| `focus:ring` | `focus:ring-[3px]` | 3px in both. v4's `ring-3` doesn't exist in v3. |
| `focus:ring-primary-200 focus:ring-opacity-50` | `focus:ring-primary-200/50` | 50% in both |

Leave `rounded`, `focus:border-primary-300`, `focus:ring-offset-0` and `border-gray-300` as they are.

**Optional:** `flex-shrink-0` → `shrink-0` at `src/components/BoundingBox.tsx` lines 178 and 198. Both names work in both versions; `shrink-0` is the current one.

**This step is done when:**
- Lint, types, build and the unit tests pass.
- The class inventory snapshot changes **only** at the lines above.
- On `tailwind3`, every visual baseline is **unchanged** and every browser test passes.
- On `tailwind4`, the `test.fail()` markers are removed and every browser test passes. The screenshots match the Tailwind 3 baselines, or each difference is explained in the pull request.
- Storybook looks as before.

## Step 7: peer range, README, guard, release

1. **`package.json`:** set `"tailwindcss": "^3.4.7 || ^4.0.0"` in `peerDependencies` and `"version": "1.1.0"`. This repository's own Tailwind, used by Storybook, can stay on 3.4.
2. **README "Configuration":**
   - **Tailwind 3:** add `node_modules/@frigate-nvr/image-annotator/dist/**/*.js` to `content` (as today).
   - **Tailwind 4:** add `@source "<path to node_modules>/@frigate-nvr/image-annotator/dist";` to the CSS that imports Tailwind. Tailwind 4 skips `node_modules` unless told.
   - **Both:**
     - `@tailwindcss/forms`, for the label `<select>` and checkbox
     - a `primary` colour palette in the theme; the components use `primary-200` to `primary-900`
   - **Tailwind 4 only:** the buttons rely on the host restoring the pointer cursor, as Tailwind's upgrade guide recommends:
     ```css
     @layer base {
       button:not(:disabled),
       [role='button']:not(:disabled) {
         cursor: pointer;
       }
     }
     ```
   - **Tailwind 4 only:** to look as it does under Tailwind 3, the annotator needs Tailwind 3's default font and the v3 values of the palettes it uses. Tailwind 4 changed both defaults, and the library relies on them (see "Defaults that Tailwind 4 changed"). Add to the CSS that imports Tailwind:
     ```css
     @theme {
       --font-sans: ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";

       --color-slate-50: #f8fafc;
       --color-slate-100: #f1f5f9;
       --color-slate-200: #e2e8f0;
       --color-slate-300: #cbd5e1;
       --color-slate-400: #94a3b8;
       --color-slate-500: #64748b;
       --color-slate-600: #475569;
       --color-slate-700: #334155;
       --color-slate-800: #1e293b;
       --color-slate-900: #0f172a;
       --color-slate-950: #020617;

       --color-gray-50: #f9fafb;
       --color-gray-100: #f3f4f6;
       --color-gray-200: #e5e7eb;
       --color-gray-300: #d1d5db;
       --color-gray-400: #9ca3af;
       --color-gray-500: #6b7280;
       --color-gray-600: #4b5563;
       --color-gray-700: #374151;
       --color-gray-800: #1f2937;
       --color-gray-900: #111827;
       --color-gray-950: #030712;

       --color-red-50: #fef2f2;
       --color-red-100: #fee2e2;
       --color-red-200: #fecaca;
       --color-red-300: #fca5a5;
       --color-red-400: #f87171;
       --color-red-500: #ef4444;
       --color-red-600: #dc2626;
       --color-red-700: #b91c1c;
       --color-red-800: #991b1b;
       --color-red-900: #7f1d1d;
       --color-red-950: #450a0a;

       --color-green-50: #f0fdf4;
       --color-green-100: #dcfce7;
       --color-green-200: #bbf7d0;
       --color-green-300: #86efac;
       --color-green-400: #4ade80;
       --color-green-500: #22c55e;
       --color-green-600: #16a34a;
       --color-green-700: #15803d;
       --color-green-800: #166534;
       --color-green-900: #14532d;
       --color-green-950: #052e16;

       --color-blue-50: #eff6ff;
       --color-blue-100: #dbeafe;
       --color-blue-200: #bfdbfe;
       --color-blue-300: #93c5fd;
       --color-blue-400: #60a5fa;
       --color-blue-500: #3b82f6;
       --color-blue-600: #2563eb;
       --color-blue-700: #1d4ed8;
       --color-blue-800: #1e40af;
       --color-blue-900: #1e3a8a;
       --color-blue-950: #172554;
     }
     ```
     These settings apply to the whole app. A host that prefers Tailwind 4's own font and colours can leave them out; the annotator then follows the host's look.
3. **Guard against regressions:** a script, run in `npm run lint` and CI, that fails on classes that render differently in Tailwind 3 and 4 or exist in only one of them. A starting point:

   ```sh
   ! grep -rnE '(^|[ "`])(transform|shadow|shadow-sm|shadow-xs|rounded-sm|rounded-xs|ring|focus:ring|ring-3|blur|blur-sm|outline-none|outline-hidden|flex-shrink-[0-9]|flex-grow|[a-z]+-opacity-[0-9]+)([ "`]|$)' src/components
   ```

   On 1.0.14 it flags exactly the lines changed in step 6, plus the two `flex-shrink-0`, which are harmless: rename them (step 6, optional) or drop `flex-shrink` from the pattern. The browser tests on both hosts remain the real protection; this only catches the known cases early.
4. **Release** 1.1.0 the usual way: publish a GitHub release, and `publish-npm-package.yml` publishes to npm. List the class changes and the new host notes in the release notes.

## Noticed, out of scope

These came up while reading the code. Leave them as they are in this work, so that tests describe them as they are today, and raise them separately:

- `userAnnotationCount` sets `showTutorial`, but nothing reads it, so no tutorial is ever shown.
- The `nextImage` prop is accepted but never called.

## Checklist

- [x] Step 1: lint passes, local story image, pull-request CI
- [x] Step 2: unit and integration tests, class inventory snapshot
- [x] Step 3: `tailwind3` and `tailwind4` test hosts on `dist/`
- [x] Step 4: browser tests on both hosts; dialog specs fail on `tailwind4` (`test.fail()`)
- [x] Step 5: visual baselines on `tailwind3`; `tailwind4` differences recorded
- [x] Step 6: class changes; Tailwind 3 baselines unchanged, Tailwind 4 green
- [ ] Step 7: peer range, README, guard, 1.1.0 released
