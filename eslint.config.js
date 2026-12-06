import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import {defineConfig, globalIgnores} from "eslint/config";

export default defineConfig([
  globalIgnores(["dist"]),

  // Base rules for every file.
  {
    files: ["**/*.{js,jsx}"],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2020,
      parserOptions: {
        ecmaVersion: "latest",
        ecmaFeatures: {jsx: true},
        sourceType: "module",
      },
    },
    rules: {
      "no-unused-vars": ["error", {varsIgnorePattern: "^[A-Z_]"}],
    },
  },

  // The app: browser globals, React rules.
  {
    files: ["app/**/*.{js,jsx}"],
    extends: [reactHooks.configs["recommended-latest"], reactRefresh.configs.vite],
    languageOptions: {globals: globals.browser},
  },

  // The library: pure computation. No DOM, no app, no dependencies.
  {
    files: ["src/**/*.js"],
    languageOptions: {globals: {console: "readonly"}},
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {name: "d3", message: "The library is dependency-free; inject what you need instead."},
            {name: "react", message: "The library must not depend on React."},
            {name: "react-dom", message: "The library must not depend on React."},
          ],
          patterns: [
            {group: ["d3-*"], message: "The library is dependency-free."},
            {group: ["**/app/**", "../app/*"], message: "The library must not import from the app."},
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        {name: "window", message: "The library must not touch the DOM."},
        {name: "document", message: "The library must not touch the DOM."},
      ],
    },
  },

  // Scripts: Node globals.
  {
    files: ["script/**/*.js"],
    languageOptions: {globals: globals.node},
  },
]);
