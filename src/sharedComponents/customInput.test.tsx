import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CustomInput from "./customInput";

describe("CustomInput", () => {
  it("starts empty when no defaultValue is given", () => {
    render(
      <CustomInput name="name" label="Company Name" handleChange={vi.fn()} />,
    );
    expect(screen.getByLabelText(/company name/i)).toHaveValue("");
  });

  it("seeds the field from defaultValue", () => {
    render(
      <CustomInput
        name="name"
        label="Company Name"
        defaultValue="Royal Bank"
        handleChange={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(/company name/i)).toHaveValue("Royal Bank");
  });

  it("reports edits through handleChange", async () => {
    const handleChange = vi.fn();
    render(
      <CustomInput
        name="name"
        label="Company Name"
        defaultValue="Ro"
        handleChange={handleChange}
      />,
    );

    await userEvent.type(screen.getByLabelText(/company name/i), "y");

    expect(handleChange).toHaveBeenLastCalledWith("Roy", "name");
    expect(screen.getByLabelText(/company name/i)).toHaveValue("Roy");
  });
});
