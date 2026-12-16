import { includeIgnoreFile } from "@eslint/compat";
import js from "@eslint/js";
import prettier from "eslint-config-prettier/flat";
import perfectionist from "eslint-plugin-perfectionist";
import { defineConfig } from "eslint/config";
import globals from "globals";
import { fileURLToPath } from "node:url";

export default defineConfig(
  includeIgnoreFile(fileURLToPath(new URL("./.gitignore", import.meta.url))),
  js.configs.recommended,
  perfectionist.configs["recommended-natural"],
  prettier,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ARGV: "readonly",
        imports: "readonly",
      },
    },
    rules: { "no-unreachable": "off", "no-unused-vars": "off" },
  },
);
