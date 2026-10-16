import { useEffect, useState } from "react";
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
  /**
   * The Firestore document id, used only for the anchor a citation link
   * targets. Distinct from `id`, which is the document's own ordering field and
   * is what the accordion's open/closed state keys on.
   */
  docId?: string;
  /**
   * Set when the page was opened at this project's anchor — e.g. a citation
   * link from the ask panel pointing at `/portfolio#project-<docId>`. Details
   * are gated by two independent pieces of state, so arriving by link has to
   * drive this one as well as `activeProject`.
   */
  initiallyExpanded?: boolean;
}

const ProjectItem = ({
  setActiveProject,
  activeProject,
  information,
  id,
  name,
  url,
  image,
  docId,
  initiallyExpanded = false,
}: IProjectItemProps) => {
  const [isChildVisible, setIsChildVisible] = useState(initiallyExpanded);

  // The hash can change after mount (a second citation click while already on
  // /portfolio), which the initial state alone would miss.
  useEffect(() => {
    if (initiallyExpanded) setIsChildVisible(true);
  }, [initiallyExpanded]);

  const handleClick = () => {
    // Note: the shared Button component's onClick doesn't forward the native
    // event, so this can no longer stopPropagation() to the parent <ul>'s
    // onClick. Re-setting activeProject to the same id there is a no-op.
    setIsChildVisible((isChildVisible) => !isChildVisible);
  };

  return (
    // The anchor citation links target; nothing emitted an id per project
    // before, so `/portfolio#project-<docId>` had nowhere to land.
    <li className="item" id={docId ? `project-${docId}` : undefined}>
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
  docId: PropTypes.string,
  initiallyExpanded: PropTypes.bool,
};

export default ProjectItem;
