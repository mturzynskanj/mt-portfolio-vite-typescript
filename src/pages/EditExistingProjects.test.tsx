import { render, screen, waitForElementToBeRemoved } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  mockGetDocs,
  makeProject,
  querySnapOf,
  resetFirebaseMocks,
} from "../test/firebaseMocks";
import EditExistingProjects from "./EditExistingProjects";

vi.mock("firebase/firestore", async () => {
  const { firestoreMock } = await import("../test/firebaseMocks");
  return firestoreMock();
});
vi.mock("../firebase/firebaseConfiguration", () => ({ db: {}, app: {} }));

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/editExistingProject"]}>
      <Routes>
        <Route
          path="/editExistingProject"
          element={<EditExistingProjects />}
        />
        <Route path="/editExistingProject/:id" element={<p>Edit form</p>} />
      </Routes>
    </MemoryRouter>,
  );

const settle = () =>
  waitForElementToBeRemoved(() => screen.queryByRole("progressbar"));

describe("EditExistingProjects", () => {
  beforeEach(() => resetFirebaseMocks());

  it("shows a loading indicator before data arrives", () => {
    mockGetDocs.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("renders one row per project, by title", async () => {
    mockGetDocs.mockResolvedValue(
      querySnapOf([
        makeProject("a", { name: "Alpha" }),
        makeProject("b", { name: "Beta" }),
      ]),
    );
    renderPage();
    await settle();

    expect(screen.getByRole("link", { name: "Alpha" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Beta" })).toBeInTheDocument();
  });

  it("falls back to a placeholder title for a project with no name", async () => {
    mockGetDocs.mockResolvedValue(
      querySnapOf([makeProject("a", { name: undefined })]),
    );
    renderPage();
    await settle();

    expect(
      screen.getByRole("link", { name: /untitled project/i }),
    ).toBeInTheDocument();
  });

  it("shows an empty state when there are no projects", async () => {
    mockGetDocs.mockResolvedValue(querySnapOf([]));
    renderPage();
    await settle();

    expect(screen.getByText(/no projects yet/i)).toBeInTheDocument();
  });

  it("shows an error state when the fetch fails", async () => {
    mockGetDocs.mockRejectedValue(new Error("offline"));
    renderPage();
    await settle();

    expect(screen.getByText(/could not load projects/i)).toBeInTheDocument();
  });

  it("filters the list by search term", async () => {
    mockGetDocs.mockResolvedValue(
      querySnapOf([
        makeProject("a", { name: "Alpha" }),
        makeProject("b", { name: "Beta" }),
      ]),
    );
    renderPage();
    await settle();

    await userEvent.type(screen.getByLabelText(/search projects/i), "alp");

    expect(screen.getByRole("link", { name: "Alpha" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Beta" })).not.toBeInTheDocument();
  });

  it("sorts by name in both directions", async () => {
    mockGetDocs.mockResolvedValue(
      querySnapOf([
        makeProject("b", { name: "Beta" }),
        makeProject("a", { name: "Alpha" }),
      ]),
    );
    renderPage();
    await settle();

    const names = () =>
      screen.getAllByRole("link").map((link) => link.textContent);
    expect(names()).toEqual(["Alpha", "Beta"]);

    await userEvent.click(screen.getByLabelText(/sort by name/i));
    await userEvent.click(screen.getByRole("option", { name: "Z–A" }));

    expect(names()).toEqual(["Beta", "Alpha"]);
  });

  it("filters by visibility", async () => {
    mockGetDocs.mockResolvedValue(
      querySnapOf([
        makeProject("a", { name: "Shown", visible: true }),
        makeProject("b", { name: "Concealed", visible: false }),
      ]),
    );
    renderPage();
    await settle();

    await userEvent.click(screen.getByLabelText(/visibility/i));
    await userEvent.click(screen.getByRole("option", { name: "Hidden" }));

    expect(screen.getByRole("link", { name: "Concealed" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Shown" })).not.toBeInTheDocument();
  });

  it("navigates to the edit form for the selected project", async () => {
    mockGetDocs.mockResolvedValue(
      querySnapOf([makeProject("abc", { name: "Alpha" })]),
    );
    renderPage();
    await settle();

    await userEvent.click(screen.getByRole("link", { name: "Alpha" }));

    expect(screen.getByText("Edit form")).toBeInTheDocument();
  });
});
