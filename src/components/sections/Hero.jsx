import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaArrowRight, FaPause, FaPlay } from "react-icons/fa";
import {
  COPYRIGHT_NAME,
  PROFILE_IMAGE_DARK,
  PROFILE_IMAGE_LIGHT,
  SOCIAL_LINKS,
  TECH_STACK,
} from "../../constants";
import ManagedImage from "../ui/ManagedImage";
import StableText from "../ui/StableText";
import HeroTyping from "../ui/HeroTyping";

function Hero({ darkMode }) {
  const { t, i18n } = useTranslation();
  const cvLanguage = (i18n.resolvedLanguage || i18n.language || "es").startsWith("en") ? "en" : "es";
  const cvFile = import.meta.env.VITE_CV_FILES[cvLanguage];
  const [isMarqueePaused, setMarqueePaused] = useState(false);
  const [marqueeCopies, setMarqueeCopies] = useState(3);
  const carouselRef = useRef(null);
  const sequenceRef = useRef(null);
  const orbitRef = useRef(null);

  useEffect(() => {
    const carousel = carouselRef.current;
    const sequence = sequenceRef.current;
    if (!carousel || !sequence) return;

    const updateCopies = () => {
      const sequenceWidth = sequence.getBoundingClientRect().width;
      if (sequenceWidth > 0) {
        // Keep enough copies to cover the viewport after one sequence moves out.
        setMarqueeCopies(Math.max(2, Math.ceil(carousel.clientWidth / sequenceWidth) + 1));
      }
    };

    updateCopies();
    const observer = new ResizeObserver(updateCopies);
    observer.observe(carousel);
    observer.observe(sequence);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const orbit = orbitRef.current;
    if (!orbit || !("IntersectionObserver" in window)) return;
    let visible = true;
    const update = () => orbit.toggleAttribute("data-orbit-offscreen", !visible || document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(orbit);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      orbit.removeAttribute("data-orbit-offscreen");
    };
  }, []);

  const profileImage = darkMode ? PROFILE_IMAGE_DARK : PROFILE_IMAGE_LIGHT;

  const handleProfileImageError = (event) => {
    if (!profileImage.errorFallback || event.currentTarget.dataset.fallbackApplied === "true") {
      return false;
    }

    event.currentTarget.dataset.fallbackApplied = "true";
    event.currentTarget.parentElement?.querySelectorAll("source").forEach((source) => {
      source.removeAttribute("srcset");
    });
    event.currentTarget.src = profileImage.errorFallback;
    return true;
  };

  return (
    <section id="home" className="hero-section section-pad" aria-labelledby="home-heading" data-motion-paused={isMarqueePaused || undefined}>
      <div className="hero-grid">
        <div className="hero-copy reveal-up">
          <div className="hero-intro">
            <HeroTyping />
          </div>
          <h1 id="home-heading" className="hero-title">
            <span className="hero-name-first">Andrea</span>
            <span className="hero-name-last">Carrillo</span>
            <span className="hero-name-last">Oporto</span>
          </h1>
          <p className="hero-description">
            <StableText renderText={(translate) => (
              <>{translate("hero.descriptionLead")}{" "}<strong>{translate("hero.descriptionHighlight")}</strong>{" "}{translate("hero.descriptionTail")}</>
            )} />
          </p>

          <div className="hero-actions hero-cta-row" role="group" aria-label={t("hero.primaryActionsLabel")}>
            <a href="#projects" className="btn btn-primary hero-cta-primary">
              <span>{t("hero.ctaProjects")}</span>
              <FaArrowRight className="hero-cta-arrow" aria-hidden="true" />
            </a>
            {cvFile ? (
              <a href={`${import.meta.env.BASE_URL}cv/${cvFile}`} download={cvFile} className="btn btn-secondary hero-cta-secondary">
                {t("hero.ctaResume")}
              </a>
            ) : (
              <button type="button" disabled className="btn btn-secondary hero-cta-secondary">
                {t("hero.ctaResumePending")}
              </button>
            )}
          </div>

          <div className="hero-meta">
            <div className="social-row hero-social-links" role="group" aria-label={t("hero.socialLabel")}>
              {SOCIAL_LINKS.map(({ id, label, href, icon: Icon }) => {
                const isExternal = !href.startsWith("mailto:");
                const linkLabel = isExternal ? label : t("contact.email");
                return (
                  <a
                    key={id}
                    href={href}
                    target={isExternal ? "_blank" : undefined}
                    rel={isExternal ? "noreferrer" : undefined}
                    className="social-link"
                    title={linkLabel}
                    aria-label={
                      isExternal
                        ? `${label}: ${COPYRIGHT_NAME}, ${t("accessibility.externalLink")}`
                        : `${linkLabel}: ${COPYRIGHT_NAME}`
                    }
                  >
                    <Icon aria-hidden="true" />
                    <span className="sr-only">{linkLabel}</span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        <div className="hero-visual" ref={orbitRef}>
          <div id="availability-orbit" className="portrait-card">
            <div className="portrait-card-shell">
              <svg
                className="availability-orbit availability-orbit-back"
                viewBox="0 -80 440 208"
                aria-hidden="true"
                focusable="false"
              >
                <svg className="availability-arc availability-arc-rear" x="0" y="-80" width="440" height="208" viewBox="0 -80 440 208">
                  <defs>
                    <linearGradient id="availability-rear-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="440" y2="0">
                      <stop offset="24.7%" stopColor="currentColor" />
                      <stop offset="45.1%" stopColor="currentColor" stopOpacity="0" />
                      <stop offset="76%" stopColor="currentColor" stopOpacity="0" />
                      <stop offset="97%" stopColor="currentColor" stopOpacity="0.6" />
                      <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d="M240 72.5 C353.771 29.698 437.046 -27.386 426 -55 C414.954 -82.614 313.771 -70.302 200 -27.5 C86.229 15.302 2.954 72.386 14 100" stroke="url(#availability-rear-fade)" vectorEffect="non-scaling-stroke" />
                </svg>
                <g className="availability-satellite availability-satellite-back">
                  <circle className="availability-indicator" cx="72.083" cy="114.225" r="4" vectorEffect="non-scaling-stroke" />
                </g>
              </svg>
              <picture className="theme-profile-image" key={darkMode ? "profile-dark" : "profile-light"}>
                <source
                  type="image/webp"
                  srcSet={profileImage.webpSrcSet}
                  sizes={profileImage.sizes}
                />
                <ManagedImage
                  className="portrait-image"
                  src={profileImage.fallback}
                  alt={COPYRIGHT_NAME}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  width={profileImage.width}
                  height={profileImage.height}
                  onError={handleProfileImageError}
                />
              </picture>
            </div>
            <svg
              className="availability-orbit availability-orbit-front"
              viewBox="0 -80 440 208"
              aria-hidden="true"
              focusable="false"
            >
              <svg className="availability-arc" x="0" y="-80" width="440" height="208" viewBox="0 -80 440 208">
                <path d="M14 100 C25.046 127.614 126.229 115.302 240 72.5 C353.771 29.698 437.046 -27.386 426 -55" vectorEffect="non-scaling-stroke" />
              </svg>
              <g className="availability-satellite availability-satellite-front">
                <circle className="availability-halo" cx="72.083" cy="114.225" r="10" />
                <circle className="availability-indicator" cx="72.083" cy="114.225" r="4" vectorEffect="non-scaling-stroke" />
              </g>
            </svg>
          </div>
          <p className="hero-availability">
            <span className="availability-readable">
              <StableText translationKey="hero.status" />
            </span>
            <svg className="availability-text" viewBox="0 0 360 44" aria-hidden="true" focusable="false">
              <defs>
                <path id="availability-text-curve" d="M6 24 Q145 45 350 14" />
              </defs>
              <text textAnchor="start">
                <textPath href="#availability-text-curve" startOffset="3%">{t("hero.status")}</textPath>
              </text>
            </svg>
          </p>
        </div>
      </div>

      <div
        className="tech-strip"
        role="group"
        aria-label={t("hero.techLabel")}
      >
        <div className="tech-strip-header">
          <span>{t("hero.techLabel")}</span>
          <small className="tech-swipe-hint">{t("hero.techHint")}</small>
        </div>
        <div className="tech-strip-row">
          <div
            id="technology-marquee"
            ref={carouselRef}
            className={`tech-carousel ${isMarqueePaused ? "tech-carousel-paused" : ""}`}
            tabIndex={0}
            role="region"
            aria-label={t("hero.techLabel")}
            onBlur={(event) => {
              if (!window.matchMedia("(hover: none), (max-width: 720px), (prefers-reduced-motion: reduce)").matches) {
                event.currentTarget.scrollLeft = 0;
              }
            }}
          >
            <div className="tech-track" style={{ "--tech-copies": marqueeCopies }}>
              {Array.from({ length: marqueeCopies }, (_, index) => (
                <div
                  key={index}
                  className="tech-sequence"
                  ref={index === 0 ? sequenceRef : null}
                  aria-hidden={index > 0 ? true : undefined}
                >
                  {TECH_STACK.map(({ id, label, icon: Icon }) => (
                    <div className="tech-chip" key={id}>
                      <Icon aria-hidden="true" />
                      <small>{label}</small>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="tech-motion-toggle"
            aria-label={isMarqueePaused ? t("hero.resumeAnimation") : t("hero.pauseAnimation")}
            title={isMarqueePaused ? t("hero.resumeAnimation") : t("hero.pauseAnimation")}
            aria-controls="technology-marquee availability-orbit"
            onClick={() => setMarqueePaused((paused) => !paused)}
          >
            {isMarqueePaused ? <FaPlay aria-hidden="true" /> : <FaPause aria-hidden="true" />}
          </button>
        </div>
      </div>
    </section>
  );
}

export default Hero;
