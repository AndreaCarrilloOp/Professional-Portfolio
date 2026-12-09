import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./i18n/i18n";
import "./styles/tokens.css";
import "./styles/theme.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/enhancements.css";
import "./styles/hero.css";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import Hero from "./components/sections/Hero";
import About from "./components/sections/About";
import Skills from "./components/sections/Skills";
import Contact from "./components/sections/Contact";
import { ROUTES, routeId, legacyRouteId, pageMetadata } from "./routes.mjs";
import Projects from "./components/sections/Projects";
import ConstellationBackground from "./components/ui/ConstellationBackground";
import BackToTop from "./components/ui/BackToTop";

const THEME_COLORS = {
  light: "#96A9BF",
  dark: "#0C1229",
};

function getInitialDarkMode() {
  const documentTheme = document.documentElement.dataset.theme;
  if (documentTheme === "dark") return true;
  if (documentTheme === "light") return false;

  try {
    const storedTheme = localStorage.getItem("theme");
    if (storedTheme === "dark") return true;
    if (storedTheme === "light") return false;
  } catch {
    // Storage may be unavailable.
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyDocumentTheme(darkMode) {
  const root = document.documentElement;
  const theme = darkMode ? "dark" : "light";
  const themeColor = THEME_COLORS[theme];

  root.classList.toggle("dark", darkMode);
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  root.style.backgroundColor = themeColor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Theme switching still works for this session without persistence.
  }
}

function App() {
  const { i18n, t } = useTranslation();
  const [darkMode, setDarkMode] = useState(getInitialDarkMode);
  const themeTransitionRef = useRef(false);
  const [view, setView] = useState(() => ({
    id: legacyRouteId(window.location.pathname, window.location.hash) ?? routeId(window.location.pathname) ?? "home",
    focus: window.location.pathname !== "/" || Boolean(legacyRouteId(window.location.pathname, window.location.hash)),
  }));

  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const restore = () => {
      const legacy = legacyRouteId(window.location.pathname, window.location.hash);
      if (legacy) window.history.replaceState(null, "", ROUTES[legacy] + window.location.search);
      setView({ id: legacy ?? routeId(window.location.pathname) ?? "home", focus: true });
    };
    const onHashChange = () => {
      if (legacyRouteId(window.location.pathname, window.location.hash)) restore();
    };
    if (legacyRouteId(window.location.pathname, window.location.hash)) restore();
    window.addEventListener("popstate", restore);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.history.scrollRestoration = previous;
      window.removeEventListener("popstate", restore);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  const navigate = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[href]");
    if (!link || link.target || link.hasAttribute("download")) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || url.hash || url.search) return;
    const id = routeId(url.pathname);
    if (!id) return;
    event.preventDefault();
    if (window.location.pathname !== ROUTES[id] || window.location.hash) {
      window.history.pushState(null, "", ROUTES[id]);
    }
    setView({ id, focus: true });
  };

  useEffect(() => {
    if (!view.focus) return;
    const frame = window.requestAnimationFrame(() => {
      const heading = document.querySelector("#main-content h1");
      heading?.setAttribute("tabindex", "-1");
      heading?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [view]);

  useLayoutEffect(() => {
    applyDocumentTheme(darkMode);
  }, [darkMode]);

  const toggleTheme = useCallback(() => {
    if (themeTransitionRef.current) return;

    const nextDarkMode = !darkMode;
    const root = document.documentElement;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const commitTheme = () => {
      flushSync(() => setDarkMode(nextDarkMode));
    };

    if (!reduceMotion && typeof document.startViewTransition === "function") {
      themeTransitionRef.current = true;
      const transition = document.startViewTransition(commitTheme);
      // A skipped view transition may reject; either way unlock the toggle.
      transition.finished.then(
        () => { themeTransitionRef.current = false; },
        () => { themeTransitionRef.current = false; },
      );
      return;
    }

    themeTransitionRef.current = true;
    root.classList.add("theme-transitioning");
    commitTheme();

    window.setTimeout(() => {
      root.classList.remove("theme-transitioning");
      themeTransitionRef.current = false;
    }, reduceMotion ? 20 : 380);
  }, [darkMode]);

  useEffect(() => {
    const isSpanish = i18n.language?.startsWith("es");
    document.documentElement.lang = isSpanish ? "es" : "en";
    const locale = i18n.getResourceBundle(isSpanish ? "es" : "en", "translation");
    const { title, description } = pageMetadata(view.id, locale);
    document.title = title;

    const setMeta = (selector, content) => {
      document.querySelector(selector)?.setAttribute("content", content);
    };

    const canonical = document.querySelector('link[rel="canonical"]');
    const canonicalUrl = new URL(ROUTES[view.id], canonical?.href || window.location.href).href;
    canonical?.setAttribute("href", canonicalUrl);
    setMeta('meta[property="og:url"]', canonicalUrl);
    const imageAlt = t("seo.imageAlt");

    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:locale"]', t("seo.locale"));
    setMeta('meta[property="og:image:alt"]', imageAlt);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);
    setMeta('meta[name="twitter:image:alt"]', imageAlt);
  }, [i18n, i18n.language, t, view.id]);

  useEffect(() => {
    const revealItems = document.querySelectorAll(".reveal-up, [data-typing]");
    if (revealItems.length === 0) return undefined;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      revealItems.forEach((item) => item.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          if (entry.target.hasAttribute("data-typing")) {
            entry.target.classList.add("typing-active");
          }
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.18,
        rootMargin: "0px 0px -6% 0px",
      },
    );

    revealItems.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [view.id]);

  return (
    <div className="app-shell" onClick={navigate}>
      <a className="skip-link" href="#main-content">
        {t("accessibility.skipToContent")}
      </a>
      <ConstellationBackground darkMode={darkMode} />
      <Navbar darkMode={darkMode} onToggleTheme={toggleTheme} activeSection={view.id} />
      <main id="main-content" tabIndex="-1" className={view.id === "contact" ? "footer contact-view" : undefined}>
        {view.id === "home" && <Hero darkMode={darkMode} />}
        {view.id === "about" && <About />}
        {view.id === "projects" && <Projects />}
        {view.id === "skills" && <Skills />}
        {view.id === "contact" && <Contact />}
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
}

export default App;
