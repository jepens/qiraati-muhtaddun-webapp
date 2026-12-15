import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default [
  { ignores: ["dist", "dev-dist", "setup-vps.sh", "supabase/functions"] },
  js.configs.recommended,
  {
    files: ["vite.config.ts", "vitest.config.ts", "tailwind.config.ts", "spike/**/*.mjs"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    // Kode service worker yang dimuat Workbox lewat importScripts (pengingat membaca).
    files: ["public/push-sw.js"],
    languageOptions: {
      globals: globals.serviceworker,
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parser: tseslint.parser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "warn",
      // TypeScript handles undefined identifiers (incl. DOM type names like
      // PermissionName); the core no-undef rule false-positives on them.
      "no-undef": "off",
    },
  }
];
