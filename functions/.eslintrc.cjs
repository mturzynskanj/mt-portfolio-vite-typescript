/**
 * Standalone from the root `.eslintrc.cjs`, which sets `env: { browser: true }`
 * only. Everything in this workspace is Node-side, so `process`, `__dirname`
 * and friends have to be in scope.
 */
module.exports = {
  root: true,
  env: { node: true, es2022: true },
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
  ],
  ignorePatterns: ["lib", ".eslintrc.cjs", "src/index/corpus.json"],
  parser: "@typescript-eslint/parser",
  parserOptions: { ecmaVersion: 2022, sourceType: "module" },
  rules: {},
};
