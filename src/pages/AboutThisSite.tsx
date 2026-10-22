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
        <span className="list-title">5. Material UI</span>
      </li>
      <li>
        <span className="list-title">6. Font Awesome Library</span>
      </li>
      <li>
        <span className="list-title">
          7. Claude Code &amp; a spec-driven workflow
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

      <li id="ask-assistant">
        <span className="list-title">
          8. &ldquo;Ask about my work&rdquo; &mdash; a grounded RAG assistant
        </span>
        <p>
          The chat panel in the corner answers questions about my work. It is
          retrieval-augmented, not a chatbot with my CV pasted into a prompt:
          every answer is built from Markdown I wrote myself in{" "}
          <code>_content/</code>, and it links back to the section it drew from.{" "}
          <br />
          <br />
          Build time.
          <br /> A script reads the markdown from /_content/ and cuts it at
          headings, so each chunk is one coherent section like "Project X" or
          "Role at Y." That's a better boundary than fixed-size windows, and it
          also gives every chunk a natural link target. Each chunk is sent to
          Voyage AI, which returns an embedding: a list of roughly a thousand
          numbers representing what the text means. Texts about similar things
          get similar lists. The chunks, their vectors, and the name of the
          embedding model are saved into corpus.json, which is deployed with the
          function. In effect, that file is the database.
          <br />
          Query time. <br />A question first passes the cost guards (App Check,
          rate limits, length cap). Then it gets embedded by the same Voyage
          model. This is why the function refuses to start on a model mismatch:
          vectors from two different models live in unrelated coordinate
          systems. Comparing them still produces numbers, but the numbers are
          meaningless. <br />
          <br />
          Next, the function compares the question's vector to every chunk's
          vector using cosine similarity. That measures the angle between two
          vectors: pointing the same way scores near 1, unrelated scores near 0.
          With a few dozen chunks, checking all of them is trivial, so there's
          no need for the approximate-search indexes that vector databases exist
          to provide.
          <br />
        </p>
      </li>
    </ul>
  </section>
);

export default AboutThisPage;
