import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { resolveSiteUrl } from "./site-url.mjs";
import { ROUTES, pageMetadata } from "../src/routes.mjs";

const siteUrl = resolveSiteUrl();
const outputDirectory = resolve("dist");
const locale = JSON.parse(await readFile(new URL("../src/i18n/es/es.json", import.meta.url), "utf8"));
const html = await readFile(resolve(outputDirectory, "index.html"), "utf8");
const escapeHtml = (value) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

for (const [id, path] of Object.entries(ROUTES)) {
  if (id === "home") continue;
  const { title, description } = pageMetadata(id, locale);
  const url = siteUrl + path;
  const page = html
    .replace(/<title>[^<]*<\/title>/, () => "<title>" + escapeHtml(title) + "</title>")
    .replace(/(<link\b[^>]*rel="canonical"[^>]*href=")[^"]+"/, (_, start) => start + url + '"')
    .replace(/(<meta\b[^>]*(?:name="description"|property="og:description"|name="twitter:description")[^>]*content=")[^"]+"/g, (_, start) => start + escapeHtml(description) + '"')
    .replace(/(<meta\b[^>]*(?:property="og:title"|name="twitter:title")[^>]*content=")[^"]+"/g, (_, start) => start + escapeHtml(title) + '"')
    .replace(/(<meta\b[^>]*property="og:url"[^>]*content=")[^"]+"/, (_, start) => start + url + '"')
    .replace(/(<meta\b[^>]*property="og:locale"[^>]*content=")[^"]+"/, (_, start) => start + locale.seo.locale + '"');
  const directory = resolve(outputDirectory, id);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, "index.html"), page, "utf8");
}

const robots = `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`;
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.values(ROUTES).map((path) => "  <url><loc>" + siteUrl + path + "</loc></url>").join("\n")}
</urlset>
`;

await Promise.all([
  writeFile(resolve(outputDirectory, "robots.txt"), robots, "utf8"),
  writeFile(resolve(outputDirectory, "sitemap.xml"), sitemap, "utf8"),
]);
console.log(`Generated route HTML and SEO files for ${siteUrl}`);
