import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Public links go through components/ui/NextLink (no automatic prefetch on weak data).
    files: ["components/**/*.{ts,tsx}", "app/(site)/**/*.{ts,tsx}"],
    ignores: ["components/ui/NextLink.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "next/link",
              message:
                'Import NextLink from "@/components/ui/NextLink": it skips automatic prefetching, which costs prepaid data.',
            },
          ],
        },
      ],
    },
  },
  // Turns off style rules that Prettier owns. Keep last.
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "lib/generated/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    ".claude/**",
  ]),
]);

export default eslintConfig;
