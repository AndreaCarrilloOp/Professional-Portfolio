import { FaAward } from "react-icons/fa";
import { FiArrowUpRight } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import { CERTIFICATIONS } from "../../constants";
import StableText from "../ui/StableText";
import ImageWithSkeleton from "../ui/ImageWithSkeleton";

function CredentialBadge({ title, displayTitle, issuer, code, badgeImage, credentialUrl, linkLabel }) {
  return (
    <li>
      <a
        className="credential-badge"
        href={credentialUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={title}
      >
        <span className="credential-art" aria-hidden="true">
          <FaAward className="credential-fallback" />
          {badgeImage && (
            <ImageWithSkeleton
              src={badgeImage}
              width="60"
              height="60"
              loading="lazy"
              decoding="async"
              alt=""
            />
          )}
        </span>
        <span className="credential-info">
          <span className="credential-name" lang="en">{displayTitle}</span>
          <span className="credential-meta">
            <span className="credential-code">{code}</span>
            <span className="credential-issuer">{issuer}</span>
          </span>
          <span className="sr-only">{linkLabel}</span>
        </span>
        <FiArrowUpRight aria-hidden="true" className="credential-external" />
      </a>
    </li>
  );
}

function Certifications() {
  const { t } = useTranslation();

  return (
    <section
      id="certifications"
      className="certifications-section"
      aria-labelledby="certifications-heading"
    >
      <h3 id="certifications-heading" className="section-title"><StableText translationKey="certifications.title" /></h3>

      <ul className="credential-badges">
        {CERTIFICATIONS.map(({ id, title, displayTitle, issuer, code, badgeImage, credentialUrl }) => (
          <CredentialBadge
            key={id}
            title={title}
            displayTitle={displayTitle}
            issuer={issuer}
            code={code}
            badgeImage={badgeImage}
            credentialUrl={credentialUrl}
            linkLabel={`${t("certifications.viewCredential")}, ${t("accessibility.externalLink")}`}
          />
        ))}
      </ul>
    </section>
  );
}

export default Certifications;
