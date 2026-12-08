import StableText from "./StableText";

function SectionHeader({ eyebrowKey, titleKey, descriptionKey, align = "left", headingId }) {
  const alignmentClass =
    align === "left" ? "section-header-left" : "section-header-center";

  return (
    <div className={`section-header ${alignmentClass}`}>
      <span className="eyebrow"><StableText translationKey={eyebrowKey} /></span>
      <h2 id={headingId} className="section-title"><StableText translationKey={titleKey} /></h2>
      {descriptionKey && (
        <p className="section-description"><StableText translationKey={descriptionKey} /></p>
      )}
    </div>
  );
}

export default SectionHeader;
