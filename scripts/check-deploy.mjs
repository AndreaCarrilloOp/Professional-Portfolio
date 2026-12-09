import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveSiteUrl } from "./site-url.mjs";
import { ROUTES, pageMetadata } from "../src/routes.mjs";

const read = (name) => readFileSync(new URL("../dist/" + name, import.meta.url), "utf8");
const url = resolveSiteUrl();
const html = read("index.html");
const canonical = html.match(/<link\b[^>]*\brel="canonical"[^>]*>/i)?.[0];
const ogUrl = html.match(/<meta\b[^>]*\bproperty="og:url"[^>]*>/i)?.[0];
assert.equal(canonical?.match(/\bhref="([^"]+)"/)?.[1], url + "/", "Canonical URL differs");
assert.equal(ogUrl?.match(/\bcontent="([^"]+)"/)?.[1], url + "/", "Open Graph URL differs");
assert.ok(read("sitemap.xml").includes("<loc>" + url + "/</loc>"), "Sitemap URL differs");
assert.ok(read("robots.txt").includes("Sitemap: " + url + "/sitemap.xml"), "Robots URL differs");
const locale = JSON.parse(readFileSync(new URL("../src/i18n/es/es.json", import.meta.url), "utf8"));
for (const [id, path] of Object.entries(ROUTES)) {
  const page = read(id === "home" ? "index.html" : id + "/index.html");
  assert.ok(page.includes('rel="canonical" href="' + url + path + '"'), id + " canonical");
  assert.ok(page.includes('property="og:url" content="' + url + path + '"'), id + " Open Graph URL");
  assert.ok(read("sitemap.xml").includes("<loc>" + url + path + "</loc>"), id + " sitemap");
  if (id !== "home") assert.ok(page.includes("<title>" + pageMetadata(id, locale).title.replaceAll("&", "&amp;") + "</title>"), id + " title");
}
console.log("Production SEO URLs aligned");
