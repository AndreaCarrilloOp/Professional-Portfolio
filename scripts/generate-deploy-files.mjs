import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { resolveSiteUrl } from "./site-url.mjs";

const siteUrl = resolveSiteUrl();
const outputDirectory = resolve("dist");

await mkdir(outputDirectory, { recursive: true });

const robots = `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`;

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}/</loc>
  </url>
</urlset>
`;

await Promise.all([
  writeFile(resolve(outputDirectory, "robots.txt"), robots, "utf8"),
  writeFile(resolve(outputDirectory, "sitemap.xml"), sitemap, "utf8"),
]);

console.log(`Generated Netlify SEO files for ${siteUrl}`);
