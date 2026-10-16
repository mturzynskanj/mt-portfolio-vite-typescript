const AboutThisPage = () => (
  <section className="page">
    <h2>About this site </h2>
    <ul className="indented-list">
      <strong>This site was created using following technologies:</strong>
      <li>
        <span className="list-title">1. Vitejs</span> - dev server that serves
        source files over native ES modules, with rich built-in features and
        fast Hot Module Replacement (HMR).
      </li>

      <li>
        <span className="list-title">
          2. React, React Hooks, React Router v6
        </span>
        <p>
          This website is implemented as a Single Page Application. <br />
          Projects data is stored as JSON in the Firebase Firestore DB <br />
          Routing of this applications is managed with React Router v6. <br />
          Only Admin of this application can access Profile page. <br />
          From the Profile page, the Admin can edit/add projects that are listed
          in the Portfolio page. <br />
          The authentication of the Admin is based on email and password. <br />
          Admin credentials are stored in Firebase Firestore DB users
          collection.
        </p>
      </li>
      <li>
        <span className="list-title">3. Custom React Components Library</span>
        <p>
          I implemented custom components react library.
          <br />
          Components of this library can be viewed in the storybook.
          <br />
          The components are tested with the react testing library
        </p>
      </li>

      <li>
        <span className="list-title">4. Sass</span>
        <p>
          Layout of the page is implemented with Flexbox. <br />
          For styling and visual effects I used Sass preprocessor.
          <br />I created multiple sass mixin functions that I repeatedly used
          to implement animations and transitions.
        </p>
      </li>
      <li>
        <span className="list-title">
          5. Claude Code &amp; a spec-driven workflow
        </span>
        <p>
          The latest updates to this site were built with Claude Code using a
          spec-driven workflow. <br />
          Every feature starts as a spec in <code>_specs/</code>, followed by an
          implementation plan in <code>_plans/</code>, before any code is
          written. <br />I added custom slash commands to automate that process:{" "}
          <code>/spec</code> turns a short idea into a feature branch and a spec
          file, <code>/component</code> scaffolds a new UI component test-first
          (TDD), and <code>/commit-message</code> drafts a commit message from
          the staged diff. <br />A <code>CLAUDE.md</code> file documents the
          architecture, data model and conventions so the assistant follows the
          same patterns as the rest of the codebase. <br />A PostToolUse hook
          runs Prettier on every edited file, keeping formatting consistent
          automatically. <br />
          The repository is also connected to the Claude GitHub App: mentioning{" "}
          <code>@claude</code> in an issue or pull request triggers a GitHub
          Actions workflow that runs Claude Code to review, fix or implement
          changes directly on GitHub.
        </p>
      </li>
      <li>
        <span className="list-title">6. Material UI</span>
      </li>
      <li>
        <span className="list-title">7. Font Awesome Library</span>
      </li>
      <li id="ask-assistant">
        <span className="list-title">
          8. &ldquo;Ask about my work&rdquo; &mdash; a grounded RAG assistant
        </span>
        <p>
          The chat panel in the corner answers questions about my work. It is
          retrieval-augmented, not a chatbot with my CV pasted into a prompt:
          every answer is built from Markdown I wrote myself in{" "}
          <code>_content/</code>, and it links back to the section it drew
          from. <br />
          <br />
          <strong>Why no vector database.</strong> A build-time script splits
          that Markdown on its heading structure, embeds each section, and
          writes the vectors to a single <code>corpus.json</code> that ships
          inside the Cloud Function. At question time the function embeds the
          question and computes cosine similarity against every chunk in
          memory. For a corpus this size that is a few dozen dot products
          &mdash; well under a millisecond, no query cost, no extra
          infrastructure, and the whole index is reviewable in a git diff.{" "}
          <br />
          Firestore has built-in vector search, and it was the obvious
          alternative. I chose not to use it here because it would add a billed
          read and a network round trip per question, plus a KNN index to
          deploy, in exchange for scaling I do not need. The honest threshold:
          once the corpus outgrows what is comfortable to load into memory on
          every cold start &mdash; call it a few thousand chunks &mdash; or
          once content needs to change without a redeploy, the trade flips and
          Firestore wins. The migration is a small one by design: only one
          module knows how chunks are stored. <br />
          <br />
          <strong>Two providers, on purpose.</strong> Generation runs on Claude
          Opus 5. Anthropic ships no embeddings endpoint, so embeddings come
          from Voyage AI. The index records which embedding model produced it,
          and the function refuses to start if that does not match what it uses
          for queries &mdash; a mismatch is the one failure mode that would
          otherwise pass silently, because the arithmetic still works and only
          the rankings become meaningless. <br />
          <br />
          <strong>How it avoids making things up.</strong> Three mechanisms,
          not one prompt. The system instruction permits answers only from the
          supplied sources and forbids inventing an employer, date or
          technology. A relevance floor sits in front of the model: if the
          best-matching chunk scores too low, the function returns &ldquo;I
          don&rsquo;t have anything on that&rdquo; without a generation call at
          all, so the cheapest path is also the one that cannot fabricate. The
          same floor is applied per chunk, so a question that matches one
          section never drags unrelated sections into the context window. And
          the visitor&rsquo;s question is only ever placed in a user turn,
          never concatenated into the system instruction &mdash; which makes
          prompt injection a structural impossibility rather than something the
          model is asked to resist. <br />
          <br />
          <strong>What bounds the bill.</strong> It is a public endpoint that
          spends money per question, so: Firebase App Check proves the caller
          is really this site, a per-visitor hourly limit and a site-wide daily
          cap live in Firestore, questions are length-capped, conversation
          history is trimmed, and answers are capped at 1,024 output tokens.
          Answers stream over Server-Sent Events rather than a callable
          function, because callable streaming is not in the Firebase JS SDK
          version this site pins, and Hosting buffers responses in a way that
          breaks streaming through a rewrite.
        </p>
      </li>
    </ul>
  </section>
);

export default AboutThisPage;
