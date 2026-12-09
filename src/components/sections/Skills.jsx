import { SKILLS } from "../../constants";
import SectionHeader from "../ui/SectionHeader";
import StableText from "../ui/StableText";

function Skills() {
  return (
    <section id="skills" className="section-pad" aria-labelledby="skills-heading">
      <SectionHeader headingAs="h1" headingId="skills-heading" eyebrowKey="skills.eyebrow" titleKey="skills.title" descriptionKey="skills.description" />
      <div className="skills-grid">
        {SKILLS.map(({ id, icon: Icon, titleKey, descriptionKey, items, groups }) => (
          <article key={id} className={`skill-card skill-card-${id} card reveal-up`}>
            <div className="skill-icon"><Icon aria-hidden="true" /></div>
            <h2><StableText translationKey={titleKey} /></h2>
            <p className="skill-description"><StableText translationKey={descriptionKey} /></p>
            {groups ? (
              <div className="skill-groups">
                {groups.map((group) => (
                  <div className="skill-group" key={group.labelKey}>
                    <p className="skill-group-label"><StableText translationKey={group.labelKey} /></p>
                    <ul className="tag-cloud">
                      {group.items.map((item) => <li key={item} className="tag">{item}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <ul className="tag-cloud">
                {items.map((item) => <li key={item} className="tag">{item}</li>)}
              </ul>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export default Skills;
