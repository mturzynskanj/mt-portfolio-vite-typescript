import { useCallback, useEffect, useRef, useState } from "react";
import { getAppCheckHeader } from "../firebase/appCheck";
import type { IAskTurn, IChatMessage, ICitation } from "../types";

/**
 * Drives one conversation with the ask endpoint.
 *
 * Native `fetch` + `ReadableStream` rather than axios: axios cannot stream a
 * response body in the browser, and `src/customHooks/useFetch.tsx` is both
 * GET-only and broken. Return shape follows `useProjects.ts` for consistency.
 *
 * The endpoint speaks two dialects, and both are handled here:
 *   - a non-2xx response carries a JSON `{ code, message }` body
 *   - a 2xx response is an SSE stream of token/citations/done/error frames
 */

/**
 * Must match `MAX_QUESTION_CHARS` in `functions/src/core/config.ts`. Duplicated
 * rather than shared because the browser bundle and the Node workspace have no
 * common module; the server enforces it regardless, so a drift here only costs
 * a round trip.
 */
export const MAX_QUESTION_CHARS = 500;

/** Prior turns sent as context. The server caps this again. */
const HISTORY_TURNS = 6;

type AskEvent =
  | { type: "token"; text: string }
  | { type: "citations"; citations: ICitation[] }
  | { type: "done" }
  | { type: "error"; code: string; message: string };

const GENERIC_ERROR =
  "Something went wrong reaching the assistant. Please try again.";

let turnId = 0;
const nextId = () => {
  turnId += 1;
  return `turn-${turnId}`;
};

export const useAskStream = () => {
  const [messages, setMessages] = useState<IChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  /** Kept so a failed question can be retried without the visitor retyping. */
  const lastQuestionRef = useRef("");
  const historyRef = useRef<IAskTurn[]>([]);

  const abort = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setPending(false);
    // Drop a half-streamed assistant turn so the transcript stays consistent
    // if the visitor reopens the panel.
    setMessages((previous) =>
      previous.filter((message) => !message.streaming),
    );
  }, []);

  // A panel unmount must not leave a request running or a promise unhandled.
  useEffect(() => () => controllerRef.current?.abort(), []);

  const ask = useCallback(async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (question.length === 0) return;

    if (question.length > MAX_QUESTION_CHARS) {
      setError(
        `That question is a bit long — keep it under ${MAX_QUESTION_CHARS} characters.`,
      );
      return;
    }

    const endpoint = import.meta.env.VITE_ASK_ENDPOINT;
    if (!endpoint) {
      setError("The assistant isn't configured on this build.");
      return;
    }

    lastQuestionRef.current = question;
    setError(null);
    setPending(true);

    const answerId = nextId();
    setMessages((previous) => [
      ...previous,
      { id: nextId(), role: "user", content: question },
      { id: answerId, role: "assistant", content: "", streaming: true },
    ]);

    const controller = new AbortController();
    controllerRef.current = controller;

    /** Replaces the streaming placeholder in place. */
    const updateAnswer = (patch: Partial<IChatMessage>) =>
      setMessages((previous) =>
        previous.map((message) =>
          message.id === answerId ? { ...message, ...patch } : message,
        ),
      );

    const failWith = (message: string) => {
      setError(message);
      // Remove both the placeholder and the question: the question text is
      // handed back to the input by the panel, so it is never lost.
      setMessages((previous) =>
        previous.filter(
          (entry) => entry.id !== answerId && entry.content !== question,
        ),
      );
    };

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(await getAppCheckHeader()),
        },
        body: JSON.stringify({
          question,
          history: historyRef.current.slice(-HISTORY_TURNS),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        failWith(body?.message ?? GENERIC_ERROR);
        return;
      }
      if (!response.body) {
        failWith(GENERIC_ERROR);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";
      let citations: ICitation[] = [];
      let streamError: string | null = null;

      const handleFrame = (frame: string) => {
        for (const line of frame.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          let event: AskEvent;
          try {
            event = JSON.parse(line.slice(6)) as AskEvent;
          } catch {
            continue; // a partial or malformed frame is not worth failing over
          }

          if (event.type === "token") {
            answer += event.text;
            updateAnswer({ content: answer });
          } else if (event.type === "citations") {
            citations = event.citations;
          } else if (event.type === "error") {
            streamError = event.message;
          }
        }
      };

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        // SSE frames are blank-line delimited; the tail may be incomplete.
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        frames.forEach(handleFrame);
      }
      if (buffer.trim().length > 0) handleFrame(buffer);

      if (streamError) {
        failWith(streamError);
        return;
      }

      updateAnswer({ content: answer, citations, streaming: false });
      historyRef.current = [
        ...historyRef.current,
        { role: "user" as const, content: question },
        { role: "assistant" as const, content: answer },
      ].slice(-HISTORY_TURNS);
    } catch (caught) {
      // An abort is a deliberate cancellation, not a failure to report.
      const aborted =
        controller.signal.aborted ||
        (caught instanceof DOMException && caught.name === "AbortError");
      if (!aborted) failWith(GENERIC_ERROR);
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setPending(false);
      }
    }
  }, []);

  const retry = useCallback(() => {
    if (lastQuestionRef.current) void ask(lastQuestionRef.current);
  }, [ask]);

  return {
    messages,
    pending,
    error,
    ask,
    retry,
    abort,
    /** The question that failed, so the panel can restore it to the input. */
    lastQuestion: lastQuestionRef.current,
  };
};
