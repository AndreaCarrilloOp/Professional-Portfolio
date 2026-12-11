import { FaGraduationCap } from "react-icons/fa";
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
          <div className="about-body">
            <p className="about-intro"><StableText translationKey="about.intro" /></p>
            <p className="about-approach"><StableText translationKey="about.approach" /></p>
            <div className="about-education">
              <FaGraduationCap aria-hidden="true" />
              <div>
                <p className="about-university" lang="es">Universidad Nacional</p>
                <p className="about-degree"><StableText translationKey="about.education" /></p>
              </div>
            </div>
          </div>
        </div>
        <Certifications />
      </div>
    </section>
  );
}

export default About;
