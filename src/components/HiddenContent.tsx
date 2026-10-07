import { useEffect, useState } from "react";

// HiddenContent.propTypes = {
//   isChildVisible: PropTypes.boolean,
//   children: PropTypes.object,
// };

interface IHiddenContent {
  children: React.ReactNode;
  isChildVisible: boolean;
}

const HiddenContent = ({ children, isChildVisible }: IHiddenContent) => {
  const [isVisible, setIsChildVisible] = useState(false);

  useEffect(() => {
    setIsChildVisible(isChildVisible);
  }, [isChildVisible]);

  let componentClasses = [];

  if (isVisible) {
    componentClasses.push("show");
  } else {
    componentClasses = [];
  }

  return <div className={componentClasses.join(" ")}>{children}</div>;
};

export default HiddenContent;
