import { useState, useRef, useEffect, FormEvent } from "react";
import { getAuth } from "firebase/auth";
import {
  getStorage,
  ref,
  uploadBytesResumable,
  getDownloadURL,
} from "firebase/storage";
import { addDoc, collection } from "firebase/firestore";
import { db } from "../firebase/firebaseConfiguration";
import { v4 as uuidv4 } from "uuid";
import CircularProgress from "@mui/material/CircularProgress";
import CustomTextArea from "../sharedComponents/customTextArea";
import CustomInput from "../sharedComponents/customInput";
import ImageUpload from "../sharedComponents/fileUpload";
import Grid from "@mui/material/Grid";
import { toast } from "react-toastify";

interface INewProjectFormData {
  name: string;
  url: string;
  images: File[];
  information: string;
  visible: boolean;
}

const AddNewProject = () => {
  const formData: INewProjectFormData = {
    name: "",
    url: "",
    images: [],
    information: "",
    visible: true,
  };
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
    if (name === "images") {
      console.log("what is value for images", value);
    }
    (formData as unknown as Record<string, unknown>)[name] = value;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();

    // store image in firebase
    const storeImage = async (image: File): Promise<string> => {
      return new Promise((resolve, reject) => {
        const storage = getStorage();
        const fileName = `${auth.currentUser?.uid}-${image.name}-${uuidv4()}`;
        const storageRef = ref(storage, "images/" + fileName);
        const uploadTask = uploadBytesResumable(storageRef, image);
        uploadTask.on(
          "state_changed",
          (snapshot) => {
            // Observe state change events such as progress, pause, and resume
            switch (snapshot.state) {
              case "paused":
                break;
              case "running":
                console.log("Upload is running");
                break;
            }
          },
          (error) => {
            reject(error);
          },
          () => {
            // Handle successful uploads on complete
            // For instance, get the download URL: https://firebasestorage.googleapis.com/...
            getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
              resolve(downloadURL);
            });
          }
        );
      });
    };

    const imgUrls = await Promise.all(
      [...formData.images].map((image) => storeImage(image))
    ).catch(() => {
      toast.error("Image not uploaded");
      return [] as string[];
    });

    const formDataCopy: Record<string, unknown> = {
      ...formData,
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
        </Grid>
        <Grid item xs={12} md={12} xl={12}>
          <button>Add Project</button>
        </Grid>
      </form>
    </section>
  );
};

export default AddNewProject;
