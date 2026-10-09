import {
  getStorage,
  ref,
  uploadBytesResumable,
  getDownloadURL,
} from "firebase/storage";
import { v4 as uuidv4 } from "uuid";

export const uploadProjectImage = (
  image: File,
  uid: string,
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const storage = getStorage();
    const fileName = `${uid}-${image.name}-${uuidv4()}`;
    const storageRef = ref(storage, "images/" + fileName);
    const uploadTask = uploadBytesResumable(storageRef, image);
    uploadTask.on(
      "state_changed",
      () => {},
      (error) => {
        reject(error);
      },
      () => {
        getDownloadURL(uploadTask.snapshot.ref).then(resolve).catch(reject);
      },
    );
  });
};
