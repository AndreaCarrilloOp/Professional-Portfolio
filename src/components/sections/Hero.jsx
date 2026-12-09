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
  const { t } = useTranslation();
  const [isMarqueePaused, setMarqueePaused] = useState(false);
  const [marqueeCopies, setMarqueeCopies] = useState(3);
  const carouselRef = useRef(null);
  const sequenceRef = useRef(null);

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
            <a href="#contact" className="btn btn-secondary hero-cta-secondary">
              {t("hero.ctaContact")}
            </a>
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

        <div className="hero-visual">
          <div id="availability-orbit" className="portrait-card">
            <div className="portrait-card-shell">
              <svg
                className="availability-orbit availability-orbit-back"
                viewBox="0 0 320 128"
                aria-hidden="true"
                focusable="false"
              >
                <svg className="availability-arc availability-arc-rear" viewBox="0 0 320 128">
                  <defs>
                    <linearGradient id="availability-rear-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2="0">
                      <stop offset="27.2%" stopColor="currentColor" />
                      <stop offset="49.6%" stopColor="currentColor" stopOpacity="0" />
                      <stop offset="88%" stopColor="currentColor" stopOpacity="0" />
                      <stop offset="96%" stopColor="currentColor" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d="M14 100 C5 67 102 25 201 14 C259 7 386 12 396 28" stroke="url(#availability-rear-fade)" vectorEffect="non-scaling-stroke" />
                </svg>
                <g className="availability-satellite availability-satellite-back">
                  <circle className="availability-indicator" cx="72" cy="117" r="4" vectorEffect="non-scaling-stroke" />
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
              viewBox="0 0 320 128"
              aria-hidden="true"
              focusable="false"
            >
              <svg className="availability-arc" viewBox="0 0 320 128">
                <path d="M14 100 C18 114 44 119 72 117 C130 113 201 84 257 58" vectorEffect="non-scaling-stroke" />
              </svg>
              <g className="availability-satellite availability-satellite-front">
                <circle className="availability-halo" cx="72" cy="117" r="10" />
                <circle className="availability-indicator" cx="72" cy="117" r="4" vectorEffect="non-scaling-stroke" />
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
