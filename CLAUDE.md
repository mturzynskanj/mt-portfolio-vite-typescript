# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # start Vite dev server (http://localhost:5173)
npm run build     # tsc type-check, then vite build
npm run lint      # eslint . --ext ts,tsx --max-warnings 0
npm run preview   # preview the production build
npm test          # vitest (watch mode)
npx vitest run                        # run the full suite once (CI mode)
npx vitest run src/utilities.test.ts  # run a single test file
npx vitest run -t "<test name>"       # run tests matching a name
```

Package installs use npm (`package-lock.json` is the source of truth); a stale `yarn.lock`/`yarn-error.log` also exist in the repo but are not what CI/scripts assume.

**Current state:** `npm run build`, `npm run lint`, and `npm test` all fail as of this writing, independent of any new change:

- `src/types.ts:45` — `interface IProjectData = IProjectDataStrings & {...}` is invalid TS syntax (`interface` can't use `=`; that's type-alias syntax). This breaks `tsc` and cascades into ESLint parse errors.
- `src/utilities.test.ts:2` — a stray `import {}` with no `from` clause breaks parsing for that file.
- `src/App.test.tsx` fails at render time (`styled.button is not a function`, thrown from `@mturzynskanj/ui-react-lib`'s Carousel component) before its own assertion runs.
- Several files also fail `no-unused-vars` under the repo's `--max-warnings 0` lint setting (e.g. `AddNewProject.tsx`, `Profile.tsx`, `useFetch.tsx`).

## Architecture

**Stack:** React 18 + TypeScript on Vite, React Router v6, Firebase (Auth + Firestore + Storage) as the backend, MUI + SCSS + styled-components/Emotion for styling (no single styling strategy is enforced — match whatever the file you're editing already uses). UI primitives (e.g. `Button`, `Carousel`) are pulled from the author's own published package `@mturzynskanj/ui-react-lib` rather than built locally.

**Routing (`src/App.tsx`):** a single `createBrowserRouter` tree, all routes nested under `RootLayout` (`src/layouts/RootLayout.tsx`), which wraps every page with `Navigation` + `Footer`. `/profile` is gated by `PrivateRoute` (`src/components/PrivateRoute.tsx`), which reads auth state from the `useAuthStatus` hook and redirects to `/signIn` when logged out.

Note: `/aboutMe` and `/portfolio` routes are currently commented out in `App.tsx`, but `Navigation.tsx` still links to both — following those nav links 404s until the routes are restored.

**Firebase (`src/firebase/`):** `firebaseConfiguration.ts` initializes the app and exports the Firestore `db` instance; `firebaseAuth.ts` is a thin wrapper over Firebase Auth. The portfolio's project data lives in a Firestore `projects` collection:

- `components/ProjectList.tsx` queries `projects` ordered by `id` and renders one `ProjectItem` per doc (accordion-style, single `activeProject` open at a time, lifted up via `setActiveProject`).
- `pages/AddNewProject.tsx` is the write path — uploads images to Firebase Storage under `images/`, then writes the resulting doc to `projects` via `addDoc`. This is an unguarded page (no `PrivateRoute`), unlike `/profile`.

**Component layers:**

- `pages/` — route-level components (one per route in `App.tsx`)
- `components/` — composed, route-adjacent pieces (`ProjectList`/`ProjectItem`, `Navigation`, `Footer`, `PrivateRoute`, `AnimationNode`)
- `sharedComponents/` — generic form building blocks (`customInput`, `customTextArea`, `fileUpload`) consumed by `AddNewProject`
- `customHooks/` — `useAuthStatus` (Firebase auth state), `useFetch` (generic axios GET), `useImage`

**Styling:** all SCSS partials are funneled through `src/styles/index.scss` (imported once, in `main.tsx`); import order there matters (`reset` → `variables` → `mixins` → `main` → `portfolioAccordion` → `carousel` → `common` → `form` → `topography` → `animationNode`). Shared design tokens (`$bkg-base`, `$accent-color`, `$highlight-txt`, etc.) live in `src/styles/variables.scss` — reuse these instead of hardcoding colors.

**Types:** shared interfaces live in `src/types.ts` (see the known syntax error above before adding to this file).
