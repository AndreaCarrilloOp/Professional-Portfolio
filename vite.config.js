import { existsSync } from "node:fs";
import { defineConfig } from "vite";
import { resolveSiteUrl } from "./scripts/site-url.mjs";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const siteUrl = resolveSiteUrl(mode);
  const cvFiles = Object.fromEntries(["es", "en"].map((language) => {
    const filename = `Andrea-Carrillo-CV-${language.toUpperCase()}.pdf`;
    const file = new URL(`./public/cv/${filename}`, import.meta.url);
    return [language, existsSync(file) ? filename : null];
  }));

  return {
    base: "/",
    define: {
      "import.meta.env.VITE_CV_FILES": JSON.stringify(cvFiles),
    },
    plugins: [
      react(),
      {
        name: "inject-site-url",
        transformIndexHtml(html) {
          return html.replaceAll("__SITE_URL__", siteUrl);
        },
      },
    ],
  };
});
