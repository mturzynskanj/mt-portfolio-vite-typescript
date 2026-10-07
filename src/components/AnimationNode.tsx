// import { randomColor } from "../utilities";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPenNib,
  faGears,
  faFolderOpen,
  faThumbtack,
} from "@fortawesome/free-solid-svg-icons";

interface IAnimationNode {
  level?: number;
  icon?: string;
  className?: string;
}

export const AnimationNode: React.FC<IAnimationNode> = ({
  level = 20,
  icon,
}) => {
  if (level === 0) {
    return null;
  }

  if (level === 1) {
    switch (icon) {
      case "thumb":
        return <FontAwesomeIcon icon={faThumbtack} />;
      case "gear":
        return <FontAwesomeIcon icon={faGears} />;

      case "pen":
        return <FontAwesomeIcon icon={faPenNib} />;

      case "folder":
        return <FontAwesomeIcon icon={faFolderOpen} />;
    }
  }

  if (level === 2) {
    return (
      <div className="spin" style={{ backgroundColor: "#34495e" }}>
        <AnimationNode icon={icon} level={level - 1} />
      </div>
    );
  }

  return (
    <div className="spin">
      <AnimationNode icon={icon} level={level - 1} className="levels" />
    </div>
  );
};
