import { useMemo, useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import { useProjects } from "../customHooks/useProjects";
import EditProjectListItem from "../components/EditProjectListItem";

type SortOrder = "asc" | "desc";
type VisibilityFilter = "all" | "visible" | "hidden";

const displayName = (name?: string) => name || "Untitled Project";

const EditExistingProjects = () => {
  const { projects, loading, error } = useProjects();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [visibilityFilter, setVisibilityFilter] =
    useState<VisibilityFilter>("all");

  const visibleProjects = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return projects
      .filter(({ data }) => {
        if (visibilityFilter === "visible" && !data.visible) return false;
        if (visibilityFilter === "hidden" && data.visible) return false;
        return displayName(data.name).toLowerCase().includes(term);
      })
      .sort((a, b) => {
        const comparison = displayName(a.data.name).localeCompare(
          displayName(b.data.name),
        );
        return sortOrder === "asc" ? comparison : -comparison;
      });
  }, [projects, searchTerm, sortOrder, visibilityFilter]);

  return (
    <section className="page">
      <h2>Edit Existing Projects</h2>

      <div className="projectFilterBar">
        <TextField
          label="Search projects"
          size="small"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <TextField
          select
          label="Sort by name"
          size="small"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as SortOrder)}
        >
          <MenuItem value="asc">A–Z</MenuItem>
          <MenuItem value="desc">Z–A</MenuItem>
        </TextField>
        <TextField
          select
          label="Visibility"
          size="small"
          value={visibilityFilter}
          onChange={(e) =>
            setVisibilityFilter(e.target.value as VisibilityFilter)
          }
        >
          <MenuItem value="all">All</MenuItem>
          <MenuItem value="visible">Visible</MenuItem>
          <MenuItem value="hidden">Hidden</MenuItem>
        </TextField>
      </div>

      {loading && (
        <div className="flexContainer">
          <CircularProgress />
        </div>
      )}

      {!loading && error && <p className="errorMessage">{error}</p>}

      {!loading && !error && projects.length === 0 && (
        <p>You have no projects yet. Add a new project to get started.</p>
      )}

      {!loading && !error && projects.length > 0 && (
        <ul className="editProjectList">
          {visibleProjects.map(({ id, data }) => (
            <EditProjectListItem
              key={id}
              id={id}
              name={data.name}
              visible={data.visible}
            />
          ))}
        </ul>
      )}

      {!loading &&
        !error &&
        projects.length > 0 &&
        visibleProjects.length === 0 && <p>No projects match your filters.</p>}
    </section>
  );
};

export default EditExistingProjects;
