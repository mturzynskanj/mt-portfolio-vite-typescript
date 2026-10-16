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

/**
 * A link back to the section of the site an answer was drawn from. Mirrors the
 * `Citation` shape the ask endpoint sends on the wire.
 */
export interface ICitation {
  docTitle: string;
  heading: string;
  /** In-app route plus optional hash, e.g. `/resume#experience-wells-fargo`. */
  citationPath: string;
}

/** One turn in the ask panel's transcript. */
export interface IChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Present on a completed assistant turn; absent while streaming. */
  citations?: ICitation[];
  /** True while tokens are still arriving for this turn. */
  streaming?: boolean;
}

/** The trimmed conversation shape sent to the endpoint as context. */
export interface IAskTurn {
  role: "user" | "assistant";
  content: string;
}
