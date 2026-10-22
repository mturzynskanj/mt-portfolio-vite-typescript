import cat_11 from "../images/cat_11.png";
import backyard_2023 from "../images/backyard_2023_1.jpg";
import spring_backyard_2022 from "../images/spring_backyard_2022.jpg";
import backyard_2023_2 from "../images/backyard_2023_2.jpg";
import backyard_2023_4 from "../images/backyard_2023_4.jpg";
import mexican_sunflower from "../images/mexican_sunflower.png";
import sunflower from "../images/sunflower.png";
import orange_cat from "../images/orange_cat.png";
import franky from "../images/franky.png";
import cat4 from "../images/cat4.jpg";
import cat6 from "../images/cat6.png";
import cat7 from "../images/cat_7.png";
import cats_2_21_1 from "../images/cats_2_21_1.png";
import cats_2_21_2 from "../images/cats_2_21_2.png";
import cats_2_21_3 from "../images/cats_2_21_3.png";
import cats_2_21_4 from "../images/cats_2_21_4.png";
import { Carousel } from "@mturzynskanj/ui-react-lib";
/*comments 2*/

const AboutMe = () => {
  return (
    <section className="page">
      <h2 id="intro">Hi, I'm Maria Turzynska — a Full Stack Engineer</h2>
      <div className="about-me-wrapper">
        <ul className="indented-list">
          <p id="about-approach">
            I'm a full-stack engineer who loves designing and building user
            interfaces. I care about how software feels, not just whether it
            works: how one page flows into the next, how elements align, and
            whether the design stays consistent across every screen.
          </p>
          <p id="about-ai-engineering">
            Lately I've been focused on AI engineering: building
            retrieval-augmented generation (RAG) pipelines that ground LLM
            answers in real data, giving models tools so they can take actions
            and call APIs, building MCP (Model Context Protocol) servers that
            connect AI assistants to external systems, and creating custom slash
            commands that automate repeatable development workflows. I enjoy the
            space where these meet: making AI features that are genuinely
            useful, reliable, and pleasant to use.
          </p>

          <p id="about-design-decisions">
            I helped shape design decisions related to performance while
            accounting for the needs of end users and businesses. I would always
            take on the initiative to research multiple UI options and put forth
            the best technical solution that simplified the user’s workflow.
          </p>
          <li>
            <span className="list-title">Hobbies</span>
            <p>
              {" "}
              Gardening - I transformed a lawn only backyard to an oasis for
              many birds and butterflies.
            </p>

            <Carousel>
              <div className="flex-item">
                <img src={backyard_2023} alt="c" />
              </div>
              <div className="flex-item">
                <img src={spring_backyard_2022} alt="c" />
              </div>
              <div className="flex-item">
                <img src={backyard_2023_2} alt="c" />
              </div>
              <div className="flex-item">
                <img src={backyard_2023_4} alt="c" />
              </div>
              <div className="flex-item">
                <img src={mexican_sunflower} alt="c" />
              </div>
              <div className="flex-item">
                <img src={sunflower} alt="c" />
              </div>
            </Carousel>
            <p></p>
            <p></p>
            <p>
              I volunteer in no kill animal shelter - helping these little
              'furry monsters' to find forever home.{" "}
            </p>
            <Carousel>
              <div className="flex-item">
                <img src={cat_11} alt="c" />
              </div>
              <div className="flex-item">
                <img src={orange_cat} alt="c" />
              </div>
              <div className="flex-item">
                <img src={franky} alt="c" />
              </div>
              <div className="flex-item">
                <img src={cat4} alt="c" />
              </div>
              <div className="flex-item">
                <img src={cat6} alt="c" />
              </div>
              <div className="flex-item">
                <img src={cat7} alt="c" />
              </div>

              <div className="flex-item">
                <img src={cats_2_21_1} alt="c" />
              </div>

              <div className="flex-item">
                <img src={cats_2_21_2} alt="c" />
              </div>

              <div className="flex-item">
                <img src={cats_2_21_3} alt="c" />
              </div>
              <div className="flex-item">
                <img src={cats_2_21_4} alt="c" />
              </div>
            </Carousel>
          </li>

          <li>
            <span className="list-title">Weaknesses</span>
            <p>Chooocooolate !!!</p>
          </li>
        </ul>
      </div>
    </section>
  );
};

export default AboutMe;
