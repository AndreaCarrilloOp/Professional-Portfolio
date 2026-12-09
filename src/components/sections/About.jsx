import StableText from "../ui/StableText";
import SectionHeader from "../ui/SectionHeader";
import Certifications from "./Certifications";

function About() {
  return (
    <section id="about" className="section-pad" aria-labelledby="about-heading">
      <div className="about-layout">
        <div className="about-profile">
          <SectionHeader headingId="about-heading" titleKey="about.title" />
          <dl className="about-body">
            <div>
              <dt><StableText translationKey="about.educationLabel" /></dt>
              <dd><StableText translationKey="about.education" /></dd>
            </div>
            <div>
              <dt><StableText translationKey="about.focusLabel" /></dt>
              <dd><StableText translationKey="about.focus" /></dd>
            </div>
            <div>
              <dt><StableText translationKey="about.philosophyLabel" /></dt>
              <dd><StableText translationKey="about.philosophy" /></dd>
            </div>
          </dl>
        </div>
        <Certifications />
      </div>
    </section>
  );
}

export default About;
