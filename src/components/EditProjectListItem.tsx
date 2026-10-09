import { Link } from "react-router-dom";

interface IEditProjectListItemProps {
  id: string;
  name?: string;
  visible?: boolean;
}

const EditProjectListItem = ({
  id,
  name,
  visible,
}: IEditProjectListItemProps) => {
  return (
    <li className="editProjectRow">
      <Link to={`/editExistingProject/${id}`}>{name || "Untitled Project"}</Link>
      {!visible && <span className="helperTxt"> (hidden)</span>}
    </li>
  );
};

export default EditProjectListItem;
