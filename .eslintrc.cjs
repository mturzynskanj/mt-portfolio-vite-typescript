module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:react-hooks/recommended",
  ],
  // `functions/` has its own eslintrc with `env: { node: true }`; linted here
  // it would fail on `process`, `__dirname` and friends, since this config is
  // browser-only and `npm run lint` runs over the whole repo at
  // --max-warnings 0.
  ignorePatterns: ["dist", ".eslintrc.cjs", "functions"],
  parser: "@typescript-eslint/parser",
  plugins: ["react-refresh"],
  rules: {
    "react-refresh/only-export-components": [
      "warn",
      { allowConstantExport: true },
    ],
  },
};
