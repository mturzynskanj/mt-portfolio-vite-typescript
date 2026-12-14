# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # start Vite dev server (http://localhost:5173)
npm run build     # tsc type-check, then vite build
npm run lint      # eslint . --ext ts,tsx --max-warnings 0 (skips functions/)
npm run preview   # preview the production build
npm test          # vitest (watch mode)
npx vitest run                              # full suite once (CI mode)
npx vitest run src/pages/EditProject.test.tsx   # a single test file
npx vitest run -t "<test name>"             # tests matching a name
npx tsc --noEmit                            # type-check without building
```

The Cloud Functions workspace in `functions/` is a separate npm project with its own `tsconfig.json`, `.eslintrc.cjs` and Vitest config. Root scripts delegate to it:

```bash
npm run check:content     # validate front matter + print the chunk layout, NO API key needed
npm run index:content     # (re)build the retrieval index — needs VOYAGE_API_KEY
npm run verify:index      # fail if the committed index is stale
npm run functions:test    # 169 Node-side tests, no network calls
npm run functions:lint
npm --prefix functions run build            # tsc + copy corpus.json into lib/
npm --prefix functions run test -- src/core/chunk.test.ts   # a single Node-side file
npm --prefix functions run serve            # build + functions/firestore emulators
```

Package installs use npm (`package-lock.json` is authoritative; `functions/` has its own). A stale `yarn.lock`/`yarn-error.log` also sit in the repo — ignore them.

**Known failing test:** `src/App.test.tsx` fails at import time with `styled.button is not a function`, thrown from `@mturzynskanj/ui-react-lib`'s Carousel. It is a pre-existing environment problem, unrelated to app code — don't try to fix it as part of unrelated work, and don't let it mask a real regression. Everything else passes (105 browser tests, 169 in `functions/`), and `build`/`lint`/`tsc` are all clean.

## Architecture

**Stack:** React 18 + TypeScript on Vite, React Router v6, Firebase (Auth + Firestore + Storage + one Cloud Function) as the entire backend, MUI + SCSS + styled-components/Emotion for styling. No single styling strategy is enforced — match whatever the file you're editing already uses. UI primitives (`Button`, `Carousel`) come from the author's own published package `@mturzynskanj/ui-react-lib`, not from local code.

There are two separate TypeScript worlds, and the boundary is load-bearing:

|            | browser                                                     | Node                                           |
| ---------- | ----------------------------------------------------------- | ---------------------------------------------- |
| source     | `src/`                                                      | `functions/src/`                               |
| tsconfig   | root (`include: ["src"]`)                                   | `functions/tsconfig.json`                      |
| eslint     | root, `env: browser` — `ignorePatterns` excludes `functions` | `functions/.eslintrc.cjs`, `env: node`         |
| vitest     | jsdom, `exclude` adds `functions/**`                        | `functions/vitest.config.ts`, node environment |

Node code cannot live under `src/` without breaking all three, and nothing is shared across the boundary — duplicated constants (e.g. `MAX_QUESTION_CHARS`) are duplicated deliberately, with the server as the enforcer.

**Routing (`src/App.tsx`):** one `createBrowserRouter` tree, every route nested under `RootLayout` (`src/layouts/RootLayout.tsx`), which wraps each page with `Navigation` + `Footer` and mounts `AskPanel` once. Auth gating uses `PrivateRoute` (`src/components/PrivateRoute.tsx`) as a layout route — it reads `useAuthStatus` and redirects to `/signIn` when logged out.

Gating is inconsistent by design-drift, not intent: `/profile` and both `/editExistingProject` routes sit behind `PrivateRoute`, but `/addNewProject` — the other write path — does not.

### Firestore data model

`src/firebase/firebaseConfiguration.ts` initializes the app and exports `db` (and `app`); `firebaseAuth.ts` is a thin Auth wrapper; `storage.ts` holds `uploadProjectImage`, the shared image-upload helper used by both write paths.

Portfolio content lives in a Firestore `projects` collection. A document looks like:

```
{ id, name, url, image, information, visible: boolean, client: { name, url }[] }
```

`client` is an array — projects routinely have more than one entry, and older documents may lack the field entirely. Treat a missing `client` as `[]` rather than assuming it exists.

The document's `id` **field** is an ordering sequence, not an identity: it is what the portfolio accordion keys on, and it can be renumbered. The Firestore **document** id is the stable one, and it is what citation anchors (`/portfolio#project-<docId>`) target. `ProjectList.tsx` passes both down (`{...data}` plus `docId={id}`) and translates between them.

Read/write paths:

- `components/ProjectList.tsx` — public accordion list, queries `projects` ordered by `id`; also resolves a `#project-<docId>` hash into an opened accordion row.
- `customHooks/useProjects.ts` — fetch-all with a real `error` state and a `refetch`. Prefer this over hand-rolling another `getDocs` loop; `ProjectList.tsx` and `Profile.tsx` each predate it and swallow errors to `console.log`.
- `customHooks/useProject.ts` — fetch-by-id.
- `pages/AddNewProject.tsx` — create (`addDoc`).
- `pages/EditProject.tsx` — update (`updateDoc`) and delete (`deleteDoc`, plus best-effort `deleteObject` for the stored image).

The `askUsage` collection is the ask endpoint's rate-limit counters. It is written only by the Cloud Function through the Admin SDK (which bypasses rules), and `firestore.rules` denies it to every client.

**Security-rules gap — read before touching the edit/delete flow.** `firestore.rules` gates `update` and `delete` on `projects` with `resource.data.userRef == request.auth.uid`, but **nothing in the app ever writes a `userRef` field** (the only mention is commented out in `AddNewProject.tsx:43`). Every existing project document therefore fails that check, so update and delete are rejected by the backend even for a signed-in owner. Fixing this means either writing `userRef` on create and backfilling existing docs, or relaxing the rule to `request.auth != null` to match how `create` already works. Unit tests mock Firestore and will not catch it.

### "Ask about my work" — the RAG assistant

A chat panel, grounded in Markdown the author wrote, that cites the page section each answer came from. Read `functions/README.md` for the Node side and `_content/README.txt` for the content format before changing either; both carry detail this file deliberately doesn't repeat (setup prerequisites, the full anchor list, the calibration procedure).

The shape of the whole feature:

```
_content/**/*.md ──(npm run index:content)──> functions/src/index/corpus.json  (committed)
                                                        │ bundled into the function
AskPanel ──> useAskStream ──fetch + SSE──> functions/src/ask.ts ──> core/* ──> Anthropic
```

**Content is the only knowledge source.** The assistant reads nothing else — not the `projects` collection, not the page components. Publishing something it can answer about is an explicit, reviewable act: add a `.md` file under `_content/`, run `npm run index:content`, and commit the Markdown **and** `corpus.json` together. Only changed sections are re-embedded. `npm run build` deliberately does not index (a contributor with no Voyage key must still be able to build the site); freshness is enforced by the `verify:index` predeploy hook in `firebase.json`.

**`functions/src/core/` is pure, and is where the rules live.** No Firebase and no provider imports, every module unit-tested: `chunk` (heading-aware splitting), `corpus` (index construction + content validation), `similarity` (cosine, top-K, budget, floor), `prompt` (system instruction + context assembly), `request` (validation, index load, retrieval decision), `limits` (rate-limit policy with storage injected), `embeddings` (the only module that knows the embeddings provider), `schema`, `config`. `ask.ts` is thin glue — CORS, App Check, counters, SSE framing, the streaming generation call. Put new behaviour in `core/` and test it there.

**`core/config.ts` holds every tunable.** Change retrieval behaviour there, not inline. `RELEVANCE_FLOOR` is **0.35, an uncalibrated starting guess** — it is the single knob between fabrication and over-refusal, and `functions/README.md` describes how to tune it. Embeddings are Voyage (`voyage-3-large`, 1024-d) because Anthropic ships no embeddings endpoint; generation is Claude. Both model and dimension are written into the index header and asserted at function cold start, so a mismatch is detectable rather than silently producing nonsense rankings.

**Two safety properties are asserted by tests — don't break them.** `SYSTEM_INSTRUCTION` is assembled only from trusted pieces and the visitor's question never reaches it (`core/prompt.test.ts`), which is what makes instruction injection structurally impossible rather than merely discouraged. And no error path carries a key, stack trace, or prompt text (`ask.test.ts`).

**The error contract the panel depends on:** failures detected _before_ the stream opens return a JSON `{ code, message }` body with a real HTTP status; failures _after_ it opens arrive as an SSE `error` frame. `openStream` is the line where the status is fixed at 200 — `ask.ts` marks it, and a new failure mode has to go on the correct side of it. Codes are the `AskErrorCode` union in `core/schema.ts`.

**Why SSE from `onRequest` rather than a streaming callable** (verified, not assumed): `httpsCallable().stream()` does not exist in the pinned `firebase@10.4.0` web SDK, and Firebase Hosting buffers responses in a way that breaks SSE through a rewrite. So the browser calls the function's own URL directly, against the explicit `ALLOWED_ORIGINS` allowlist in `core/config.ts` — a new deploy origin has to be added there.

Browser side:

- `customHooks/useAskStream.ts` — one conversation: native `fetch` + `ReadableStream` (axios cannot stream a response body in the browser, and `useFetch.tsx` is GET-only and broken), abort on unmount/close, retry without retyping, and both wire dialects handled.
- `components/AskPanel/` — `AskPanel.tsx` (launcher + slide-up panel, focus management, Escape to close) and `Transcript.tsx` (turns + citation `<Link>`s).
- `firebase/appCheck.ts` — lazy App Check init over reCAPTCHA Enterprise. Failure is soft by design: a missing site key degrades the panel and never breaks the rest of the site. The server rejects a token-less request, so a soft failure surfaces as a panel error, not an unprotected endpoint.
- Env vars (`.env`, documented in `.env.example`, typed in `src/vite-env.d.ts`): `VITE_ASK_ENDPOINT`, `VITE_RECAPTCHA_SITE_KEY`, `VITE_APPCHECK_DEBUG_TOKEN`. All three are public by design; the real secrets live in Secret Manager and are read only by the function.

**Citations must land somewhere real.** A `citationPath` in front matter is an in-app route plus an optional hash, and the hash has to match an `id` attribute that actually exists in a page component. Several `id`s on `Resume.tsx`, `AboutMe.tsx` and `AboutThisSite.tsx` exist _only_ as citation targets — don't remove them while tidying markup. If you add a `citationPath` pointing at a new anchor, add the anchor in the same change and list it in `_content/README.txt`.

### Component layers

- `pages/` — route-level components, one per route in `App.tsx`
- `components/` — composed, route-adjacent pieces
- `sharedComponents/` — generic form building blocks (`customInput`, `customTextArea`, `fileUpload`, `clientFieldGroup`)
- `customHooks/` — `useAuthStatus` (Firebase auth state), `useProjects`/`useProject`, `useAskStream`, `useFetch` (generic axios GET)

`customInput` and `customTextArea` own their value internally and report upward via `handleChange(value, name)`; they are seeded for edit flows through an optional `defaultValue`. `clientFieldGroup` is the exception — it is fully controlled (`clients` + `onChange`) because rows get added and removed, and it keeps stable uuid keys internally so removing a middle row doesn't remount the rows after it.

**`AddNewProject` form state is a `useRef`, deliberately.** It holds the in-progress form in `formDataRef` rather than `useState` or a bare object. The child inputs keep their own state and only call `handleChange`, so a plain object recreated each render would silently drop every typed value the moment anything triggered a re-render (adding a client row does). If you convert this page to `useState`, convert the inputs to controlled components in the same change.

**Known bug:** `AddNewProject`'s image upload is broken independently of the above — `fileUpload` hands back a single `File`, but `onSubmit` does `[...formData.images]`, which throws on a non-iterable. The edit page's image path works; this one does not.

### Styling

All SCSS partials funnel through `src/styles/index.scss`, imported once in `main.tsx`. Import order there is load-bearing: `reset` → `variables` → `mixins` → `main` → `portfolioAccordion` → `carousel` → `common` → `form` → `editProject` → `topography` → `animationNode` → `askPanel` (last, because the ask panel is an overlay layer that should win over page chrome). Design tokens (`$bkg-base`, `$accent-color`, `$highlight-txt`, …) live in `variables.scss` — reuse them instead of hardcoding colors. Reusable layout classes (`.flexContainer`, `.outlineBtn`, `.helperTxt`) are in `common.scss`.

### Types

Shared browser interfaces live in `src/types.ts`. `IProjectData` carries an index signature (`string | boolean | IClient[]`) alongside its named fields — widen it when adding a field of a new shape, or `tsc` raises TS2411. `IInputField` is the shared prop type for every `sharedComponents/` form field, so optional props added there apply to all of them. `ICitation`/`IChatMessage`/`IAskTurn` mirror the wire shapes in `functions/src/core/schema.ts`; change both sides together.

## Testing

Tests are colocated as `*.test.ts`/`*.test.tsx` next to the code they cover, on both sides of the boundary. There is no `tests/` directory; ignore any spec template that asks for one. Vitest runs with `globals: true` in a jsdom environment, set up by `src/test/setup.ts`; the `functions/` suite runs separately in a node environment and makes no network calls.

`src/test/firebaseMocks.ts` holds the shared Firebase mocking helpers — factories for `firebase/firestore`, `firebase/storage` and `firebase/auth`, plus `makeProject`/`querySnapOf`/`docSnapOf` fixtures. Use it rather than hand-rolling mocks. Wire it up through a lazy async import so the reference survives `vi.mock` hoisting:

```ts
vi.mock("firebase/firestore", async () => {
  const { firestoreMock } = await import("../test/firebaseMocks");
  return firestoreMock();
});
vi.mock("../firebase/firebaseConfiguration", () => ({ db: {}, app: {} }));
```

`src/test/uiLibMock.tsx` is the same pattern for `@mturzynskanj/ui-react-lib`, which cannot be imported under Vitest at all (it is the `styled.button` failure above). Any component importing `Button` or `Carousel` — `ProjectItem`, `AboutMe`, and anything rendering them — is unrenderable in a test without it. (The stub's own docstring names `EditProjectListItem`; that file no longer imports the library.)

For locals that a mock factory must close over (toast spies, module stubs), declare them with `vi.hoisted` — a plain `const` referenced inside a factory hits a TDZ error.

Render pages directly under `MemoryRouter` with explicit `Routes`. Never render `<App />` or `<RootLayout />` in a new test: both pull in the Carousel that breaks `App.test.tsx`, and `RootLayout` now also mounts `AskPanel`.

## Repo workflow

- `.claude/commands/` defines three project slash commands: `/spec` (turn an idea into a branch + a spec under `_specs/`), `/component` (TDD-first component creation), and `/commit-message` (draft a commit message from the staged diff; it proposes and waits rather than committing).
- Feature specs live in `_specs/`, implementation plans in `_plans/` (set as `plansDirectory`), reference screenshots in `_screenshots/`.
- A `PostToolUse` hook in `.claude/settings.local.json` runs `prettier --write` on every `.ts`/`.tsx` file after an Edit or Write. Expect edited files to come back reformatted — don't fight it or hand-format to match.
- Deploys go to Firebase Hosting (target `portfolio-2026`) serving `dist/`, with a catch-all rewrite to `index.html`. Functions deploy from `functions/` on Node 22, with `verify:index` → `lint` → `build` as predeploy hooks; the function needs the Blaze plan and three Secret Manager secrets (`ANTHROPIC_API_KEY`, `VOYAGE_API_KEY`, `RATE_LIMIT_SALT`) — see `functions/README.md`.

## Dead and duplicate files

Several files are stale but still present; don't treat them as live code or copy their patterns: `src/pages/AboutThis.Site.tsx` (the live one is `AboutThisSite.tsx`), `src/customHooks/useImage_to_delete.tsx`, `src/components/test.jsx`, `tool-use.json` (output of a since-removed hook), and `CLAUDE.without_RAG.md` (a snapshot of this file from before the ask assistant landed).
