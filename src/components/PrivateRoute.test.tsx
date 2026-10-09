import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import PrivateRoute from "./PrivateRoute";

const mockUseAuthStatus = vi.fn();
vi.mock("../customHooks/useAuthStatus", () => ({
  useAuthStatus: () => mockUseAuthStatus(),
}));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<PrivateRoute />}>
          <Route path="/editExistingProject" element={<p>Project list</p>} />
          <Route path="/editExistingProject/:id" element={<p>Edit form</p>} />
        </Route>
        <Route path="/signIn" element={<p>Sign in page</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("PrivateRoute", () => {
  it("redirects an unauthenticated user away from the project list", () => {
    mockUseAuthStatus.mockReturnValue({
      loggedIn: false,
      checkingStatus: false,
    });
    renderAt("/editExistingProject");
    expect(screen.getByText("Sign in page")).toBeInTheDocument();
    expect(screen.queryByText("Project list")).not.toBeInTheDocument();
  });

  it("redirects an unauthenticated user away from an edit form", () => {
    mockUseAuthStatus.mockReturnValue({
      loggedIn: false,
      checkingStatus: false,
    });
    renderAt("/editExistingProject/abc");
    expect(screen.getByText("Sign in page")).toBeInTheDocument();
    expect(screen.queryByText("Edit form")).not.toBeInTheDocument();
  });

  it("renders the nested route for an authenticated user", () => {
    mockUseAuthStatus.mockReturnValue({
      loggedIn: true,
      checkingStatus: false,
    });
    renderAt("/editExistingProject");
    expect(screen.getByText("Project list")).toBeInTheDocument();
  });

  it("shows a spinner while auth status is still being checked", () => {
    mockUseAuthStatus.mockReturnValue({
      loggedIn: false,
      checkingStatus: true,
    });
    renderAt("/editExistingProject");
    expect(screen.queryByText("Sign in page")).not.toBeInTheDocument();
    expect(screen.queryByText("Project list")).not.toBeInTheDocument();
  });
});
