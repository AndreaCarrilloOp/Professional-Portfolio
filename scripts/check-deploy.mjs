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
const esSeo = JSON.parse(readFileSync(new URL("../src/i18n/es/es.json", import.meta.url), "utf8")).seo;
const enSeo = JSON.parse(readFileSync(new URL("../src/i18n/en/en.json", import.meta.url), "utf8")).seo;
const meta = (attribute, name) => {
  const tag = [...html.matchAll(/<meta\b[^>]*>/gi)].map(match => match[0])
    .find(value => value.includes(attribute + '="' + name + '"'));
  return tag?.match(/\bcontent="([^"]*)"/)?.[1];
};
assert.match(html, /<html\b[^>]*\blang="es"/);
assert.equal(html.match(/<title>(.*?)<\/title>/)?.[1], esSeo.title);
for (const [attribute, name, expected] of [
  ["name", "description", esSeo.description],
  ["property", "og:title", esSeo.title],
  ["property", "og:description", esSeo.description],
  ["property", "og:locale", esSeo.locale],
  ["property", "og:locale:alternate", enSeo.locale],
  ["property", "og:image:alt", esSeo.imageAlt],
  ["name", "twitter:title", esSeo.title],
  ["name", "twitter:description", esSeo.description],
  ["name", "twitter:image:alt", esSeo.imageAlt],
]) {
  assert.equal(meta(attribute, name), expected, name + " differs from default locale");
}
const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.equal(schema["@type"], "Person");
assert.equal(schema.url, url + "/");
assert.equal(schema.name, "Andrea Carrillo Oporto");
assert.equal(schema.subjectOf.length, 4);
assert.equal(new Set(schema.subjectOf.map(project => project.codeRepository)).size, 4);
assert.ok(schema.subjectOf.every(project => project["@type"] === "SoftwareSourceCode" && project.codeRepository.startsWith("https://github.com/AndreaCarrilloOp/")));
assert.ok(schema.sameAs.includes("https://github.com/AndreaCarrilloOp"));
assert.match(html, /<noscript>\s*<main>[\s\S]*?<h1>Andrea Carrillo Oporto<\/h1>[\s\S]*?<\/main>\s*<\/noscript>/);
console.log("Production SEO URLs, default language, structured data and no-script fallback aligned");

for (const language of ["ES", "EN"]) {
  const name = `cv/Andrea-Carrillo-CV-${language}.pdf`;
  const source = readFileSync(new URL("../public/" + name, import.meta.url));
  const built = readFileSync(new URL("../dist/" + name, import.meta.url));
  assert.equal(source.subarray(0, 5).toString("ascii"), "%PDF-", name + " must be a PDF");
  assert.ok(source.equals(built), name + " differs from the source PDF");
}
console.log("Both localized CV downloads are present and unchanged in dist");
