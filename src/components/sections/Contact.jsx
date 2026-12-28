import { useTranslation } from "react-i18next";
import { EMAIL, SOCIAL_LINKS } from "../../constants";
import StableText from "../ui/StableText";

function Contact() {
  const { t } = useTranslation();
  const emailLink = SOCIAL_LINKS.find((link) => link.id === "email");
  const EmailIcon = emailLink.icon;
  const otherLinks = SOCIAL_LINKS.filter((link) => link.id !== "email");

  return (
    <section id="contact" className="footer-contact" aria-labelledby="contact-heading">
      <div className="footer-contact-inner">
        <div className="footer-contact-intro">
          <span className="eyebrow"><StableText translationKey="contact.eyebrow" /></span>
          <h2 id="contact-heading" className="footer-contact-title"><StableText translationKey="contact.title" /></h2>
          <p>
            <StableText renderText={(translate) => (
              <>
                {translate("contact.descriptionLead")}{" "}
                <span className="contact-location">
                  <svg className="contact-flag" viewBox="0 0 30 18" width="15" height="9" aria-hidden="true" focusable="false">
                    <rect width="30" height="18" fill="#002B7F" />
                    <rect y="3" width="30" height="12" fill="#FFFFFF" />
                    <rect y="6" width="30" height="6" fill="#CE1126" />
                  </svg>
                  <span className="contact-country">Costa Rica</span>
                </span>{" "}
                {translate("contact.descriptionTail")}
              </>
            )} />
          </p>
        </div>
        <div className="footer-contact-actions">
          <a className="footer-email" href={emailLink.href} aria-label={`${t("contact.email")}: ${EMAIL}`}>
            <EmailIcon aria-hidden="true" />
            <span>{EMAIL}</span>
          </a>
          <div className="footer-socials" role="group" aria-label={t("contact.channelsLabel")}>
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
