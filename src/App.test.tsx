import { render, screen } from "@testing-library/react";
import App from "./App";

it("should have hellow world", () => {
  render(<App />);
  const message = screen.queryByText(/Hello World/i);
  expect(message).toBeVisible();
});
