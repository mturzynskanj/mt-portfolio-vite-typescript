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
    </ul>
  </section>
);

export default AboutThisPage;
