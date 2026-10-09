export interface ISignIn {
  email: string;
  password: string;
}

export interface ICreateAccout extends ISignIn {
  auth: unknown;
}

enum AcceptedFileType {
  Gif = ".gif",
  Jpeg = ".jpg",
  Png = ".png",
}

export interface IHandleChange {
  name: string;
  file: string | AcceptedFileType;
}

export interface IInputField {
  label: string;
  name: string;
  required?: boolean;
  type?: string;
  size?: "small" | "medium";
  accept?: string;
  multiple?: boolean;
  defaultValue?: string;
  existingImageUrl?: string;
  handleChange: (file: File | string | null, name: string) => void;
}

export interface IFormData {
  email: string;
  password: string;
}

export interface IClient {
  name: string;
  url: string;
}

export interface IProjectData {
  id: string;
  visible: boolean;
  name: string;
  url: string;
  image: string;
  information: string;
  client: IClient[];
  [key: string]: string | boolean | IClient[];
}

export interface IProject {
  id: string;
  data: IProjectData;
}
