import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ImageUpload from "./fileUpload";

describe("ImageUpload", () => {
  it("renders no preview when there is no existing image", () => {
    render(
      <ImageUpload
        type="file"
        name="images"
        label="Images"
        handleChange={vi.fn()}
      />,
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("previews the existing image and explains the keep-or-replace choice", () => {
    render(
      <ImageUpload
        type="file"
        name="image"
        label="Project Image"
        existingImageUrl="https://example.com/current.png"
        handleChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("img")).toHaveAttribute(
      "src",
      "https://example.com/current.png",
    );
    expect(screen.getByText(/keep the current image/i)).toBeInTheDocument();
  });
});
