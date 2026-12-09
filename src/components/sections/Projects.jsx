import { useTranslation } from "react-i18next";
import { FaGithub, FaRegPlayCircle } from "react-icons/fa";
import { FiArrowUpRight } from "react-icons/fi";
import { GITHUB_URL, PROJECTS } from "../../constants";
import SectionHeader from "../ui/SectionHeader";
import StableText from "../ui/StableText";
import ImageWithSkeleton from "../ui/ImageWithSkeleton";

function Projects() {
  const { t } = useTranslation();

  return (
    <section id="projects" className="section-pad" aria-labelledby="projects-heading">
      <SectionHeader
        headingId="projects-heading"
        eyebrowKey="projects.eyebrow"
        titleKey="projects.title"
        descriptionKey="projects.description"
      />
      <div className="projects-grid">
        {PROJECTS.map((project) => (
          <article
            key={project.id}
            className={`project-card project-card-${project.id} card ${project.featured ? "featured-project" : "compact-project"} reveal-up`}
          >
            <div className="project-media">
              {project.image ? (
                <a
                  className="project-preview-link"
                  href={project.image.fallback}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t("projects.viewFullImage")}: ${t(project.titleKey)}, ${t("accessibility.externalLink")}`}
                >
                  <picture>
                    {project.image.avifSrcSet && (
                      <source type="image/avif" srcSet={project.image.avifSrcSet} sizes={project.image.sizes} />
                    )}
                    {project.image.webpSrcSet && (
                      <source type="image/webp" srcSet={project.image.webpSrcSet} sizes={project.image.sizes} />
                    )}
                    <ImageWithSkeleton
                      src={project.image.fallback}
                      alt={t(project.imageAltKey || project.titleKey)}
                      loading="lazy"
                      decoding="async"
                      fetchPriority="low"
                      width={project.image.width || undefined}
                      height={project.image.height || undefined}
                      sizes={project.image.sizes || undefined}
                    />
                  </picture>
                </a>
              ) : (
                <div className="project-architecture">
                  <p className="project-architecture-heading"><StableText translationKey={"projects.architectureLabel"} /></p>
                  <ol className="project-architecture-flow">
                    {project.architecture.map((layer) => (
                      <li key={layer}>{layer}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
            <div className="project-content">
              <div className="project-meta">
                <span>{t(project.roleKey)} · {project.year}</span>
              </div>
              <h3><StableText translationKey={project.titleKey} /></h3>
              <p><StableText translationKey={project.descriptionKey} /></p>
              <details className="project-evidence" name="project-evidence">
                <summary>
                  <span><StableText translationKey={"projects.evidenceCta"} /></span>
                </summary>
                <dl className="project-evidence-list">
                  <div>
                    <dt><StableText translationKey={"projects.labels.problem"} /></dt>
                    <dd><StableText translationKey={project.problemKey} /></dd>
                  </div>
                  <div>
                    <dt><StableText translationKey={"projects.labels.contribution"} /></dt>
                    <dd><StableText translationKey={project.contributionKey} /></dd>
                  </div>
                  <div>
                    <dt><StableText translationKey={"projects.labels.outcome"} /></dt>
                    <dd><StableText translationKey={project.outcomeKey} /></dd>
                  </div>
                </dl>
              </details>
              <ul className="tag-cloud" aria-label={t("projects.technologiesLabel")}>
                {project.techs.map((tech) => (
                  <li className="tag" key={tech}>
                    {tech}
                  </li>
                ))}
              </ul>
              <div className="project-links">
                {project.repo && (
                  <a
                    href={project.repo}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${t("projects.repo")}: ${t(project.titleKey)}, ${t("accessibility.externalLink")}`}
                  >
                    <FaGithub aria-hidden="true" /> {t("projects.repo")}
                  </a>
                )}
                {project.demo && (
                  <a
                    className="project-demo-link"
                    href={project.demo}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${t("projects.demo")}: ${t(project.titleKey)}, ${t("accessibility.externalLink")}`}
                  >
                    <FaRegPlayCircle aria-hidden="true" /> {t("projects.demo")}
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      <div className="projects-more">
        <a
          className="projects-more-link"
          href={`${GITHUB_URL}?tab=repositories`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${t("projects.moreOnGithub")}, ${t("accessibility.externalLink")}`}
        >
          <FaGithub aria-hidden="true" />
          <span>{t("projects.moreOnGithub")}</span>
          <FiArrowUpRight aria-hidden="true" className="projects-more-external" />
        </a>
      </div>
    </section>
  );
}

export default Projects;
