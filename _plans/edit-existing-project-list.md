# Plan: Edit Existing Project List

Spec: `_specs/edit-existing-project-list.md`

## Context

`src/pages/Profile.tsx` already links to `/editExistingProject`, but no route or page exists for it, so the link 404s today. This feature closes that gap: a protected list of the user's existing projects (title only, searchable/sortable/filterable), where selecting a project opens a protected, pre-filled edit form at `/editExistingProject/:id` that can update or delete that project in Firestore.

The spec's resolved open questions also pull in two adjacent pieces of scope: the Firestore `projects` documents actually contain a `client` array field (`{ name, url }[]`, see `_screenshots/portfolio_project.png`) that isn't modeled in `IProjectData` or produced by the existing "Add New Project" form — both need to be updated for create/edit parity.

Research note: CLAUDE.md claims `src/types.ts:45` and `src/utilities.test.ts:2` currently break `tsc`/vitest. Verified directly — both are stale; the only real pre-existing breakage is `src/App.test.tsx` failing at render (`styled.button is not a function` from `@mturzynskanj/ui-react-lib`'s `Carousel`). This plan's new tests render pages directly under `MemoryRouter` (never `<App/>`/`<RootLayout/>`), so they're unaffected and should run green.

## New files

| File | Purpose |
|---|---|
| `src/pages/EditExistingProjects.tsx` | List page at `/editExistingProject`. Title-only rows, search box, name sort (A–Z/Z–A), visible/hidden filter, loading/empty/error states. |
| `src/pages/EditProject.tsx` | Edit form page at `/editExistingProject/:id`. Fetch-by-id, pre-filled form, save (stays on form with success toast), delete with confirmation. |
| `src/customHooks/useProjects.ts` | Fetch-all hook: `{projects, loading, error, refetch}`. Same `useState`/`useEffect` shape as `useAuthStatus.ts` (the only existing custom hook). Mirrors the `getDocs(query(collection(db,"projects"), orderBy("id","asc")))` call already used in `ProjectList.tsx`/`Profile.tsx`, but actually surfaces an `error` state (neither existing copy does). `refetch` is called after a successful delete. |
| `src/customHooks/useProject.ts` | Fetch-by-id hook: `{project, loading, error}`, via `getDoc(doc(db,"projects",id))` — first single-doc read in the repo. |
| `src/sharedComponents/clientFieldGroup.tsx` | Repeatable, fully-controlled `{name, url}` row group (Add/Remove), used by both `AddNewProject.tsx` and `EditProject.tsx`. Plain controlled MUI `TextField`s per row (not `CustomInput`, which manages its own internal state — a bad fit for rows that get added/removed). Seed a stable `uuidv4()` key per row internally (same `uuid` dependency `AddNewProject.tsx` already uses) to avoid index-key remount bugs on remove; strip the key before calling `onChange(clients: IClient[])`. Empty/missing input renders zero rows + "Add Client" button, no forced minimum. |
| `src/components/EditProjectListItem.tsx` | Dedicated title-only row for the edit-picker list. Deliberately separate from `src/components/ProjectItem.tsx` (the public portfolio accordion item) — don't repurpose that component, it's a different UI with different props/behavior (accordion expand, no `client`, no edit-intent). |
| `src/firebase/storage.ts` | `uploadProjectImage(file: File, uid: string): Promise<string>` — extracted from the `storeImage` closure inline in `AddNewProject.tsx` (same `uploadBytesResumable`→`getDownloadURL` logic), reused by both the add and edit flows instead of duplicating ~25 lines into `EditProject.tsx`. |
| `src/styles/editProject.scss` | Search/sort/filter bar layout, client-row group spacing, delete-confirmation dialog tweaks. Reuse existing classes from `common.scss` (`.flexContainer`, `.outlineBtn`) and `form.scss` first; only add what's missing. |
| `src/test/firebaseMocks.ts` | Shared `vi.mock` helpers for `firebase/firestore`, `firebase/auth`, `firebase/storage`, so the ~8 new test files below don't each hand-roll the same mock boilerplate. |

## Modified files

| File | Change |
|---|---|
| `src/types.ts` | Add `export interface IClient { name: string; url: string; }`. Add `client: IClient[]` to `IProjectData`, and widen its index signature to `[key: string]: string \| boolean \| IClient[];` (currently `string \| boolean` — adding `client` without widening is a real TS2411 conflict; verified safe since `ProjectList.tsx`/`Profile.tsx` only ever access `IProjectData` via `doc.data() as IProjectData`, never dynamic bracket access). Add `defaultValue?: string` to `IInputField`. |
| `src/App.tsx` | Add, after the existing `/profile` block (line 34-36): a nested `PrivateRoute`-gated pair of routes for `/editExistingProject` (list) and `/editExistingProject/:id` (edit form) — one `PrivateRoute` wrapper covering both, mirroring the `/profile` gating pattern. This is the repo's first dynamic `:id` route / `useParams` usage. |
| `src/pages/AddNewProject.tsx` | Add `client: IClient[]` to `INewProjectFormData` (starts `[]`), render `<ClientFieldGroup clients={formData.client} onChange={...} />`, include it in the existing generic `formDataCopy` spread (no further change needed there). Swap the inline `storeImage` closure for the new `uploadProjectImage` helper. `visible` stays as-is (silently defaulted `true`, not exposed as a form control) — the spec's parity requirement was scoped to `client` only. |
| `src/sharedComponents/customInput.tsx` | Add optional `defaultValue?: string`, seed `useState(defaultValue ?? "")`. Backward compatible — `AddNewProject.tsx` never passes it. |
| `src/sharedComponents/customTextArea.tsx` | Add optional `defaultValue?: string`, pass through to the underlying MUI `TextField`'s native `defaultValue` (already uncontrolled, no new state needed). |
| `src/sharedComponents/fileUpload.tsx` | Add optional `existingImageUrl?: string`: when present, render a small preview `<img>` + helper text ("Current image shown. Choose a new file to replace it, or leave it to keep the current image."). No other behavior change. The keep-vs-replace decision itself is resolved in `EditProject.tsx`'s submit handler (if no new `File` was picked, fall back to `project.data.image` unchanged), not inside this component. |
| `src/styles/index.scss` | Add `@import "editProject";` after `@import "form";`. |

`src/pages/Profile.tsx` needs **no change** — its link to `/editExistingProject` (line 54) already points at the right path; the 404 was purely a missing-route problem.

## Data layer details

- **Update** (first `updateDoc` in the repo): `await updateDoc(doc(db, "projects", id), payload)` where `payload = { name, url, information, visible, client, image: finalImageUrl }`.
- **Delete** (first `deleteDoc`/`deleteObject` in the repo): `await deleteDoc(doc(db, "projects", id))`, then best-effort `deleteObject(ref(storage, project.data.image))` wrapped in try/catch (image cleanup failure must not block or fail the visible delete). `ref(storage, url)` accepts the stored `https://` download URL directly, no storage-path change needed.
- Delete lives **only** in `EditProject.tsx`, behind an MUI `Dialog` confirmation ("Are you sure you want to delete this project? This cannot be undone." / Cancel / Delete) — not `window.confirm` (consistent with existing MUI usage, easier to test). On confirm: delete, toast, `navigate("/editExistingProject")`.
- On save success: toast + stay on the form (per your answer) — no navigation.
- List sort/filter/search: a single `useMemo` over `projects` plus `searchTerm`/`sortOrder`/`visibilityFilter` state, using plain `Array.prototype.filter`/`.sort` (no new dependency). Search matches `data.name` case-insensitively with "Untitled Project" as a display fallback for a missing title (spec edge case). No virtualization — a plain scrollable list is enough per the spec's own wording.

## Testing

Per CLAUDE.md the real convention is colocated `*.test.tsx`/`*.test.ts` (no `tests/` folder exists anywhere in the repo despite the spec template's literal wording) — follow the real convention. All new tests mock Firebase via `src/test/firebaseMocks.ts` and render pages directly under `MemoryRouter`, not `<App/>`, so they're unaffected by the pre-existing `App.test.tsx`/Carousel failure.

- `src/components/PrivateRoute.test.tsx` — unauthenticated → redirect, authenticated → renders `<Outlet/>` (covers the auth-gating acceptance criterion for both new routes at once, since both reuse this component unmodified).
- `src/customHooks/useProjects.test.ts` — loading → success/empty/error states, `refetch`.
- `src/customHooks/useProject.test.ts` — loading → found/not-found/error states.
- `src/pages/EditExistingProjects.test.tsx` — renders rows (title only), empty state, error state, search filtering, sort, visible/hidden filter, click-through navigation to `/editExistingProject/:id`.
- `src/pages/EditProject.test.tsx` — pre-filled form from fetched data (including empty/missing `client` and multiple `client` entries); save calls `updateDoc` with correct id/values; no-op save doesn't corrupt data; failed save shows an error and keeps entered values; delete requires confirmation then calls `deleteDoc`; keeping the existing image (no new file picked) preserves the original `image` URL in the update payload.
- `src/sharedComponents/clientFieldGroup.test.tsx` — renders initial rows, Add appends, Remove removes the correct row (not just the last) and preserves others, emits `onChange`.
- `src/sharedComponents/customInput.test.tsx`, `fileUpload.test.tsx` — regression (no `defaultValue`/`existingImageUrl` behaves exactly as before) + new-prop behavior.
- `src/pages/AddNewProject.test.tsx` — now includes `ClientFieldGroup`; submit payload includes `client`.

## Verification

1. `npx tsc --noEmit` — confirm the widened `IProjectData` index signature and new `IClient` type don't break existing callers.
2. `npx vitest run` — all new colocated tests green; confirm `App.test.tsx`'s pre-existing failure is unchanged/unrelated (don't attempt to fix it as part of this feature).
3. `npm run lint` — `--max-warnings 0`, watch for unused-var warnings in the new hook/component files.
4. `npm run dev` — manually walk the flow: Profile → "Edit Existing Projects" → list loads (empty/error states by temporarily breaking the query) → search/sort/filter a few projects → click one → form pre-filled correctly (including multi-client projects) → edit a field → save → toast + stay on form → verify Firestore doc updated in the console → delete a test project → confirm dialog → removed from list and Firestore.
5. Confirm unauthenticated access to both `/editExistingProject` and `/editExistingProject/:id` redirects to `/signIn`.
