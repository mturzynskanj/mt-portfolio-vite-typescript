import { useState, useRef, useEffect, FormEvent } from "react";
import { getAuth } from "firebase/auth";
import { addDoc, collection } from "firebase/firestore";
import { db } from "../firebase/firebaseConfiguration";
import { uploadProjectImage } from "../firebase/storage";
import CircularProgress from "@mui/material/CircularProgress";
import CustomTextArea from "../sharedComponents/customTextArea";
import CustomInput from "../sharedComponents/customInput";
import ImageUpload from "../sharedComponents/fileUpload";
import ClientFieldGroup from "../sharedComponents/clientFieldGroup";
import Grid from "@mui/material/Grid";
import { toast } from "react-toastify";
import { IClient } from "../types";

interface INewProjectFormData {
  name: string;
  url: string;
  images: File[];
  information: string;
  visible: boolean;
}

const AddNewProject = () => {
  // Held in a ref, not a plain object: adding/removing a client row re-renders,
  // which would otherwise reset the fields already typed into this form.
  const formDataRef = useRef<INewProjectFormData>({
    name: "",
    url: "",
    images: [],
    information: "",
    visible: true,
  });
  const [clients, setClients] = useState<IClient[]>([]);
  const [loading] = useState(false);

  const auth = getAuth();
  const isMounted = useRef(true);

  useEffect(() => {
    if (isMounted.current) {
      // onAuthStateChanged(auth, (user) => {
      //   if (user) {
      //     setFormData({ ...formData, userRef: user.uid });
      //     setLoading(false);
      //   } else {
      //     navigate("/signIn");
      //   }
      // });
    }
    return () => {
      isMounted.current = false;
    };
  }, [isMounted]);

  if (loading) {
    return (
      <div className="flexContainer">
        <CircularProgress />
      </div>
    );
  }

  const handleChange = (value: string | File | null, name: string) => {
    (formDataRef.current as unknown as Record<string, unknown>)[name] = value;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const formData = formDataRef.current;

    const imgUrls = await Promise.all(
      [...formData.images].map((image) =>
        uploadProjectImage(image, auth.currentUser?.uid ?? ""),
      ),
    ).catch(() => {
      toast.error("Image not uploaded");
      return [] as string[];
    });

    const formDataCopy: Record<string, unknown> = {
      ...formData,
      client: clients,
      image: imgUrls[0],
    };

    delete formDataCopy.images;
    await addDoc(collection(db, "projects"), formDataCopy);
    toast.success("Listing Saved....");
  };

  return (
    <section className="page">
      <h2>Add New Project </h2>
      <form onSubmit={onSubmit}>
        <Grid container spacing={2}>
          <Grid item>
            <CustomInput
              name="name"
              label={"Company Name"}
              handleChange={handleChange}
            />
          </Grid>
          <Grid item>
            <CustomInput
              name="url"
              label={"Company Logo"}
              handleChange={handleChange}
            />
          </Grid>
          <Grid item>
            <CustomTextArea
              name="information"
              label={"My Role in this company"}
              handleChange={handleChange}
            />
          </Grid>
          <Grid item>
            <ImageUpload
              type="file"
              name="images"
              label={"Images"}
              accept=".jpg, .png, .jpeg"
              handleChange={handleChange}
              multiple
            />
          </Grid>
          <Grid item>
            <ClientFieldGroup clients={clients} onChange={setClients} />
          </Grid>
        </Grid>
        <Grid item xs={12} md={12} xl={12}>
          <button>Add Project</button>
        </Grid>
      </form>
    </section>
  );
};

export default AddNewProject;
