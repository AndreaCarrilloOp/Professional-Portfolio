import { useTranslation } from "react-i18next";
import { COPYRIGHT_NAME } from "../../constants";

function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-identity">
          <small>© {new Date().getFullYear()} · {COPYRIGHT_NAME}</small>
        </div>
        <span className="footer-credit">{t("footer.built")}</span>
      </div>
    </footer>
  );
}

export default Footer;
