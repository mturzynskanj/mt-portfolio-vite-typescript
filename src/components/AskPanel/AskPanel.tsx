import { useCallback, useEffect, useRef, useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import Transcript from "./Transcript";
import { MAX_QUESTION_CHARS, useAskStream } from "../../customHooks/useAskStream";

/**
 * The "Ask about my work" panel: a fixed launcher plus a slide-up chat panel,
 * mounted once in `RootLayout` so it is available on every page without losing
 * the conversation on navigation.
 *
 * Answers are grounded in authored Markdown under `_content/` and come back
 * from the `ask` Cloud Function as a token stream.
 */

const SUGGESTIONS = [
  "Has Maria worked with Node?",
  "What's her experience with AI engineering?",
  "Which projects used React and TypeScript?",
  "Where has she worked in financial services?",
];

const AskPanel = () => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const { messages, pending, error, ask, retry, abort, lastQuestion } =
    useAskStream();

  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    // Stop paying for an answer nobody is reading. Completed turns survive;
    // only the half-streamed one is dropped, so reopening is consistent.
    abort();
    setOpen(false);
    launcherRef.current?.focus();
  }, [abort]);

  // Opening should land the caret in the input, as a chat panel is expected to.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Escape closes, as for any transient overlay.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  // Keep the newest turn in view as tokens arrive. `scrollIntoView` is not
  // implemented everywhere (jsdom, for one), and auto-scrolling is a nicety —
  // never a reason for the panel to throw.
  useEffect(() => {
    const end = transcriptEndRef.current;
    if (typeof end?.scrollIntoView === "function") {
      end.scrollIntoView({ block: "end" });
    }
  }, [messages]);

  // A failed request hands the question back rather than losing it.
  useEffect(() => {
    if (error && lastQuestion) setDraft(lastQuestion);
  }, [error, lastQuestion]);

  const submit = (question: string) => {
    if (pending) return;
    const trimmed = question.trim();
    if (trimmed.length === 0) return;
    setDraft("");
    void ask(trimmed);
  };

  const tooLong = draft.trim().length > MAX_QUESTION_CHARS;
  const canSubmit = !pending && draft.trim().length > 0 && !tooLong;

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        className="askLauncher"
        aria-expanded={open}
        aria-controls="askPanel"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span className="fa fa-comment" aria-hidden="true" />
        <span className="askLauncher__label">
          {open ? "Close" : "Ask about my work"}
        </span>
      </button>

      {open && (
        <section
          id="askPanel"
          className="askPanel"
          aria-label="Ask about Maria's work"
        >
          <header className="askPanel__header">
            <h3>Ask about my work</h3>
            <button
              type="button"
              className="askPanel__close"
              onClick={close}
              aria-label="Close the assistant"
            >
              &times;
            </button>
          </header>

          <p className="askPanel__framing helperTxt">
            Ask about Maria&rsquo;s projects, skills or experience. Answers come
            only from what she has written up herself, with links to the source.
          </p>

          <div className="askPanel__scroll">
            {messages.length === 0 ? (
              <ul className="askSuggestions">
                {SUGGESTIONS.map((suggestion) => (
                  <li key={suggestion}>
                    <button
                      type="button"
                      className="askSuggestions__item"
                      disabled={pending}
                      onClick={() => submit(suggestion)}
                    >
                      {suggestion}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Transcript messages={messages} />
            )}
            <div ref={transcriptEndRef} />
          </div>

          {pending && (
            <div className="askPanel__pending flexContainer">
              <CircularProgress size={20} aria-label="Finding an answer" />
            </div>
          )}

          {error && (
            <div className="askPanel__error" role="alert">
              <p className="errorMessage">{error}</p>
              <button type="button" onClick={retry} disabled={pending}>
                Try again
              </button>
            </div>
          )}

          <form
            className="askPanel__form"
            onSubmit={(event) => {
              // A native button is used deliberately: the shared library's
              // Button does not forward the event, so it cannot preventDefault.
              event.preventDefault();
              submit(draft);
            }}
          >
            <TextField
              inputRef={inputRef}
              label="Your question"
              size="small"
              fullWidth
              value={draft}
              disabled={pending}
              error={tooLong}
              helperText={
                tooLong
                  ? `That question is a bit long — keep it under ${MAX_QUESTION_CHARS} characters.`
                  : undefined
              }
              onChange={(event) => setDraft(event.target.value)}
            />
            <button type="submit" disabled={!canSubmit}>
              Ask
            </button>
          </form>
        </section>
      )}
    </>
  );
};

export default AskPanel;
