import { Link } from "react-router-dom";
import type { IChatMessage, ICitation } from "../../types";

interface ICitationsProps {
  citations: ICitation[];
}

const Citations = ({ citations }: ICitationsProps) => {
  if (citations.length === 0) return null;

  return (
    <div className="askCitations">
      <h4 className="askCitations__title">Where this comes from</h4>
      <ul>
        {citations.map((citation) => (
          <li key={citation.citationPath}>
            {/* A router Link, not an anchor: the panel is mounted inside
                RootLayout so these navigate without a full page load. */}
            <Link to={citation.citationPath}>
              {citation.docTitle}
              {citation.heading ? ` — ${citation.heading}` : ""}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

interface ITranscriptProps {
  messages: IChatMessage[];
}

const Transcript = ({ messages }: ITranscriptProps) => (
  /* role="log" + aria-live announces streamed answers to screen readers
     without stealing focus from the input. */
  <ol className="askTranscript" role="log" aria-live="polite" aria-relevant="additions text">
    {messages.map((message) => (
      <li
        key={message.id}
        className={`askTurn askTurn--${message.role}`}
        data-streaming={message.streaming ? "true" : undefined}
      >
        <span className="askTurn__who">
          {message.role === "user" ? "You" : "Assistant"}
        </span>
        <div className="askTurn__body">
          {message.content}
          {message.streaming && (
            <span className="askTurn__caret" aria-hidden="true" />
          )}
        </div>
        {message.citations && <Citations citations={message.citations} />}
      </li>
    ))}
  </ol>
);

export default Transcript;
