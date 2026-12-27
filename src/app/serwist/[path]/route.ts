import { randomUUID } from "node:crypto";

import { createSerwistRoute } from "@serwist/turbopack";

// Gera /serwist/sw.js durante o build, com a lista de arquivos a guardar.
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute(
  {
    swSrc: "src/sw.ts",
    // A lista padrão deixa as fontes de fora, e a consulta sem internet ficaria sem a do app.
    globPatterns: [
      ".next/static/**/*.{js,css,html,ico,apng,png,avif,jpg,jpeg,jfif,pjpeg,pjp,gif,svg,webp,json,webmanifest,woff2}",
      "public/**/*",
    ],
    // O script que abre o leitor do scan recebe os parâmetros depois do "#" do endereço, e uma
    // resposta guardada os perde. Os arquivos do leitor já ficam fora: não estão na lista acima.
    globIgnores: ["**/node_modules/**/*", ".next/static/chunks/turbopack-worker-*.js"],
    useNativeEsbuild: true,
    // Script clássico: nem todo navegador aceita service worker em módulo.
    esbuildOptions: { format: "iife" },
    // A página cita arquivos com hash, então muda a cada build.
    additionalPrecacheEntries: [{ url: "/offline", revision: randomUUID() }],
  },
);
