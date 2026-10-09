import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockAddDoc, resetFirebaseMocks } from "../test/firebaseMocks";
import AddNewProject from "./AddNewProject";

vi.mock("firebase/firestore", async () => {
  const { firestoreMock } = await import("../test/firebaseMocks");
  return firestoreMock();
});
vi.mock("firebase/auth", async () => {
  const { authMock } = await import("../test/firebaseMocks");
  return authMock();
});
vi.mock("../firebase/firebaseConfiguration", () => ({ db: {}, app: {} }));

const { mockToast } = vi.hoisted(() => ({
  mockToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("react-toastify", () => ({ toast: mockToast }));
vi.mock("../firebase/storage", () => ({ uploadProjectImage: vi.fn() }));

describe("AddNewProject", () => {
  beforeEach(() => {
    resetFirebaseMocks();
    mockAddDoc.mockResolvedValue({ id: "new-id" });
  });

  it("offers the client field group", () => {
    render(<AddNewProject />);
    expect(
      screen.getByRole("button", { name: /add client/i }),
    ).toBeInTheDocument();
  });

  it("includes the entered clients in the saved payload", async () => {
    const { container } = render(<AddNewProject />);

    await userEvent.type(screen.getByLabelText(/company name/i), "Acme");
    await userEvent.click(screen.getByRole("button", { name: /add client/i }));
    await userEvent.type(screen.getByLabelText(/client 1 name/i), "Big Co");
    await userEvent.type(screen.getByLabelText(/client 1 url/i), "https://big");

    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() => expect(mockAddDoc).toHaveBeenCalledTimes(1));
    expect(mockAddDoc.mock.calls[0][1]).toMatchObject({
      name: "Acme",
      client: [{ name: "Big Co", url: "https://big" }],
    });
  });

  it("keeps fields typed before a client row was added", async () => {
    const { container } = render(<AddNewProject />);

    await userEvent.type(screen.getByLabelText(/company name/i), "Acme");
    await userEvent.type(screen.getByLabelText(/company logo/i), "https://acme");
    await userEvent.click(screen.getByRole("button", { name: /add client/i }));

    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() => expect(mockAddDoc).toHaveBeenCalledTimes(1));
    expect(mockAddDoc.mock.calls[0][1]).toMatchObject({
      name: "Acme",
      url: "https://acme",
    });
  });

  it("saves an empty client list when none were added", async () => {
    const { container } = render(<AddNewProject />);

    await userEvent.type(screen.getByLabelText(/company name/i), "Acme");
    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() => expect(mockAddDoc).toHaveBeenCalledTimes(1));
    expect(mockAddDoc.mock.calls[0][1]).toMatchObject({ client: [] });
  });
});
