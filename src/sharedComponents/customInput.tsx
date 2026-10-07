import { useState, ChangeEvent } from "react";
import TextField from "@mui/material/TextField";
import { IInputField } from "../types";

const CustomInput = ({
  label,
  handleChange,
  name,
  required = true,
  type,
  size,
}: IInputField) => {
  const [value, setValue] = useState("");
  const onChange = (e: ChangeEvent<HTMLInputElement>): void => {
    if (type === "file" && !e.target.files) {
      return;
    }
    if (type === "file" && e.target.files) {
      handleChange(e.target.files[0], name);
      setValue(e.target.files[0].name);
    } else {
      handleChange(e.target.value, name);
      setValue(e.target.value);
    }
  };

  return (
    <TextField
      type={type}
      onChange={onChange}
      required={required ? required : false}
      label={label}
      size={size}
      value={value}
    />
  );
};

export default CustomInput;
