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
}: IInputField) => {
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) {
      return;
    }
    handleChange(e.target.files[0], name);
  };

  return (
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
  );
};

export default ImageUpload;
