# Andrea Carrillo Oporto · Full Stack Developer

Bilingual professional portfolio showcasing web applications, backend development, and distributed systems.

**[Live portfolio](https://andreacarrillo-portafolio.netlify.app/)** · [GitHub](https://github.com/AndreaCarrilloOp) · [LinkedIn](https://www.linkedin.com/in/andrea-carrillo-vlk/)

## Preview

| Light mode | Dark mode |
| :---: | :---: |
| ![Portfolio in light mode](docs/screenshots/portfolio-light.webp) | ![Portfolio in dark mode](docs/screenshots/portfolio-dark.webp) |

## Highlights

- **Selected projects:** Distributed Library Platform, SCRABBLE (C++ / WebAssembly), Bookstore RabbitMQ, and Huellita PetShop.
- **Responsive and bilingual:** mobile-friendly layout, light/dark themes, English and Spanish content.
- **Accessibility-focused:** semantic HTML, keyboard navigation, visible focus states, and reduced-motion support.
- **Discoverability:** Open Graph previews, structured data, and search engine metadata.

## Tech stack

**React 19 · Vite 6 · JavaScript · CSS · i18next · React Icons**

Built with **pnpm** and deployed on **Netlify**. Quality checks use ESLint, static tests, and automated browser accessibility checks through GitHub Actions.

## Local development

Requires **Node.js 24** and **pnpm 9.15.0**.

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

To check and build the project:

```bash
pnpm check
pnpm build
pnpm preview
```

Netlify builds with `pnpm build` and publishes the `dist/` directory. Deployment settings are in [`netlify.toml`](netlify.toml).

## Curriculum vitae (CV)

Place the final PDFs in `public/cv/` using these exact filenames:

- `Andrea-Carrillo-CV-ES.pdf` — Spanish.
- `Andrea-Carrillo-CV-EN.pdf` — English.

The Hero downloads the PDF matching the active page language using a native download link. Both PDFs are required; `pnpm check` verifies their PDF signatures and that the build preserves their bytes. No cross-language fallback is used.

To update a CV, replace its file without changing the filename, run `pnpm check`, commit and redeploy. Files in this folder are public; include only information intended for public distribution.

## License

Source code is available under the [MIT License](LICENSE). Personal photographs, ACO logos/branding, and original portfolio content are excluded from that license.

---

Designed and developed by **Andrea Carrillo Oporto**.
