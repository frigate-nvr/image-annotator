# Frigate+ Image Annotator

This is an opinionated image annotation component designed for Frigate+.

[Storybook Demo](https://frigate-nvr.github.io/image-annotator/)

## Dependencies

The library ships no CSS of its own. Its components use Tailwind CSS class names, and your app's Tailwind generates the styles. It works with Tailwind CSS 3.4.7 or later and with Tailwind CSS 4.

```shell
npm install -D tailwindcss @tailwindcss/forms
```

`@tailwindcss/forms` styles the label `<select>` and the "Difficult?" checkbox.

## Configuration

Whichever version you use, Tailwind has to scan the library's built files, and your theme needs a `primary` colour palette: the components use `primary-200` to `primary-900`. The palette below is the one this library is developed with.

### Tailwind CSS 3

In `tailwind.config.js`:

```javascript
/** @type {import('tailwindcss').Config} */

import tailwindForms from "@tailwindcss/forms";

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "node_modules/@frigate-nvr/image-annotator/dist/**/*.js",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: "#eff6ff",
          100: "#ebf8ff",
          200: "#bee3f8",
          300: "#90cdf4",
          400: "#63b3ed",
          500: "#4299e1",
          600: "#3182ce",
          700: "#2b6cb0",
          800: "#2c5282",
          900: "#2a4365",
        },
      },
    },
  },
  plugins: [tailwindForms],
}
```

### Tailwind CSS 4

In the CSS file that imports Tailwind. Tailwind 4 skips `node_modules`, so point `@source` at the library's `dist` folder, relative to this CSS file:

```css
@import "tailwindcss";
@plugin "@tailwindcss/forms";
@source "../node_modules/@frigate-nvr/image-annotator/dist";

@theme {
  --color-primary-50: #eff6ff;
  --color-primary-100: #ebf8ff;
  --color-primary-200: #bee3f8;
  --color-primary-300: #90cdf4;
  --color-primary-400: #63b3ed;
  --color-primary-500: #4299e1;
  --color-primary-600: #3182ce;
  --color-primary-700: #2b6cb0;
  --color-primary-800: #2c5282;
  --color-primary-900: #2a4365;
}
```

Tailwind 4 no longer gives buttons a pointer cursor. The annotator's buttons rely on it, so restore it as [Tailwind's upgrade guide](https://tailwindcss.com/docs/upgrade-guide) recommends:

```css
@layer base {
  button:not(:disabled),
  [role='button']:not(:disabled) {
    cursor: pointer;
  }
}
```

#### Looking the same as under Tailwind 3

Tailwind 4 changed its default sans-serif font and redefined its colour palette, and the annotator uses both: the font for all its text, and the `slate`, `gray`, `red`, `green` and `blue` colours. Without further settings it follows your Tailwind 4 theme and looks slightly different from Tailwind 3. To keep Tailwind 3's look, set Tailwind 3's values (these apply to your whole app):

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
