import { loadEnv } from "vite";
import process from "node:process";

export function resolveSiteUrl(mode = "production") {
  const env = loadEnv(mode, process.cwd(), "");
  const fallback = mode === "production"
    ? "https://andreacarrillo-portafolio.netlify.app"
    : "http://localhost:5173";
  return (process.env.VITE_SITE_URL || process.env.URL || env.VITE_SITE_URL || fallback)
    .replace(/\/+$/, "");
}
