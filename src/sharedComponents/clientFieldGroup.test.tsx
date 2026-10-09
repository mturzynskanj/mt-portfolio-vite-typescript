import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import ClientFieldGroup from "./clientFieldGroup";
import { IClient } from "../types";

const Harness = ({
  initial = [],
  onChange,
}: {
  initial?: IClient[];
  onChange?: (clients: IClient[]) => void;
}) => {
  const [clients, setClients] = useState<IClient[]>(initial);
  return (
    <ClientFieldGroup
      clients={clients}
      onChange={(next) => {
        setClients(next);
        onChange?.(next);
      }}
    />
  );
};

describe("ClientFieldGroup", () => {
  it("renders no rows when there are no clients", () => {
    render(<Harness />);
    expect(screen.queryByLabelText(/client 1 name/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /add client/i }),
    ).toBeInTheDocument();
  });

  it("renders a row per existing client", () => {
    render(
      <Harness
        initial={[
          { name: "Royal Bank", url: "https://rbc.com" },
          { name: "Acme", url: "https://acme.com" },
        ]}
      />,
    );
    expect(screen.getByLabelText(/client 1 name/i)).toHaveValue("Royal Bank");
    expect(screen.getByLabelText(/client 2 url/i)).toHaveValue(
      "https://acme.com",
    );
  });

  it("appends an empty row when Add Client is clicked", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await userEvent.click(screen.getByRole("button", { name: /add client/i }));

    expect(onChange).toHaveBeenCalledWith([{ name: "", url: "" }]);
    expect(screen.getByLabelText(/client 1 name/i)).toHaveValue("");
  });

  it("emits edits to the right row", async () => {
    const onChange = vi.fn();
    render(<Harness initial={[{ name: "", url: "" }]} onChange={onChange} />);

    await userEvent.type(screen.getByLabelText(/client 1 name/i), "A");

    expect(onChange).toHaveBeenLastCalledWith([{ name: "A", url: "" }]);
  });

  it("removes the selected row and preserves the others", async () => {
    const onChange = vi.fn();
    render(
      <Harness
        initial={[
          { name: "First", url: "u1" },
          { name: "Second", url: "u2" },
          { name: "Third", url: "u3" },
        ]}
        onChange={onChange}
      />,
    );

    await userEvent.click(
      screen.getByRole("button", { name: /remove client 2/i }),
    );

    expect(onChange).toHaveBeenCalledWith([
      { name: "First", url: "u1" },
      { name: "Third", url: "u3" },
    ]);
    expect(screen.getByLabelText(/client 1 name/i)).toHaveValue("First");
    expect(screen.getByLabelText(/client 2 name/i)).toHaveValue("Third");
    expect(screen.queryByLabelText(/client 3 name/i)).not.toBeInTheDocument();
  });
});
