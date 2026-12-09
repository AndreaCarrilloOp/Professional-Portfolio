import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaStop } from "react-icons/fa";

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

function HeroTyping() {
  const { t, i18n } = useTranslation();
  const [frame, setFrame] = useState(null);
  const titleRef = useRef(null);
  const stopRef = useRef(null);
  const controlRef = useRef(null);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
    if (motion.matches || !("IntersectionObserver" in window)) return undefined;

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
      if (!stopped && visible && !document.hidden && pending) {
        timer = window.setTimeout(pending, delay);
      }
    };

    const schedule = (step, milliseconds) => {
      pending = step;
      delay = milliseconds;
      syncTimer();
    };

    const stop = () => {
      stopped = true;
      window.clearTimeout(timer);
      observer?.disconnect();
      // Preserve keyboard focus before hiding the completed control.
      if (document.activeElement === controlRef.current) {
        titleRef.current?.focus({ preventScroll: true });
      }
      setFrame(null);
    };
    stopRef.current = stop;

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

    const onMotionChange = () => { if (motion.matches) stop(); };
    const onVisibilityChange = syncTimer;
    motion.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      observer.disconnect();
      motion.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stopRef.current = null;
    };
  }, [i18n]);

  const running = frame !== null;
  const current = running
    ? Array.from(t(ROLE_KEYS[frame.index])).slice(0, frame.count).join("")
    : t(ROLE_KEYS[0]);
  const controlLabel = t(running ? "hero.stopTyping" : "hero.typingStopped");

  return (
    <>
      <p id="hero-professional-role" ref={titleRef} tabIndex={-1} className="hero-kicker">
        <span className="sr-only">{ROLE_KEYS.map((key) => t(key)).join("; ")}</span>
        <span className="hero-role-grid" aria-hidden="true">
          {LANGUAGES.flatMap((lng) => ROLE_KEYS.map((key) => (
            <span className="hero-role-sizer" key={lng + key} lang={lng}>{t(key, { lng })}</span>
          )))}
          <span className="hero-role-current" data-running={running ? "true" : undefined}>{current}</span>
          <span className="hero-role-static">{t(ROLE_KEYS[0])}</span>
        </span>
      </p>
      <button
        type="button"
        ref={controlRef}
        className="hero-typing-stop"
        aria-label={controlLabel}
        title={controlLabel}
        aria-controls="hero-professional-role"
        aria-disabled={!running}
        tabIndex={running ? 0 : -1}
        onClick={() => { if (running) stopRef.current?.(); }}
      >
        {running && <FaStop aria-hidden="true" />}
      </button>
    </>
  );
}

export default HeroTyping;
