// DevstackIO Tools - ESLint flat config
// Enforces code quality and architecture boundaries.

import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "assets/js/vendor/**",
      "dist/**",
      "node_modules/**",
      ".architecture-backup/**",
    ],
  },
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: {
        ...globals.browser,
        TK: "readonly",
      },
    },
    plugins: {
      js,
    },
    rules: {
      "no-debugger": "error",
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-unused-expressions": "warn",
      "no-multi-spaces": "warn",
      "no-trailing-spaces": "warn",
      "semi": ["error", "always"],
      "comma-dangle": "warn",
      "quote-props": "warn",
    },
  },
  {
    files: ["server.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "commonjs",
      globals: {
        ...globals.node,
      },
    },
    rules: {
      "no-process-exit": "off",
    },
  },
];
