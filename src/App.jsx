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
  const [motionPaused, setMotionPaused] = useState(false);
  const themeTransitionRef = useRef(false);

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
    const language = i18n.resolvedLanguage;
    document.documentElement.lang = language;
    const alternateLanguage = language === "es" ? "en" : "es";

    const setMeta = (selector, content) => {
      document.querySelector(selector)?.setAttribute("content", content);
    };

    const description = t("seo.description");
    const title = t("seo.title");
    const imageAlt = t("seo.imageAlt");
    document.title = title;

    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:locale"]', t("seo.locale"));
    setMeta('meta[property="og:locale:alternate"]', t("seo.locale", { lng: alternateLanguage }));
    setMeta('meta[property="og:image:alt"]', imageAlt);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);
    setMeta('meta[name="twitter:image:alt"]', imageAlt);
  }, [i18n.resolvedLanguage, t]);

  useEffect(() => {
    const revealItems = document.querySelectorAll(".reveal-up");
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
  }, []);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {t("accessibility.skipToContent")}
      </a>
      <ConstellationBackground darkMode={darkMode} paused={motionPaused} />
      <Navbar darkMode={darkMode} onToggleTheme={toggleTheme} />
      <main id="main-content" tabIndex="-1">
        <Hero darkMode={darkMode} isMarqueePaused={motionPaused} onToggleMotion={() => setMotionPaused((paused) => !paused)} />
        <About />
        <Projects />
        <Skills />
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
}

export default App;
