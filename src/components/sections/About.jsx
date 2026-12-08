import StableText from "../ui/StableText";
import SectionHeader from "../ui/SectionHeader";
import Certifications from "./Certifications";

function About() {
  return (
    <section id="about" className="section-pad" aria-labelledby="about-heading">
      <div className="content-grid two-columns">
        <SectionHeader
          headingId="about-heading"
          eyebrowKey="about.eyebrow"
          titleKey="about.title"
          align="left"
        />
        <div className="about-card card reveal-up">
          <p><StableText translationKey="about.description" /></p>
          <p><StableText translationKey="about.approach" /></p>
        </div>
      </div>
      <Certifications />
    </section>
  );
}

export default About;
