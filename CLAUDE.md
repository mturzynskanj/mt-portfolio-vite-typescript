# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # start Vite dev server (http://localhost:5173)
npm run build     # tsc type-check, then vite build
npm run lint      # eslint . --ext ts,tsx --max-warnings 0
npm run preview   # preview the production build
npm test          # vitest (watch mode)
npx vitest run                              # full suite once (CI mode)
npx vitest run src/pages/EditProject.test.tsx   # a single test file
npx vitest run -t "<test name>"             # tests matching a name
npx tsc --noEmit                            # type-check without building
```

Package installs use npm (`package-lock.json` is authoritative). A stale `yarn.lock`/`yarn-error.log` also sit in the repo — ignore them.

**Known failing test:** `src/App.test.tsx` fails at import time with `styled.button is not a function`, thrown from `@mturzynskanj/ui-react-lib`'s Carousel. It is a pre-existing environment problem, unrelated to app code — don't try to fix it as part of unrelated work, and don't let it mask a real regression. Everything else passes, and `build`/`lint`/`tsc` are all clean.

## Architecture

**Stack:** React 18 + TypeScript on Vite, React Router v6, Firebase (Auth + Firestore + Storage) as the entire backend, MUI + SCSS + styled-components/Emotion for styling. No single styling strategy is enforced — match whatever the file you're editing already uses. UI primitives (`Button`, `Carousel`) come from the author's own published package `@mturzynskanj/ui-react-lib`, not from local code.

**Routing (`src/App.tsx`):** one `createBrowserRouter` tree, every route nested under `RootLayout` (`src/layouts/RootLayout.tsx`), which wraps each page with `Navigation` + `Footer`. Auth gating uses `PrivateRoute` (`src/components/PrivateRoute.tsx`) as a layout route — it reads `useAuthStatus` and redirects to `/signIn` when logged out.

Gating is inconsistent by design-drift, not intent: `/profile` and both `/editExistingProject` routes sit behind `PrivateRoute`, but `/addNewProject` — the other write path — does not.

### Firestore data model

`src/firebase/firebaseConfiguration.ts` initializes the app and exports `db`; `firebaseAuth.ts` is a thin Auth wrapper; `storage.ts` holds `uploadProjectImage`, the shared image-upload helper used by both write paths.

Portfolio content lives in a Firestore `projects` collection. A document looks like:

```
{ id, name, url, image, information, visible: boolean, client: { name, url }[] }
```

`client` is an array — projects routinely have more than one entry, and older documents may lack the field entirely. Treat a missing `client` as `[]` rather than assuming it exists.

Read/write paths:

- `components/ProjectList.tsx` — public accordion list, queries `projects` ordered by `id`.
- `customHooks/useProjects.ts` — fetch-all with a real `error` state and a `refetch`. Prefer this over hand-rolling another `getDocs` loop; `ProjectList.tsx` and `Profile.tsx` each predate it and swallow errors to `console.log`.
- `customHooks/useProject.ts` — fetch-by-id.
- `pages/AddNewProject.tsx` — create (`addDoc`).
- `pages/EditProject.tsx` — update (`updateDoc`) and delete (`deleteDoc`, plus best-effort `deleteObject` for the stored image).

**Security-rules gap — read before touching the edit/delete flow.** `firestore.rules` gates `update` and `delete` on `projects` with `resource.data.userRef == request.auth.uid`, but **nothing in the app ever writes a `userRef` field** (the only mention is commented out in `AddNewProject.tsx:43`). Every existing project document therefore fails that check, so update and delete are rejected by the backend even for a signed-in owner. Fixing this means either writing `userRef` on create and backfilling existing docs, or relaxing the rule to `request.auth != null` to match how `create` already works. Unit tests mock Firestore and will not catch it.

### Component layers

- `pages/` — route-level components, one per route in `App.tsx`
- `components/` — composed, route-adjacent pieces
- `sharedComponents/` — generic form building blocks (`customInput`, `customTextArea`, `fileUpload`, `clientFieldGroup`)
- `customHooks/` — `useAuthStatus` (Firebase auth state), `useProjects`/`useProject`, `useFetch` (generic axios GET)

`customInput` and `customTextArea` own their value internally and report upward via `handleChange(value, name)`; they are seeded for edit flows through an optional `defaultValue`. `clientFieldGroup` is the exception — it is fully controlled (`clients` + `onChange`) because rows get added and removed, and it keeps stable uuid keys internally so removing a middle row doesn't remount the rows after it.

**`AddNewProject` form state is a `useRef`, deliberately.** It holds the in-progress form in `formDataRef` rather than `useState` or a bare object. The child inputs keep their own state and only call `handleChange`, so a plain object recreated each render would silently drop every typed value the moment anything triggered a re-render (adding a client row does). If you convert this page to `useState`, convert the inputs to controlled components in the same change.

**Known bug:** `AddNewProject`'s image upload is broken independently of the above — `fileUpload` hands back a single `File`, but `onSubmit` does `[...formData.images]`, which throws on a non-iterable. The edit page's image path works; this one does not.

### Styling

All SCSS partials funnel through `src/styles/index.scss`, imported once in `main.tsx`. Import order there is load-bearing: `reset` → `variables` → `mixins` → `main` → `portfolioAccordion` → `carousel` → `common` → `form` → `editProject` → `topography` → `animationNode`. Design tokens (`$bkg-base`, `$accent-color`, `$highlight-txt`, …) live in `variables.scss` — reuse them instead of hardcoding colors. Reusable layout classes (`.flexContainer`, `.outlineBtn`, `.helperTxt`) are in `common.scss`.

### Types

Shared interfaces live in `src/types.ts`. `IProjectData` carries an index signature (`string | boolean | IClient[]`) alongside its named fields — widen it when adding a field of a new shape, or `tsc` raises TS2411. `IInputField` is the shared prop type for every `sharedComponents/` form field, so optional props added there apply to all of them.

## Testing

Tests are colocated as `*.test.ts`/`*.test.tsx` next to the code they cover. There is no `tests/` directory; ignore any spec template that asks for one. Vitest runs with `globals: true` in a jsdom environment, set up by `src/test/setup.ts`.

`src/test/firebaseMocks.ts` holds the shared Firebase mocking helpers — factories for `firebase/firestore`, `firebase/storage` and `firebase/auth`, plus `makeProject`/`querySnapOf`/`docSnapOf` fixtures. Use it rather than hand-rolling mocks. Wire it up through a lazy async import so the reference survives `vi.mock` hoisting:

```ts
vi.mock("firebase/firestore", async () => {
  const { firestoreMock } = await import("../test/firebaseMocks");
  return firestoreMock();
});
vi.mock("../firebase/firebaseConfiguration", () => ({ db: {}, app: {} }));
```

For locals that a mock factory must close over (toast spies, module stubs), declare them with `vi.hoisted` — a plain `const` referenced inside a factory hits a TDZ error.

Render pages directly under `MemoryRouter` with explicit `Routes`. Never render `<App />` or `<RootLayout />` in a new test: both pull in the Carousel that breaks `App.test.tsx`.

## Repo workflow

- `.claude/commands/` defines three project slash commands: `/spec` (turn an idea into a branch + a spec under `_specs/`), `/component` (TDD-first component creation), and `/commit-message` (draft a commit message from the staged diff; it proposes and waits rather than committing).
- Feature specs live in `_specs/`, implementation plans in `_plans/` (set as `plansDirectory`), reference screenshots in `_screenshots/`.
- A `PostToolUse` hook in `.claude/settings.local.json` runs `prettier --write` on every `.ts`/`.tsx` file after an Edit or Write. Expect edited files to come back reformatted — don't fight it or hand-format to match.
- Deploys go to Firebase Hosting (target `portfolio-2026`) serving `dist/`, with a catch-all rewrite to `index.html`.

## Dead and duplicate files

Several files are stale but still present; don't treat them as live code or copy their patterns: `src/pages/AboutThis.Site.tsx` (the live one is `AboutThisSite.tsx`), `src/customHooks/useImage_to_delete.tsx`, `src/components/test.jsx`, and `tool-use.json` (output of a since-removed hook).
