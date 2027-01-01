import StableText from "../ui/StableText";
import SectionHeader from "../ui/SectionHeader";
import Certifications from "./Certifications";

function About() {
  return (
    <section id="about" className="section-pad" aria-labelledby="about-heading">
      <div className="about-layout">
        <div className="about-profile">
          <SectionHeader
            headingId="about-heading"
            eyebrowKey="about.eyebrow"
            titleKey="about.title"
          />
          <p className="about-intro"><StableText translationKey="about.intro" /></p>
        </div>
        <Certifications />
      </div>
    </section>
  );
}

export default About;
