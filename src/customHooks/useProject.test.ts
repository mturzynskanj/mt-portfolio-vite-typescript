import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  mockGetDoc,
  makeProject,
  docSnapOf,
  resetFirebaseMocks,
} from "../test/firebaseMocks";
import { useProject } from "./useProject";

vi.mock("firebase/firestore", async () => {
  const { firestoreMock } = await import("../test/firebaseMocks");
  return firestoreMock();
});
vi.mock("../firebase/firebaseConfiguration", () => ({ db: {}, app: {} }));

describe("useProject", () => {
  beforeEach(() => resetFirebaseMocks());

  it("starts in a loading state", () => {
    mockGetDoc.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useProject("abc"));
    expect(result.current.loading).toBe(true);
  });

  it("returns the fetched project", async () => {
    mockGetDoc.mockResolvedValue(
      docSnapOf(makeProject("abc", { name: "Royal Bank" })),
    );
    const { result } = renderHook(() => useProject("abc"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.project?.id).toBe("abc");
    expect(result.current.project?.data.name).toBe("Royal Bank");
    expect(result.current.error).toBeNull();
  });

  it("reports a missing project", async () => {
    mockGetDoc.mockResolvedValue(docSnapOf(null));
    const { result } = renderHook(() => useProject("nope"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.project).toBeNull();
    expect(result.current.error).toMatch(/not found/i);
  });

  it("surfaces an error when the fetch fails", async () => {
    mockGetDoc.mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useProject("abc"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toMatch(/could not load/i);
  });

  it("reports not found when no id is supplied", async () => {
    const { result } = renderHook(() => useProject(undefined));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toMatch(/not found/i);
    expect(mockGetDoc).not.toHaveBeenCalled();
  });
});
