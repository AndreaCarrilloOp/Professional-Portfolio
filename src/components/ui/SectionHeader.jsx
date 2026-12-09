import StableText from "./StableText";

function SectionHeader({ eyebrowKey, titleKey, descriptionKey, align = "left", headingId, headingAs: Heading = "h2" }) {
  const alignmentClass =
    align === "left" ? "section-header-left" : "section-header-center";

  return (
    <div className={`section-header ${alignmentClass}`}>
      <span className="eyebrow"><StableText translationKey={eyebrowKey} /></span>
      <Heading id={headingId} className="section-title"><StableText translationKey={titleKey} /></Heading>
      {descriptionKey && (
        <p className="section-description"><StableText translationKey={descriptionKey} /></p>
      )}
    </div>
  );
}

export default SectionHeader;
