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
            <div className="about-university">
              <FaGraduationCap aria-hidden="true" />
              <div>
                <h3 id="about-university" className="about-milestone" lang="es">Universidad Nacional</h3>
                <p className="about-degree">Costa Rica</p>
              </div>
            </div>
            <ol className="about-timeline" aria-labelledby="about-university" role="list">
              <li><StableText translationKey="about.diploma" /></li>
              <li><StableText translationKey="about.bachelor" /></li>
              <li>
                <StableText translationKey="about.licentiate" />
                <p className="about-degree"><StableText translationKey="about.research" /></p>
              </li>
            </ol>
          </div>
        </div>
        <Certifications />
      </div>
    </section>
  );
}

export default About;
