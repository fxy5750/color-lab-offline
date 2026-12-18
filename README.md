# Color Lab · 色研所

**English** | [简体中文](README_CN.md)

Color Lab is a static web tool for finding color names, inspecting digital color values, and exploring color relationships. Pick a color from a panel or wheel, enter a HEX value, or search by name to see an everyday color name and nearby Chinese traditional colors with their perceptual differences.

Live site: [https://fxy5750.github.io/color-lab-offline/](https://fxy5750.github.io/color-lab-offline/)

> Color names are perceptual approximations, not unique or authoritative standards. Results may vary with the display, color profile, algorithm, and source material.

## Features

- HSV / HSB, HSL, and color-wheel picking modes.
- HEX input and Chinese or English color-name search.
- Hue, saturation, value/lightness, and RGB readouts.
- Lab-space perceptual matching with CIEDE2000.
- Neutral-color protection for low-saturation colors to reduce cross-hue mismatches.
- Everyday Chinese names and nearby Chinese traditional color names in Chinese mode.
- Analogous, complementary, split-complementary, and triadic color harmonies.
- A native system color picker opened from the center swatch in the color-theory section.
- Locally hosted Noto Sans SC and DM Mono fonts for offline use.

## Requirements

- Node.js 22 or later
- pnpm 10 or a compatible version

## Local Development

```powershell
pnpm install
pnpm dev
```

Open the local URL shown in the terminal, usually:

```text
http://localhost:5173/
```

## Build and Verification

```powershell
pnpm test
```

This runs the color accuracy regression tests, the TypeScript type check, and the Vite production build. Output is written to `dist/`.

To run only the production build:

```powershell
pnpm build
```

## Offline Use

The web assets, color databases, and fonts are stored locally. After building, double-click:

```text
start-offline.cmd
```

Or run:

```powershell
node offline-server.mjs
```

Then open:

```text
http://127.0.0.1:4173/
```

Press `Ctrl+C` to stop the server. Font files and their licenses are stored in `public/fonts/` and copied to `dist/fonts/` during the build.

### Running with HBuilder

HBuilder can serve built static files, but it does not compile the React / TypeScript source entry by itself.

1. Confirm that `dist/index.html` exists; otherwise run `pnpm build`.
2. Run `dist/index.html` in HBuilder. Do not run the project-root `index.html`.
3. Local builds use relative asset paths, so JavaScript, CSS, and fonts continue to work when HBuilder serves `dist/` from a nested URL.

The root `index.html` is the Vite development entry and references `src/main.tsx`. It must be started with `pnpm dev`; serving it as plain static HTML results in a blank page.

## GitHub Pages Deployment

The project is deployed under `/color-lab-offline/`. `vite.config.ts` uses that base path in the GitHub Pages build and uses the relative base `./` for local and offline builds.

1. Push the project to the `main` branch of the `color-lab-offline` repository.
2. Open `Settings → Pages` in the repository.
3. Select `GitHub Actions` under `Build and deployment → Source`.
4. Wait for the `Deploy Color Lab to GitHub Pages` workflow to finish after the push.
5. Open [https://fxy5750.github.io/color-lab-offline/](https://fxy5750.github.io/color-lab-offline/).

The workflow at `.github/workflows/deploy-pages.yml` installs dependencies, builds `dist`, and deploys the Pages artifact. It does not overwrite the Hexo blog hosted at `https://fxy5750.github.io/`.

## Editing Color-Name Data

Everyday color-name rules are stored in:

```text
src/data/common-color-names.json
```

Key fields:

- `exactColors`: exact HEX-to-name mappings and optional search aliases, such as `#FFD700 → 金色`.
- `priorityRanges`: color families that should be recognized first, with hue, minimum saturation, and minimum value rules.
- `hueFamilies`: general hue names, search aliases, reference hues, and ranges.

`hueRange` and `range` use hue angles from 0–360°. `minSaturation` and `minValue` use values from 0–1.

The Chinese traditional color database is stored in:

```text
src/data/chinese-traditional-colors.json
```

It currently contains 742 Chinese traditional color names. After editing either JSON file, run `pnpm test` to verify the type check and production build.

## Project Structure

```text
src/App.tsx                              UI, color matching, and interaction logic
src/color.ts                             Color conversions, name lookup, and palette generation
src/styles.css                           Page styles and local font declarations
src/data/common-color-names.json         Everyday color-name rules
src/data/chinese-traditional-colors.json Chinese traditional color database
public/fonts/                            Local fonts and license files
.github/workflows/deploy-pages.yml       GitHub Pages deployment workflow
offline-server.mjs                       Offline static server
dist/                                    Production build output
```

The card shows the current HEX separately from candidate swatches and their CIEDE2000 distances (`ΔE00`). A smaller distance means a closer match. The hue ranges describe general color families. Exact named values and priority rules can refine the everyday label.

## Attribution

### Purpose

Color Lab turns abstract color values into an interactive learning experience. It is intended to help users understand hue, saturation, value, and lightness, while building a more intuitive sense of color names and harmony relationships.

This is a color-learning and exploration tool, not an authoritative color standard. Color names are perceptual approximations and may differ across sources, algorithms, and display devices.

### Open-Source Projects and Data

- [React](https://react.dev/): UI and interaction, MIT License.
- [Vite](https://vite.dev/): development and build tooling, MIT License.
- [TypeScript](https://www.typescriptlang.org/): type system, Apache License 2.0.
- [Culori](https://culorijs.org/): color-space conversion and CIEDE2000, MIT License.
- [Color Name List](https://github.com/meodai/color-names): international color-name data, MIT License.
- [Chinese Traditional Colors DB](https://github.com/nevertoday/zhongguo-traditional-colors): Chinese traditional color-name data, MIT License. A copy is included at `src/data/chinese-traditional-colors.LICENSE.txt`.
- [Google Fonts](https://fonts.google.com/): Noto Sans SC and DM Mono, SIL Open Font License 1.1. License files are included in `public/fonts/`.

Third-party projects, data, and fonts remain subject to their original licenses. Add a repository-level `LICENSE` file separately if you want to declare a license for this project's own source code.

## Feedback

To report an incorrect color name, range, or interaction issue, email:

[fxy5750@163.com](mailto:fxy5750@163.com?subject=Color%20Lab%20Feedback)
