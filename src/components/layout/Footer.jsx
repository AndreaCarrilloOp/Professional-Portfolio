import { useTranslation } from "react-i18next";
import { COPYRIGHT_NAME } from "../../constants";
import Contact from "../sections/Contact";

function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="footer">
      <Contact />
      <div className="footer-inner">
        <div className="footer-identity">
          <small>© {new Date().getFullYear()} · <strong>{COPYRIGHT_NAME}</strong></small>
        </div>
        <span className="footer-credit">{t("footer.built")}</span>
      </div>
    </footer>
  );
}

export default Footer;
