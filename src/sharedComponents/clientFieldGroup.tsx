import { useRef } from "react";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import { v4 as uuidv4 } from "uuid";
import { IClient } from "../types";

interface IClientFieldGroupProps {
  clients?: IClient[];
  onChange: (clients: IClient[]) => void;
}

const ClientFieldGroup = ({
  clients = [],
  onChange,
}: IClientFieldGroupProps) => {
  // Keys are tracked alongside the controlled rows so removing a middle row
  // doesn't remount (and steal focus from) every row after it.
  const keysRef = useRef<string[]>([]);
  while (keysRef.current.length < clients.length) {
    keysRef.current.push(uuidv4());
  }
  keysRef.current.length = clients.length;

  const handleFieldChange = (
    index: number,
    field: keyof IClient,
    value: string,
  ) => {
    onChange(
      clients.map((client, i) =>
        i === index ? { ...client, [field]: value } : client,
      ),
    );
  };

  const handleAdd = () => {
    keysRef.current.push(uuidv4());
    onChange([...clients, { name: "", url: "" }]);
  };

  const handleRemove = (index: number) => {
    keysRef.current.splice(index, 1);
    onChange(clients.filter((_, i) => i !== index));
  };

  return (
    <div className="clientFieldGroup">
      <h3>Clients</h3>
      {clients.map((client, index) => (
        <Grid
          container
          spacing={1}
          className="clientRow"
          key={keysRef.current[index]}
        >
          <Grid item>
            <TextField
              label={`Client ${index + 1} Name`}
              size="small"
              value={client.name}
              onChange={(e) => handleFieldChange(index, "name", e.target.value)}
            />
          </Grid>
          <Grid item>
            <TextField
              label={`Client ${index + 1} URL`}
              size="small"
              value={client.url}
              onChange={(e) => handleFieldChange(index, "url", e.target.value)}
            />
          </Grid>
          <Grid item>
            <button type="button" onClick={() => handleRemove(index)}>
              Remove Client {index + 1}
            </button>
          </Grid>
        </Grid>
      ))}
      <button type="button" onClick={handleAdd}>
        Add Client
      </button>
    </div>
  );
};

export default ClientFieldGroup;
