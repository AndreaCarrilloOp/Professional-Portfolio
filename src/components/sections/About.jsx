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
            align="left"
          />
          <div className="about-body">
            <p className="about-intro"><StableText translationKey="about.intro" /></p>
            <dl className="about-copy">
              <div>
                <dt><StableText translationKey="about.focusLabel" /></dt>
                <dd><StableText translationKey="about.focus" /></dd>
              </div>
              <div>
                <dt><StableText translationKey="about.engineeringLabel" /></dt>
                <dd><StableText translationKey="about.engineering" /></dd>
              </div>
              <div>
                <dt><StableText translationKey="about.growthLabel" /></dt>
                <dd><StableText translationKey="about.growth" /></dd>
              </div>
            </dl>
          </div>
        </div>
        <Certifications />
      </div>
    </section>
  );
}

export default About;
