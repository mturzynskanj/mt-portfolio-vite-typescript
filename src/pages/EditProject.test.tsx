import {
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  mockGetDoc,
  mockUpdateDoc,
  mockDeleteDoc,
  makeProject,
  docSnapOf,
  resetFirebaseMocks,
} from "../test/firebaseMocks";
import { IProject } from "../types";
import EditProject from "./EditProject";

vi.mock("firebase/firestore", async () => {
  const { firestoreMock } = await import("../test/firebaseMocks");
  return firestoreMock();
});
vi.mock("firebase/storage", async () => {
  const { storageMock } = await import("../test/firebaseMocks");
  return storageMock();
});
vi.mock("firebase/auth", async () => {
  const { authMock } = await import("../test/firebaseMocks");
  return authMock();
});
vi.mock("../firebase/firebaseConfiguration", () => ({ db: {}, app: {} }));

const { mockUploadProjectImage, mockToast } = vi.hoisted(() => ({
  mockUploadProjectImage: vi.fn(),
  mockToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("../firebase/storage", () => ({
  uploadProjectImage: mockUploadProjectImage,
}));
vi.mock("react-toastify", () => ({ toast: mockToast }));

const renderPage = (id = "abc") =>
  render(
    <MemoryRouter initialEntries={[`/editExistingProject/${id}`]}>
      <Routes>
        <Route path="/editExistingProject/:id" element={<EditProject />} />
        <Route path="/editExistingProject" element={<p>Project list</p>} />
      </Routes>
    </MemoryRouter>,
  );

const settle = () =>
  waitForElementToBeRemoved(() => screen.queryByRole("progressbar"));

const loadWith = async (project: IProject) => {
  mockGetDoc.mockResolvedValue(docSnapOf(project));
  renderPage(project.id);
  await settle();
};

describe("EditProject", () => {
  beforeEach(() => {
    resetFirebaseMocks();
    mockUploadProjectImage.mockReset();
    mockToast.success.mockReset();
    mockToast.error.mockReset();
    mockUpdateDoc.mockResolvedValue(undefined);
    mockDeleteDoc.mockResolvedValue(undefined);
  });

  it("pre-fills the form with the project's saved values", async () => {
    await loadWith(
      makeProject("abc", {
        name: "Royal Bank",
        url: "https://rbc.com",
        information: "React and Redux",
        visible: true,
        client: [{ name: "RBC Internal", url: "https://internal" }],
      }),
    );

    expect(screen.getByLabelText(/company name/i)).toHaveValue("Royal Bank");
    expect(screen.getByLabelText(/company logo/i)).toHaveValue(
      "https://rbc.com",
    );
    expect(screen.getByLabelText(/my role in this company/i)).toHaveValue(
      "React and Redux",
    );
    expect(screen.getByLabelText(/visible on the public portfolio/i)).toBeChecked();
    expect(screen.getByLabelText(/client 1 name/i)).toHaveValue("RBC Internal");
  });

  it("opens with no client rows when the project has no client array", async () => {
    await loadWith(makeProject("abc", { client: undefined }));

    expect(screen.queryByLabelText(/client 1 name/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /add client/i }),
    ).toBeInTheDocument();
  });

  it("renders every entry of a multi-client project", async () => {
    await loadWith(
      makeProject("abc", {
        client: [
          { name: "First", url: "u1" },
          { name: "Second", url: "u2" },
        ],
      }),
    );

    expect(screen.getByLabelText(/client 1 name/i)).toHaveValue("First");
    expect(screen.getByLabelText(/client 2 name/i)).toHaveValue("Second");
  });

  it("shows an error state when the project cannot be found", async () => {
    mockGetDoc.mockResolvedValue(docSnapOf(null));
    renderPage("missing");
    await settle();

    expect(screen.getByText(/not found/i)).toBeInTheDocument();
  });

  it("updates the existing document with the edited values", async () => {
    await loadWith(makeProject("abc", { name: "Old Name" }));

    const nameField = screen.getByLabelText(/company name/i);
    await userEvent.clear(nameField);
    await userEvent.type(nameField, "New Name");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(mockUpdateDoc).toHaveBeenCalledTimes(1));
    const [docRef, payload] = mockUpdateDoc.mock.calls[0];
    expect(docRef).toMatchObject({ path: "projects", id: "abc" });
    expect(payload).toMatchObject({ name: "New Name" });
    expect(mockToast.success).toHaveBeenCalled();
  });

  it("keeps the existing image when no new file is chosen", async () => {
    await loadWith(
      makeProject("abc", { image: "https://example.com/original.png" }),
    );

    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(mockUpdateDoc).toHaveBeenCalledTimes(1));
    expect(mockUpdateDoc.mock.calls[0][1]).toMatchObject({
      image: "https://example.com/original.png",
    });
    expect(mockUploadProjectImage).not.toHaveBeenCalled();
  });

  it("saves unchanged values as-is when nothing is edited", async () => {
    const project = makeProject("abc", {
      name: "Royal Bank",
      url: "https://rbc.com",
      information: "React and Redux",
      visible: true,
      client: [{ name: "RBC Internal", url: "https://internal" }],
      image: "https://example.com/original.png",
    });
    await loadWith(project);

    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(mockUpdateDoc).toHaveBeenCalledTimes(1));
    expect(mockUpdateDoc.mock.calls[0][1]).toEqual({
      name: "Royal Bank",
      url: "https://rbc.com",
      information: "React and Redux",
      visible: true,
      client: [{ name: "RBC Internal", url: "https://internal" }],
      image: "https://example.com/original.png",
    });
  });

  it("shows an error and preserves entered values when the save fails", async () => {
    await loadWith(makeProject("abc", { name: "Old Name" }));
    mockUpdateDoc.mockRejectedValue(new Error("write denied"));

    const nameField = screen.getByLabelText(/company name/i);
    await userEvent.clear(nameField);
    await userEvent.type(nameField, "Attempted Name");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(mockToast.error).toHaveBeenCalled());
    expect(screen.getByLabelText(/company name/i)).toHaveValue(
      "Attempted Name",
    );
  });

  it("requires confirmation before deleting", async () => {
    await loadWith(makeProject("abc"));

    await userEvent.click(
      screen.getByRole("button", { name: /delete project/i }),
    );

    expect(screen.getByText(/cannot be undone/i)).toBeInTheDocument();
    expect(mockDeleteDoc).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(mockDeleteDoc).not.toHaveBeenCalled();
  });

  it("deletes the project and returns to the list once confirmed", async () => {
    await loadWith(makeProject("abc"));

    await userEvent.click(
      screen.getByRole("button", { name: /delete project/i }),
    );
    await userEvent.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockDeleteDoc).toHaveBeenCalledTimes(1));
    expect(mockDeleteDoc.mock.calls[0][0]).toMatchObject({
      path: "projects",
      id: "abc",
    });
    expect(await screen.findByText("Project list")).toBeInTheDocument();
  });
});
