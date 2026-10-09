import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase/firebaseConfiguration";
import { IProject, IProjectData } from "../types";

export const useProject = (id?: string) => {
  const [project, setProject] = useState<IProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchProject = async () => {
      if (!id) {
        setProject(null);
        setError("Project not found.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const snap = await getDoc(doc(db, "projects", id));
        if (cancelled) return;
        if (!snap.exists()) {
          setProject(null);
          setError("Project not found.");
        } else {
          setProject({ id: snap.id, data: snap.data() as IProjectData });
        }
      } catch {
        if (!cancelled) {
          setProject(null);
          setError("Could not load this project. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchProject();
    return () => {
      cancelled = true;
    };
  }, [id]);

  return { project, loading, error };
};
