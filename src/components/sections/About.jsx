import StableText from "../ui/StableText";
import SectionHeader from "../ui/SectionHeader";
import Certifications from "./Certifications";

function About() {
  return (
    <section id="about" className="section-pad" aria-labelledby="about-heading">
      <SectionHeader
        headingId="about-heading"
        eyebrowKey="about.eyebrow"
        titleKey="about.title"
        align="left"
      />
      <div className="about-layout">
        <div className="about-copy reveal-up">
          <p><StableText translationKey="about.description" /></p>
          <p><StableText translationKey="about.approach" /></p>
        </div>
        <Certifications />
      </div>
    </section>
  );
}

export default About;
