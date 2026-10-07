// `uuid`'s package.json "exports" map doesn't expose a "types" condition for the
// ESM browser build that Vite/TS (moduleResolution: "bundler") resolves to, so
// tsc can't find its shipped declarations. @types/uuid is just a re-export of
// uuid's own types and hits the same wall, so declare the bit of the API we use.
declare module "uuid" {
  export function v4(): string;
}
