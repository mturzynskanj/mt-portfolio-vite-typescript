import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AskPanel from "./AskPanel";
import { MAX_QUESTION_CHARS } from "../../customHooks/useAskStream";

const { mockGetAppCheckHeader } = vi.hoisted(() => ({
  mockGetAppCheckHeader: vi.fn(),
}));

vi.mock("../../firebase/appCheck", () => ({
  getAppCheckHeader: mockGetAppCheckHeader,
}));

const ENDPOINT = "https://example.test/ask";
const mockFetch = vi.fn();

const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

const sseResponse = (frames: string[]) =>
  ({
    ok: true,
    status: 200,
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        const encoder = new TextEncoder();
        for (const f of frames) controller.enqueue(encoder.encode(f));
        controller.close();
      },
    }),
  }) as unknown as Response;

const answerOf = (text: string, citations: unknown[] = []) =>
  sseResponse([
    frame({ type: "token", text }),
    frame({ type: "citations", citations }),
    frame({ type: "done" }),
  ]);

/* Rendered under MemoryRouter with explicit Routes — never <App /> or
   <RootLayout />, both of which pull in the Carousel that breaks App.test.tsx. */
const renderPanel = () =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<AskPanel />} />
        <Route path="/resume" element={<h1>Resume page</h1>} />
      </Routes>
    </MemoryRouter>,
  );

const openPanel = async () => {
  const user = userEvent.setup();
  renderPanel();
  await user.click(screen.getByRole("button", { name: /ask about my work/i }));
  return user;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("VITE_ASK_ENDPOINT", ENDPOINT);
  mockGetAppCheckHeader.mockResolvedValue({ "X-Firebase-AppCheck": "token" });
  vi.stubGlobal("fetch", mockFetch);
  mockFetch.mockResolvedValue(answerOf("Yes, she has."));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("launcher and panel visibility", () => {
  it("renders a launcher and no panel until it is opened", () => {
    renderPanel();

    expect(
      screen.getByRole("button", { name: /ask about my work/i }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText(/ask about maria's work/i)).toBeNull();
  });

  it("opens the panel on click", async () => {
    await openPanel();

    expect(screen.getByLabelText(/ask about maria's work/i)).toBeVisible();
  });

  it("closes the panel from its close button", async () => {
    const user = await openPanel();

    await user.click(screen.getByRole("button", { name: /close the assistant/i }));

    expect(screen.queryByLabelText(/ask about maria's work/i)).toBeNull();
  });

  it("closes the panel on Escape", async () => {
    const user = await openPanel();

    await user.keyboard("{Escape}");

    expect(screen.queryByLabelText(/ask about maria's work/i)).toBeNull();
  });

  it("keeps the conversation when the panel is closed and reopened", async () => {
    const user = await openPanel();
    await user.type(screen.getByLabelText(/your question/i), "Has she used Node?");
    await user.click(screen.getByRole("button", { name: "Ask" }));
    await screen.findByText("Yes, she has.");

    await user.click(screen.getByRole("button", { name: /close the assistant/i }));
    await user.click(screen.getByRole("button", { name: /ask about my work/i }));

    expect(screen.getByText("Yes, she has.")).toBeInTheDocument();
    expect(screen.getByText("Has she used Node?")).toBeInTheDocument();
  });
});

describe("empty state", () => {
  it("shows framing text explaining where answers come from", async () => {
    await openPanel();

    expect(
      screen.getByText(/only from what she has written up herself/i),
    ).toBeInTheDocument();
  });

  it("offers clickable starter questions", async () => {
    await openPanel();

    expect(
      screen.getByRole("button", { name: /has maria worked with node\?/i }),
    ).toBeInTheDocument();
  });

  it("submits a starter question when it is clicked", async () => {
    const user = await openPanel();

    await user.click(
      screen.getByRole("button", { name: /has maria worked with node\?/i }),
    );

    await screen.findByText("Yes, she has.");
    expect(JSON.parse(mockFetch.mock.calls[0][1].body).question).toBe(
      "Has Maria worked with Node?",
    );
  });

  it("replaces the suggestions with the transcript once a question is asked", async () => {
    const user = await openPanel();

    await user.click(
      screen.getByRole("button", { name: /has maria worked with node\?/i }),
    );

    await screen.findByText("Yes, she has.");
    expect(
      screen.queryByRole("button", { name: /which projects used react/i }),
    ).toBeNull();
  });
});

describe("asking a question", () => {
  it("shows the visitor's question immediately", async () => {
    // Never resolves, so the transcript is observed mid-flight.
    mockFetch.mockImplementation(() => new Promise(() => {}));
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Playwright?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    expect(await screen.findByText("Playwright?")).toBeInTheDocument();
  });

  it("shows a pending indicator and blocks a second submission", async () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Playwright?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    expect(
      await screen.findByLabelText(/finding an answer/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ask" })).toBeDisabled();
    expect(screen.getByLabelText(/your question/i)).toBeDisabled();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("renders the streamed answer", async () => {
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Node?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    expect(await screen.findByText("Yes, she has.")).toBeInTheDocument();
  });

  it("announces new messages to assistive technology", async () => {
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Node?");
    await user.click(screen.getByRole("button", { name: "Ask" }));
    await screen.findByText("Yes, she has.");

    const log = screen.getByRole("log");
    expect(log).toHaveAttribute("aria-live", "polite");
    expect(within(log).getByText("Yes, she has.")).toBeInTheDocument();
  });

  it("clears the input after submitting", async () => {
    const user = await openPanel();
    const input = screen.getByLabelText(/your question/i);

    await user.type(input, "Node?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    await waitFor(() => expect(input).toHaveValue(""));
  });

  it("submits on Enter from the input", async () => {
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Node?{Enter}");

    await screen.findByText("Yes, she has.");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

describe("citations", () => {
  it("renders citations as links to their source section", async () => {
    mockFetch.mockResolvedValue(
      answerOf("She built Playwright coverage.", [
        {
          docTitle: "Wells Fargo",
          heading: "Test automation",
          citationPath: "/resume#experience-wells-fargo",
        },
      ]),
    );
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Playwright?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    const link = await screen.findByRole("link", {
      name: /wells fargo — test automation/i,
    });
    expect(link).toHaveAttribute("href", "/resume#experience-wells-fargo");
  });

  it("navigates to the cited page when a citation is followed", async () => {
    mockFetch.mockResolvedValue(
      answerOf("Yes.", [
        {
          docTitle: "Wells Fargo",
          heading: "",
          citationPath: "/resume",
        },
      ]),
    );
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Node?");
    await user.click(screen.getByRole("button", { name: "Ask" }));
    await user.click(await screen.findByRole("link", { name: /wells fargo/i }));

    expect(screen.getByRole("heading", { name: "Resume page" })).toBeInTheDocument();
  });

  it("renders a no-information answer plainly, with no citations and no alert", async () => {
    mockFetch.mockResolvedValue(
      answerOf("I don't have anything in Maria's own notes that covers that."),
    );
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Haskell?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    expect(
      await screen.findByText(/don't have anything in maria's own notes/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/where this comes from/i)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("error handling", () => {
  it("shows an error with a retry and restores the question to the input", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ message: "Something went wrong." }),
    } as unknown as Response);
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Node?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /something went wrong/i,
    );
    expect(screen.getByRole("button", { name: /try again/i })).toBeEnabled();
    // The question is handed back rather than lost.
    await waitFor(() =>
      expect(screen.getByLabelText(/your question/i)).toHaveValue("Node?"),
    );
  });

  it("re-asks the same question on retry", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ message: "Server error." }),
    } as unknown as Response);
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Node?");
    await user.click(screen.getByRole("button", { name: "Ask" }));
    await screen.findByRole("alert");

    mockFetch.mockResolvedValue(answerOf("Yes, she has."));
    await user.click(screen.getByRole("button", { name: /try again/i }));

    expect(await screen.findByText("Yes, she has.")).toBeInTheDocument();
    expect(JSON.parse(mockFetch.mock.calls[1][1].body).question).toBe("Node?");
  });

  it("shows the rate-limit message from the server", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({
        code: "rate_limited",
        message: "That's a lot of questions in a short time — try again shortly.",
      }),
    } as unknown as Response);
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "Node?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /lot of questions in a short time/i,
    );
  });
});

describe("input limits", () => {
  it("makes no request for whitespace-only input", async () => {
    const user = await openPanel();

    await user.type(screen.getByLabelText(/your question/i), "   ");
    expect(screen.getByRole("button", { name: "Ask" })).toBeDisabled();

    await user.keyboard("{Enter}");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("warns about an over-length question and blocks submission", async () => {
    const user = await openPanel();

    await user.click(screen.getByLabelText(/your question/i));
    await user.paste("x".repeat(MAX_QUESTION_CHARS + 1));

    expect(screen.getByText(/keep it under 500 characters/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ask" })).toBeDisabled();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("allows a question exactly at the limit", async () => {
    const user = await openPanel();

    await user.click(screen.getByLabelText(/your question/i));
    await user.paste("x".repeat(MAX_QUESTION_CHARS));

    expect(screen.getByRole("button", { name: "Ask" })).toBeEnabled();
  });
});

describe("keyboard operation", () => {
  it("focuses the input when the panel opens", async () => {
    await openPanel();

    await waitFor(() =>
      expect(screen.getByLabelText(/your question/i)).toHaveFocus(),
    );
  });

  it("returns focus to the launcher when the panel closes", async () => {
    const user = await openPanel();

    await user.keyboard("{Escape}");

    expect(
      screen.getByRole("button", { name: /ask about my work/i }),
    ).toHaveFocus();
  });

  it("can be driven to an answer by keyboard alone", async () => {
    const user = userEvent.setup();
    renderPanel();

    // Tab to the launcher and open it.
    await user.tab();
    expect(screen.getByRole("button", { name: /ask about my work/i })).toHaveFocus();
    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(screen.getByLabelText(/your question/i)).toHaveFocus(),
    );
    await user.keyboard("Node?{Enter}");

    expect(await screen.findByText("Yes, she has.")).toBeInTheDocument();
  });
});
