import { useEffect, useState, FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getAuth } from "firebase/auth";
import { doc, updateDoc, deleteDoc } from "firebase/firestore";
import { getStorage, ref, deleteObject } from "firebase/storage";
import { db } from "../firebase/firebaseConfiguration";
import { uploadProjectImage } from "../firebase/storage";
import CircularProgress from "@mui/material/CircularProgress";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import CustomInput from "../sharedComponents/customInput";
import CustomTextArea from "../sharedComponents/customTextArea";
import ImageUpload from "../sharedComponents/fileUpload";
import ClientFieldGroup from "../sharedComponents/clientFieldGroup";
import { useProject } from "../customHooks/useProject";
import { IClient } from "../types";
import { toast } from "react-toastify";

interface IEditProjectFormData {
  name: string;
  url: string;
  information: string;
  visible: boolean;
  client: IClient[];
  image: string;
}

const EditProject = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const auth = getAuth();
  const { project, loading, error } = useProject(id);

  const [formData, setFormData] = useState<IEditProjectFormData | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!project) return;
    setFormData({
      name: project.data.name ?? "",
      url: project.data.url ?? "",
      information: project.data.information ?? "",
      visible: project.data.visible ?? true,
      client: project.data.client ?? [],
      image: project.data.image ?? "",
    });
  }, [project]);

  const handleChange = (value: string | File | null, name: string) => {
    if (name === "image") {
      setImageFile(value instanceof File ? value : null);
      return;
    }
    setFormData((prev) =>
      prev ? { ...prev, [name]: value as string } : prev,
    );
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formData || !id) return;

    setSaving(true);
    try {
      let finalImageUrl = formData.image;
      if (imageFile) {
        finalImageUrl = await uploadProjectImage(
          imageFile,
          auth.currentUser?.uid ?? "",
        );
      }
      await updateDoc(doc(db, "projects", id), {
        name: formData.name,
        url: formData.url,
        information: formData.information,
        visible: formData.visible,
        client: formData.client,
        image: finalImageUrl,
      });
      setFormData({ ...formData, image: finalImageUrl });
      setImageFile(null);
      toast.success("Project updated");
    } catch {
      toast.error("Could not save your changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!id) return;
    setConfirmingDelete(false);
    try {
      await deleteDoc(doc(db, "projects", id));
      if (formData?.image) {
        // Orphaning the stored image is preferable to failing a delete that
        // already removed the document.
        try {
          await deleteObject(ref(getStorage(), formData.image));
        } catch {
          /* best effort */
        }
      }
      toast.success("Project deleted");
      navigate("/editExistingProject");
    } catch {
      toast.error("Could not delete this project. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="flexContainer">
        <CircularProgress />
      </div>
    );
  }

  if (error || !formData) {
    return (
      <section className="page">
        <h2>Edit Project</h2>
        <p className="errorMessage">{error ?? "Project not found."}</p>
      </section>
    );
  }

  return (
    <section className="page">
      <h2>Edit Project</h2>
      <form onSubmit={onSubmit}>
        <Grid container spacing={2}>
          <Grid item>
            <CustomInput
              name="name"
              label={"Company Name"}
              defaultValue={formData.name}
              handleChange={handleChange}
            />
          </Grid>
          <Grid item>
            <CustomInput
              name="url"
              label={"Company Logo"}
              defaultValue={formData.url}
              handleChange={handleChange}
            />
          </Grid>
          <Grid item>
            <CustomTextArea
              name="information"
              label={"My Role in this company"}
              defaultValue={formData.information}
              handleChange={handleChange}
            />
          </Grid>
          <Grid item>
            <ImageUpload
              type="file"
              name="image"
              label={"Project Image"}
              accept=".jpg, .png, .jpeg"
              required={false}
              existingImageUrl={formData.image}
              handleChange={handleChange}
            />
          </Grid>
          <Grid item>
            <ClientFieldGroup
              clients={formData.client}
              onChange={(client) =>
                setFormData((prev) => (prev ? { ...prev, client } : prev))
              }
            />
          </Grid>
          <Grid item>
            <FormControlLabel
              control={
                <Checkbox
                  checked={formData.visible}
                  onChange={(e) =>
                    setFormData((prev) =>
                      prev ? { ...prev, visible: e.target.checked } : prev,
                    )
                  }
                />
              }
              label="Visible on the public portfolio"
            />
          </Grid>
        </Grid>
        <Grid item xs={12} md={12} xl={12}>
          <button disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </button>
          <button
            type="button"
            className="deleteBtn"
            onClick={() => setConfirmingDelete(true)}
          >
            Delete Project
          </button>
        </Grid>
      </form>

      <Dialog
        open={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
      >
        <DialogTitle>Delete project</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete this project? This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <button type="button" onClick={() => setConfirmingDelete(false)}>
            Cancel
          </button>
          <button type="button" onClick={onDelete}>
            Delete
          </button>
        </DialogActions>
      </Dialog>
    </section>
  );
};

export default EditProject;
