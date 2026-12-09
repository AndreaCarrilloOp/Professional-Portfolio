import StableText from "./StableText";

function SectionHeader({ titleKey, headingId }) {
  return (
    <div className="section-header">
      <h2 id={headingId} className="section-title"><StableText translationKey={titleKey} /></h2>
    </div>
  );
}

export default SectionHeader;
