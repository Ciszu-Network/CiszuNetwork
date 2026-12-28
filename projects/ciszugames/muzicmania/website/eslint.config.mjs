import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-require-imports": "off",
      "react/no-unescaped-entities": "off",
      "@next/next/no-img-element": "off",
      "react-hooks/exhaustive-deps": "off"
    }
  },
  {
    ignores: [
      "node_modules/**", ".next/**", ".vercel/**", ".cloudflare/**", ".vinext/**", "dist/**", "out/**", "build/**", "next-env.d.ts",
      "src-tauri/target/**", "src-tauri/target/release/**",
      "supabase/backups/**", "supabase/debug/**",
      "postcss.config.mjs", "tailwind.config.mjs"
    ]
  }
];

export default eslintConfig;
