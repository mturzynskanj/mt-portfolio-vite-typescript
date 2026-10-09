import { vi } from "vitest";
import { IProject, IProjectData } from "../types";

export const mockGetDocs = vi.fn();
export const mockGetDoc = vi.fn();
export const mockUpdateDoc = vi.fn();
export const mockDeleteDoc = vi.fn();
export const mockAddDoc = vi.fn();
export const mockDeleteObject = vi.fn();

/**
 * Call from inside a `vi.mock` factory, which runs lazily and so may reference
 * this module without tripping over `vi.mock` hoisting.
 */
export const firestoreMock = () => ({
  getFirestore: vi.fn(() => ({})),
  collection: vi.fn((_db: unknown, path: string) => ({ path })),
  doc: vi.fn((_db: unknown, path: string, id: string) => ({ path, id })),
  query: vi.fn((...args: unknown[]) => args),
  orderBy: vi.fn(),
  getDocs: mockGetDocs,
  getDoc: mockGetDoc,
  updateDoc: mockUpdateDoc,
  deleteDoc: mockDeleteDoc,
  addDoc: mockAddDoc,
});

export const storageMock = () => ({
  getStorage: vi.fn(() => ({})),
  ref: vi.fn((_storage: unknown, path: string) => ({ path })),
  deleteObject: mockDeleteObject,
  uploadBytesResumable: vi.fn(),
  getDownloadURL: vi.fn(),
});

export const authMock = (uid = "test-uid") => ({
  getAuth: vi.fn(() => ({ currentUser: { uid } })),
  onAuthStateChanged: vi.fn(),
});

export const resetFirebaseMocks = () => {
  mockGetDocs.mockReset();
  mockGetDoc.mockReset();
  mockUpdateDoc.mockReset();
  mockDeleteDoc.mockReset();
  mockAddDoc.mockReset();
  mockDeleteObject.mockReset();
};

export const makeProject = (
  id: string,
  data: Partial<IProjectData> = {},
): IProject => ({
  id,
  data: {
    id,
    name: `Project ${id}`,
    url: "https://example.com",
    image: "https://example.com/image.png",
    information: "Some role information",
    visible: true,
    client: [],
    ...data,
  },
});

export const querySnapOf = (projects: IProject[]) => ({
  forEach: (cb: (doc: { id: string; data: () => IProjectData }) => void) =>
    projects.forEach((p) => cb({ id: p.id, data: () => p.data })),
});

export const docSnapOf = (project: IProject | null) => ({
  exists: () => project !== null,
  id: project?.id ?? "missing",
  data: () => project?.data,
});
