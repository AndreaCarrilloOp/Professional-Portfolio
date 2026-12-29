import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaChevronRight, FaMoon, FaRegPaperPlane, FaSun, FaThLarge, FaTimes } from "react-icons/fa";
import { NAV_ITEMS } from "../../constants";

function focusSection(section, onComplete) {
  section.scrollIntoView({ block: "start", behavior: "instant" });
  window.requestAnimationFrame(() => {
    const heading = section.querySelector("h1, h2, h3") || section;

    // Keep Skills aligned like the other anchors. Reserve only a few pixels
    // when the browser clamps both Skills and Contact to the same page end.
    if (section.id === "skills") {
      const contact = document.getElementById("contact");
      if (contact) {
        const clearance = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const contactScroll = Math.min(maxScroll, Math.max(0, window.scrollY + contact.getBoundingClientRect().top - clearance));
        const remaining = contactScroll - window.scrollY;
        const visibleRoom = Math.max(0, window.innerHeight - heading.getBoundingClientRect().bottom - 16);
        const retreat = Math.min(Math.max(0, 4 - remaining), visibleRoom, window.scrollY);
        if (retreat > 1) window.scrollBy({ top: -retreat, behavior: "instant" });
      }
    }

    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
    onComplete();
  });
}

function Navbar({ darkMode, onToggleTheme }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("home");
  const [highContrast, setHighContrast] = useState(() => window.matchMedia("(prefers-contrast: more)").matches);
  const menuButtonRef = useRef(null);
  const firstMobileLinkRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const wasOpenRef = useRef(false);
  const navigatingToSectionRef = useRef(false);
  const anchorScrollRef = useRef(null);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-contrast: more)");
    const syncContrast = () => setHighContrast(preference.matches);
    syncContrast();
    preference.addEventListener("change", syncContrast);
    return () => preference.removeEventListener("change", syncContrast);
  }, []);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll("main > section[id], footer #contact"));
    let frame = 0;

    const updateNavigation = () => {
      frame = 0;
      setScrolled(window.scrollY > 12);
      if (navigatingToSectionRef.current) return;
      if (anchorScrollRef.current !== null && Math.abs(window.scrollY - anchorScrollRef.current) <= 1) return;
      anchorScrollRef.current = null;
      // Match anchor clearance so compact destinations remain active.
      const clearance = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const line = clearance + 24;
      const active = sections.findLast(section => section.getBoundingClientRect().top <= line);
      const atBottom = window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      setActiveSection(atBottom ? sections.at(-1)?.id ?? "home" : active?.id ?? "home");
    };

    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateNavigation);
    };

    const onResize = () => {
      anchorScrollRef.current = null;
      scheduleUpdate();
    };
    updateNavigation();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", onResize);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const closeOnResize = () => {
      if (window.innerWidth > 1024) setOpen(false);
    };
    window.addEventListener("resize", closeOnResize);
    return () => window.removeEventListener("resize", closeOnResize);
  }, []);

  useLayoutEffect(() => {
    let outside = [];
    if (open) {
      document.body.style.overflow = "hidden";
      // Keep the existing close toggle reachable; isolate every other background control.
      outside = Array.from(document.querySelectorAll(
        ".app-shell > :not(.nav-shell), .nav-container > :not(.nav-actions), .nav-actions > :not(.bento-button)",
      )).filter(element => !element.inert);
      firstMobileLinkRef.current?.focus();
      outside.forEach(element => { element.inert = true; });
    } else {
      document.body.style.overflow = "";
      if (wasOpenRef.current && !navigatingToSectionRef.current) {
        window.requestAnimationFrame(() => menuButtonRef.current?.focus());
      }
    }

    wasOpenRef.current = open;

    return () => {
      outside.forEach(element => { element.inert = false; });
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const focusableSelector = [
      "a[href]",
      "button:not([disabled])",
      "[tabindex]:not([tabindex='-1'])",
    ].join(",");

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements = [
        menuButtonRef.current,
        ...Array.from(mobileMenuRef.current?.querySelectorAll(focusableSelector) ?? []),
      ].filter((element) => element && element.offsetParent !== null);

      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      }

      if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    // Keep keyboard and programmatic focus inside the open modal menu.
    const onFocusIn = (event) => {
      if (mobileMenuRef.current && event.target !== menuButtonRef.current && !mobileMenuRef.current.contains(event.target)) {
        firstMobileLinkRef.current?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open]);

  const navigateTo = useCallback((section, id) => {
    navigatingToSectionRef.current = true;
    setActiveSection(id);
    setOpen(false);
    focusSection(section, () => {
      anchorScrollRef.current = window.scrollY;
      setActiveSection(id);
      navigatingToSectionRef.current = false;
    });
  }, []);

  useEffect(() => {
    // Coalesce history events so a destination is restored only once per frame.
    let frame = 0;
    const restoreHash = () => {
      frame = 0;
      let id = "home";
      try {
        id = decodeURIComponent(window.location.hash.slice(1)) || "home";
      } catch {
        // Malformed URL fragments should not interrupt navigation.
        return;
      }
      const section = document.getElementById(id);
      if (!section) return;

      // The skip link targets the main landmark itself, not its first heading.
      if (id === "main-content") {
        section.focus({ preventScroll: true });
        return;
      }
      navigateTo(section, section.closest("main > section[id]")?.id ?? id);
    };

    const scheduleRestore = () => {
      if (!frame) frame = window.requestAnimationFrame(restoreHash);
    };
    window.addEventListener("popstate", scheduleRestore);
    window.addEventListener("hashchange", scheduleRestore);
    if (window.location.hash) scheduleRestore();
    return () => {
      window.removeEventListener("popstate", scheduleRestore);
      window.removeEventListener("hashchange", scheduleRestore);
      window.cancelAnimationFrame(frame);
    };
  }, [navigateTo]);

  const nextLanguage = i18n.resolvedLanguage === "es" ? "en" : "es";
  const changeLanguage = () => i18n.changeLanguage(nextLanguage);

  const handleNavClick = (event, id) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const section = document.getElementById(id);
    if (!section) return;

    event.preventDefault();
    if (window.location.hash !== `#${id}`) {
      window.history.pushState(null, "", `#${id}`);
    }

    navigateTo(section, id);
  };

  return (
    <div
      className={`nav-shell ${scrolled ? "nav-shell-scrolled" : ""}`}
      data-high-contrast={highContrast ? "true" : undefined}
      role={open ? "dialog" : "banner"}
      aria-label={open ? t("accessibility.mobileNavigation") : undefined}
      aria-modal={open ? true : undefined}
    >
      <nav className="nav-container" aria-label={t("accessibility.mainNavigation")}>
        <a
          href="#home"
          className="brand"
          aria-label={t("accessibility.brandHome")}
          onClick={(event) => handleNavClick(event, "home")}
        >
          <img
            src={`${import.meta.env.BASE_URL}branding/aco-${darkMode ? "dark" : "light"}.svg`}
            alt=""
            width="64"
            height="45"
            className="brand-logo"
          />
        </a>

        <ul className="nav-links">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <li key={item.id}>
                <a
                  href={item.href}
                  className={`nav-link ${isActive ? "nav-link-active" : ""}`}
                  aria-current={isActive ? "location" : undefined}
                  onClick={(event) => handleNavClick(event, item.id)}
                >
                  <span>{t(item.labelKey)}</span>
                </a>
              </li>
            );
          })}
        </ul>

        <div className="nav-actions">
          <a
            href="#contact"
            className="nav-contact-cta"
            aria-current={activeSection === "contact" ? "location" : undefined}
            onClick={(event) => handleNavClick(event, "contact")}
          >
            {t("nav.contact")}
          </a>
          <button
            type="button"
            className="icon-button"
            onClick={onToggleTheme}
            aria-label={darkMode ? t("theme.light") : t("theme.dark")}
          >
            {darkMode ? (
              <FaSun aria-hidden="true" style={{ color: "var(--accent-tertiary-control)" }} />
            ) : (
              <FaMoon aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="language-button"
            onClick={changeLanguage}
            aria-label={t("language.switchTo", { language: t(`language.${nextLanguage}`) })}
          >
            {nextLanguage.toUpperCase()}
          </button>
          <button
            type="button"
            className="bento-button"
            onClick={() => setOpen((value) => !value)}
            aria-label={
              open
                ? t("accessibility.closeMenu")
                : t("accessibility.openMenu")
            }
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-haspopup="dialog"
            ref={menuButtonRef}
          >
            {open ? <FaTimes aria-hidden="true" /> : <FaThLarge aria-hidden="true" />}
          </button>
        </div>
      </nav>

      <div
        id="mobile-menu"
        className={`mobile-bento-menu ${open ? "mobile-bento-menu-open" : ""}`}
        hidden={!open}
        ref={mobileMenuRef}
      >
        <div className="bento-handle" aria-hidden="true" />
        <ul className="bento-grid">
          {NAV_ITEMS.map((item, index) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <li key={item.id}>
                <a
                  href={item.href}
                  className={`bento-link ${isActive ? "bento-link-active" : ""}`}
                  aria-current={isActive ? "location" : undefined}
                  onClick={(event) => handleNavClick(event, item.id)}
                  tabIndex={open ? 0 : -1}
                  ref={index === 0 ? firstMobileLinkRef : undefined}
                >
                  <Icon aria-hidden="true" />
                  <span>{t(item.labelKey)}</span>
                  <FaChevronRight className="bento-link-arrow" aria-hidden="true" />
                </a>
              </li>
            );
          })}
        </ul>
        <a
          href="#contact"
          className="bento-contact-cta"
          aria-current={activeSection === "contact" ? "location" : undefined}
          onClick={(event) => handleNavClick(event, "contact")}
          tabIndex={open ? 0 : -1}
        >
          <span>{t("nav.contact")}</span>
          <FaRegPaperPlane className="bento-contact-icon" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

export default Navbar;
