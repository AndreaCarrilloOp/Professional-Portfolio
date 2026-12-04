import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveSiteUrl } from "./site-url.mjs";

const read = (name) => readFileSync(new URL("../dist/" + name, import.meta.url), "utf8");
const url = resolveSiteUrl();
const html = read("index.html");
assert.ok(html.includes('href="' + url + '/"'), "Canonical URL differs");
assert.ok(html.includes('content="' + url + '/"'), "Open Graph URL differs");
assert.ok(read("sitemap.xml").includes("<loc>" + url + "/</loc>"), "Sitemap URL differs");
assert.ok(read("robots.txt").includes("Sitemap: " + url + "/sitemap.xml"), "Robots URL differs");
console.log("Production SEO URLs aligned");
