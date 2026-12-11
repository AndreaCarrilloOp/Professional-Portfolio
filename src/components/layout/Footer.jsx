import { useTranslation } from "react-i18next";
import { COPYRIGHT_NAME } from "../../constants";
import Contact from "../sections/Contact";

function Footer() {
  const { t, i18n } = useTranslation();
  const cvLanguage = i18n.resolvedLanguage === "en" ? "EN" : "ES";
  const cvFile = `Andrea-Carrillo-CV-${cvLanguage}.pdf`;
  return (
    <footer className="footer">
      <Contact />
      <div className="footer-inner">
        <div className="footer-identity">
          <small>© {new Date().getFullYear()} · {COPYRIGHT_NAME}</small>
        </div>
        <a className="footer-cv" href={`${import.meta.env.BASE_URL}cv/${cvFile}`} download={cvFile}>{t("footer.downloadCV")}</a>
      </div>
    </footer>
  );
}

export default Footer;
