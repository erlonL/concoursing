import tseslint from "typescript-eslint";

export default [
  { ignores: [".next/**", "node_modules/**", "drizzle/**"] },
  ...tseslint.configs.recommended,
];
