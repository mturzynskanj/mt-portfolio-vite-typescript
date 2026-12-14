import type { ReactNode } from "react";

/**
 * Stand-in for `@mturzynskanj/ui-react-lib`.
 *
 * The real package cannot be imported under Vitest at all: its barrel pulls in
 * `Carousel/partials.tsx`, which throws `styled.button is not a function` at
 * import time. That is the same pre-existing environment problem that breaks
 * `src/App.test.tsx`, and it means any component importing `Button` from the
 * library — `ProjectItem`, `EditProjectListItem` — is unrenderable in a test
 * without this.
 *
 * Use it from a `vi.mock` factory via a lazy async import, so the reference
 * survives hoisting:
 *
 *   vi.mock("@mturzynskanj/ui-react-lib", async () => {
 *     const { uiLibMock } = await import("../test/uiLibMock");
 *     return uiLibMock();
 *   });
 *
 * The `Button` here reproduces the one behaviour that matters for assertions:
 * it renders a real `<button>` with its children as the accessible name. Note
 * the real component does not forward the native event to `onClick`, which is
 * documented at `ProjectItem.tsx:27-29`; this stub matches that by passing no
 * argument.
 */

interface MockButtonProps {
  children?: ReactNode;
  onClick?: () => void;
}

export const uiLibMock = () => ({
  Button: ({ children, onClick }: MockButtonProps) => (
    <button type="button" onClick={() => onClick?.()}>
      {children}
    </button>
  ),
  Carousel: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
});
