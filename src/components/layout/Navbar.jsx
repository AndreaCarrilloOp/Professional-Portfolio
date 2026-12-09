import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaChevronRight, FaMoon, FaRegPaperPlane, FaSun, FaThLarge, FaTimes } from "react-icons/fa";
import { NAV_ITEMS } from "../../constants";

function Navbar({ darkMode, onToggleTheme, activeSection }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButtonRef = useRef(null);
  const firstMobileLinkRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const wasOpenRef = useRef(false);
  const navigatingToSectionRef = useRef(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    const closeOnResize = () => {
      if (window.innerWidth > 1024) setOpen(false);
    };
    window.addEventListener("resize", closeOnResize);
    return () => window.removeEventListener("resize", closeOnResize);
  }, []);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      firstMobileLinkRef.current?.focus();
    } else {
      document.body.style.overflow = "";
      if (wasOpenRef.current && !navigatingToSectionRef.current) {
        window.requestAnimationFrame(() => menuButtonRef.current?.focus());
      }
    }

    wasOpenRef.current = open;
    if (!open) navigatingToSectionRef.current = false;

    return () => {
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

  useEffect(() => {
    const closeOnHistory = () => {
      navigatingToSectionRef.current = true;
      setOpen(false);
    };
    window.addEventListener("popstate", closeOnHistory);
    return () => window.removeEventListener("popstate", closeOnHistory);
  }, []);

  const changeLanguage = () => {
    i18n.changeLanguage(i18n.language?.startsWith("es") ? "en" : "es");
  };

  const closeMenu = () => setOpen(false);
  const nextLanguage = i18n.language?.startsWith("es") ? "en" : "es";

  const handleNavClick = (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    navigatingToSectionRef.current = open;
    closeMenu();
  };

  return (
    <header
      className={`nav-shell ${scrolled ? "nav-shell-scrolled" : ""} ${open ? "nav-shell-open" : ""}`}
    >
      <nav className="nav-container" aria-label={t("accessibility.mainNavigation")}>
        <a
          href="/"
          className="brand"
          aria-label={t("accessibility.brandHome")}
          aria-current={activeSection === "home" ? "page" : undefined}
          onClick={handleNavClick}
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
                  aria-current={isActive ? "page" : undefined}
                  onClick={handleNavClick}
                >
                  <span>{t(item.labelKey)}</span>
                </a>
              </li>
            );
          })}
        </ul>

        <div className="nav-actions">
          <a
            href="/contact/"
            className="nav-contact-cta"
            aria-current={activeSection === "contact" ? "page" : undefined}
            onClick={handleNavClick}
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
              <FaSun aria-hidden="true" style={{ color: "var(--accent-champagne)" }} />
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
            {i18n.language?.startsWith("es") ? "EN" : "ES"}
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
        aria-label={t("accessibility.mobileNavigation")}
        role="dialog"
        aria-modal="true"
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
                  aria-current={isActive ? "page" : undefined}
                  onClick={handleNavClick}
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
          href="/contact/"
          className="bento-contact-cta"
          aria-current={activeSection === "contact" ? "page" : undefined}
          onClick={handleNavClick}
          tabIndex={open ? 0 : -1}
        >
          <span>{t("nav.contact")}</span>
          <FaRegPaperPlane className="bento-contact-icon" aria-hidden="true" />
        </a>
      </div>
    </header>
  );
}

export default Navbar;
