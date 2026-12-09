import { useTranslation } from "react-i18next";
import { EMAIL, SOCIAL_LINKS } from "../../constants";
import StableText from "../ui/StableText";

function Contact() {
  const { t } = useTranslation();
  const emailLink = SOCIAL_LINKS.find((link) => link.id === "email");
  const EmailIcon = emailLink.icon;
  const otherLinks = SOCIAL_LINKS.filter((link) => link.id !== "email");

  return (
    <section id="contact" className="section-pad contact-section" aria-labelledby="contact-heading">
      <div className="contact-inner">
        <div className="contact-intro">
          <span className="eyebrow"><StableText translationKey="contact.eyebrow" /></span>
          <h2 id="contact-heading" className="contact-title" data-typing><StableText translationKey="contact.title" typing /></h2>
          <p><StableText translationKey="contact.description" /></p>
        </div>
        <div className="contact-actions">
          <a className="contact-email" href={emailLink.href} aria-label={`${t("contact.email")}: ${EMAIL}`}>
            <EmailIcon aria-hidden="true" />
            <span>{EMAIL}</span>
          </a>
          <div className="contact-socials" role="group" aria-label={t("contact.channelsLabel")}>
            {otherLinks.map(({ id, href, icon: Icon }) => (
              <a
                key={id}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${t(`contact.${id}`)}, ${t("accessibility.externalLink")}`}
              >
                <Icon aria-hidden="true" />
                <span>{t(`contact.${id}`)}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default Contact;
