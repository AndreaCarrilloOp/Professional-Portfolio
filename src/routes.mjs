export const ROUTES = Object.freeze({
  home: "/",
  about: "/about/",
  projects: "/projects/",
  skills: "/skills/",
  contact: "/contact/",
});

export function routeId(pathname) {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return Object.keys(ROUTES).find((id) => (ROUTES[id].replace(/\/+$/, "") || "/") === normalized);
}

export function legacyRouteId(pathname, hash) {
  if (routeId(pathname) !== "home") return undefined;
  const id = hash === "#certifications" ? "about" : hash.slice(1);
  return Object.hasOwn(ROUTES, id) ? id : undefined;
}

export function pageMetadata(id, locale) {
  if (id === "home") return { title: locale.seo.title, description: locale.seo.description };
  const section = locale[id];
  const description = id === "about"
    ? [section.education, section.focus, section.practices, section.methodology].join(" ")
    : section.description;
  return { title: section.title + " | Andrea Carrillo Oporto", description };
}
