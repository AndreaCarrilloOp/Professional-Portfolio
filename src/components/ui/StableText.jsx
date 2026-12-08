import { useTranslation } from "react-i18next";

// Both translations occupy the same grid cell. Only the active one is exposed.
function StableText({ translationKey, renderText }) {
  const { t, i18n } = useTranslation();
  const active = (i18n.resolvedLanguage || i18n.language || "es").startsWith("en") ? "en" : "es";
  const render = (language) => {
    const translate = (key) => t(key, { lng: language });
    return renderText ? renderText(translate) : translate(translationKey);
  };

  return (
    <span className="stable-text">
      {["es", "en"].map((language) => (
        <span
          key={language}
          lang={language}
          className="stable-text-variant"
          aria-hidden={language !== active ? true : undefined}
        >
          {render(language)}
        </span>
      ))}
    </span>
  );
}

export default StableText;
