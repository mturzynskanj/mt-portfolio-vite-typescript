import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "../firebase/firebaseConfiguration";
import CircularProgress from "@mui/material/CircularProgress";
import ProjectItem from "./ProjectItem.js";
import _ from "lodash";
import { IProject, IProjectData } from "../types";

/**
 * Reads a `#project-<docId>` hash, as produced by an ask-panel citation link.
 * Returns null for any other hash so unrelated anchors are left alone.
 *
 * The anchor keys on the Firestore *document* id, not the document's own `id`
 * field — the latter is an ordering sequence that can be reused or renumbered,
 * which is no basis for a durable link.
 */
const projectDocIdFromHash = (hash: string): string | null => {
  const match = /^#project-(.+)$/.exec(hash);
  return match ? match[1] : null;
};

const ProjectList = () => {
  const [projects, setProjects] = useState<IProject[] | null>(null);
  const [activeProject, setActiveProject] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { hash } = useLocation();
  const citedDocId = projectDocIdFromHash(hash);

  useEffect(() => {
    const fetchListings = async () => {
      try {
        const listingsRef = collection(db, "projects");
        // set query
        const q = query(listingsRef, orderBy("id", "asc"));
        // execute query
        const querySnap = await getDocs(q);
        const projects: IProject[] = [];
        querySnap.forEach((doc) => {
          return projects.push({
            id: doc.id,
            data: doc.data() as IProjectData,
          });
        });
        setProjects(projects);
        setLoading(false);
      } catch (e) {
        console.log("error is", e);
      }
    };
    fetchListings();
  }, []);

  // Arriving at a citation link should open that project, not merely scroll to
  // it. The accordion keys on the document's `id` field, so the cited document
  // id has to be translated once the list has loaded.
  useEffect(() => {
    if (!citedDocId || !projects) return;
    const cited = projects.find((project) => project.id === citedDocId);
    if (cited) setActiveProject(cited.data.id);
  }, [citedDocId, projects]);

  if (loading) {
    return (
      <div className="flexContainer">
        <CircularProgress />
      </div>
    );
  }

  return (
    <div id="projects">
      <ul id="project_list">
        {_.map(projects, ({ data, id }) => {
          return (
            <ProjectItem
              key={id}
              {...data}
              docId={id}
              setActiveProject={setActiveProject}
              activeProject={activeProject}
              initiallyExpanded={citedDocId === id}
            />
          );
        })}
      </ul>
    </div>
  );
};

export default ProjectList;
