import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveSiteUrl } from "./site-url.mjs";

const read = (name) => readFileSync(new URL("../dist/" + name, import.meta.url), "utf8");
const url = resolveSiteUrl();
const html = read("index.html");
const canonical = html.match(/<link\b[^>]*\brel="canonical"[^>]*>/i)?.[0];
const ogUrl = html.match(/<meta\b[^>]*\bproperty="og:url"[^>]*>/i)?.[0];
assert.equal(canonical?.match(/\bhref="([^"]+)"/)?.[1], url + "/", "Canonical URL differs");
assert.equal(ogUrl?.match(/\bcontent="([^"]+)"/)?.[1], url + "/", "Open Graph URL differs");
assert.ok(read("sitemap.xml").includes("<loc>" + url + "/</loc>"), "Sitemap URL differs");
assert.ok(read("robots.txt").includes("Sitemap: " + url + "/sitemap.xml"), "Robots URL differs");
console.log("Production SEO URLs aligned");

for (const language of ["ES", "EN"]) {
  const name = `cv/Andrea-Carrillo-CV-${language}.pdf`;
  const source = readFileSync(new URL("../public/" + name, import.meta.url));
  const built = readFileSync(new URL("../dist/" + name, import.meta.url));
  assert.equal(source.subarray(0, 5).toString("ascii"), "%PDF-", name + " must be a PDF");
  assert.ok(source.equals(built), name + " differs from the source PDF");
}
console.log("Both localized CV downloads are present and unchanged in dist");
