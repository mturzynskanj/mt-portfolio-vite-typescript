import { renderHook, waitFor, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  mockGetDocs,
  makeProject,
  querySnapOf,
  resetFirebaseMocks,
} from "../test/firebaseMocks";
import { useProjects } from "./useProjects";

vi.mock("firebase/firestore", async () => {
  const { firestoreMock } = await import("../test/firebaseMocks");
  return firestoreMock();
});
vi.mock("../firebase/firebaseConfiguration", () => ({ db: {}, app: {} }));

describe("useProjects", () => {
  beforeEach(() => resetFirebaseMocks());

  it("starts in a loading state", () => {
    mockGetDocs.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useProjects());
    expect(result.current.loading).toBe(true);
    expect(result.current.projects).toEqual([]);
  });

  it("returns fetched projects", async () => {
    mockGetDocs.mockResolvedValue(
      querySnapOf([makeProject("a"), makeProject("b")]),
    );
    const { result } = renderHook(() => useProjects());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.projects.map((p) => p.id)).toEqual(["a", "b"]);
    expect(result.current.error).toBeNull();
  });

  it("returns an empty list when there are no projects", async () => {
    mockGetDocs.mockResolvedValue(querySnapOf([]));
    const { result } = renderHook(() => useProjects());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.projects).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("surfaces an error when the fetch fails", async () => {
    mockGetDocs.mockRejectedValue(new Error("network down"));
    const { result } = renderHook(() => useProjects());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toMatch(/could not load/i);
    expect(result.current.projects).toEqual([]);
  });

  it("refetches on demand", async () => {
    mockGetDocs.mockResolvedValue(querySnapOf([makeProject("a")]));
    const { result } = renderHook(() => useProjects());
    await waitFor(() => expect(result.current.loading).toBe(false));

    mockGetDocs.mockResolvedValue(
      querySnapOf([makeProject("a"), makeProject("c")]),
    );
    await act(async () => {
      await result.current.refetch();
    });

    expect(result.current.projects.map((p) => p.id)).toEqual(["a", "c"]);
  });
});
