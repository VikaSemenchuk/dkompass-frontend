# dkompass-frontend Project Guidelines

## Tech Stack
- React 19, TypeScript, Vite 8, Tailwind CSS v4, Framer Motion, `lucide-react`, `react-zoom-pan-pinch`.

## Design & Styling
- Use strictly the CSS variables and design tokens defined in `src/index.css` (`--surface`, `--background-soft`, `--background`, `--foreground`, `--teal-ink`, `--emerald-ink`, `--mint-soft`, `--peach`, `--amber-soft`, etc.) in a unified calm light style.
- Do not add arbitrary or ad-hoc colors.

## `/map` Page (`src/components/service-navigator/`)
- Key files: `ServiceNavigator.tsx`, `DesktopSidebar.tsx`, `DesktopServiceTree.tsx`, `MobileServiceTree.tsx`, `ServiceDetailsOverlay.tsx`, `MapChrome.tsx`, `servicePresentation.ts`, `serviceData.tsx`, `ServiceTreeEdges.tsx`.
- **Strict Viewport Isolation**: When working on mobile tasks, do not modify desktop layout or logic—and vice versa.
- **Locked Mobile `/map` Layout (Compact Tree-First)**:
  - Progress counter inside `<header>`.
  - 5 category icons.
  - 1 row of subcategory chips.
  - `ⓘ` button next to the path title.
  - `MobileServiceTree` nodes shaped as `rounded-2xl`, with icon-to-icon edge connections and 3-line labels using German hyphenation (`lang="de"` and `hyphens-auto`).
  - `ServiceDetailsOverlay` sheet/drawer closes on swipe down.

## Verification
- After making code changes, always verify with `npm run lint` and `npm run build`.

## Git Commits
- Write commit messages concisely in English, imperative mood, starting with a lowercase letter (e.g., `fix mobile drawer swipe gesture`).
