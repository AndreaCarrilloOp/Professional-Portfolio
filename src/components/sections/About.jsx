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
            <ol className="about-timeline" aria-labelledby="about-heading" role="list">
              <li>
                <h3 className="about-milestone" lang="es">Universidad Nacional</h3>
                <p className="about-degree"><StableText translationKey="about.diploma" /></p>
                <p className="about-degree"><StableText translationKey="about.bachelor" /></p>
                <p className="about-degree"><StableText translationKey="about.licentiate" /></p>
              </li>
              <li>
                <h3 className="about-milestone"><StableText translationKey="about.researchTitle" /></h3>
                <p className="about-degree"><StableText translationKey="about.research" /></p>
              </li>
              <li>
                <h3 className="about-milestone"><StableText translationKey="about.developmentTitle" /></h3>
                <p className="about-degree"><StableText translationKey="about.development" /></p>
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
