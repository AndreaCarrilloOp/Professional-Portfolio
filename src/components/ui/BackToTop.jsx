import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaChevronUp } from "react-icons/fa";

function BackToTop() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const footer = document.querySelector("footer");
    let frame = 0;
    const update = () => {
      frame = 0;
      const footerReached = footer && footer.getBoundingClientRect().top <= window.innerHeight;
      setVisible(window.scrollY > window.innerHeight * 0.75 && !footerReached);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    // Also react to layout changes that bring the footer into view.
    const observer = footer && "IntersectionObserver" in window
      ? new IntersectionObserver(schedule)
      : null;
    observer?.observe(footer);

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  const goToTop = (event) => {
    event.preventDefault();
    const heading = document.getElementById("home-heading");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
    if (window.location.hash && window.location.hash !== "#home") {
      window.history.pushState(null, "", "#home");
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" });
  };

  return (
    <a
      className="back-to-top"
      href="#home"
      hidden={!visible}
      aria-label={t("accessibility.backToTop")}
      title={t("accessibility.backToTop")}
      onClick={goToTop}
    >
      <FaChevronUp aria-hidden="true" />
    </a>
  );
}

export default BackToTop;
