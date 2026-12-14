import js from "@eslint/js";
import globals from "globals";

/** Глобальные объекты Foundry VTT, доступные в клиентском коде системы. */
const foundryGlobals = Object.fromEntries([
  "foundry", "game", "CONFIG", "CONST", "Hooks", "ui", "canvas", "Roll", "ChatMessage",
  "Actor", "Item", "ActiveEffect", "Combat", "Combatant", "Token", "TokenDocument", "Scene", "User",
  "fromUuid", "fromUuidSync", "Handlebars"
].map(g => [g, "readonly"]));

export default [
  { ignores: ["node_modules/**", "system/packs/**", "Only War — */**", ".cache/**"] },
  js.configs.recommended,
  {
    files: ["system/**/*.mjs"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { ...globals.browser, ...foundryGlobals } },
    rules: {
      "no-unused-vars": ["error", { args: "none" }],
      "no-restricted-globals": ["error", { name: "$", message: "jQuery не используем (AGENTS.md §4)" }],
      "eqeqeq": ["error", "smart"],
      "prefer-const": "error"
    }
  },
  {
    files: ["tools/**/*.mjs", "tests/**/*.mjs", "*.mjs"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { ...globals.node } },
    rules: { "no-unused-vars": ["error", { args: "none" }] }
  }
];
