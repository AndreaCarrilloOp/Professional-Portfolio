import StableText from "./StableText";

function SectionHeader({ eyebrowKey, titleKey, headingId }) {
  return (
    <div className="section-header section-header-left">
      {eyebrowKey && <span className="eyebrow"><StableText translationKey={eyebrowKey} /></span>}
      <h2 id={headingId} className="section-title"><StableText translationKey={titleKey} /></h2>
    </div>
  );
}

export default SectionHeader;
