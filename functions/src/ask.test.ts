import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  EMBEDDING_DIM,
  EMBEDDING_MODEL,
  GLOBAL_DAILY_LIMIT,
  MAX_QUESTION_CHARS,
  NO_INFORMATION_ANSWER,
  PER_IP_HOURLY_LIMIT,
} from "./core/config";
import type { AskEvent, CorpusIndex } from "./core/schema";

/**
 * Integration cover for the endpoint glue. Every provider and Firebase surface
 * is mocked — no test here makes a network call or spends a token.
 *
 * The retrieval, validation and limit *rules* are covered directly in
 * `core/*.test.ts`; this file checks the wiring: ordering, status codes, the
 * SSE contract, and that failures never leak secrets.
 */

const mocks = vi.hoisted(() => ({
  verifyToken: vi.fn(),
  embedQuery: vi.fn(),
  streamFn: vi.fn(),
  counters: new Map<string, number>(),
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock("firebase-admin/app", () => ({
  getApps: () => [{}],
  initializeApp: vi.fn(),
}));

vi.mock("firebase-admin/app-check", () => ({
  getAppCheck: () => ({ verifyToken: mocks.verifyToken }),
}));

vi.mock("firebase-admin/firestore", () => ({
  Timestamp: { fromDate: (d: Date) => ({ toDate: () => d }) },
  getFirestore: () => ({
    collection: () => ({
      doc: (key: string) => ({
        get: async () => ({
          get: (field: string) =>
            field === "count" ? mocks.counters.get(key) : undefined,
        }),
        set: async (data: { count: number }) => {
          mocks.counters.set(key, data.count);
        },
      }),
    }),
  }),
}));

vi.mock("firebase-functions", () => ({ logger: mocks.logger }));

vi.mock("firebase-functions/params", () => ({
  defineSecret: (name: string) => ({ value: () => `test-${name}` }),
}));

vi.mock("firebase-functions/v2/https", () => ({
  // The deployed wrapper is Firebase's concern; tests drive `__testing.handler`.
  onRequest: (_opts: unknown, handler: unknown) => handler,
}));

vi.mock("./core/embeddings", async () => {
  const actual = await import("./core/embeddings");
  return { ...actual, embedQuery: mocks.embedQuery };
});

vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    beta = { messages: { stream: mocks.streamFn } };
  },
}));

// --- fixtures ---------------------------------------------------------------

const unit = (axis: number): number[] =>
  Array.from({ length: EMBEDDING_DIM }, (_, i) => (i === axis ? 1 : 0));

const corpus = (overrides: Partial<CorpusIndex> = {}): CorpusIndex => ({
  model: EMBEDDING_MODEL,
  dim: EMBEDDING_DIM,
  builtAt: "2026-10-16T00:00:00.000Z",
  contentHash: "hash",
  chunks: [
    {
      id: "node-work#0",
      sourceId: "node-work",
      docTitle: "Wells Fargo",
      kind: "cv",
      headingPath: ["Responsibilities"],
      citationPath: "/resume#experience-wells-fargo",
      text: "Wells Fargo > Responsibilities\n\nBuilt Node services.",
      textHash: "a".repeat(16),
      vector: unit(0),
    },
    {
      id: "react-work#0",
      sourceId: "react-work",
      docTitle: "RBC",
      kind: "cv",
      headingPath: ["Role"],
      citationPath: "/resume#experience-rbc",
      text: "RBC > Role\n\nBuilt React front ends.",
      textHash: "b".repeat(16),
      vector: unit(1),
    },
  ],
  ...overrides,
});

/** Async-iterable stand-in for the SDK's message stream. */
const fakeStream = (
  texts: string[],
  stopReason: string | null = "end_turn",
) => ({
  async *[Symbol.asyncIterator]() {
    for (const text of texts) {
      yield {
        type: "content_block_delta" as const,
        delta: { type: "text_delta" as const, text },
      };
    }
  },
  finalMessage: async () => ({ stop_reason: stopReason }),
});

interface Captured {
  status: number;
  headers: Record<string, string>;
  json?: unknown;
  events: AskEvent[];
  ended: boolean;
}

const fakeRes = () => {
  const captured: Captured = {
    status: 200,
    headers: {},
    events: [],
    ended: false,
  };
  const res = {
    setHeader: (k: string, v: string) => {
      captured.headers[k] = v;
    },
    status: (code: number) => {
      captured.status = code;
      return res;
    },
    json: (body: unknown) => {
      captured.json = body;
      return res;
    },
    send: () => res,
    flushHeaders: () => undefined,
    write: (frame: string) => {
      for (const line of frame.split("\n")) {
        if (line.startsWith("data: ")) {
          captured.events.push(JSON.parse(line.slice(6)) as AskEvent);
        }
      }
      return true;
    },
    end: () => {
      captured.ended = true;
      return res;
    },
  };
  return { res, captured };
};

const closeHandlers: (() => void)[] = [];

const fakeReq = (overrides: Record<string, unknown> = {}) => ({
  method: "POST",
  ip: "203.0.113.7",
  body: { question: "Has Maria worked with Node?" },
  get: (header: string) => {
    const headers: Record<string, string | undefined> = {
      Origin: "https://maria-turzynska-portfolio-2026.web.app",
      "X-Firebase-AppCheck": "valid-token",
      ...((overrides.headers as Record<string, string>) ?? {}),
    };
    return headers[header];
  },
  on: (event: string, cb: () => void) => {
    if (event === "close") closeHandlers.push(cb);
  },
  ...overrides,
});

/**
 * Imports `ask.ts` fresh so the module-scope index load reflects `index`.
 * That load happens once per cold start in production, which is exactly what
 * a fresh import reproduces.
 */
const loadHandler = async (index: unknown = corpus()) => {
  vi.resetModules();
  vi.doMock("./index/corpus.json", () => ({ default: index }));
  const module = await import("./ask");
  return module.__testing.handler;
};

const run = async (
  reqOverrides: Record<string, unknown> = {},
  index: unknown = corpus(),
) => {
  const handler = await loadHandler(index);
  const { res, captured } = fakeRes();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await handler(fakeReq(reqOverrides) as any, res as any);
  return captured;
};

const textOf = (events: AskEvent[]) =>
  events
    .filter((e): e is Extract<AskEvent, { type: "token" }> => e.type === "token")
    .map((e) => e.text)
    .join("");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.counters.clear();
  closeHandlers.length = 0;
  mocks.verifyToken.mockResolvedValue({ appId: "test-app" });
  mocks.embedQuery.mockResolvedValue(unit(0));
  mocks.streamFn.mockReturnValue(fakeStream(["Yes. ", "She built Node APIs."]));
});

// --- CORS and method --------------------------------------------------------

describe("origin and method handling", () => {
  it("rejects a disallowed origin before doing any work", async () => {
    const captured = await run({ headers: { Origin: "https://evil.test" } });

    expect(captured.status).toBe(403);
    expect(captured.headers["Access-Control-Allow-Origin"]).toBeUndefined();
    expect(mocks.embedQuery).not.toHaveBeenCalled();
    expect(mocks.streamFn).not.toHaveBeenCalled();
  });

  it("answers a preflight without touching any provider", async () => {
    const captured = await run({ method: "OPTIONS" });

    expect(captured.status).toBe(204);
    expect(captured.headers["Access-Control-Allow-Origin"]).toBe(
      "https://maria-turzynska-portfolio-2026.web.app",
    );
    expect(captured.headers["Access-Control-Allow-Headers"]).toContain(
      "X-Firebase-AppCheck",
    );
    expect(mocks.embedQuery).not.toHaveBeenCalled();
  });

  it("rejects a non-POST method", async () => {
    expect((await run({ method: "GET" })).status).toBe(405);
  });

  it("varies on Origin so a cached response cannot leak across origins", async () => {
    expect((await run()).headers["Vary"]).toBe("Origin");
  });
});

// --- input validation (pre-stream, so real status codes) --------------------

describe("input validation", () => {
  it("rejects an empty question without calling either provider", async () => {
    const captured = await run({ body: { question: "   " } });

    expect(captured.status).toBe(400);
    expect(captured.json).toMatchObject({ code: "question_empty" });
    expect(mocks.embedQuery).not.toHaveBeenCalled();
    expect(mocks.streamFn).not.toHaveBeenCalled();
  });

  it("rejects an over-length question without calling either provider", async () => {
    const captured = await run({
      body: { question: "x".repeat(MAX_QUESTION_CHARS + 1) },
    });

    expect(captured.status).toBe(400);
    expect(captured.json).toMatchObject({ code: "question_too_long" });
    expect(mocks.embedQuery).not.toHaveBeenCalled();
  });

  it("forwards capped history to the model", async () => {
    const history = Array.from({ length: 20 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: `turn ${i}`,
    }));

    await run({ body: { question: "and after that?", history } });

    const params = mocks.streamFn.mock.calls[0][0];
    expect(params.messages).toHaveLength(7);
    expect(params.messages[params.messages.length - 1].content).toContain(
      "and after that?",
    );
  });
});

// --- App Check --------------------------------------------------------------

describe("App Check", () => {
  it("rejects a request with no token", async () => {
    const captured = await run({
      headers: { "X-Firebase-AppCheck": undefined as unknown as string },
    });

    expect(captured.status).toBe(401);
    expect(captured.json).toMatchObject({ code: "app_check_failed" });
    expect(mocks.embedQuery).not.toHaveBeenCalled();
  });

  it("rejects a token that fails verification", async () => {
    mocks.verifyToken.mockRejectedValue(new Error("invalid"));

    const captured = await run();

    expect(captured.status).toBe(401);
    expect(mocks.embedQuery).not.toHaveBeenCalled();
  });

  it("verifies before spending the rate-limit quota", async () => {
    mocks.verifyToken.mockRejectedValue(new Error("invalid"));

    await run();

    expect(mocks.counters.size).toBe(0);
  });
});

// --- index health -----------------------------------------------------------

describe("index health", () => {
  it("refuses to serve when the index is structurally invalid", async () => {
    const captured = await run({}, { not: "an index" });

    expect(captured.status).toBe(503);
    expect(captured.json).toMatchObject({ code: "index_unavailable" });
    expect(mocks.embedQuery).not.toHaveBeenCalled();
  });

  it("refuses to serve when the index is empty", async () => {
    const captured = await run({}, corpus({ chunks: [] }));

    expect(captured.status).toBe(503);
  });

  // The silent-failure mode: the maths works, the rankings are meaningless.
  it("refuses to serve when the index used a different embedding model", async () => {
    const captured = await run({}, corpus({ model: "text-embedding-3-small" }));

    expect(captured.status).toBe(503);
    expect(mocks.logger.error).toHaveBeenCalledWith(
      expect.stringContaining("text-embedding-3-small"),
    );
  });

  it("does not leak the index internals to the client", async () => {
    const captured = await run({}, corpus({ model: "some-other-model" }));

    expect(JSON.stringify(captured.json)).not.toContain("some-other-model");
  });
});

// --- rate limiting ----------------------------------------------------------

describe("rate limiting", () => {
  it("allows a request up to the per-client limit, then throttles", async () => {
    const handler = await loadHandler();

    for (let i = 0; i < PER_IP_HOURLY_LIMIT; i += 1) {
      const { res } = fakeRes();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await handler(fakeReq() as any, res as any);
    }

    const { res, captured } = fakeRes();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await handler(fakeReq() as any, res as any);

    expect(captured.status).toBe(429);
    expect(captured.json).toMatchObject({ code: "rate_limited" });
  });

  it("reports the site-wide cap distinctly from the per-client limit", async () => {
    const handler = await loadHandler();
    mocks.counters.set(`day-${new Date().toISOString().slice(0, 10)}`, GLOBAL_DAILY_LIMIT);

    const { res, captured } = fakeRes();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await handler(fakeReq() as any, res as any);

    expect(captured.status).toBe(429);
    expect(captured.json).toMatchObject({ code: "daily_cap_reached" });
    expect(mocks.streamFn).not.toHaveBeenCalled();
  });

  it("does not store the raw client IP", async () => {
    await run();

    for (const key of mocks.counters.keys()) {
      expect(key).not.toContain("203.0.113.7");
    }
  });
});

// --- the grounded path ------------------------------------------------------

describe("grounded answers", () => {
  it("streams tokens, then citations, then done", async () => {
    const captured = await run();

    expect(captured.events.map((e) => e.type)).toEqual([
      "token",
      "token",
      "citations",
      "done",
    ]);
    expect(textOf(captured.events)).toBe("Yes. She built Node APIs.");
    expect(captured.ended).toBe(true);
  });

  it("opens the response as an unbuffered event stream", async () => {
    const captured = await run();

    expect(captured.headers["Content-Type"]).toContain("text/event-stream");
    expect(captured.headers["Cache-Control"]).toContain("no-transform");
    expect(captured.headers["X-Accel-Buffering"]).toBe("no");
  });

  it("cites exactly the documents whose chunks were used as context", async () => {
    const captured = await run();
    const citations = captured.events.find((e) => e.type === "citations");

    expect(citations).toEqual({
      type: "citations",
      citations: [
        {
          docTitle: "Wells Fargo",
          heading: "Responsibilities",
          citationPath: "/resume#experience-wells-fargo",
        },
      ],
    });
  });

  it("sends only the retrieved chunks as context", async () => {
    await run();

    const params = mocks.streamFn.mock.calls[0][0];
    const context = params.messages[params.messages.length - 1].content;
    expect(context).toContain("Built Node services.");
    expect(context).not.toContain("Built React front ends.");
  });

  it("requests the configured model, cost ceiling and effort", async () => {
    await run();

    expect(mocks.streamFn.mock.calls[0][0]).toMatchObject({
      model: "claude-opus-5",
      max_tokens: 1024,
      output_config: { effort: "low" },
      thinking: { type: "adaptive" },
      fallbacks: "default",
    });
  });

  it("forwards only text deltas, never thinking content", async () => {
    mocks.streamFn.mockReturnValue({
      async *[Symbol.asyncIterator]() {
        yield {
          type: "content_block_delta",
          delta: { type: "thinking_delta", thinking: "internal reasoning" },
        };
        yield {
          type: "content_block_delta",
          delta: { type: "text_delta", text: "visible" },
        };
      },
      finalMessage: async () => ({ stop_reason: "end_turn" }),
    });

    const captured = await run();

    expect(textOf(captured.events)).toBe("visible");
    expect(JSON.stringify(captured.events)).not.toContain("internal reasoning");
  });
});

// --- the refusal path -------------------------------------------------------

describe("questions the corpus does not cover", () => {
  it("answers 'no information' without a generation call", async () => {
    // Orthogonal to every chunk, so the best score is below the floor.
    mocks.embedQuery.mockResolvedValue(unit(900));

    const captured = await run();

    expect(mocks.streamFn).not.toHaveBeenCalled();
    expect(textOf(captured.events)).toBe(NO_INFORMATION_ANSWER);
  });

  it("sends an empty citation list, not an error", async () => {
    mocks.embedQuery.mockResolvedValue(unit(900));

    const captured = await run();

    expect(captured.events.some((e) => e.type === "error")).toBe(false);
    expect(captured.events.find((e) => e.type === "citations")).toEqual({
      type: "citations",
      citations: [],
    });
    expect(captured.events.at(-1)).toEqual({ type: "done" });
  });

  it("surfaces a model refusal as an error frame rather than a blank answer", async () => {
    mocks.streamFn.mockReturnValue(fakeStream([], "refusal"));

    const captured = await run();

    expect(captured.events).toEqual([
      {
        type: "error",
        code: "upstream_model",
        message: expect.stringContaining("can't answer"),
      },
    ]);
  });
});

// --- upstream failures ------------------------------------------------------

describe("upstream failures", () => {
  it("reports an embeddings failure with a status, before streaming", async () => {
    mocks.embedQuery.mockRejectedValue(new Error("voyage exploded"));

    const captured = await run();

    expect(captured.status).toBe(502);
    expect(captured.json).toMatchObject({ code: "upstream_embeddings" });
    expect(captured.events).toEqual([]);
  });

  it("reports a generation failure as an SSE error frame", async () => {
    mocks.streamFn.mockImplementation(() => {
      throw new Error("anthropic exploded");
    });

    const captured = await run();

    expect(captured.events).toEqual([
      {
        type: "error",
        code: "upstream_model",
        message: expect.any(String),
      },
    ]);
    expect(captured.ended).toBe(true);
  });

  it.each([
    ["embeddings", () => mocks.embedQuery.mockRejectedValue(new Error("voyage exploded at https://api.voyageai.com?key=secret"))],
    ["generation", () => mocks.streamFn.mockImplementation(() => {
      throw new Error("anthropic exploded with key sk-ant-123");
    })],
  ])("leaks no key, URL or provider detail on a %s failure", async (_label, arrange) => {
    arrange();

    const captured = await run();
    const payload = JSON.stringify({
      json: captured.json,
      events: captured.events,
    });

    expect(payload).not.toContain("sk-ant-123");
    expect(payload).not.toContain("key=secret");
    expect(payload).not.toContain("api.voyageai.com");
    expect(payload).not.toContain("exploded");
    expect(payload).not.toContain("test-ANTHROPIC_API_KEY");
    expect(payload).not.toContain("test-VOYAGE_API_KEY");
  });

  it("stops quietly when the visitor disconnects mid-answer", async () => {
    mocks.streamFn.mockImplementation(() => ({
      async *[Symbol.asyncIterator]() {
        yield {
          type: "content_block_delta",
          delta: { type: "text_delta", text: "partial" },
        };
        // The visitor closes the panel here.
        closeHandlers.forEach((cb) => cb());
        throw Object.assign(new Error("aborted"), { name: "AbortError" });
      },
      finalMessage: async () => ({ stop_reason: "end_turn" }),
    }));

    const captured = await run();

    expect(textOf(captured.events)).toBe("partial");
    expect(captured.events.some((e) => e.type === "error")).toBe(false);
    expect(captured.ended).toBe(true);
  });
});

// --- secret handling --------------------------------------------------------

describe("secrets", () => {
  it("passes the question to the embeddings provider with its own key", async () => {
    await run();

    expect(mocks.embedQuery).toHaveBeenCalledWith(
      "test-VOYAGE_API_KEY",
      "Has Maria worked with Node?",
    );
  });
});
