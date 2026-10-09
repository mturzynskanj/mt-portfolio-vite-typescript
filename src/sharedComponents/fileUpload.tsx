import { ChangeEvent } from "react";
import TextField from "@mui/material/TextField";
import { IInputField } from "../types";

const ImageUpload = ({
  label,
  handleChange,
  name,
  required = true,
  type,
  size,
  existingImageUrl,
}: IInputField) => {
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) {
      return;
    }
    handleChange(e.target.files[0], name);
  };

  return (
    <>
      {existingImageUrl && (
        <div className="existingImagePreview">
          <img src={existingImageUrl} alt="Current project" />
          <p className="helperTxt">
            Current image shown. Choose a new file to replace it, or leave it to
            keep the current image.
          </p>
        </div>
      )}
      <TextField
        type={type}
        onChange={onChange}
        required={required ? required : false}
        label={label}
        size={size}
        inputProps={{
          multiple: true,
        }}
      />
    </>
  );
};

export default ImageUpload;
