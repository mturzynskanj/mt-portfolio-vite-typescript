import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_QUESTION_CHARS, useAskStream } from "./useAskStream";

const { mockGetAppCheckHeader } = vi.hoisted(() => ({
  mockGetAppCheckHeader: vi.fn(),
}));

vi.mock("../firebase/appCheck", () => ({
  getAppCheckHeader: mockGetAppCheckHeader,
}));

const ENDPOINT = "https://example.test/ask";

/** Builds a response body that delivers the given SSE frames. */
const sseBody = (frames: string[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      for (const frame of frames) controller.enqueue(encoder.encode(frame));
      controller.close();
    },
  });

const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

const okResponse = (frames: string[]) =>
  ({ ok: true, status: 200, body: sseBody(frames) }) as unknown as Response;

const errorResponse = (status: number, body: unknown) =>
  ({
    ok: false,
    status,
    json: async () => body,
  }) as unknown as Response;

const mockFetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("VITE_ASK_ENDPOINT", ENDPOINT);
  mockGetAppCheckHeader.mockResolvedValue({ "X-Firebase-AppCheck": "token" });
  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("useAskStream — input guards", () => {
  it.each(["", "   ", "\n\t"])(
    "makes no request for the blank question %j",
    async (question) => {
      const { result } = renderHook(() => useAskStream());

      await act(async () => {
        await result.current.ask(question);
      });

      expect(mockFetch).not.toHaveBeenCalled();
      expect(result.current.messages).toEqual([]);
      expect(result.current.error).toBeNull();
    },
  );

  it("reports an over-length question without making a request", async () => {
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("x".repeat(MAX_QUESTION_CHARS + 1));
    });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.error).toContain(String(MAX_QUESTION_CHARS));
  });

  it("reports a missing endpoint rather than failing silently", async () => {
    vi.stubEnv("VITE_ASK_ENDPOINT", "");
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("Has Maria used Node?");
    });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/isn't configured/i);
  });
});

describe("useAskStream — a successful answer", () => {
  it("accumulates streamed tokens in order", async () => {
    mockFetch.mockResolvedValue(
      okResponse([
        frame({ type: "token", text: "Yes. " }),
        frame({ type: "token", text: "She built " }),
        frame({ type: "token", text: "Node services." }),
        frame({ type: "citations", citations: [] }),
        frame({ type: "done" }),
      ]),
    );
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("Has Maria used Node?");
    });

    const [question, answer] = result.current.messages;
    expect(question).toMatchObject({
      role: "user",
      content: "Has Maria used Node?",
    });
    expect(answer).toMatchObject({
      role: "assistant",
      content: "Yes. She built Node services.",
      streaming: false,
    });
  });

  it("populates citations from the citations frame", async () => {
    const citations = [
      {
        docTitle: "Wells Fargo",
        heading: "Test automation",
        citationPath: "/resume#experience-wells-fargo",
      },
    ];
    mockFetch.mockResolvedValue(
      okResponse([
        frame({ type: "token", text: "Yes." }),
        frame({ type: "citations", citations }),
        frame({ type: "done" }),
      ]),
    );
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("Playwright?");
    });

    expect(result.current.messages[1].citations).toEqual(citations);
  });

  it("reassembles a frame split across chunk boundaries", async () => {
    // A real stream can split anywhere, including mid-JSON.
    const whole = frame({ type: "token", text: "Hello" });
    mockFetch.mockResolvedValue(
      okResponse([
        whole.slice(0, 10),
        whole.slice(10),
        frame({ type: "done" }),
      ]),
    );
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("hi");
    });

    expect(result.current.messages[1].content).toBe("Hello");
  });

  it("clears pending once the stream ends", async () => {
    mockFetch.mockResolvedValue(okResponse([frame({ type: "done" })]));
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("hi");
    });

    await waitFor(() => expect(result.current.pending).toBe(false));
  });

  it("sends the App Check header and the question", async () => {
    mockFetch.mockResolvedValue(okResponse([frame({ type: "done" })]));
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("Has Maria used Node?");
    });

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(ENDPOINT);
    expect(init.method).toBe("POST");
    expect(init.headers["X-Firebase-AppCheck"]).toBe("token");
    expect(JSON.parse(init.body)).toMatchObject({
      question: "Has Maria used Node?",
    });
  });

  it("sends prior turns as context on a follow-up", async () => {
    mockFetch.mockResolvedValue(
      okResponse([
        frame({ type: "token", text: "First answer." }),
        frame({ type: "done" }),
      ]),
    );
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("First question?");
    });

    mockFetch.mockResolvedValue(okResponse([frame({ type: "done" })]));
    await act(async () => {
      await result.current.ask("And after that?");
    });

    const body = JSON.parse(mockFetch.mock.calls[1][1].body);
    expect(body.history).toEqual([
      { role: "user", content: "First question?" },
      { role: "assistant", content: "First answer." },
    ]);
  });

  it("sends no history on the first question", async () => {
    mockFetch.mockResolvedValue(okResponse([frame({ type: "done" })]));
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("first");
    });

    expect(JSON.parse(mockFetch.mock.calls[0][1].body).history).toEqual([]);
  });
});

describe("useAskStream — failures", () => {
  it("surfaces the server's message for a rejected request", async () => {
    mockFetch.mockResolvedValue(
      errorResponse(429, {
        code: "rate_limited",
        message: "That's a lot of questions in a short time — try again shortly.",
      }),
    );
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("again?");
    });

    expect(result.current.error).toMatch(/lot of questions/);
    expect(result.current.pending).toBe(false);
  });

  it("keeps the failed question available so it is never lost", async () => {
    mockFetch.mockResolvedValue(errorResponse(500, { message: "boom" }));
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("Has Maria used Node?");
    });

    expect(result.current.lastQuestion).toBe("Has Maria used Node?");
    // Neither the question nor a half-built answer is left in the transcript.
    expect(result.current.messages).toEqual([]);
  });

  it("falls back to a generic message when the error body is unreadable", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("not json");
      },
    } as unknown as Response);
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("hi");
    });

    expect(result.current.error).toMatch(/Something went wrong/);
  });

  it("surfaces an SSE error frame", async () => {
    mockFetch.mockResolvedValue(
      okResponse([
        frame({ type: "token", text: "partial" }),
        frame({
          type: "error",
          code: "upstream_model",
          message: "Something went wrong generating that answer.",
        }),
      ]),
    );
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("hi");
    });

    expect(result.current.error).toMatch(/generating that answer/);
    expect(result.current.messages).toEqual([]);
  });

  it("reports a network failure", async () => {
    mockFetch.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("hi");
    });

    expect(result.current.error).toMatch(/Something went wrong/);
    expect(result.current.pending).toBe(false);
  });

  it("retries the last question", async () => {
    mockFetch.mockResolvedValue(errorResponse(500, { message: "boom" }));
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("Has Maria used Node?");
    });

    mockFetch.mockResolvedValue(
      okResponse([
        frame({ type: "token", text: "Yes." }),
        frame({ type: "done" }),
      ]),
    );
    await act(async () => {
      result.current.retry();
    });

    await waitFor(() =>
      expect(result.current.messages[1]?.content).toBe("Yes."),
    );
    expect(JSON.parse(mockFetch.mock.calls[1][1].body).question).toBe(
      "Has Maria used Node?",
    );
  });

  it("still sends the request when App Check yields no token — the server decides", async () => {
    mockGetAppCheckHeader.mockResolvedValue({});
    mockFetch.mockResolvedValue(
      errorResponse(401, { message: "Missing App Check token." }),
    );
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("hi");
    });

    expect(mockFetch).toHaveBeenCalled();
    expect(result.current.error).toMatch(/App Check/);
  });
});

describe("useAskStream — cancellation", () => {
  it("drops a half-streamed answer and clears pending on abort", async () => {
    mockFetch.mockResolvedValue(
      okResponse([frame({ type: "token", text: "partial" })]),
    );
    const { result } = renderHook(() => useAskStream());

    await act(async () => {
      await result.current.ask("hi");
    });
    await act(async () => {
      result.current.abort();
    });

    expect(result.current.pending).toBe(false);
    expect(result.current.messages.some((m) => m.streaming)).toBe(false);
  });

  it("raises nothing when an in-flight request is aborted", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);

    mockFetch.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );
    const { result } = renderHook(() => useAskStream());

    let inFlight: Promise<void> | undefined;
    await act(async () => {
      inFlight = result.current.ask("hi");
      await Promise.resolve();
    });
    await act(async () => {
      result.current.abort();
      await inFlight;
    });

    expect(result.current.error).toBeNull();
    expect(unhandled).not.toHaveBeenCalled();
    process.off("unhandledRejection", unhandled);
  });

  it("aborts the in-flight request on unmount", async () => {
    const signals: AbortSignal[] = [];
    mockFetch.mockImplementation((_url: string, init: RequestInit) => {
      if (init.signal) signals.push(init.signal);
      return new Promise(() => {});
    });
    const { result, unmount } = renderHook(() => useAskStream());

    await act(async () => {
      void result.current.ask("hi");
      await Promise.resolve();
    });
    unmount();

    expect(signals[0].aborted).toBe(true);
  });
});
