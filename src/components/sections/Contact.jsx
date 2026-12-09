import { useTranslation } from "react-i18next";
import { FiArrowUpRight } from "react-icons/fi";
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
          <div className="section-header section-header-left">
            <span className="eyebrow"><StableText translationKey="contact.eyebrow" /></span>
            <h2 id="contact-heading" className="contact-title" data-typing><StableText translationKey="contact.title" typing /></h2>
          </div>
          <p><StableText translationKey="contact.description" /></p>
        </div>
        <section className="contact-actions" aria-labelledby="contact-channels-heading">
          <h3 id="contact-channels-heading" className="section-title"><StableText translationKey="contact.channelsLabel" /></h3>
          <div className="contact-links">
            <a className="contact-email" href={emailLink.href} aria-label={`${t("contact.email")}: ${EMAIL}`}>
              <EmailIcon aria-hidden="true" />
              <span className="contact-link-info">
                <span className="contact-link-label">{t("contact.email")}</span>
                <span className="contact-link-detail">{EMAIL}</span>
              </span>
            </a>
            <div className="contact-socials">
              {otherLinks.map(({ id, href, icon: Icon }) => (
                <a
                  key={id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t(`contact.${id}`)}, ${t("accessibility.externalLink")}`}
                >
                  <Icon aria-hidden="true" />
                  <span className="contact-link-label">{t(`contact.${id}`)}</span>
                  <FiArrowUpRight className="contact-external" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}

export default Contact;
