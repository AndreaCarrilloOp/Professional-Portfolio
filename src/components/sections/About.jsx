import StableText from "../ui/StableText";
import SectionHeader from "../ui/SectionHeader";
import Certifications from "./Certifications";

function About() {
  return (
    <section id="about" className="section-pad" aria-labelledby="about-heading">
      <div className="about-layout">
        <div className="about-profile">
          <SectionHeader headingId="about-heading" titleKey="about.title" />
          <div className="about-body">
            <p><StableText translationKey="about.education" /></p>
            <p><StableText translationKey="about.approach" /></p>
          </div>
        </div>
        <Certifications />
      </div>
    </section>
  );
}

export default About;
