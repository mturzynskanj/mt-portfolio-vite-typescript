import {
  render,
  screen,
  waitForElementToBeRemoved,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProjectList from "./ProjectList";
import type { IProject } from "../types";

vi.mock("firebase/firestore", async () => {
  const { firestoreMock } = await import("../test/firebaseMocks");
  return firestoreMock();
});
vi.mock("../firebase/firebaseConfiguration", () => ({ db: {}, app: {} }));

// ProjectItem imports `Button` from the shared library, whose barrel throws at
// import time under Vitest (the pre-existing Carousel problem). Without this
// the suite fails to collect.
vi.mock("@mturzynskanj/ui-react-lib", async () => {
  const { uiLibMock } = await import("../test/uiLibMock");
  return uiLibMock();
});

/**
 * Covers the citation-link behaviour added for the ask panel: each project
 * carries an anchor keyed on its Firestore *document* id, and arriving at that
 * anchor opens the project rather than merely scrolling to it.
 */

/**
 * Document id and the document's own `id` field are deliberately different
 * here — conflating them is exactly the bug this anchoring has to avoid.
 */
const project = (docId: string, orderingId: string, name: string): IProject => ({
  id: docId,
  data: {
    id: orderingId,
    name,
    url: `https://${name.toLowerCase()}.example.com`,
    image: "https://example.com/image.png",
    information: `What Maria did at ${name}`,
    visible: true,
    client: [],
  },
});

const projects = [
  project("doc-abc123", "1", "Alpha"),
  project("doc-def456", "2", "Beta"),
];

const renderAt = async (entry: string) => {
  const result = render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/portfolio" element={<ProjectList />} />
      </Routes>
    </MemoryRouter>,
  );
  await waitForElementToBeRemoved(() => screen.queryByRole("progressbar"));
  return result;
};

beforeEach(async () => {
  const { mockGetDocs, querySnapOf, resetFirebaseMocks } = await import(
    "../test/firebaseMocks"
  );
  resetFirebaseMocks();
  mockGetDocs.mockResolvedValue(querySnapOf(projects));
});

describe("ProjectList — citation anchors", () => {
  it("gives every project an anchor keyed on its document id", async () => {
    const { container } = await renderAt("/portfolio");

    expect(container.querySelector("#project-doc-abc123")).not.toBeNull();
    expect(container.querySelector("#project-doc-def456")).not.toBeNull();
  });

  it("does not key the anchor on the document's ordering field", async () => {
    const { container } = await renderAt("/portfolio");

    // `data.id` is "1"/"2"; an anchor built from it would be fragile.
    expect(container.querySelector("#project-1")).toBeNull();
    expect(container.querySelector("#project-2")).toBeNull();
  });
});

/**
 * Note on how "expanded" is observable: `HiddenContent` always renders its
 * children and only toggles a `show` class, so the details text is in the DOM
 * either way and presence assertions prove nothing. The two real signals are
 * that class and the Show/Hide Details button label.
 */
const detailsShown = (container: HTMLElement, docId: string) =>
  container.querySelector(`#project-${docId} .show`) !== null;

const toggleLabel = (container: HTMLElement, docId: string) => {
  const scope = container.querySelector(`#project-${docId}`);
  if (!scope) throw new Error(`no anchor for ${docId}`);
  return within(scope as HTMLElement)
    .getByRole("button")
    .textContent?.trim();
};

describe("ProjectList — arriving from a citation link", () => {
  it("expands the cited project's details", async () => {
    const { container } = await renderAt("/portfolio#project-doc-def456");

    expect(detailsShown(container, "doc-def456")).toBe(true);
    expect(toggleLabel(container, "doc-def456")).toBe("Hide Details");
  });

  it("leaves other projects collapsed", async () => {
    const { container } = await renderAt("/portfolio#project-doc-def456");

    expect(detailsShown(container, "doc-abc123")).toBe(false);
    expect(toggleLabel(container, "doc-abc123")).toBe("Show Details");
  });

  it("marks the cited project as the active accordion entry", async () => {
    const { container } = await renderAt("/portfolio#project-doc-def456");

    // The accordion keys its open class on the document's `id` field, so the
    // cited document id has to be translated to it.
    const cited = container.querySelector("#project-doc-def456 > ul");
    expect(cited?.className).toContain("in");
    const other = container.querySelector("#project-doc-abc123 > ul");
    expect(other?.className).not.toContain("in");
  });
});

describe("ProjectList — without a citation hash", () => {
  it("renders every project collapsed, as before", async () => {
    const { container } = await renderAt("/portfolio");

    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(detailsShown(container, "doc-abc123")).toBe(false);
    expect(detailsShown(container, "doc-def456")).toBe(false);
    expect(container.querySelector("ul.in")).toBeNull();
  });

  it("ignores an unrelated hash", async () => {
    const { container } = await renderAt("/portfolio#some-other-anchor");

    expect(detailsShown(container, "doc-abc123")).toBe(false);
    expect(detailsShown(container, "doc-def456")).toBe(false);
    expect(container.querySelector("ul.in")).toBeNull();
  });

  it("ignores a hash naming a project that does not exist", async () => {
    const { container } = await renderAt("/portfolio#project-doc-missing");

    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(detailsShown(container, "doc-abc123")).toBe(false);
    expect(container.querySelector("ul.in")).toBeNull();
  });
});
