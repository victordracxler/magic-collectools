import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  prettier,
  {
    // Todo texto visível vem do catálogo em src/messages (REQ-PLA-11).
    files: ["src/**/*.tsx"],
    rules: {
      "react/jsx-no-literals": ["error", { noStrings: true, ignoreProps: true }],
      "no-restricted-syntax": [
        "error",
        {
          // Texto direto no atributo ou em uma condição; chaves passadas a `t()` são aceitas.
          selector:
            "JSXAttribute[name.name=/^(alt|title|placeholder|label|hint|aria-label|aria-description|aria-placeholder|aria-roledescription|aria-valuetext)$/] > :matches(Literal[value=/\\S/], JSXExpressionContainer > :matches(Literal[value=/\\S/], TemplateLiteral, ConditionalExpression > Literal[value=/\\S/], LogicalExpression > Literal[value=/\\S/]))",
          message: "Use o catálogo em src/messages em vez de texto fixo.",
        },
      ],
    },
  },
  globalIgnores([
    // Outras cópias do repositório, cada uma conferida na própria pasta.
    ".claude/**",
    ".next/**",
    "next-env.d.ts",
    "src/generated/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
