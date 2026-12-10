import { SKILLS } from "../../constants";
import SectionHeader from "../ui/SectionHeader";
import StableText from "../ui/StableText";

function Skills() {
  return (
    <section id="skills" className="section-pad" aria-labelledby="skills-heading">
      <SectionHeader headingId="skills-heading" eyebrowKey="skills.eyebrow" titleKey="skills.title" descriptionKey="skills.description" />
      <div className="skills-grid">
        {SKILLS.map(({ id, icon: Icon, titleKey, descriptionKey, items, groups }) => (
          <article key={id} className={`skill-card skill-card-${id} card reveal-up`}>
            <div className="skill-icon"><Icon aria-hidden="true" /></div>
            <h3><StableText translationKey={titleKey} /></h3>
            <p className="skill-description"><StableText translationKey={descriptionKey} /></p>
            {groups ? (
              <div className="skill-groups">
                {groups.map((group) => (
                  <div className="skill-group" key={group.labelKey}>
                    <h4 className="skill-group-label" id={group.labelKey}><StableText translationKey={group.labelKey} /></h4>
                    <ul className="tag-cloud" aria-labelledby={group.labelKey}>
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
