import { defineConfig } from "vite";
import { resolveSiteUrl } from "./scripts/site-url.mjs";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const siteUrl = resolveSiteUrl(mode);

  return {
    base: "/",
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
