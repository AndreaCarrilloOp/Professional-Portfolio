import StableText from "../ui/StableText";
import SectionHeader from "../ui/SectionHeader";
import Certifications from "./Certifications";

function About() {
  return (
    <section id="about" className="section-pad" aria-labelledby="about-heading">
      <div className="about-layout">
        <div className="about-profile">
          <SectionHeader
            headingAs="h1" headingId="about-heading"
            eyebrowKey="about.eyebrow"
            titleKey="about.title"
            align="left"
          />
          <dl className="about-copy">
            <div>
              <dt><StableText translationKey="about.educationLabel" /></dt>
              <dd><StableText translationKey="about.education" /></dd>
            </div>
            <div>
              <dt><StableText translationKey="about.focusLabel" /></dt>
              <dd><StableText translationKey="about.focus" /></dd>
            </div>
            <div>
              <dt><StableText translationKey="about.practicesLabel" /></dt>
              <dd><StableText translationKey="about.practices" /></dd>
            </div>
            <div>
              <dt><StableText translationKey="about.methodologyLabel" /></dt>
              <dd><StableText translationKey="about.methodology" /></dd>
            </div>
          </dl>
        </div>
        <Certifications />
      </div>
    </section>
  );
}

export default About;
