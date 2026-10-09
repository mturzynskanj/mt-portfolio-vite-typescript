import { ChangeEvent } from "react";
import TextField from "@mui/material/TextField";
import { IInputField } from "../types";

const CustomTextArea = ({
  label,
  handleChange,
  name,
  required,
  type,
  size,
  defaultValue,
}: IInputField) => {
  const onChange = (e: ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    handleChange(e.target.value, name);
  };

  return (
    <TextField
      type={type}
      onChange={onChange}
      required={required ? required : false}
      label={label}
      size={size}
      defaultValue={defaultValue}
      multiline={true}
      maxRows="10"
    />
  );
};

export default CustomTextArea;
