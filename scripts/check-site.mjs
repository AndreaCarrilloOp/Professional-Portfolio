import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveSiteUrl } from "./site-url.mjs";

const load = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const json = (path) => JSON.parse(load(path));

function translationKeys(object, prefix = "") {
  return Object.entries(object).flatMap(([key, value]) => {
    const name = prefix ? prefix + "." + key : key;
    return value && typeof value === "object" && !Array.isArray(value)
      ? translationKeys(value, name)
      : [name];
  }).sort();
}

test("Spanish and English expose the same translation keys", () => {
  const spanish = json("src/i18n/es/es.json");
  const english = json("src/i18n/en/en.json");
  assert.deepEqual(translationKeys(spanish), translationKeys(english));
  for (const section of ["hero", "about", "skills", "projects", "certifications", "contact", "seo"]) {
    assert.ok(spanish[section] && english[section], "Missing translation section: " + section);
  }
});

test("visible bilingual paragraphs keep comparable text lengths", () => {
  const spanish = json("src/i18n/es/es.json");
  const english = json("src/i18n/en/en.json");
  const keys = [
    "about.intro",
    "skills.frontend.description",
    "skills.backend.description",
    "skills.databases.description",
    "skills.cloud.description",
    "projects.scrabble.description",
    "projects.distributedLibrary.description",
    "projects.bookstore.description",
    "projects.petshop.description"
  ];
  const get = (locale, key) => key.split(".").reduce((value, part) => value?.[part], locale);
  const hero = (locale) => ["descriptionLead", "descriptionHighlight", "descriptionTail"]
    .map((key) => locale.hero[key]).join(" ");
  const pairs = keys.map((key) => [key, get(spanish, key), get(english, key)]);
  pairs.push(["hero.description", hero(spanish), hero(english)]);
  const contact = (locale) => [locale.contact.descriptionLead, "Costa Rica", locale.contact.descriptionTail].join(" ");
  pairs.push(["contact.description", contact(spanish), contact(english)]);
  for (const [key, es, en] of pairs) {
    assert.equal(typeof es, "string", `Missing Spanish text: ${key}`);
    assert.equal(typeof en, "string", `Missing English text: ${key}`);
    // A text-length budget is a proxy for visual consistency, not a line-count guarantee.
    assert.ok(Math.abs(es.length - en.length) <= Math.max(8, Math.max(es.length, en.length) * 0.15), key);
  }
});

test("navigation and contact retain accessible landmarks and keyboard handling", () => {
  const app = load("src/App.jsx");
  const nav = load("src/components/layout/Navbar.jsx");
  const contact = load("src/components/sections/Contact.jsx");
  const footer = load("src/components/layout/Footer.jsx");
  assert.match(app, /className="skip-link" href="#main-content"/);
  assert.match(load("src/styles/base.css"), /\.skip-link\s*\{[^}]*clip-path:\s*inset\(50%\);[^}]*pointer-events:\s*none;/);
  assert.match(load("src/styles/base.css"), /\.skip-link:focus-visible\s*\{[^}]*clip-path:\s*none;[^}]*pointer-events:\s*auto;/);
  assert.match(app, /<main id="main-content" tabIndex="-1">/);
  assert.match(nav, /<ul className="nav-links">/);
  assert.match(nav, /aria-current=\{isActive \? "location" : undefined\}/);
  assert.match(nav, /aria-expanded=\{open\}/);
  assert.match(nav, /aria-controls="mobile-menu"/);
  assert.match(nav, /role=\{open \? "dialog" : "banner"\}/);
  assert.match(nav, /aria-modal=\{open \? true : undefined\}/);
  assert.match(nav, /matchMedia\("\(prefers-contrast: more\)"\)/);
  assert.match(nav, /data-high-contrast=\{highContrast \? "true" : undefined\}/);
  assert.match(load("src/styles/enhancements.css"), /\[data-high-contrast="true"\]/);
  assert.match(contact, /id="contact"/);
  assert.match(footer, /<Contact \/>/);
  assert.doesNotMatch(app, /<Contact \/>/);
});

test("floating return to top retains keyboard focus and reduced motion", () => {
  const app = load("src/App.jsx");
  const control = load("src/components/ui/BackToTop.jsx");
  const css = load("src/styles/components.css");
  assert.match(app, /<BackToTop \/>/);
  assert.match(control, /href="#home"/);
  assert.match(control, /hidden=\{!visible\}/);
  assert.match(control, /aria-label=\{t\("accessibility.backToTop"\)\}/);
  assert.match(control, /heading.focus\(\{ preventScroll: true \}\)/);
  assert.match(control, /prefers-reduced-motion: reduce/);
  assert.match(control, /window.scrollTo/);
  assert.match(control, /setVisible\(window\.scrollY > window\.innerHeight \* 0\.75\)/);
  assert.doesNotMatch(control, /footerReached/);
  assert.match(css, /--back-to-top-clearance:\s*calc\(var\(--target-size\) \+ var\(--back-to-top-inset\) \+ 12px\)/);
  assert.match(css, /\.footer-contact-inner,\s*\.footer-inner\s*\{[^}]*margin-inline-end:\s*max\(var\(--footer-content-inset\), var\(--back-to-top-clearance\)\)/);
  assert.match(css, /inset-inline-end:\s*var\(--back-to-top-inset\)/);
  assert.match(css, /\.back-to-top\[hidden\]\s*\{\s*display: none;/);
});

test("hero carousel stays accessible without duplicated announcements", () => {
  const hero = load("src/components/sections/Hero.jsx");
  const css = load("src/styles/components.css") + load("src/styles/enhancements.css");
  assert.match(hero, /className=\{`tech-carousel/);
  assert.match(hero, /className="tech-track"/);
  assert.match(hero, /className="tech-motion-toggle"/);
  assert.match(hero, /title=\{isMarqueePaused \?/);
  assert.match(css, /\.tech-motion-toggle \{/);
  assert.match(css, /@media \(max-width: 720px\), \(prefers-reduced-motion: reduce\)\s*\{\s*\.tech-motion-toggle\s*\{\s*display: none;/);
  assert.match(hero, /aria-controls="technology-marquee availability-orbit hero-professional-role constellation-background"/);
  assert.match(hero, /data-motion-paused=\{isMarqueePaused \|\| undefined\}/);
  assert.match(css, /tech-carousel-paused/);
  assert.match(hero, /Math\.ceil\(carousel\.clientWidth \/ sequenceWidth\) \+ 1/);
  assert.match(hero, /new ResizeObserver\(updateCopies\)/);
  assert.match(hero, /aria-hidden=\{index > 0 \? true : undefined\}/);
  assert.match(css, /translateX\(calc\(-100% \/ var\(--tech-copies\)\)\)/);
  assert.match(css, /\.tech-sequence\[aria-hidden="true"\]/);
  assert.match(hero, /aria-hidden="true"/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test("technology carousel uses uniform pill and sequence spacing", () => {
  const css = load("src/styles/components.css");
  const chip = css.match(/\.tech-chip\s*\{([^}]+)\}/)?.[1] ?? "";
  const sequence = css.match(/\.tech-sequence\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(css, /--tech-gap:\s*1rem;/);
  assert.match(chip, /flex:\s*0 0 10\.5rem;/);
  assert.match(chip, /inline-size:\s*10\.5rem;/);
  assert.match(chip, /block-size:\s*2\.75rem;/);
  assert.match(sequence, /gap:\s*var\(--tech-gap\);/);
  assert.match(sequence, /padding-inline-end:\s*var\(--tech-gap\);/);
});

test("project actions share compact flexible dimensions without mobile forced stacking", () => {
  const css = load("src/styles/components.css");
  const enhancements = load("src/styles/enhancements.css");
  const group = css.match(/\.project-links\s*\{([^}]+)\}/)?.[1] ?? "";
  const action = [...css.matchAll(/\.project-links a\s*\{([^}]+)\}/g)].find((match) => match[1].includes("flex: 1 1"))?.[1] ?? "";
  assert.match(group, /flex-wrap:\s*wrap;/);
  assert.match(group, /gap:\s*0\.5rem;/);
  assert.match(action, /flex:\s*1 1 7rem;/);
  assert.match(action, /min-inline-size:\s*min\(100%, 7rem\);/);
  assert.match(action, /min-height:\s*var\(--action-size\);/);
  assert.doesNotMatch(enhancements, /\.project-links a\s*\{[^}]*\bwidth:\s*100%/);
});

test("project and profile image fallbacks exist", () => {
  const manifest = json("src/assets/responsive-images.json");
  for (const key of ["profileLight", "profileDark", "scrabble", "petshop", "distributedLibrary"]) {
    const entry = manifest[key];
    assert.ok(entry, "Missing image metadata: " + key);
    const images = entry.webp;
    assert.ok(Array.isArray(images) && images.length, "No WebP variants: " + key);
    for (const [format, variants] of Object.entries(entry)) {
      assert.ok(["webp", "avif"].includes(format), "Unexpected image format: " + format);
      assert.ok(Array.isArray(variants) && variants.length, "No image variants: " + key);
      for (const variant of variants) {
        assert.ok(variant.width > 0 && variant.height > 0);
        assert.match(variant.url, /^\/images\/responsive\/[\w.-]+$/);
        assert.ok(variant.url.endsWith("." + format), "Wrong image format: " + variant.url);
        assert.ok(existsSync(new URL("../public" + variant.url, import.meta.url)),
          "Missing image: " + variant.url);
      }
    }
  }
});

test("published projects and certificates have outbound destinations", () => {
  const constants = load("src/constants.js");
  const projectConfig = constants.split("export const PROJECTS = [")[1]?.split("export const CERTIFICATIONS = [")[0];
  const certificateConfig = constants.split("export const CERTIFICATIONS = [")[1];
  assert.ok(projectConfig && certificateConfig);
  assert.match(projectConfig, /https:\/\/github\.com\/AndreaCarrilloOp\//);
  assert.match(projectConfig, /id: "bookstore-rabbitmq"/);
  assert.match(projectConfig, /id: "petshop"/);
  assert.match(constants, /MongoDB Atlas/);
  assert.match(load("src/components/sections/Projects.jsx"), /projects\.moreOnGithub/);
  assert.match(projectConfig, /id: "distributed-library"/);
  assert.match(projectConfig, /demo: "https:\/\//);
  assert.match(certificateConfig, /https:\/\/learn\.microsoft\.com\//);
  assert.doesNotMatch(projectConfig + certificateConfig, /https:\/\/example\.com|href: "#"/);
});

test("production metadata and deploy configuration stay aligned", () => {
  const html = load("index.html");
  const vite = load("vite.config.js");
  const deploy = load("scripts/generate-deploy-files.mjs");
  const netlify = load("netlify.toml");
  for (const field of ['rel="canonical"', 'property="og:image"', 'name="twitter:card"']) {
    assert.ok(html.includes(field), "Missing SEO metadata: " + field);
  }
  assert.match(html, /__SITE_URL__\//);
  assert.match(vite, /transformIndexHtml/);
  assert.match(deploy, /sitemap\.xml/);
  assert.match(netlify, /publish = "dist"/);
  const schemaText = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(schemaText, "Missing structured data");
  assert.equal(JSON.parse(schemaText)["@type"], "Person");
});

test("theme, contrast and reduced-motion fallbacks remain available", () => {
  const app = load("src/App.jsx");
  const tokens = load("src/styles/tokens.css");
  const styles = load("src/styles/enhancements.css");
  assert.match(app, /prefers-reduced-motion: reduce/);
  assert.match(tokens, /--focus-ring:/);
  assert.match(tokens, /--font-sans:\s*"Manrope"/);
  assert.match(tokens, /--font-display:\s*"Manrope"/);
  assert.match(tokens, /@font-face\s*\{[^}]*font-family: "Manrope";[^}]*font-weight: 200 800;[^}]*font-display: swap;[^}]*manrope-latin-variable\.woff2/);
  assert.equal(readFileSync(new URL("../src/assets/fonts/manrope-latin-variable.woff2", import.meta.url)).subarray(0, 4).toString("ascii"), "wOF2");
  assert.match(load("public/fonts/Manrope-OFL.txt"), /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.match(tokens, /--font-mono:\s*"IBM Plex Mono"/);
  assert.doesNotMatch(app, /@fontsource\/ibm-plex-sans/);
  assert.match(app, /@fontsource\/ibm-plex-mono\/latin-500\.css/);
  const packageInfo = json("package.json");
  assert.equal(packageInfo.dependencies["@fontsource/ibm-plex-sans"], undefined);
  assert.equal(packageInfo.dependencies["@fontsource/ibm-plex-mono"], "5.1.0");
  assert.match(tokens, /--on-primary:\s*#ffffff/);
  assert.match(tokens, /--bg:\s*#96a9bf/);
  assert.doesNotMatch(tokens, /--bg:\s*#ffffff/);
  assert.match(tokens, /--accent-silver:\s*#24334f/);
  assert.match(tokens, /--accent-silver:\s*#b8c6d6/);
  assert.doesNotMatch(tokens, /#4b2848|#c9a7bf|--palette-violet|--accent-violet/i);
  assert.match(tokens, /--palette-ochre:\s*#50360e/);
  assert.match(tokens, /--accent-tertiary:\s*var\(--palette-ochre\)/);
  assert.match(tokens, /--palette-amber:\s*#dda244/);
  assert.match(tokens, /--accent-tertiary:\s*var\(--palette-amber\)/);
  assert.match(styles, /--footer-accent: var\(--palette-amber\)/);
  assert.match(styles, /--footer-accent: var\(--palette-ochre\)/);
  assert.match(tokens, /--bg:\s*#0c1229/);
  assert.match(tokens, /--bg:\s*#96a9bf/);
  assert.match(styles, /prefers-contrast: more/);
  assert.match(styles, /forced-colors: active/);
  assert.ok(existsSync(new URL("../public/branding/aco-light.svg", import.meta.url)));
  assert.ok(existsSync(new URL("../public/branding/aco-dark.svg", import.meta.url)));
});

test("site URL prefers explicit environment and strips trailing slashes", () => {
  const previous = { VITE_SITE_URL: process.env.VITE_SITE_URL, URL: process.env.URL };
  try {
    process.env.URL = "https://secondary.example/";
    process.env.VITE_SITE_URL = "https://primary.example///";
    assert.equal(resolveSiteUrl(), "https://primary.example");
    delete process.env.VITE_SITE_URL;
    assert.equal(resolveSiteUrl(), "https://secondary.example");
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("primary sections share vertical rhythm and retain natural content growth", () => {
  const base = load("src/styles/base.css");
  const css = load("src/styles/enhancements.css");
  const hero = load("src/styles/hero.css");
  const tokens = load("src/styles/tokens.css");
  const components = load("src/styles/components.css");
  assert.match(base, /scroll-padding-top: var\(--nav-clearance\)/);
  assert.match(base, /@media \(min-width: 1025px\)\s*\{[\s\S]*?main > #home\s*\{[^}]*min-block-size: min\(100svh, 900px\)/);
  assert.doesNotMatch(base, /main > #(?:about|projects|skills)\b/);
  assert.doesNotMatch(base, /main > section\[id\]:not\(#home\)/);
  assert.doesNotMatch(base, /\.footer\s*\{[^}]*min-block-size:/);
  assert.doesNotMatch(base + css + hero, /scroll-snap-type:\s*y\s+mandatory/);
  assert.match(tokens, /--section-space: 1rem;/);
  assert.match(tokens, /--section-gap: 1rem;/);
  assert.match(tokens, /--section-header-gap: 0\.5rem;/);
  assert.match(tokens, /@media \(min-width: 641px\)\s*\{\s*:root\s*\{[^}]*--section-space: 1\.5rem;[^}]*--section-gap: 1\.25rem;/);
  assert.match(tokens, /@media \(min-width: 1025px\)\s*\{\s*:root\s*\{[^}]*--section-space: 2rem;[^}]*--section-gap: 1\.5rem;/);
  for (const grid of ["skills", "projects"]) {
    assert.match(components, new RegExp("\\." + grid + "-grid\\s*\\{[^}]*gap:\\s*var\\(--section-gap\\)"));
  }
  assert.match(components, /\.footer-contact-intro\s*\{[^}]*gap:\s*var\(--section-header-gap\)/);
  assert.match(css, /\.about-profile\s*\{[^}]*gap:\s*var\(--section-gap\)/);
  assert.match(base, /\.section-pad\s*\{[^}]*padding-block:\s*var\(--section-space\)/);
  assert.doesNotMatch(css, /\.section-pad\b/);
  assert.match(hero, /\.hero-section\s*\{[^}]*padding-bottom:\s*var\(--section-space\)/);
  assert.match(components, /\.section-header\s*\{[^}]*gap:\s*var\(--section-header-gap\);[^}]*margin-block-end:\s*var\(--section-gap\)/);
  assert.match(components, /\.footer-contact-inner\s*\{[^}]*padding-block:\s*var\(--section-space\) calc\(var\(--section-space\) \* 1\.5\);/);
});

test("native image loading preserves priorities and credential fallbacks", () => {
  const hero = load("src/components/sections/Hero.jsx");
  const projects = load("src/components/sections/Projects.jsx");
  const certifications = load("src/components/sections/Certifications.jsx");
  const image = load("src/components/ui/ManagedImage.jsx");
  const css = load("src/styles/components.css");
  for (const section of [hero, projects, certifications]) assert.match(section, /<ManagedImage/);
  assert.match(hero, /fetchPriority="high"/);
  assert.match(projects, /loading="lazy"/);
  assert.match(certifications, /loading="lazy"/);
  assert.match(image, /image\.complete/);
  assert.match(image, /naturalWidth/);
  assert.match(image, /retrying \? "loading" : "error"/);
  assert.doesNotMatch(image, /setTimeout|setInterval/);
  assert.doesNotMatch(css, /imageSkeletonPulse|data-image-state="loading"/);
  assert.match(image, /onLoad=\{\(event\) => \{ event.currentTarget.dataset.imageState = "ready"; \}\}/);
  const enhancements = load("src/styles/enhancements.css");
  assert.match(enhancements, /\.credential-art img\[data-image-state="ready"\]\s*\{[^}]*opacity:\s*1;/);
  assert.match(enhancements, /\.credential-art:has\(img\[data-image-state="ready"\]\) \.credential-fallback\s*\{\s*visibility:\s*hidden;/);
  assert.doesNotMatch(enhancements, /\.credential-art:has\([^{}]*data-image-state="loading"[^{}]*\) \.credential-fallback/);
  assert.match(hero, /loading="eager"[\s\S]*fetchPriority="high"[\s\S]*width=\{profileImage.width\}[\s\S]*height=\{profileImage.height\}/);
  assert.match(projects, /loading="lazy"[\s\S]*fetchPriority="low"[\s\S]*width=\{project\.image\.width\}[\s\S]*height=\{project\.image\.height\}/);
  assert.match(certifications, /width="60"[\s\S]*height="60"[\s\S]*loading="lazy"/);
  assert.doesNotMatch(projects, /\$<StableText/);
});

test("certifications share the About navigation destination", () => {
  const app = load("src/App.jsx");
  const about = load("src/components/sections/About.jsx");
  const certifications = load("src/components/sections/Certifications.jsx");
  const nav = load("src/components/layout/Navbar.jsx");
  assert.match(app, /<About \/>/);
  assert.doesNotMatch(app, /<Certifications \/>/);
  assert.match(about, /<section id="about"[\s\S]*<Certifications \/>[\s\S]*<\/section>/);
  assert.match(certifications, /className="certifications-section"/);
  assert.match(nav, /querySelectorAll\("main > section\[id\], footer #contact"\)/);
  assert.match(nav, /section\.closest\("main > section\[id\]"\)/);
});

test("availability uses layered orbital paths and adaptable bilingual text", () => {
  const hero = load("src/components/sections/Hero.jsx");
  const css = load("src/styles/hero.css");
  assert.match(hero, /className="availability-orbit availability-orbit-back"[\s\S]*?aria-hidden="true"[\s\S]*?<picture/);
  assert.match(hero, /<\/picture>\s*<svg\s*className="availability-orbit availability-orbit-front"[\s\S]*?aria-hidden="true"[\s\S]*?<circle className="availability-indicator" cx="72\.083" cy="114\.225"[\s\S]*?<\/svg>\s*<p className="hero-availability">\s*<span className="availability-readable">\s*<StableText translationKey="hero.status" \/>/);
  assert.match(hero, /className="hero-intro"\s*>\s*<HeroTyping paused=\{isMarqueePaused\} \/>\s*<\/div>\s*<h1 id="home-heading"/);
  assert.equal((hero.match(/translationKey="hero\.status"/g) || []).length, 1);
  assert.equal((hero.match(/viewBox="0 -80 440 208"/g) || []).length, 4);
  assert.equal((hero.match(/<svg className="availability-arc(?: availability-arc-rear)?" x="0" y="-80" width="440" height="208" viewBox="0 -80 440 208">/g) || []).length, 2);
  assert.match(hero, /id="availability-orbit" className="portrait-card"/);
  assert.match(hero, /availability-orbit-back[\s\S]*?availability-satellite-back[\s\S]*?<picture/);
  assert.match(hero, /availability-orbit-front[\s\S]*?availability-satellite-front/);
  assert.match(css, /\.availability-orbit\s*\{[^}]*grid-area:\s*1 \/ 1 \/ 2 \/ -1;[^}]*inset-block-end:\s*0;/);
  assert.match(css, /\.hero-visual \.hero-availability\s*\{[^}]*padding:\s*0 2px 0\.25rem;/);
  assert.match(css, /\.availability-arc\s*\{[^}]*mask-image:\s*linear-gradient\(to right, #000 24\.7%, transparent 45\.1%\);/);
  assert.match(css, /\.availability-arc-rear\s*\{[^}]*mask-image:\s*none;[^}]*color:\s*var\(--accent-silver\);/);
  assert.match(hero, /<linearGradient id="availability-rear-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="440" y2="0">[\s\S]*?<stop offset="24\.7%" stopColor="currentColor" \/>[\s\S]*?<stop offset="45\.1%" stopColor="currentColor" stopOpacity="0" \/>[\s\S]*?<stop offset="76%" stopColor="currentColor" stopOpacity="0" \/>[\s\S]*?<stop offset="97%" stopColor="currentColor" stopOpacity="0\.6" \/>[\s\S]*?<stop offset="100%" stopColor="currentColor" stopOpacity="0" \/>/);
  assert.match(hero, /stroke="url\(#availability-rear-fade\)"/);
  assert.match(css, /\.availability-orbit-back\s*\{[^}]*z-index:\s*1;[^}]*opacity:\s*0\.55;/);
  assert.match(css, /\.portrait-card picture\s*\{[^}]*z-index:\s*2;/);
  assert.match(css, /\.availability-orbit-front\s*\{[^}]*z-index:\s*3;/);
  assert.match(css, /\.availability-indicator\s*\{[^}]*fill:\s*var\(--status-available\);[^}]*stroke:\s*var\(--status-available-outline\);/);
  assert.match(load("src/styles/tokens.css"), /--status-available: #96c96b;\s*--status-available-outline: #435434;/);
  assert.match(hero, /<svg className="availability-text" viewBox="0 0 360 44" aria-hidden="true" focusable="false">/);
  assert.match(hero, /<path id="availability-text-curve" d="M6 24 Q145 45 350 14"/);
  assert.match(hero, /<text textAnchor="start">/);
  assert.match(hero, /<textPath href="#availability-text-curve" startOffset="3%">\{t\("hero.status"\)\}<\/textPath>/);
  assert.doesNotMatch(css, /\.hero-availability::(?:before|after)\b/);
  assert.match(css, /\.hero-visual\s*\{[^}]*container-type:\s*inline-size;/);
  assert.match(css, /\.hero-visual \.hero-availability\s*\{[^}]*grid-area:\s*2 \/ 1;[^}]*position:\s*relative;[^}]*width:\s*100%;[^}]*color:\s*var\(--muted\);[^}]*font-size:\s*var\(--type-metadata\);[^}]*font-weight:\s*500;[^}]*overflow-wrap:\s*anywhere;/);
  assert.match(css, /\.availability-text\s*\{[^}]*display:\s*none;[^}]*fill:\s*currentColor;[^}]*stroke:\s*var\(--surface-raised\);[^}]*paint-order:\s*stroke fill;/);
  assert.match(css, /@media \(min-width: 75em\) and \(forced-colors: none\)\s*\{\s*@container \(min-width: 23rem\)\s*\{\s*\.availability-orbit\s*\{[^}]*inset-block-end:\s*-1\.125rem;\s*\}\s*\.hero-visual \.hero-availability\s*\{[^}]*width:\s*22\.5rem;/);
  assert.match(css, /\.availability-readable\s*\{[^}]*position:\s*absolute;[^}]*clip:\s*rect\(0, 0, 0, 0\);/);
  assert.match(css, /\.portrait-card\s*\{[^}]*display:\s*grid;[^}]*grid-template-rows:\s*minmax\(0, 1fr\) auto;/);
  assert.match(css, /\.portrait-card picture\s*\{[^}]*grid-area:\s*1 \/ 1 \/ -1 \/ -1;/);
  assert.match(css, /\.availability-readable\s*\{[^}]*-webkit-text-stroke:\s*3px var\(--surface-raised\);[^}]*paint-order:\s*stroke fill;/);
  assert.match(css, /\.availability-orbit\s*\{[^}]*stroke-width:\s*1\.2;/);
  assert.doesNotMatch(hero + css, /availability-badge|availabilityEntrance|availabilityPulse|availabilityFlag\b|availabilityClothFold|availabilityClothWave/);
  assert.equal(json("src/i18n/es/es.json").hero.status, "Disponible para oportunidades");
  assert.equal(json("src/i18n/en/en.json").hero.status, "Available for opportunities");
  const availability = css.slice(css.indexOf("/* Two aligned orbital arcs"), css.indexOf(".hero-meta .hero-social-links", css.indexOf("/* Two aligned orbital arcs")));
  assert.match(availability, /@media screen and \(prefers-reduced-motion: no-preference\) and \(forced-colors: none\)/);
  assert.match(availability, /animation: availability-travel 8s linear infinite,\s*availability-depth 8s steps\(1, end\) infinite;/);
  assert.match(availability, /@keyframes availability-depth\s*\{[\s\S]*?59\.990% \{ visibility: var\(--orbit-back\); \}/);
  assert.match(availability, /\.availability-satellite-back\s*\{\s*visibility: hidden;/);
  assert.match(availability, /animation: availability-breathe 8s ease-in-out infinite;/);
  assert.match(availability, /animation: availability-glow 8s ease-in-out infinite;/);
  assert.match(availability, /@media \(max-width: 720px\)\s*\{\s*:is\(\.availability-satellite, \.availability-indicator, \.availability-halo\)\s*\{\s*animation-duration: 4\.8s;\s*animation-iteration-count: 1;/);
  assert.match(availability, /@supports \(transform: translate\(1px, 1px\)\)/);
  assert.match(availability, /@keyframes availability-travel\s*\{\s*0%, 48%, 74%, 100% \{ transform: translate\(0, 0\); \}/);
  assert.doesNotMatch(availability, /offset-path:|offset-anchor:|offset-distance:/);
  assert.match(hero, /d="M14 100 C25\.046 127\.614 126\.229 115\.302 240 72\.5 C353\.771 29\.698 437\.046 -27\.386 426 -55"/);
  assert.match(hero, /d="M240 72\.5 C353\.771 29\.698 437\.046 -27\.386 426 -55 C414\.954 -82\.614 313\.771 -70\.302 200 -27\.5 C86\.229 15\.302 2\.954 72\.386 14 100"/);
  assert.match(availability, /0%, 69\.287%, 100% \{ visibility: var\(--orbit-front\); \}/);
  assert.match(availability, /:is\(#home\[data-motion-paused\], \.hero-visual\[data-orbit-offscreen\]\)[^{]+\{\s*animation-play-state: paused;/);
  assert.match(hero, /observer\.observe\(orbit\)/);
  assert.match(hero, /orbit\.toggleAttribute\("data-orbit-offscreen", !visible \|\| document\.hidden\)/);
  assert.match(hero, /document\.removeEventListener\("visibilitychange", update\)/);
  assert.match(availability, /\.availability-indicator\s*\{[^}]*--availability-radius:\s*4px;[^}]*r:\s*var\(--availability-radius\);/);
  assert.match(availability, /@container \(max-width: 380px\)\s*\{\s*\.availability-indicator \{ --availability-radius: 5\.5px; \}/);
  assert.match(availability, /@container \(min-width: 381px\) and \(max-width: 479px\)\s*\{\s*\.availability-indicator \{ --availability-radius: 4\.5px; \}/);
  assert.match(availability, /@container \(min-width: 520px\)\s*\{\s*\.availability-indicator \{ --availability-radius: 3\.5px; \}/);
  assert.match(availability, /@keyframes availability-breathe\s*\{\s*0%, 24%, 48%, 74%, 100% \{ r: var\(--availability-radius\); \}\s*12%, 36%, 87% \{ r: calc\(var\(--availability-radius\) \* 1\.25\); \}\s*61% \{ r: calc\(var\(--availability-radius\) \* 1\.1\); \}/);
  assert.equal((availability.match(/\banimation\s*:/g) || []).length, 3);
  assert.doesNotMatch(availability, /(?:^|[;\n])\s*(?:will-change|border-radius)\s*:/);
  assert.match(availability, /@media \(forced-colors: active\)\s*\{[\s\S]*?\.hero-visual \.hero-availability\s*\{[^}]*color:\s*CanvasText;[^}]*background:\s*Canvas;/);
});

test("brand palette and constellations exclude legacy plum tones", () => {
  for (const path of ["src/styles/tokens.css", "src/styles/components.css", "src/styles/enhancements.css", "public/branding/aco-dark.svg", "public/branding/favicon.svg"]) {
    assert.doesNotMatch(load(path), /#4b2848|#c9a7bf|--palette-violet|--accent-violet|--palette-steel\b/i);
  }
  assert.doesNotMatch(load("src/components/ui/ConstellationBackground.jsx"), /\[75,\s*40,\s*72\]|\[201,\s*167,\s*191\]/);
});

test("constellation proximity lighting reuses the render loop without cursor connections", () => {
  const canvas = load("src/components/ui/ConstellationBackground.jsx");
  const base = load("src/styles/base.css");
  assert.match(canvas, /const FRAME_INTERVAL_MS = 1000 \/ 30;/);
  assert.match(canvas, /const HOVER_RADIUS = 160;/);
  assert.match(canvas, /const LIGHT_PALETTE = \{[^}]*lineAlpha: 0\.34,/);
  assert.match(canvas, /const DARK_PALETTE = \{[^}]*lineAlpha: 0\.14,/);
  assert.match(canvas, /const LIGHT_PALETTE = \{[^}]*glow: \[231, 212, 170\][^}]*glowEdge: \[231, 212, 170\][^}]*glowAlpha: 0\.08,\s*hoverGlowAlpha: 0\.6,/);
  assert.match(canvas, /const DARK_PALETTE = \{[^}]*glow: \[178, 199, 236\][^}]*glowEdge: \[0, 0, 0\][^}]*glowAlpha: 0\.1,\s*hoverGlowAlpha: 0\.175,/);
  assert.match(canvas, /interpolateValue\(palette\.glowAlpha, palette\.hoverGlowAlpha, influence\)/);
  assert.match(canvas, /gradient\.addColorStop\(1, colors\.glowEdge\)/);
  assert.match(canvas, /const DARK_PALETTE = \{[^}]*glow: \[178, 199, 236\][^}]*glowAlpha: 0\.1,/);
  assert.match(canvas, /const HOVER_LIGHT_GAIN = 0\.55;/);
  assert.match(canvas, /Math\.exp\(-elapsed \/ 80\)/);
  assert.match(canvas, /event\.pointerType !== "mouse"/);
  assert.match(canvas, /matchMedia\("\(hover: hover\) and \(pointer: fine\)"\)/);
  assert.match(canvas, /mouseHoverQuery\.matches && !prefersReducedMotion && canDraw\(\)/);
  assert.match(canvas, /distanceSquared < HOVER_RADIUS_SQUARED/);
  assert.match(canvas, /HOVER_LIGHT_GAIN \* influence/);
  assert.doesNotMatch(canvas, /MAX_HOVER_CONNECTIONS|hoverLine|nearby\.sort|lineTo\(pointer\.x,\s*pointer\.y\)/);
  assert.match(canvas, /window\.addEventListener\("pointermove", handlePointerMove, \{ passive: true \}\)/);
  assert.match(canvas, /window\.removeEventListener\("pointermove", handlePointerMove\)/);
  assert.match(base, /\.constellation-canvas\s*\{[^}]*pointer-events:\s*none/);
});

test("hero carousel preserves the portrait band boundaries with a transparent track", () => {
  const components = load("src/styles/components.css");
  const hero = load("src/styles/hero.css");
  const enhancements = load("src/styles/enhancements.css");
  const strip = components.match(/\.tech-strip\s*\{([^}]+)\}/)?.[1] ?? "";
  const row = components.match(/\.tech-strip-row\s*\{([^}]+)\}/)?.[1] ?? "";
  const chip = components.match(/\.tech-chip\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(strip, /width:\s*100%;/);
  assert.match(strip, /background:\s*transparent;/);
  assert.match(row, /background:\s*transparent;/);
  assert.match(row, /border-block:\s*1px solid color-mix\(in srgb, var\(--line\) 45%, transparent\);/);
  assert.match(row, /border-image:\s*linear-gradient\(/);
  assert.doesNotMatch(row, /box-shadow|backdrop-filter/);
  assert.match(components, /var\(--satin-black\) 8%,\s*var\(--satin-black\) 92%/);
  assert.match(enhancements, /\.footer \.footer-contact\s*\{\s*border-bottom-color:\s*color-mix\(in srgb, var\(--footer-border\) 60%, transparent\);/);
  assert.match(chip, /background:\s*var\(--surface-raised\);/);
  assert.match(hero, /\.hero-section\s*\{[^}]*gap:\s*0;/);
  assert.match(enhancements, /\.hero-section \.tech-strip\s*\{[^}]*width:\s*100vw;/);
  assert.match(enhancements, /\.hero-section \.tech-strip-row\s*\{[^}]*padding-inline:\s*var\(--tech-inset\);/);
});

test("constellation connections use mutual nearest neighbors instead of dense webs", () => {
  const canvas = load("src/components/ui/ConstellationBackground.jsx");
  assert.match(canvas, /return \[first, second\];/);
  assert.match(canvas, /getNearestNeighbors\(particles, connectionDistanceSquared\)/);
  assert.match(canvas, /for \(const j of nearest\[i\]\)/);
  assert.match(canvas, /if \(j <= i \|\| !nearest\[j\]\.includes\(i\)\) continue;/);
});

test("hero background inverts the ambient radial glow by theme", () => {
  const enhancements = load("src/styles/enhancements.css");
  const hero = load("src/styles/hero.css");
  assert.match(enhancements, /(?:^|\n)\.app-shell\s*\{\s*background:\s*radial-gradient\(circle at 76% 12%, color-mix\(in srgb, var\(--palette-ink\) 22%, transparent\), transparent 30rem\)/);
  assert.match(enhancements, /\.dark \.app-shell\s*\{\s*background:\s*radial-gradient\(circle at 76% 12%, color-mix\(in srgb, var\(--accent-cyan-soft\) 92%, transparent\), transparent 30rem\)/);
  assert.match(hero, /\.portrait-card img,\s*\.theme-profile-image \.portrait-image\s*\{[^}]*filter: drop-shadow\(0 22px 28px color-mix\(in srgb, var\(--satin-black\) 18%, transparent\)\)/);
});

test("typing stays confined to the controllable professional role", () => {
  const app = load("src/App.jsx");
  const hero = load("src/components/sections/Hero.jsx");
  const contact = load("src/components/sections/Contact.jsx");
  const stable = load("src/components/ui/StableText.jsx");
  const css = load("src/styles/components.css");
  assert.match(hero, /<HeroTyping paused=\{isMarqueePaused\} \/>/);
  assert.match(contact, /<h2 id="contact-heading" className="footer-contact-title"><StableText translationKey="contact.title" \/>/);
  for (const path of ["src/components/sections/Hero.jsx", "src/components/sections/Contact.jsx", "src/components/sections/Projects.jsx", "src/components/sections/Skills.jsx", "src/components/sections/About.jsx", "src/components/sections/Certifications.jsx", "src/components/layout/Footer.jsx", "src/components/layout/Navbar.jsx", "src/components/ui/SectionHeader.jsx"]) {
    assert.doesNotMatch(load(path), /\bdata-typing\b|<StableText[^>]*\btyping\b/);
  }
  assert.match(stable, /aria-hidden=\{language !== active \? true : undefined\}/);
  assert.doesNotMatch(stable, /typing-copy|typing-ink|typing =/);
  assert.match(app, /querySelectorAll\("\.reveal-up"\)/);
  assert.match(app, /if \(prefersReducedMotion \|\| !\("IntersectionObserver" in window\)\)/);
  assert.match(app, /classList\.add\("is-visible"\)[\s\S]*?observer\.unobserve\(entry\.target\)/);
  assert.match(css, /\.stable-text\s*\{[^}]*display: grid;/);
  assert.doesNotMatch(css, /typingReveal|typingCaret|data-typing/);
});

test("primary section order matches desktop and mobile navigation", () => {
  const app = load("src/App.jsx");
  const constants = load("src/constants.js");
  const nav = load("src/components/layout/Navbar.jsx");
  const about = load("src/components/sections/About.jsx");
  const hero = load("src/components/sections/Hero.jsx");
  assert.match(app, /<main id="main-content" tabIndex="-1">\s*<Hero darkMode=\{darkMode\} isMarqueePaused=\{motionPaused\} onToggleMotion=\{[^\n]+\} \/>\s*<About \/>\s*<Projects \/>\s*<Skills \/>\s*<\/main>\s*<Footer \/>/);
  const items = constants.match(/export const NAV_ITEMS = \[([\s\S]*?)\];/)?.[1] ?? "";
  assert.deepEqual(Array.from(items.matchAll(/id: "([^"]+)"/g), (match) => match[1]), ["about", "projects", "skills"]);
  assert.match(nav, /<ul className="nav-links">\s*\{NAV_ITEMS\.map/);
  assert.match(nav, /<ul className="bento-grid">\s*\{NAV_ITEMS\.map/);
  assert.match(nav, /querySelectorAll\("main > section\[id\], footer #contact"\)/);
  assert.match(nav, /sections\.findLast\(section => section\.getBoundingClientRect\(\)\.top <= line\)/);
  assert.match(nav, /ref=\{index === 0 \? firstMobileLinkRef : undefined\}/);
  assert.match(about, /<section id="about"[\s\S]*<Certifications \/>[\s\S]*<\/section>/);
  assert.match(hero, /href="#projects"/);
  assert.doesNotMatch(hero, /href="#contact"/);
});

test("Hero has one localized action and the footer exposes both localized PDFs", () => {
  const footer = load("src/components/layout/Footer.jsx");
  assert.match(footer, /i18n\.resolvedLanguage === "en" \? "EN" : "ES"/);
  assert.match(footer, /download=\{cvFile\}/);
  assert.match(footer, /footer\.downloadCV/);
  const hero = load("src/components/sections/Hero.jsx");
  assert.doesNotMatch(hero, /cvLanguage|cvFile|ctaResume|hero-cta-secondary|\bdownload=/);
  assert.match(hero, /href="#projects" className="btn btn-primary hero-cta-primary"/);
  const config = load("src/i18n/i18n.js");
  assert.match(config, /supportedLngs: \["es", "en"\]/);
  assert.match(config, /load: "languageOnly"/);
  assert.match(config, /fallbackLng: "es"/);
  for (const language of ["es", "en"]) {
    const copy = json("src/i18n/" + language + "/" + language + ".json").hero;
    assert.ok(!("ctaResume" in copy));
    assert.equal(copy.ctaProjects, language === "es" ? "Ver proyectos" : "View Projects");
  }
  for (const language of ["ES", "EN"]) {
    const file = new URL(`../public/cv/Andrea-Carrillo-CV-${language}.pdf`, import.meta.url);
    const bytes = readFileSync(file);
    assert.equal(bytes.subarray(0, 5).toString("ascii"), "%PDF-");
  }
});

test("About is compact, bilingual and responsive without separating credentials", () => {
  const about = load("src/components/sections/About.jsx");
  const certifications = load("src/components/sections/Certifications.jsx");
  const header = load("src/components/ui/SectionHeader.jsx");
  const nav = load("src/components/layout/Navbar.jsx");
  const base = load("src/styles/base.css");
  const css = load("src/styles/enhancements.css");
  assert.match(about, /<div className="about-layout">\s*<div className="about-profile">\s*<SectionHeader[\s\S]*?\/>\s*<div className="about-body">\s*<p className="about-intro"><StableText translationKey="about.intro" \/><\/p>[\s\S]*?<ol className="about-timeline"[\s\S]*?<\/ol>\s*<\/div>\s*<\/div>\s*<Certifications \/>/);
  assert.match(css, /\.about-body\s*\{[^}]*max-inline-size:\s*var\(--measure-section\);/);
  assert.match(css, /\.about-body,\s*#about \.credential-badges\s*\{[^}]*padding-block-start:\s*calc\(var\(--section-gap\) - var\(--section-header-gap\)\);[^}]*align-self:\s*start;/);
  assert.doesNotMatch(about, /about-card/);
  assert.match(certifications, /<h3 id="certifications-heading" className="section-title"><StableText translationKey="certifications.title" \/><\/h3>/);
  assert.match(header, /<h2 id=\{headingId\}/);
  assert.doesNotMatch(header, /headingAs|section-header-center/);
  assert.match(nav, /section\.querySelector\("h1, h2, h3"\)/);
  assert.match(base, /\.section-pad\s*\{[^}]*padding-block:\s*var\(--section-space\)/);
  assert.match(css, /\.about-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0, 11fr\) minmax\(0, 9fr\);[^}]*align-items:\s*start;[^}]*gap:\s*var\(--section-gap\) clamp\(32px, 4vw, 64px\);/);
  assert.match(css, /@supports \(grid-template-rows: subgrid\)/);
  assert.match(css, /#about \.certifications-section\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*2 \/ span 2;[^}]*grid-template-rows:\s*subgrid;/);
  assert.match(css, /#about \.about-profile \.section-title,\s*#about \.certifications-section \.section-title\s*\{[^}]*align-self:\s*end;/);
  assert.match(css, /@media \(max-width: 899\.98px\)\s*\{\s*\.about-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.doesNotMatch(css, /\.about-copy\b/);
  assert.match(css, /\.about-timeline\s*\{[^}]*border-inline-start:\s*1px solid var\(--line\);/);
  assert.match(css, /\.about-timeline > li\s*\{[^}]*overflow-wrap:\s*anywhere;/);
  assert.doesNotMatch(css, /#about \.certifications-section\s*\{[^}]*padding-block-start:\s*var\(--section-gap\)/);

  assert.match(css, /#about \.certifications-section \.section-title\s*\{[^}]*font-size:\s*var\(--type-credentials-title\)/);
  assert.match(load("src/styles/components.css"), /\.credential-badge\s*\{[^}]*grid-template-columns:\s*var\(--credential-art-size\) minmax\(0, 1fr\) 16px;[^}]*min-block-size:\s*64px;[^}]*padding:\s*0\.5rem 4px;/);
  assert.match(nav, /Number\.parseFloat\(getComputedStyle\(document\.documentElement\)\.scrollPaddingTop\)/);
  assert.match(nav, /const line = clearance \+ 24;/);
  assert.match(nav, /sections\.findLast\(section => section\.getBoundingClientRect\(\)\.top <= line\)/);
  assert.equal(json("src/i18n/es/es.json").about.title, "Sobre mí");
  assert.equal(json("src/i18n/en/en.json").about.title, "About Me");
});

test("Hero typing cycles through bilingual roles and preserves layout and controls", () => {
  const role = load("src/components/ui/HeroTyping.jsx");
  const css = load("src/styles/hero.css");
  const es = json("src/i18n/es/es.json").hero;
  const en = json("src/i18n/en/en.json").hero;
  const keys = ["eyebrow", "roleBackend", "roleData", "roleCloud"];
  assert.deepEqual(keys.map(key => es[key]), ["Desarrolladora Full Stack", "Backend y sistemas distribuidos", "Datos y automatización", "Cloud y DevOps"]);
  assert.deepEqual(keys.map(key => en[key]), ["Full Stack Developer", "Backend & Distributed Systems", "Data & Automation", "Cloud & DevOps"]);
  assert.match(role, /const ROLE_KEYS = \[\s*"hero.eyebrow",\s*"hero.roleBackend",\s*"hero.roleData",\s*"hero.roleCloud",\s*\]/);
  assert.match(role, /index = \(index \+ 1\) % ROLE_KEYS.length;/);
  assert.doesNotMatch(role, /SEQUENCE/);
  assert.match(role, /const TYPE_MS = 40;/);
  assert.match(role, /const ERASE_MS = 20;/);
  assert.match(role, /const HOLD_MS = 1500;/);
  assert.match(role, /schedule\(erase, HOLD_MS\)/);
  assert.match(role, /if \(!stopped && !motion.matches && visible && !document.hidden && pending\) \{\s*timer = window.setTimeout\(pending, delay\)/);
  assert.match(role, /const onVisibilityChange = syncTimer;/);
  assert.match(role, /visible = entries.some\(\(entry\) => entry.isIntersecting && entry.intersectionRatio >= 0.18\)/);
  assert.match(role, /const schedule = \(step, milliseconds\) => \{\s*pending = step;\s*delay = milliseconds;\s*syncTimer\(\)/);
  assert.match(role, /const onMotionChange = \(\) => \{\s*if \(motion.matches\) setFrame\(null\);\s*syncTimer\(\)/);
  assert.match(role, /return \(\) => \{\s*stopped = true;\s*window.clearTimeout\(timer\);\s*observer.disconnect\(\)/);
  assert.match(role, /paused \|\| !\("IntersectionObserver" in window\)/);
  assert.match(role, /window.matchMedia\("\(max-width: 720px\), \(prefers-reduced-motion: reduce\), \(forced-colors: active\)"\)/);
  assert.match(role, /motion.removeEventListener\("change", onMotionChange\)/);
  assert.match(role, /document.removeEventListener\("visibilitychange", onVisibilityChange\)/);
  assert.match(role, /className="sr-only"[^>]*>\{ROLE_KEYS.map/);
  assert.match(role, /className="hero-role-grid" aria-hidden="true"/);
  assert.doesNotMatch(role, /aria-live|setInterval/);
  assert.match(role, /LANGUAGES.flatMap\(\(lng\) => ROLE_KEYS.map/);
  assert.match(role, /const running = !paused && frame !== null;/);
  assert.match(role, /\}, \[i18n, paused\]\);/);
  assert.doesNotMatch(role, /<button|FaStop|stopRef|controlRef/);
  assert.match(css, /\.hero-role-sizer\s*\{[^}]*grid-area:\s*1 \/ 1;[^}]*visibility:\s*hidden;/);
  assert.match(css, /\.hero-role-current,\s*\.hero-role-static\s*\{[^}]*position:\s*absolute;/);
  assert.doesNotMatch(css, /\.hero-typing-stop/);
  assert.match(css, /@media \(max-width: 720px\), \(prefers-reduced-motion: reduce\), \(forced-colors: active\), print\s*\{\s*\.hero-role-current\s*\{\s*display:\s*none;/);
});

test("About supports immediate semantic scanning and readable credential links", () => {
  const about = load("src/components/sections/About.jsx");
  const cert = load("src/components/sections/Certifications.jsx");
  const css = load("src/styles/components.css");
  const enhanced = load("src/styles/enhancements.css");
  assert.doesNotMatch(about, /reveal-up|about-card/);
  assert.doesNotMatch(about, /<dl>|<dt>|<dd>|about-copy/);
  assert.match(about, /<ol className="about-timeline" aria-labelledby="about-university" role="list">/);
  assert.match(about, /about.intro[\s\S]*Universidad Nacional[\s\S]*about.diploma[\s\S]*about.bachelor[\s\S]*about.licentiate[\s\S]*about.research/);
  assert.match(cert, /<span className="credential-name" lang="en">\{displayTitle\}<\/span>/);
  assert.match(cert, /href=\{credentialUrl\}[\s\S]*rel="noopener noreferrer"/);
  assert.match(cert, /src=\{badgeImage\}/);
  assert.match(cert, /<span className="credential-code">\{code\}<\/span>/);
  assert.match(cert, /<span className="sr-only">\{linkLabel\}<\/span>/);
  assert.match(cert, /<FiArrowUpRight aria-hidden="true" className="credential-external"/);
  assert.match(css, /\.credential-name\s*\{[^}]*overflow-wrap:\s*anywhere;/);
  assert.match(css, /\.credential-badge:focus-visible\s*\{[^}]*outline:\s*3px solid var\(--focus-ring\)/);
  assert.match(css, /\.credential-badges\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(enhanced, /\.about-milestone\s*\{[^}]*font-weight:\s*600;/);
  assert.match(enhanced, /\.about-degree\s*\{[^}]*color:\s*var\(--muted\)/);
  for (const locale of ["es", "en"]) {
    const copy = json("src/i18n/" + locale + "/" + locale + ".json");
    for (const key of ["diploma", "bachelor", "licentiate", "research"]) assert.ok(copy.about[key]);
    assert.equal(copy.certifications.description, undefined);
    assert.equal(copy.certifications.eyebrow, undefined);
  }
});

test("Hero uses the shared pause control without a dedicated stop button or empty column", () => {
  const role = load("src/components/ui/HeroTyping.jsx");
  const hero = load("src/components/sections/Hero.jsx");
  const css = load("src/styles/hero.css");
  const satin = load("src/styles/enhancements.css");
  assert.doesNotMatch(role, /<button|FaStop|stopRef|controlRef|hero-typing-stop/);
  assert.match(role, /ref=\{titleRef\} className="hero-kicker"/);
  assert.match(hero, /<HeroTyping paused=\{isMarqueePaused\} \/>/);
  assert.match(hero, /aria-controls="technology-marquee availability-orbit hero-professional-role constellation-background"/);
  assert.doesNotMatch(css.match(/\.hero-intro\s*\{[^}]*\}/)?.[0] ?? "", /grid-template-columns|--target-size/);
  assert.doesNotMatch(satin, /\.tech-motion-toggle|\.hero-typing-stop/);
  for (const lang of ["es", "en"]) {
    const translations = json("src/i18n/" + lang + "/" + lang + ".json").hero;
    assert.ok(!("stopTyping" in translations) && !("typingStopped" in translations));
    assert.ok(translations.pauseAnimation && translations.resumeAnimation);
  }
});

test("Credential rows group Microsoft first and retain official destinations", () => {
  const constants = load("src/constants.js");
  const cert = load("src/components/sections/Certifications.jsx");
  const css = load("src/styles/components.css");
  const enhancements = load("src/styles/enhancements.css");
  const entries = constants.slice(constants.indexOf("export const CERTIFICATIONS = ["));
  assert.deepEqual(Array.from(entries.matchAll(/code: "([^"]+)"/g), match => match[1]), ["AZ-900", "SC-900", "GH-900"]);
  assert.deepEqual(Array.from(entries.matchAll(/issuer: "([^"]+)"/g), match => match[1]), ["Microsoft", "Microsoft", "GitHub"]);
  assert.match(cert, /className="credential-name" lang="en">\{displayTitle\}<\/span>\s*<span className="credential-meta">\s*<span className="credential-code">\{code\}<\/span>\s*<span className="credential-issuer">\{issuer\}<\/span>/);
  assert.match(cert, /title=\{title\}/);
  assert.match(cert, /<FiArrowUpRight aria-hidden="true" className="credential-external"/);
  assert.match(css, /\.credential-badges > li \+ li\s*\{[^}]*border-block-start:\s*1px solid/);
  assert.doesNotMatch(css.match(/\.credential-badge\s*\{([^}]+)\}/)?.[1] ?? "", /border-radius:|background:/);
  assert.match(css, /\.credential-meta\s*\{[^}]*flex-wrap:\s*wrap;/);
  assert.match(css, /\.credential-issuer\s*\{[^}]*color:\s*var\(--muted\)/);
  assert.match(css, /\.credential-external\s*\{[^}]*width:\s*1rem;[^}]*height:\s*1rem;/);
  assert.match(enhancements, /\.projects-more-link svg\s*\{[^}]*width:\s*1rem;[^}]*height:\s*1rem;/);
  assert.match(load("src/components/sections/Projects.jsx"), /<FiArrowUpRight aria-hidden="true" className="projects-more-external"/);
  assert.equal(json("src/i18n/es/es.json").projects.title, "Proyectos");
  assert.equal(json("src/i18n/en/en.json").projects.title, "Projects");
  assert.match(css, /@media \(forced-colors: active\)\s*\{\s*\.credential-badge\s*\{[^}]*color:\s*LinkText;/);
  assert.match(css, /\.credential-badges > li \+ li\s*\{\s*border-color:\s*CanvasText;/);
});

test("About copy stays concise and bilingual", () => {
  const es = json("src/i18n/es/es.json").about;
  const en = json("src/i18n/en/en.json").about;
  assert.deepEqual(Object.keys(es), Object.keys(en));
  for (const copy of [es, en]) {
    assert.deepEqual(Object.keys(copy), ["eyebrow", "title", "intro", "diploma", "bachelor", "licentiate", "research"]);
    assert.ok(copy.intro.length >= 100 && copy.intro.length <= 180);
    for (const key of ["diploma", "bachelor", "licentiate", "research"]) assert.ok(copy[key].length > 0 && copy[key].length <= 80);
  }
});

test("explicit anchor navigation retains the target until scrolling or resizing", () => {
  const nav = load("src/components/layout/Navbar.jsx");
  assert.match(nav, /const anchorScrollRef = useRef\(null\)/);
  assert.match(nav, /if \(navigatingToSectionRef.current\) return;/);
  assert.match(nav, /anchorScrollRef.current = window.scrollY;\s*setActiveSection\(id\)/);
  assert.equal((nav.match(/aria-current=\{activeSection === "contact" \? "location" : undefined\}/g) || []).length, 2);
  assert.match(nav, /if \(section\.id === "skills"\)/);
  assert.match(nav, /Math\.min\(Math\.max\(0, 4 - remaining\), visibleRoom, window\.scrollY\)/);
  assert.match(nav, /window\.scrollBy\(\{ top: -retreat, behavior: "instant" \}\)/);
  assert.match(load("src/styles/enhancements.css"), /:is\(\.nav-contact-cta, \.bento-contact-cta\)\[aria-current="location"\]\s*\{[^}]*text-decoration:\s*underline;/);
});

test("Hero exposes GitHub, LinkedIn and email in shared contact order", () => {
  const hero = load("src/components/sections/Hero.jsx");
  const constants = load("src/constants.js");
  assert.match(constants, /export const SOCIAL_LINKS = \[\s*\{ id: "github"[^}]+\},\s*\{ id: "linkedin"[^}]+\},\s*\{ id: "email", label: "Email", href: EMAIL_URL, icon: FaEnvelope \}/);
  assert.match(hero, /SOCIAL_LINKS\.map\(/);
  assert.doesNotMatch(hero, /SOCIAL_LINKS\.filter/);
  assert.match(hero, /const isExternal = !href\.startsWith\("mailto:"\)/);
  assert.match(hero, /const linkLabel = isExternal \? label : t\("contact.email"\)/);
  assert.match(hero, /target=\{isExternal \? "_blank" : undefined\}/);
  assert.match(hero, /title=\{linkLabel\}/);
  assert.equal(json("src/i18n/es/es.json").hero.socialLabel, "Perfiles profesionales y correo");
  assert.equal(json("src/i18n/en/en.json").hero.socialLabel, "Professional profiles and email");
});

test("project grids retain responsive columns and compact media", () => {
  const css = load("src/styles/components.css");
  const enhanced = load("src/styles/enhancements.css");
  const projects = load("src/components/sections/Projects.jsx");
  assert.match(css, /\.projects-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(enhanced, /height: clamp\(220px, 19vw, 260px\)/);
  assert.match(projects, /<div className="project-content">\s*<h3>/);
  assert.match(css, /\.credential-badge:focus-visible\s*\{[^}]*transition:\s*none;/);
});

test("projects link to technical documentation without duplicate disclosures", () => {
  const projects = load("src/components/sections/Projects.jsx");
  const constants = load("src/constants.js");
  const css = load("src/styles/components.css") + load("src/styles/enhancements.css");
  assert.doesNotMatch(projects, /<details\b|<summary\b|project-evidence/);
  assert.doesNotMatch(constants, /(?:problem|contribution|outcome)Key:/);
  assert.doesNotMatch(css, /project-evidence/);
  assert.match(projects, /href=\{project.repo\}/);
  assert.match(projects, /href=\{project.demo\}/);
  assert.match(projects, /project.techs.map/);
  assert.match(projects, /translationKey=\{project.descriptionKey\}/);
  for (const language of ["es", "en"]) {
    const copy = json("src/i18n/" + language + "/" + language + ".json").projects;
    assert.ok(!("evidenceCta" in copy) && !("labels" in copy));
    for (const id of ["distributedLibrary", "scrabble", "bookstore", "petshop"]) {
      assert.ok(copy[id].title && copy[id].description);
      assert.ok(!["problem", "contribution", "outcome"].some(key => key in copy[id]));
    }
  }
});

test("button sizes use a shared responsive scale", () => {
  const tokens = load("src/styles/tokens.css");
  assert.match(tokens, /--target-size: 44px;/);
  assert.match(tokens, /--action-size: 48px;/);
  assert.match(tokens, /--hero-action-size: 48px;/);
  assert.match(tokens, /--button-radius: 10px;/);
  assert.match(tokens, /--action-size: var\(--target-size\);/);
  assert.match(tokens, /--hero-action-size: 52px;/);
});

test("Hero actions keep semantic order and wrap by available desktop width", () => {
  const hero = load("src/components/sections/Hero.jsx");
  const css = load("src/styles/hero.css");
  assert.match(hero, /className="hero-controls"[\s\S]*?className="hero-actions hero-cta-row"[\s\S]*?href="#projects"[\s\S]*?className="hero-meta"[\s\S]*?className="social-row hero-social-links"/);
  assert.match(css, /@media \(min-width: 1280px\)\s*\{\s*\.hero-controls\s*\{[^}]*container: hero-controls \/ inline-size;[^}]*flex-wrap: wrap;/);
  assert.match(css, /@container hero-controls \(min-width: 352px\)/);
  assert.match(css, /\.hero-controls \.hero-meta::before\s*\{[^}]*block-size: 32px;[^}]*pointer-events: none;/);
});

test("professional content and technology lists are coherent in both languages", () => {
  const constants = load("src/constants.js");
  const hero = load("src/components/sections/Hero.jsx");
  const projects = load("src/components/sections/Projects.jsx");
  assert.match(hero, /<h1 id="home-heading"[^>]*aria-label=\{COPYRIGHT_NAME\}/);
  assert.match(hero, /<ul[\s\S]*?className="tech-sequence" role="list"/);
  assert.match(hero, /<li className="tech-chip"/);
  assert.match(hero, /aria-labelledby="technology-label"/);
  assert.match(constants, /id: "distributed-library"[\s\S]*?id: "bookstore-rabbitmq"[\s\S]*?id: "scrabble"[\s\S]*?id: "petshop"/);
  assert.match(constants, /id: "backend"[\s\S]*?id: "databases"[\s\S]*?id: "frontend"/);
  assert.match(projects, /alt=\{t\(project.imageAltKey\)\}/);
  for (const lang of ["es", "en"]) {
    const copy = json("src/i18n/" + lang + "/" + lang + ".json");
    assert.ok(copy.projects.petshop.imageAlt.length > copy.projects.petshop.title.length);
    assert.equal(copy.projects.description, undefined);
    assert.equal(copy.skills.description, undefined);
    assert.equal(copy.projects.eyebrow, undefined);
    assert.equal(copy.skills.eyebrow, undefined);
    assert.ok(copy.projects.taskProcessors);
  }
});

test("typographic tokens retain responsive title and body scales", () => {
  const tokens = load("src/styles/tokens.css");
  const components = load("src/styles/components.css");
  const enhanced = load("src/styles/enhancements.css");
  const hero = load("src/styles/hero.css");
  assert.match(tokens, /--type-body: 1rem;/);
  assert.match(tokens, /--type-section-title: clamp\(1\.85rem, 3\.2vw, 3\.15rem\);/);
  assert.match(tokens, /--type-credentials-title: clamp\(1\.35rem, 2\.1vw, 1\.9rem\);/);
  assert.match(tokens, /@media \(max-width: 360px\)\s*\{\s*:root \{ --type-hero-title: clamp\(2\.15rem, 14\.2vw, 2\.85rem\);/);
  assert.match(components, /\.hero-title\s*\{[^}]*font-size: var\(--type-hero-title\)/);
  assert.match(components, /\.section-title\s*\{[^}]*font-size: var\(--type-section-title\)/);
  assert.match(components, /\.project-content h3\s*\{[^}]*font-size: var\(--type-card-title\)/);
  assert.match(enhanced, /font-size: var\(--type-label\)/);
  assert.match(hero, /\.hero-copy \.hero-description\s*\{[^}]*font-size: var\(--type-hero-copy\)/);
});

test("About and credentials share readable tokens and preserve semantic links", () => {
  const tokens = load("src/styles/tokens.css");
  const components = load("src/styles/components.css");
  const enhanced = load("src/styles/enhancements.css");
  const cert = load("src/components/sections/Certifications.jsx");
  assert.match(tokens, /--credential-art-size: 48px;/);
  assert.match(enhanced, /\.credential-art\s*\{[^}]*inline-size: var\(--credential-art-size\);[^}]*block-size: var\(--credential-art-size\);/);
  assert.match(components, /\.credential-name\s*\{[^}]*font-size: var\(--type-body\);/);
  assert.match(components, /\.credential-issuer\s*\{[^}]*font-size: var\(--type-metadata\);/);
  assert.match(components, /\.credential-code\s*\{[^}]*font-size: var\(--type-metadata\);/);
  assert.match(cert, /<ul className="credential-badges" role="list">/);
  assert.match(json("src/i18n/es/es.json").about.research, /En curso/);
  assert.match(json("src/i18n/en/en.json").about.research, /In progress/);
});

test("skip-link hash restoration preserves the main landmark focus", () => {
  const nav = load("src/components/layout/Navbar.jsx");
  assert.match(nav, /if \(id === "main-content"\) \{\s*section\.focus\(\{ preventScroll: true \}\);\s*return;\s*\}/);
});

test("retired role, status and animation styles stay removed", () => {
  const styles = ["base", "components", "enhancements", "hero", "theme", "tokens"]
    .map(name => load("src/styles/" + name + ".css")).join("\n");
  assert.doesNotMatch(styles, /\.(?:hero-role|project-status|delay-1|delay-2|nav-shell-open)(?![\w-])/);
  const nav = load("src/components/layout/Navbar.jsx");
  assert.doesNotMatch(nav, /nav-shell-open/);
  const constants = load("src/constants.js");
  assert.doesNotMatch(constants, /export const (?:LINKEDIN_URL|EMAIL_URL)\b/);
  for (const language of ["es", "en"]) {
    const hero = json("src/i18n/" + language + "/" + language + ".json").hero;
    assert.ok(!("pause" in hero) && !("resume" in hero));
    assert.ok(hero.pauseAnimation && hero.resumeAnimation);
  }
});

test("satin finish reuses existing palette and preserves accessible states", () => {
  const css = load("src/styles/enhancements.css");
  const tokens = load("src/styles/tokens.css");
  assert.match(tokens, /--button-relief-light: inset 0 2px 0 color-mix\([^;]+?\), 0 4px 1px/);
  assert.match(tokens, /--button-relief-hover-light: inset 0 2px 0 color-mix\([^;]+?\), 0 4px 2px/);
  assert.match(tokens, /--button-relief-pressed-light: inset 0 2px 3px color-mix\([^;]+?\), 0 1px 0/);
  assert.match(tokens, /--button-steel-edge: color-mix\(in srgb, var\(--palette-sky\) 44%, var\(--palette-navy\)\)/);
  assert.match(tokens, /--button-relief-dark: inset 0 1px 0 color-mix\(in srgb, var\(--palette-sky\) 35%, transparent\), 0 4px 1px var\(--button-steel-edge\)/);
  assert.match(tokens, /--button-relief-hover-dark: inset 0 1px 0 color-mix\(in srgb, var\(--palette-sky\) 48%, transparent\), 0 4px 2px var\(--button-steel-edge\)/);
  assert.match(tokens, /--button-relief-pressed-dark: inset 0 1px 0 color-mix\(in srgb, var\(--palette-sky\) 20%, transparent\), 0 1px 0 var\(--button-steel-edge\)/);
  assert.match(tokens, /--button-highlight-dark: 8%;/);
  assert.match(tokens, /:root\s*\{[\s\S]*?--button-gradient-midpoint: 42%;/);
  assert.match(tokens, /\.dark\s*\{[^}]*--button-gradient-midpoint: 58%;/);
  assert.match(css, /:root:not\(\.dark\) \.footer\s*\{[^}]*--button-gradient-midpoint: 58%;/);
  assert.match(css, /\.dark \.footer\s*\{[^}]*--button-gradient-midpoint: 42%;/);
  assert.match(css, /var\(--button-shade\) var\(--button-gradient-midpoint\)/);
  assert.match(tokens, /--button-hover-weight-dark: 4%;/);
  assert.match(tokens, /--button-active-weight-dark: 2%;/);
  assert.match(tokens, /\.dark\s*\{[^}]*--button-relief: var\(--button-relief-dark\)/);
  assert.match(css, /:root:not\(\.dark\) \.footer\s*\{[^}]*--button-relief: var\(--button-relief-dark\)/);
  assert.match(css, /\.dark \.footer\s*\{[^}]*--button-relief: var\(--button-relief-light\)/);
  assert.match(tokens, /--button-highlight-light: 18%;/);
  assert.match(tokens, /--button-lowlight-dark: 18%;/);
  assert.match(css, /color-mix\(in srgb, var\(--palette-white\) var\(--button-highlight\), var\(--button-shade\)\)/);
  assert.match(css, /color-mix\(in srgb, var\(--satin-black\) var\(--button-lowlight\), var\(--button-shade\)\)/);
  assert.match(css, /--button-fill: var\(--surface-raised\)/);
  assert.match(css, /--cta-foreground: var\(--on-primary\)/);
  assert.match(css, /--button-state: var\(--button-hover-weight\);[\s\S]*?box-shadow: var\(--button-relief-hover\)/);
  assert.match(css, /--button-state: var\(--button-active-weight\);[\s\S]*?box-shadow: var\(--button-relief-pressed\)/);
  assert.match(css, /@media \(forced-colors: none\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /outline: 3px solid var\(--focus-ring\)/);
});

test("design system centralizes outer edges, readable measures and component roles", () => {
  const tokens = load("src/styles/tokens.css");
  const base = load("src/styles/base.css");
  const components = load("src/styles/components.css");
  const enhanced = load("src/styles/enhancements.css");
  const hero = load("src/styles/hero.css");
  assert.match(tokens, /--layout-gutter: var\(--content-gutter\)/);
  assert.match(tokens, /@media \(max-width: 720px\)\s*\{\s*:root \{ --layout-gutter: var\(--space-6\)/);
  assert.match(tokens, /@media \(max-width: 375px\)\s*\{\s*:root \{ --layout-gutter: var\(--space-5\)/);
  assert.match(base, /\.section-pad\s*\{[^}]*width: min\(var\(--content-max\), calc\(100% - var\(--layout-gutter\)\)\)/);
  assert.match(enhanced, /\.nav-container\s*\{[^}]*width: min\(var\(--content-max\), calc\(100% - var\(--layout-gutter\)\)\)/);
  assert.doesNotMatch(hero, /\.hero-section\s*\{[^}]*\bwidth:/);
  assert.doesNotMatch(hero, /\.hero-title\s*\{\s*\}/);
  assert.match(tokens, /--radius-card: 10px;/);
  assert.match(tokens, /--radius-nav: 18px;/);
  assert.match(tokens, /--measure-section: 60ch;/);
  assert.match(tokens, /--measure-project: 58ch;/);
  assert.match(components, /\.project-links a\s*\{[^}]*font-size: var\(--type-control\)/);
  assert.match(enhanced, /\.about-body\s*\{[^}]*max-inline-size: var\(--measure-section\)/);
  assert.match(enhanced, /\.project-content > p\s*\{[^}]*max-width: var\(--measure-project\)/);
});

test("Content stays concise and the carousel is covered by technical skills", () => {
  const constants = load("src/constants.js");
  const stack = constants.split("export const TECH_STACK = [")[1].split("];")[0];
  const skills = constants.split("export const SKILLS = [")[1].split("];")[0];
  const labels = [...stack.matchAll(/label: "([^"]+)"/g)].map(match => match[1]);
  for (const label of labels) assert.ok(skills.includes(JSON.stringify(label)), label);
  for (const lang of ["es", "en"]) {
    const copy = json("src/i18n/" + lang + "/" + lang + ".json");
    assert.ok(copy.footer.downloadCV);
    assert.equal(copy.footer.built, undefined);
    assert.match(copy.about.research, lang === "es" ? /procesamiento de lenguaje natural/ : /natural language processing/);
  }
});

test("Contact flag is decorative and keeps the country in readable text", () => {
  const contact = load("src/components/sections/Contact.jsx");
  assert.match(contact, /<svg className="contact-flag"[^>]*aria-hidden="true" focusable="false">/);
  assert.match(contact, /<span className="contact-location">[\s\S]*?<\/svg>\s*<span className="contact-country">Costa Rica<\/span>\s*<\/span>/);
  assert.equal((contact.match(/className="contact-location"/g) ?? []).length, 1);
  assert.match(contact, /<p>\s*\{t\("contact.descriptionLead"\)\}/);
  assert.match(contact, /\{t\("contact.descriptionTail"\)\}\s*<\/p>/);
  for (const lang of ["es", "en"]) {
    const copy = json("src/i18n/" + lang + "/" + lang + ".json").contact;
    assert.ok(copy.descriptionLead && copy.descriptionTail);
    assert.equal(copy.description, undefined);
  }
});
