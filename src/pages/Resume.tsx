const Resume = () => {
  return (
    <section className="page">
      <div>
        <section className="resume">
          <section className="panel">
            <h2>RESUME</h2>
            <h3>MARIA TURZYNSKA</h3>
            <p> 0-126 Yerger Rd.</p>
            <p> Fair Lawn, NJ 07410 </p>
            <p>tel: (201) 300-6127 cell: (201) 398-8954</p>
            <p> email: mturzynskanj@gmail.com </p>
          </section>

          <section className="panel" id="summary">
            <h3>
              <strong>SUMMARY</strong>
            </h3>
            <p>
              Full-stack developer with strong experience in object-oriented
              design and modern JavaScript frameworks, skilled in designing and
              building clean, intuitive, and consistent user interfaces.
              <br />
              Focused on AI engineering: building retrieval-augmented generation
              (RAG) pipelines, giving models tools to take actions and call
              APIs, implementing MCP servers that connect AI assistants to
              external systems, and automating development workflows with Claude
              Code.
              <br />
              Meticulous about visual alignment and design consistency, with a
              practice of evaluating multiple implementation options for each
              feature and incorporating user feedback to deliver the best
              possible experience.
              <br />
              Experienced in DevOps practices including Harness.io CI/CD
              pipeline customization, automated Playwright test execution via
              HyperExecute, and containerized deployments to OpenShift Container
              Platform (OCP) using Helm-based Kubernetes configuration
              management. <br />
              Comfortable owning the full delivery lifecycle — from front-end
              architecture to test automation and deployment
              infrastructure.{" "}
            </p>
          </section>

          <section className="panel extra-spacing " id="skills">
            <h3>TECHNICAL SKILLS</h3>
            <p>
              <strong>Programming Languages and Libraries:</strong>
              <br />
              Javascript, Typescript, Rxjs, Npm, Node.js, Next.js, Ag-grid{" "}
              <br />
              React.js, React Hooks, React Query, React Router 6, Redux.js,
              Jest, React Testing Library, Monorepo, <br />
              CSS3, Flexbox, Sass, JSS, Material UI <br />
              D3.js
              <br />
              Testing: React Testing Library, Playwright (fixtures, page
              objects)
            </p>
            <p id="skills-ai-engineering">
              <strong>AI Engineering:</strong>
              <br />
              Retrieval-augmented generation (RAG) pipelines grounding LLM
              answers in real data
              <br />
              Tool use / function calling so models can take actions and call
              APIs
              <br />
              MCP (Model Context Protocol) servers connecting AI assistants to
              external systems
              <br />
              Claude Code with a spec-driven workflow: custom slash commands to
              automate repeatable development tasks, a CLAUDE.md conventions
              file, PostToolUse hooks, and the Claude GitHub App running code
              review and fixes from GitHub Actions
            </p>

            <p>
              <strong>DevOps</strong>
              <br />
              Harness.io pipeline customization, HyperExecute (automated
              Playwright execution, secrets management), Octane API integration,
              Helm/values.yaml, OpenShift (OCP) deployments
            </p>

            <p>
              <strong>Testing:</strong>
              <br />
              Playwright (API and E2E testing), Jest, React Testing Library
              <br />
            </p>

            <p>
              <strong>Application Build and Task Tools:</strong>
              <br />
              Webpack, Jenkins, Github, CI/CD, Harness.io, OpenShift Containers
              Platform (OCP)
            </p>
            <p>
              <strong>Test Reporting & Traceability:</strong>
              <br />
              Micro Focus ALM Octane
            </p>
            <p>
              <strong>Operating Systems:</strong>
              <br />
              Windows, Linux, Mac Os
            </p>

            <p>
              <strong>Software:</strong>
              <br />
              Visual Studio Code, Charles Web Debugging Proxy, Postman
            </p>

            <section className="panel" id="education">
              <h3>EDUCATION</h3>
              <p>
                Master of Science in Computer Science, Lehman College (CUNY), NY
              </p>

              <p>
                Master of Engineering in Civil Engineering, Gdańsk University of
                Technology, Gdańsk, Poland
              </p>
            </section>
            <section className="panel" id="experience">
              <h3>EXPERIENCE</h3>
              <h4 className="mar-tb-15" id="experience-wells-fargo">
                Wells Fargo, April 2024 - August 2026
              </h4>
              <p>
                Built a React-based dashboard visualizing data compliance across
                data at rest (DARE) and data in motion (DIME), including
                encryption status and data classification.
              </p>
              <p>
                Developed multiple reusable React components utilized across
                multiple pages, improving development consistency and reducing
                duplication.
              </p>
              <p>
                Implemented a data compliance remediation flow comprising 3
                steps, enabling users to perform individual or bulk updates
                through a clear and intuitive user interface.
              </p>
              <p>
                Implemented end-to-end and API test coverage using Playwright
                library.
              </p>
              <p>
                Built Harness CD pipelines for deploying containerized
                applications to OpenShift, defining custom input sets and
                configuration values to support multiple deployment environments
              </p>
              <p>
                Integrated Playwright test execution into the CI/CD pipeline
                using HyperExecute and Harness, enabling automated test runs
                triggered directly from code pushes.
              </p>
              <p>
                Configured pipeline result reporting into Micro Focus Octane for
                centralized test visibility and traceability across teams.
              </p>

              <h4 className="mar-tb-15" id="experience-royal-bank-of-canada">
                Royal Bank of Canada, July 2018 - July 2023
              </h4>
              <p>
                Transitioned multiple applications from a legacy system to a
                modern HTML5 stack: React.js, Redux.js, Material UI, Node.js
              </p>
              <p>
                Designed, and implemented a front-end trading application with
                high-frequency real-time grid updates.
              </p>
              <p>
                Advocated a configuration driven UI development (CDD) which
                allows the customization of the UI for different user cases or
                user groups without extensive code changes.{" "}
              </p>
              <p>
                Utilized ag-grid library to build high-performance interactive
                grids with many customized features - cell editor, cell
                renderers, filters, grouping, tool panels, tooltips, and custom
                views.
              </p>
              <p>
                Worked with Solace Event Broker for real-time cross applications
                messaging.
              </p>
              <p>
                Utilized OpenFin Api (Bus, Channels) for real-time data passing
                between applications, openfin notifications, and custom openfin
                windows.{" "}
              </p>
              <p>
                Build reusable react components as npm modules to be consumed
                across multiple applications to ensure clean and consistent UI
                interfaces.
              </p>

              <h4 className="mar-tb-15" id="experience-webmd">
                WebMD, NYC, January 2016 - October 2017
              </h4>
              <p>Built responsive video websites with Akamai Video Platform</p>
              <p>Extended existing platform with new AMD modules</p>
              <p>
                Optimized grunt build proccess with r.js to combine javascript
                files into one file to improve website performance
              </p>
              <p>Built object oriented jquery plugins</p>
              <p>
                Helped shape design decisions related to performance and user
                experience{" "}
              </p>
              <p>Created comprehensive products documentation on Confluence </p>

              <h4 className="mar-tb-15" id="experience-federal-reserve-bank">
                Federal Reserve Bank, NYC, November 2014 - August 2015
              </h4>
              <p>
                Built responsive web application with Backbone Marionette and
                D3.js library
              </p>
              <p>
                {" "}
                Built prototype application for mobile devices with Backbone and
                D3.js tree layout api
              </p>
              <p>Upgraded internal framework with Bootstrap 3 </p>

              <h4 className="mar-tb-15" id="experience-integrative-nutrition">
                Institute for Integrative Nutrition, New York, User Interface
                Engineer, November 2013 - August 2014
              </h4>

              <p>
                Created responsive website using Bootstrap 3, Less and jQuery
              </p>
              <p>
                Utilized google analytics API to generate page views, events and
                ecommerce transactions reports
              </p>
              <p>Utilized social media API ( facebook, twiter)</p>
              <p>
                Implemented client side form validation with Angular directives
              </p>
              <p>Used GIT versioning system</p>

              <h4 className="mar-tb-15" id="experience-equinox">
                Equinox , New York, User Interface developer , August 2010 -
                October 2013
              </h4>

              <p>
                Created mobile website with Responsive Web Design using
                Bootstrap 3
              </p>
              <p>
                Implemented restful modular application using javascript
                Backbone MVC framework, Grunt and Grunt-bbb
              </p>
              <p>
                Utilized various HTML5 API’s - local storage, drag and drop,
                offline mode{" "}
              </p>
              <p>Created jQuery object oriented plugins</p>
              <p>
                Implemented javascript publisher/subscriber pattern for very
                rich UI application
              </p>
              <p>
                Transformed PSD’s into cross browser compatible and valid
                HTML5/CSS3
              </p>
              <p>Created animated widgets with Raphael JS Library</p>
              <p>
                Insured cross browser and device compatibility – for Windows and
                Mac environments
              </p>
              <p>
                Created html emails that render properly in desktop and mobile
                devices
              </p>

              <h4 className="mar-tb-15" id="experience-redcats-usa">
                Redcats USA, New York UI developer , February 2008 - March
                2010{" "}
              </h4>

              <p>
                Developed front-end web technologies that implemented a
                high-quality user experience for European e-commerce websites
                designed in .NET environment.
              </p>
              <p>
                Transformed design mockup into cross browser compatible and
                valid XHTML/CSS layouts and implemented dynamic elements using
                JavaScript, AJAX and Jquery{" "}
              </p>
              <p>
                Analyzed web site response time and explored different factors
                that affect web page speed. Worked with a team on optimizing
                structure, design and graphics of the websites to improve
                response time.{" "}
              </p>

              <h4 className="mar-tb-15" id="experience-hertz">
                {" "}
                Hertz, Park Ridge, NJ, UI developer, June 2007 - January 2008
              </h4>

              <p>
                Designed and updated web sites using Dreamweaver, CSS2, DOM and
                JavaScript
              </p>
              <p>Converted html code to valid and well formed xhtml</p>
              <p>
                Tested websites on multiple browsers and corrected CSS code to
                achieve cross compatibility
              </p>

              <h4 className="mar-tb-15" id="experience-freelance">
                Freelance UI Developer (2006 - 2007)
              </h4>

              <p>
                Created and updated web sites using Dreamweaver MX, JavaScript ,
                Photoshop.{" "}
              </p>
              <p>
                Created artwork, digitally modified photography, and optimized
                images.
              </p>
              <p>
                Used CSS to control the presentation of the website for
                different media.
              </p>
              <p>Designed animated banners by utilizing Flash MX </p>

              <h4 className="mar-tb-15" id="experience-lehman-college">
                Assistant, Lehman College Spring 2003
              </h4>
              <p>
                Responsibilities included mentoring Students, tutoring Java and
                helping students with troubleshooting assignments.
              </p>
            </section>
          </section>
        </section>
      </div>
    </section>
  );
};

export default Resume;
