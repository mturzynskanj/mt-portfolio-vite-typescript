# Spec for Edit Existing Project List

branch: claude/feature/edit-existing-project-list

## Summary

- After a user successfully logs in and lands on their profile, they are presented with two actions: "Add New Project" and "Edit Existing Projects".
- Today, the "Edit Existing Projects" action links to a page that does not exist yet, so it currently leads nowhere. This feature closes that gap.
- Selecting "Edit Existing Projects" should take the user to a view that lists their existing projects so they can choose one to edit.
- Selecting a project from that list should present the user with a form, pre-filled with that project's current data, so they can update and save it.

## Functional Requirements

- The profile page continues to present two clearly distinct actions: "Add New Project" and "Edit Existing Projects".
- Selecting "Edit Existing Projects" navigates the user to a dedicated view.
- That view fetches and displays the full list of existing projects, not a partial or paginated subset.
- Each project in the list is displayed in a way that lets the user identify which project is which (e.g. by name/title and any other distinguishing summary info already stored for a project).
- Each listed project is selectable/clickable, representing the user's intent to edit that specific project.
- Selecting a project from the list opens an edit form for that specific project.
- The edit form contains one field per property stored on that project's document in the `projects` Firestore collection, pre-filled with that project's current saved values. Based on the existing document shape, this includes at minimum:
  - `name` — project/company name
  - `url` — company logo reference
  - `image` — project image
  - `information` — the user's role/description text
  - `visible` — whether the project is shown publicly
  - `client` — a list of one or more clients, each with their own `name` and `url`
- Saving the form updates the existing project's document in Firestore (in place) rather than creating a new document.
- The "Edit Existing Projects" view and the edit form are both reachable only by an authenticated user, consistent with the rest of the profile area.
- If there are no existing projects, the user is shown a clear empty-state message rather than a blank or broken-looking list.
- If the list of projects fails to load, the user is shown a clear error state rather than a silent failure or blank screen.
- If saving the edited project fails, the user is shown a clear error and their in-progress edits are not silently lost.

## Figma Design Reference

- No Figma reference provided. Visual styling should follow existing design tokens/patterns already used elsewhere in the app for lists and forms (see the existing "Add New Project" form for a precedent on field layout).
- Reference screenshot of the underlying Firestore document shape for a project (`_screenshots/portfolio_project.png`) shows the fields the edit form needs to cover, including the `client` array.

## Posible Edge Cases

- User has zero projects — list view must show an empty state, not an error or blank page.
- User has a very large number of projects — list should remain usable (e.g. scrollable) rather than breaking the layout.
- Project data fails to load (network/backend error) — user sees a clear error state.
- User navigates directly to the edit-list URL without being logged in — should be redirected/blocked like other protected profile actions.
- A project is missing expected display fields (e.g. no title) — list should still render that project without crashing, using a sensible fallback.
- User clicks a project, then navigates back — returning to the list should still show the correct, up-to-date set of projects.
- A project document is missing the `client` array entirely, or has an empty `client` array — the form should still open and let the user add client entries rather than erroring.
- A project document has multiple entries in `client` — the form should display and allow editing all of them, not just the first.
- User opens the edit form, changes nothing, and saves — should not corrupt or unexpectedly alter the stored document.
- User opens the edit form, navigates away without saving — unsaved changes should not be persisted.
- Two sessions/tabs edit the same project at the same time — last save wins is acceptable, but should not crash either session.

## Acceptance Criteria

- Given a logged-in user on the profile page, when they select "Edit Existing Projects", then they are shown a list of all their existing projects.
- Given the project list is loading, when data has not yet returned, then the user sees a loading indicator rather than an empty or broken view.
- Given the project list has loaded successfully and is empty, when the user views the page, then they see a message indicating there are no projects yet.
- Given the project list fails to load, when the user views the page, then they see an error message.
- Given the list of projects is displayed, when the user selects a specific project, then they are shown an edit form pre-filled with that project's current `name`, `url`, `image`, `information`, `visible`, and `client` values.
- Given the edit form is open, when the user changes one or more fields and saves, then the corresponding project document in Firestore is updated with the new values.
- Given the edit form is open, when the user saves without changing anything, then the project's stored data is unchanged.
- Given the edit form save fails, when the user attempts to save, then they see an error message and their entered changes remain visible in the form.
- Given a user who is not logged in, when they attempt to reach the "Edit Existing Projects" view or an edit form directly, then they are redirected away (consistent with other protected profile routes).

## Open Questions

- What identifying information should be shown per project in the list (title only, title + description/thumbnail, etc.)? title only
- Should the edit form live at its own dedicated route (e.g. `/editExistingProject/:id`), or render inline within the list view? yes
- The project document's `client` field (an array of `{ name, url }` entries) is not currently produced by the "Add New Project" form or modeled in the app's `IProjectData` type — should this feature also update that type and the add-project form for consistency, or only surface `client` within the edit form? yes
- Should uploading a new image in the edit form replace the existing stored image, or should the user be able to keep the current image unchanged if they don't select a new file? Should be able to keep the current image unchanged
- Should the list support sorting, filtering, or search if the number of projects grows large? yes
- Should a user be able to delete a project from this list view or from the edit form, or is this strictly a navigation/selection + edit step? yes

## Testing Guidelines

Create a test files in ./tests folder

- Verify the "Edit Existing Projects" action on the profile page navigates to the project list view.
- Verify the list view renders one entry per existing project when data loads successfully.
- Verify the empty state renders when there are zero projects.
- Verify the error state renders when the project fetch fails.
- Verify selecting a project from the list opens the edit form pre-filled with that project's current data.
- Verify the edit form includes fields for `name`, `url`, `image`, `information`, `visible`, and `client`.
- Verify saving the edit form updates the correct project's document in Firestore rather than creating a new one.
- Verify a failed save shows an error and preserves the user's entered form values.
- Verify an unauthenticated user cannot reach the project list view or an edit form directly.
