import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const ROLE_KEYS = [
  "hero.eyebrow",
  "hero.roleBackend",
  "hero.roleData",
  "hero.roleCloud",
];
const LANGUAGES = ["es", "en"];
const TYPE_MS = 40;
const ERASE_MS = 20;
const HOLD_MS = 1500;
const GAP_MS = 180;

function HeroTyping({ paused }) {
  const { t, i18n } = useTranslation();
  const [frame, setFrame] = useState(null);
  const titleRef = useRef(null);

  useEffect(() => {
    const motion = window.matchMedia("(max-width: 720px), (prefers-reduced-motion: reduce), (forced-colors: active)");
    if (paused || !("IntersectionObserver" in window)) {
      setFrame(null);
      return undefined;
    }

    // Use the longest translation for each phase so language changes never restart it.
    const lengths = ROLE_KEYS.map((key) => Math.max(
      ...LANGUAGES.map((lng) => Array.from(i18n.t(key, { lng })).length),
    ));
    let index = 0;
    let count = 0;
    let timer;
    let stopped = false;
    let visible = false;
    let observer;
    let pending;
    let delay = 0;

    // Keep a single pending step; suspend it outside the viewport or in a hidden tab.
    const syncTimer = () => {
      window.clearTimeout(timer);
      if (!stopped && !motion.matches && visible && !document.hidden && pending) {
        timer = window.setTimeout(pending, delay);
      }
    };

    const schedule = (step, milliseconds) => {
      pending = step;
      delay = milliseconds;
      syncTimer();
    };

    const erase = () => {
      if (stopped) return;
      count -= 1;
      setFrame({ index, count });
      if (count > 0) {
        schedule(erase, ERASE_MS);
      } else {
        index = (index + 1) % ROLE_KEYS.length;
        schedule(type, GAP_MS);
      }
    };

    const type = () => {
      if (stopped) return;
      setFrame({ index, count });
      if (count < lengths[index]) {
        count += 1;
        schedule(type, TYPE_MS);
      } else {
        schedule(erase, HOLD_MS);
      }
    };

    pending = type;
    observer = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.18);
      syncTimer();
    }, { threshold: 0.18 });
    if (titleRef.current) observer.observe(titleRef.current);

    const onMotionChange = () => {
      if (motion.matches) setFrame(null);
      syncTimer();
    };
    const onVisibilityChange = syncTimer;
    motion.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      observer.disconnect();
      motion.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [i18n, paused]);

  const running = !paused && frame !== null;
  const current = running
    ? Array.from(t(ROLE_KEYS[frame.index])).slice(0, frame.count).join("")
    : t(ROLE_KEYS[0]);

  return (
    <p id="hero-professional-role" ref={titleRef} className="hero-kicker">
      <span className="sr-only">{ROLE_KEYS.map((key) => t(key)).join("; ")}</span>
      <span className="hero-role-grid" aria-hidden="true">
        {LANGUAGES.flatMap((lng) => ROLE_KEYS.map((key) => (
          <span className="hero-role-sizer" key={lng + key} lang={lng}>{t(key, { lng })}</span>
        )))}
        <span className="hero-role-current" data-running={running ? "true" : undefined}>{current}</span>
        <span className="hero-role-static">{t(ROLE_KEYS[0])}</span>
      </span>
    </p>
  );
}

export default HeroTyping;
