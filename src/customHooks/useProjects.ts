import { useCallback, useEffect, useState } from "react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "../firebase/firebaseConfiguration";
import { IProject, IProjectData } from "../types";

export const useProjects = () => {
  const [projects, setProjects] = useState<IProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = query(collection(db, "projects"), orderBy("id", "asc"));
      const querySnap = await getDocs(q);
      const fetched: IProject[] = [];
      querySnap.forEach((doc) => {
        fetched.push({ id: doc.id, data: doc.data() as IProjectData });
      });
      setProjects(fetched);
    } catch {
      setError("Could not load projects. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  return { projects, loading, error, refetch: fetchProjects };
};
