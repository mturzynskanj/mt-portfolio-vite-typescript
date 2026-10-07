import { useState } from "react";
import HiddenContent from "./HiddenContent";
import PropTypes from "prop-types";
import { Button } from "@mturzynskanj/ui-react-lib";

interface IProjectItemProps {
  setActiveProject: (id: string) => void;
  activeProject: string | null;
  information: string;
  id: string;
  name: string;
  url: string;
  image: string;
}

const ProjectItem = ({
  setActiveProject,
  activeProject,
  information,
  id,
  name,
  url,
  image,
}: IProjectItemProps) => {
  const [isChildVisible, setIsChildVisible] = useState(false);
  const handleClick = () => {
    // Note: the shared Button component's onClick doesn't forward the native
    // event, so this can no longer stopPropagation() to the parent <ul>'s
    // onClick. Re-setting activeProject to the same id there is a no-op.
    setIsChildVisible((isChildVisible) => !isChildVisible);
  };

  return (
    <li className="item">
      <ul
        className={"collapsed " + (activeProject === id ? " in" : "")}
        onClick={() => setActiveProject(id)}
      >
        <li className="title effect-opacity">{name}</li>
        <li className="body">
          <HiddenContent isChildVisible={isChildVisible}>
            <div className="details">
              <p>
                <span>Website:</span>
                <a href={url} target="_blank" rel="noreferrer">
                  {url}
                </a>
              </p>
              <p>
                <span>My Role:</span>
                {information}
              </p>
            </div>
          </HiddenContent>
          <div className="controls control_off">
            {/* <a href="javascript:void(0)" onClick={handleClick}>
              {isChildVisible ? "Hide Details" : "Show Details"}
            </a> */}
            <Button onClick={handleClick}>
              {" "}
              {isChildVisible ? "Hide Details" : "Show Details"}
            </Button>
          </div>
          <img src={image} />
        </li>
      </ul>
    </li>
  );
};

ProjectItem.propTypes = {
  setActiveProject: PropTypes.func,
  activeProject: PropTypes.string,
  id: PropTypes.string,
  information: PropTypes.string,
  name: PropTypes.string,
  url: PropTypes.string,
  image: PropTypes.string,
};

export default ProjectItem;
