const { includeIgnoreFile } = require("@eslint/compat");
const js = require("@eslint/js");
const prettier = require("eslint-config-prettier/flat");
const perfectionist = require("eslint-plugin-perfectionist");
const { defineConfig } = require("eslint/config");
const globals = require("globals");

module.exports = defineConfig(
  includeIgnoreFile(__dirname + "/.gitignore"),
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
    rules: { curly: "error", "no-unreachable": "off", "no-unused-vars": "off" },
  },
);
