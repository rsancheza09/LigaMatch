import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**", "**/dist/**", "**/storybook-static/**",
      "api/src/_db/migrations/**/*.js", "test-results/**", "playwright-report/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["api/**/*.{ts,js}", "scripts/**/*.{js,mjs}", "*.{js,mjs,ts}", "web/*.{js,ts}"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["web/src/**/*.{ts,tsx}", "web/.storybook/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // Los modelos de Objection usan require() en relationMappings para evitar dependencias circulares.
    files: ["api/src/models/**/*.ts"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    // Aumenta los tipos globales de process.env.
    files: ["api/environment.ts"],
    rules: { "@typescript-eslint/no-namespace": "off" },
  },
  {
    // Las migraciones ya aplicadas no se reescriben.
    files: ["api/src/_db/migrations/**"],
    rules: { "prefer-const": "off" },
  },
  {
    files: ["**/*.cjs", "web/webpack*.js", "web/babel.config.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
);
