import { NavLink } from "react-router-dom";
import { AnimationNode } from "../components/AnimationNode.tsx";
// import { prettyDate } from "fitfab-ui";

// console.log("what is prettyDate", prettyDate);

const LandingPage = () => {
  return (
    <section className={["page", "home"].join(" ")} style={{}}>
      <div className="flex-container">
        <h2>Better, Faster, Cleaner Code </h2>
      </div>
      <section className="spinning-nav">
        <div className="spinner-block">
          <div className="icon-wrap">
            <NavLink className="effect-opacity " to="/aboutThisSite">
              <AnimationNode icon="thumb" />

              {/* <div className="effect-spin">
                <i className="fa a-thumb-tackf"></i>
              </div> */}
              <div className="md-txt">
                {" "}
                About this site <i className="fa fa-caret-right"></i>
              </div>
            </NavLink>
          </div>
        </div>
        <div className="spinner-block">
          <div className="icon-wrap">
            <NavLink className="effect-opacity" to="/aboutMe">
              <AnimationNode icon="pen" />
              {/* <div className="effect-spin">
                <i className="fa fa-user"></i>
              </div> */}
              <div className="md-txt">
                About Me <i className="fa fa-caret-right"></i>
              </div>
            </NavLink>
          </div>
        </div>
        <div className="spinner-block">
          <div className="icon-wrap">
            <NavLink className="effect-opacity" to="/resume">
              <AnimationNode icon="folder" />
              {/* <div className="effect-spin">
                <i className="fa fa-thumbs-o-up"></i>
              </div> */}
              <div className="md-txt">
                {" "}
                My Resume <i className="fa fa-caret-right"></i>
              </div>
            </NavLink>
          </div>
        </div>
        <div className="spinner-block">
          <div className="icon-wrap">
            <NavLink className="effect-opacity" to="/portfolio">
              <AnimationNode icon="gear" />
              {/* <div className="effect-spin">
                <i className="fa fa-gears"></i>
              </div> */}
              <div className="md-txt">
                {" "}
                My Portfolio <i className="fa fa-caret-right"></i>
              </div>
            </NavLink>
          </div>
        </div>
      </section>
    </section>
  );
};

export default LandingPage;
