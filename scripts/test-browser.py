"""Browser smoke tests for the built portfolio.

Requires: pip install playwright==1.56.0
          python -m playwright install chromium
          npm install --prefix /tmp/portfolio-axe --no-save axe-core@4.10.3
          AXE_SOURCE=/tmp/portfolio-axe/node_modules/axe-core/axe.min.js
Runs locally after: pnpm build
"""
from __future__ import annotations

import json
import os
import subprocess
import time
import unittest
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = "http://127.0.0.1:4173"
CAPTURES = ROOT / "artifacts" / "screenshots"
AUDITS = ROOT / "artifacts" / "accessibility"


def await_preview(timeout_seconds: int = 30, url: str = BASE_URL) -> None:
    until = time.monotonic() + timeout_seconds
    while time.monotonic() < until:
        try:
            with urlopen(url, timeout=1) as response:
                if response.status == 200:
                    return
        except (URLError, TimeoutError, OSError):
            time.sleep(0.25)
    raise RuntimeError(f"Preview did not start: {url}")


class PortfolioSmokeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = subprocess.Popen(
            ["pnpm", "preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort"],
            cwd=ROOT,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.STDOUT,
        )
        try:
            await_preview()
            cls.playwright = sync_playwright().start()
            browser = getattr(cls.playwright, os.environ.get("PLAYWRIGHT_BROWSER", "chromium"))
            executable = os.environ.get("PLAYWRIGHT_EXECUTABLE_PATH")
            cls.browser = browser.launch(headless=True, **({"executable_path": executable} if executable else {}))
        except Exception:
            cls.server.terminate()
            cls.server.wait(timeout=10)
            raise

    @classmethod
    def tearDownClass(cls) -> None:
        if hasattr(cls, "browser"):
            cls.browser.close()
        if hasattr(cls, "playwright"):
            cls.playwright.stop()
        cls.server.terminate()
        try:
            cls.server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            cls.server.kill()
            cls.server.wait(timeout=10)

    def page_for(self, width: int, height: int = 800, reduced_motion: str = "reduce"):
        page = self.browser.new_page(
            viewport={"width": width, "height": height},
            device_scale_factor=1,
            reduced_motion=reduced_motion,
        )
        page.goto(BASE_URL, wait_until="domcontentloaded")
        page.locator("#home-heading").wait_for()
        return page

    def test_history_events_restore_once(self) -> None:
        page = self.page_for(1366)
        try:
            page.evaluate("""() => {
                window.restores = 0;
                const scroll = Element.prototype.scrollIntoView;
                Element.prototype.scrollIntoView = function (...args) {
                    if (this.id === 'projects') window.restores++;
                    return scroll.apply(this, args);
                };
                history.replaceState(null, '', '#projects');
                dispatchEvent(new PopStateEvent('popstate'));
                dispatchEvent(new HashChangeEvent('hashchange'));
            }""")
            page.wait_for_function("document.activeElement?.id === 'projects-heading'")
            self.assertEqual(page.evaluate("window.restores"), 1)
        finally:
            page.close()

    def test_theme_persists_once_per_toggle(self) -> None:
        page = self.page_for(1366)
        try:
            page.evaluate("""() => {
                window.themeWrites = 0;
                const write = Storage.prototype.setItem;
                Storage.prototype.setItem = function (key, value) {
                    if (key === 'theme') window.themeWrites++;
                    return write.call(this, key, value);
                };
            }""")
            original = page.locator("html").get_attribute("data-theme")
            page.locator(".nav-actions .icon-button").click()
            page.wait_for_function("(theme) => document.documentElement.dataset.theme !== theme", arg=original)
            self.assertEqual(page.evaluate("window.themeWrites"), 1)
        finally:
            page.close()

    @unittest.skipUnless(os.environ.get("VISUAL_BASELINE_DIST"), "Visual baseline build not supplied")
    def test_visual_regression(self) -> None:
        baseline_url = "http://127.0.0.1:4174"
        server = subprocess.Popen(
            ["python", "-m", "http.server", "4174", "--bind", "127.0.0.1",
             "--directory", os.environ["VISUAL_BASELINE_DIST"]],
            stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT,
        )
        try:
            await_preview(url=baseline_url)
            visual_dir = CAPTURES / "regression"
            for width in (320, 390, 1366, 1920):
                for theme in ("light", "dark"):
                    with self.subTest(width=width, theme=theme):
                        images = []
                        for url in (baseline_url, BASE_URL):
                            page = self.browser.new_page(
                                viewport={"width": width, "height": 800},
                                device_scale_factor=1, reduced_motion="reduce",
                                color_scheme=theme, locale="en-US",
                            )
                            try:
                                page.add_init_script(f"localStorage.setItem('theme', '{theme}'); localStorage.setItem('i18nextLng', 'en');")
                                page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(url + "/") else route.abort())
                                page.goto(url, wait_until="domcontentloaded")
                                page.locator("#home-heading").wait_for()
                                page.wait_for_function("(theme) => document.documentElement.dataset.theme === theme", arg=theme)
                                page.add_style_tag(content=".constellation-canvas { visibility: hidden !important; }")
                                # Start lazy images before capturing. Local assets must load
                                # successfully; blocked external badges must settle to their
                                # existing fallback, not leave an arbitrary loading frame.
                                page.evaluate("() => [...document.images].forEach(img => { img.loading = 'eager'; })")
                                page.wait_for_function("""() => [...document.images].every(img => {
                                    const local = new URL(img.src, location.href).origin === location.origin;
                                    const state = img.dataset.imageState;
                                    return img.complete && (local
                                        ? img.naturalWidth > 0 && (!state || state === 'ready')
                                        : !state || state === 'ready' || state === 'error');
                                })""")
                                page.evaluate("""async () => {
                                    await document.fonts.ready;
                                    await Promise.all([...document.images]
                                        .filter(img => new URL(img.src, location.href).origin === location.origin)
                                        .map(img => img.decode()));
                                    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                                }""")
                                images.append(page.screenshot(
                                    full_page=True, animations="disabled", caret="hide",
                                ))
                            finally:
                                page.close()
                        if images[0] != images[1]:
                            visual_dir.mkdir(parents=True, exist_ok=True)
                            for version, image in zip(("before", "after"), images):
                                (visual_dir / f"{width}-{theme}-{version}.png").write_bytes(image)
                            self.fail(f"Visual difference at {width}px in {theme} mode; inspect screenshots")
        finally:
            server.terminate()
            server.wait(timeout=10)

    def test_manrope_typography_loads_locally(self) -> None:
        for width in (320, 1366):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    result = page.evaluate("""async () => {
                        const faces = await document.fonts.load('750 48px Manrope', 'Andrea Carrillo Oporto · Ingeniería');
                        await document.fonts.ready;
                        const heading = document.querySelector('#home-heading');
                        return {
                            loaded: faces.some(face => face.family.replaceAll('"', '') === 'Manrope' && face.status === 'loaded'),
                            body: getComputedStyle(document.body).fontFamily,
                            heading: getComputedStyle(heading).fontFamily,
                            weight: getComputedStyle(heading).fontWeight,
                            local: performance.getEntriesByType('resource').some(entry =>
                                entry.name.includes('manrope-latin-variable') && new URL(entry.name).origin === location.origin),
                        };
                    }""")
                    self.assertTrue(result["loaded"], result)
                    self.assertIn("Manrope", result["body"])
                    self.assertIn("Manrope", result["heading"])
                    self.assertEqual(result["weight"], "750")
                    self.assertTrue(result["local"], result)
                finally:
                    page.close()

    def test_navigation_glass_surface(self) -> None:
        """Glass stays readable and consistent at rest, on scroll, and in the mobile dialog."""
        for width in (390, 1366):
            for theme in ("light", "dark"):
                with self.subTest(width=width, theme=theme):
                    page = self.browser.new_page(
                        viewport={"width": width, "height": 800},
                        reduced_motion="reduce", color_scheme=theme, contrast="no-preference",
                    )
                    try:
                        page.add_init_script(f"localStorage.setItem('theme', '{theme}');")
                        page.goto(BASE_URL, wait_until="domcontentloaded")
                        page.locator("#home-heading").wait_for()
                        page.wait_for_function("(theme) => document.documentElement.dataset.theme === theme", arg=theme)
                        nav = page.locator(".nav-container")
                        expected_blur = 12 if width <= 720 else 16
                        expected_alpha = 204 if theme == "light" else 217

                        def surface(locator):
                            return locator.evaluate("""el => {
                                const style = getComputedStyle(el);
                                const context = document.createElement('canvas').getContext('2d');
                                context.fillStyle = style.backgroundColor;
                                context.fillRect(0, 0, 1, 1);
                                return {
                                    alpha: context.getImageData(0, 0, 1, 1).data[3],
                                    color: style.backgroundColor,
                                    filter: style.backdropFilter || style.webkitBackdropFilter || 'none',
                                    image: style.backgroundImage,
                                    border: style.borderTopWidth,
                                };
                            }""")

                        def assert_glass(locator):
                            result = surface(locator)
                            self.assertAlmostEqual(result["alpha"], expected_alpha, delta=1)
                            self.assertIn(f"blur({expected_blur}px)", result["filter"])
                            self.assertIn("saturate(", result["filter"])
                            self.assertEqual(result["image"], "none")
                            self.assertEqual(result["border"], "1px")

                        assert_glass(nav)
                        page.evaluate("window.scrollTo(0, 400)")
                        page.locator(".nav-shell-scrolled").wait_for()
                        assert_glass(nav)
                        if width <= 720:
                            page.locator(".bento-button").click()
                            menu = page.locator("#mobile-menu")
                            menu.wait_for(state="visible")
                            assert_glass(menu)

                        surfaces = [nav, menu] if width <= 720 else [nav]

                        def assert_opaque():
                            for locator in surfaces:
                                result = surface(locator)
                                self.assertEqual(result["alpha"], 255, result)
                                self.assertEqual(result["filter"], "none", result)
                                self.assertEqual(result["border"], "2px", result)

                        # Verify live preference changes, including restoring normal glass.
                        # Wait for the real preference listener, then inspect actual computed styles.
                        page.emulate_media(contrast="more")
                        self.assertTrue(page.evaluate("matchMedia('(prefers-contrast: more)').matches"))
                        page.wait_for_function("document.querySelector('.nav-shell')?.dataset.highContrast === 'true'", timeout=5000)
                        assert_opaque()
                        page.emulate_media(contrast="no-preference")
                        page.wait_for_function("!document.querySelector('.nav-shell')?.hasAttribute('data-high-contrast')", timeout=5000)
                        for locator in surfaces:
                            assert_glass(locator)

                        # Verify high contrast from the initial render as well.
                        page.emulate_media(contrast="more")
                        page.reload(wait_until="domcontentloaded")
                        page.locator("#home-heading").wait_for()
                        page.wait_for_function("(theme) => document.documentElement.dataset.theme === theme", arg=theme)
                        page.wait_for_function("document.querySelector('.nav-shell')?.dataset.highContrast === 'true'", timeout=5000)
                        if width <= 720:
                            page.locator(".bento-button").click()
                            menu.wait_for(state="visible")
                        assert_opaque()
                    finally:
                        page.close()

    def test_active_section_follows_manual_scroll(self) -> None:
        page = self.page_for(1366)
        try:
            for section in ("about", "projects"):
                page.locator("#" + section).evaluate("el => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 100)")
                page.wait_for_function(
                    "(id) => document.querySelector('.nav-links a[href=\"#' + id + '\"]')?.getAttribute('aria-current') === 'location'",
                    arg=section,
                )
        finally:
            page.close()

    def test_forced_colors_stops_canvas(self) -> None:
        page = self.browser.new_page(reduced_motion="no-preference", forced_colors="active")
        try:
            page.add_init_script("""(() => {
                window.canvasDraws = 0;
                const original = CanvasRenderingContext2D.prototype.clearRect;
                CanvasRenderingContext2D.prototype.clearRect = function (...args) {
                    window.canvasDraws++;
                    return original.apply(this, args);
                };
            })()""")
            page.goto(BASE_URL)
            page.locator("#home-heading").wait_for()
            page.wait_for_timeout(150)
            self.assertEqual(page.evaluate("window.canvasDraws"), 0)
            page.emulate_media(forced_colors="none")
            page.wait_for_function("window.canvasDraws > 0")
            page.emulate_media(forced_colors="active")
            page.wait_for_timeout(100)
            count = page.evaluate("window.canvasDraws")
            page.wait_for_timeout(150)
            self.assertEqual(page.evaluate("window.canvasDraws"), count)
        finally:
            page.close()

    def test_constellation_respects_shared_pause_and_mobile_static_mode(self) -> None:
        for width in (1366, 390):
            with self.subTest(width=width):
                page = self.browser.new_page(
                    viewport={"width": width, "height": 800},
                    reduced_motion="no-preference",
                )
                try:
                    page.add_init_script("""(() => {
                        window.canvasDraws = 0;
                        const original = CanvasRenderingContext2D.prototype.clearRect;
                        CanvasRenderingContext2D.prototype.clearRect = function (...args) {
                            window.canvasDraws++;
                            return original.apply(this, args);
                        };
                    })()""")
                    page.goto(BASE_URL)
                    page.wait_for_function("window.canvasDraws > 0")
                    if width > 720:
                        page.wait_for_function("window.canvasDraws > 2")
                        page.locator(".tech-motion-toggle").click()
                    page.wait_for_timeout(150)
                    count = page.evaluate("window.canvasDraws")
                    page.wait_for_timeout(200)
                    self.assertEqual(page.evaluate("window.canvasDraws"), count)
                    if width > 720:
                        page.locator(".tech-motion-toggle").click()
                        page.wait_for_function("(count) => window.canvasDraws > count", arg=count)
                finally:
                    page.close()

    def test_content_without_intersection_observer(self) -> None:
        page = self.browser.new_page(reduced_motion="no-preference")
        try:
            page.add_init_script("delete window.IntersectionObserver")
            page.goto(BASE_URL)
            page.wait_for_function("""() => [...document.querySelectorAll('.reveal-up')].length > 0 &&
                [...document.querySelectorAll('.reveal-up')].every(el => el.classList.contains('is-visible'))""")
        finally:
            page.close()

    def test_profile_image_fallback(self) -> None:
        page = self.browser.new_page(viewport={"width": 1366, "height": 800}, reduced_motion="reduce")
        try:
            # Block only the first selected image; allow the subsequent fallback request.
            blocked = False
            def fail_first(route):
                nonlocal blocked
                if not blocked:
                    blocked = True
                    route.abort()
                else:
                    route.continue_()
            page.route("**/profile-*.webp", fail_first)
            page.goto(BASE_URL)
            page.wait_for_function("""() => {
                const img = document.querySelector('.portrait-image');
                return img?.dataset.fallbackApplied === 'true' && img.complete && img.naturalWidth > 0;
            }""")
        finally:
            page.close()

    def test_credential_images_use_static_fallback_without_skeleton(self) -> None:
        page = self.browser.new_page(viewport={"width": 1366, "height": 800}, reduced_motion="no-preference")
        try:
            def badge_response(route):
                if "be8fcaeb-c769-4858-b567-ffaaa73ce8cf" in route.request.url:
                    route.fulfill(
                        content_type="image/svg+xml",
                        body='<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="currentColor"/></svg>',
                    )
                else:
                    route.abort()
            page.route("https://images.credly.com/**", badge_response)
            page.goto(BASE_URL, wait_until="domcontentloaded")
            badges = page.locator(".credential-art")
            self.assertEqual(badges.count(), 3)
            for badge in badges.all():
                badge.scroll_into_view_if_needed()
                image = badge.locator("img")
                image.wait_for(state="attached")
                page.wait_for_function(
                    """img => img.dataset.imageState !== 'loading'""",
                    arg=image.element_handle(),
                )
                result = badge.evaluate("""el => {
                    const img = el.querySelector('img');
                    return {
                        state: img.dataset.imageState,
                        fallback: getComputedStyle(el.querySelector('.credential-fallback')).visibility,
                        opacity: getComputedStyle(img).opacity,
                        overlay: getComputedStyle(el, '::after').content,
                        width: el.getBoundingClientRect().width,
                    };
                }""")
                self.assertIn(result["state"], ("ready", "error"))
                self.assertEqual(result["fallback"], "hidden" if result["state"] == "ready" else "visible")
                self.assertEqual(result["opacity"], "1" if result["state"] == "ready" else "0")
                self.assertEqual(result["overlay"], "none")
                self.assertEqual(result["width"], 48)
            self.assertEqual(page.locator('.credential-art img[data-image-state="ready"]').count(), 1)
            self.assertEqual(page.locator('.credential-art img[data-image-state="error"]').count(), 2)
        finally:
            page.close()

    def test_brand_logo_uses_theme_assets_and_home_link(self) -> None:
        for width in (390, 1366):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    brand = page.locator(".brand")
                    logo = brand.locator("img.brand-logo")
                    self.assertEqual(logo.get_attribute("alt"), "")
                    self.assertIn("aco-", logo.get_attribute("src"))
                    self.assertTrue(logo.evaluate("img => img.complete && img.naturalWidth > 0"))
                    initial = logo.get_attribute("src")
                    page.locator(".nav-actions .icon-button").click()
                    page.wait_for_function(
                        "(prev) => document.querySelector('.brand-logo')?.getAttribute('src') !== prev",
                        arg=initial,
                    )
                    self.assertTrue(logo.evaluate("img => img.complete && img.naturalWidth > 0"))
                    brand.click()
                    self.assertTrue(page.url.endswith("#home"))
                finally:
                    page.close()

    def test_responsive_layout_and_technology_carousel(self) -> None:
        for width in (320, 390, 768, 1366, 1920):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    self.assertEqual(page.locator("#contact").count(), 1)
                    self.assertEqual(page.locator(".project-card").count(), 4)
                    self.assertEqual(page.locator(".credential-badge").count(), 3)
                    self.assertEqual(page.locator(".credential-fallback").count(), 3)
                    self.assertEqual(page.locator(".project-card-petshop").count(), 1)
                    self.assertTrue(
                        page.locator(".projects-more-link").get_attribute("href").endswith("?tab=repositories")
                    )
                    carousel = page.locator(".tech-carousel")
                    self.assertEqual(carousel.count(), 1)
                    self.assertEqual(carousel.get_attribute("tabindex"), "0")
                    language = page.locator("html").get_attribute("lang")
                    name = "Tecnologías" if language.startswith("es") else "Technologies"
                    self.assertEqual(page.get_by_role("region", name=name, exact=True).count(), 1)
                    self.assertEqual(page.locator(".tech-strip-header, #technology-label").count(), 0)
                    hint = page.locator(".tech-swipe-hint")
                    self.assertEqual(hint.is_visible(), width <= 720)
                    if width <= 720:
                        band = page.locator(".tech-strip-row").bounding_box()
                        self.assertGreaterEqual(hint.bounding_box()["y"], band["y"] + band["height"] - 1)
                    overflow = page.evaluate(
                        "() => document.documentElement.scrollWidth - window.innerWidth"
                    )
                    self.assertLessEqual(overflow, 1, f"horizontal overflow at {width}px")
                    local_images = page.evaluate(
                        """async () => {
                          await document.fonts.ready;
                          const imgs = [...document.images].filter(img =>
                            new URL(img.src, location.href).origin === location.origin
                          );
                          for (const img of imgs) img.loading = 'eager';
                          await Promise.all(imgs.map(img => img.decode().catch(() => null)));
                          return imgs.map(img => ({
                            src: img.getAttribute('src'),
                            loaded: img.complete && img.naturalWidth > 0,
                          }));
                        }"""
                    )
                    self.assertTrue(
                        all(img["loaded"] for img in local_images),
                        f"Undecoded local images at {width}px: {local_images}",
                    )
                finally:
                    page.close()

    def test_noninteractive_tags_are_text_and_static_cards_are_flat(self) -> None:
        """Static editorial cards may have discreet 10px corners; tags remain noninteractive."""
        for width in (390, 1366):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    for selector in (".skills-grid .skill-card", ".projects-grid .project-card"):
                        el = page.locator(selector).first
                        self.assertEqual(
                            el.evaluate("node => getComputedStyle(node).borderTopLeftRadius"), "10px"
                        )
                        self.assertEqual(
                            el.evaluate("node => getComputedStyle(node).cursor"), "default"
                        )

                    tags = page.locator(".tag-cloud")
                    self.assertGreater(tags.count(), 0)
                    self.assertEqual(tags.first.evaluate("node => node.tagName"), "UL")
                    tag = tags.first.locator(".tag").first
                    self.assertEqual(tag.evaluate("node => node.tagName"), "LI")
                    computed = tag.evaluate(
                        """node => {
                          const css = getComputedStyle(node);
                          return {
                            border: css.borderTopWidth,
                            radius: css.borderTopLeftRadius,
                            background: css.backgroundColor,
                            cursor: css.cursor,
                          };
                        }"""
                    )
                    self.assertEqual(computed["border"], "1px")
                    self.assertEqual(computed["radius"], "3px")
                    self.assertNotEqual(computed["background"], "rgba(0, 0, 0, 0)")
                    self.assertEqual(computed["cursor"], "default")
                    badge = page.locator(".credential-badge").first
                    self.assertEqual(
                        badge.evaluate("node => getComputedStyle(node).borderTopLeftRadius"), "0px"
                    )
                    self.assertEqual(badge.evaluate("node => node.tagName"), "A")
                    self.assertGreaterEqual(badge.bounding_box()["height"], 44)
                finally:
                    page.close()

    def test_hero_primary_action_matches_language(self) -> None:
        for width in (390, 1366):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    for language in ("es", "en", "es"):
                        if page.locator("html").get_attribute("lang") != language:
                            page.locator(".language-button").click()
                        page.wait_for_function("lang => document.documentElement.lang === lang", arg=language)
                        cta = page.locator(".hero-cta-row .btn")
                        self.assertEqual(cta.count(), 1)
                        self.assertEqual(cta.get_attribute("href"), "#projects")
                        self.assertEqual(cta.locator("span").inner_text(), "Ver proyectos" if language == "es" else "View Projects")
                        self.assertEqual(page.get_by_role("link", name="Ver proyectos" if language == "es" else "View Projects", exact=True).count(), 1)
                        self.assertIsNone(cta.get_attribute("download"))
                        self.assertEqual(page.locator('#home a[download], #home a[href*="/cv/"]').count(), 0)
                        cta.click()
                        self.assertTrue(page.url.endswith("#projects"))
                        self.assert_heading_in_view(page, "#projects-heading")
                        page.locator(".brand").click()
                finally:
                    page.close()

    def test_technology_marquee_hover_pause_and_mobile_swipe(self) -> None:
        """Desktop marquee pauses on hover; mobile keeps horizontal scrolling."""
        desktop = self.page_for(1366, reduced_motion="no-preference")
        try:
            track = desktop.locator(".tech-track")
            control = desktop.locator(".tech-motion-toggle")
            self.assertEqual(control.count(), 1)
            self.assertEqual(control.get_attribute("aria-controls"), "technology-marquee availability-orbit hero-professional-role constellation-background")
            self.assertGreaterEqual(control.bounding_box()["width"], 44)
            self.assertGreaterEqual(control.bounding_box()["height"], 44)
            initial_label = control.get_attribute("aria-label")
            self.assertTrue(initial_label)
            self.assertEqual(control.get_attribute("title"), initial_label)
            self.assertEqual(control.locator("svg").count(), 1)
            self.assertEqual(control.locator("span").count(), 0)
            self.assertEqual(desktop.locator(".hero-typing-stop").count(), 0)
            self.assertEqual(control.evaluate("el => getComputedStyle(el).boxShadow"), "none")
            self.assertEqual(control.evaluate("el => getComputedStyle(el).backgroundImage"), "none")
            desktop.wait_for_function("document.querySelector('.hero-role-current').dataset.running === 'true'")
            control.click()
            desktop.wait_for_function("!document.querySelector('.hero-role-current').hasAttribute('data-running')")
            self.assertNotEqual(control.get_attribute("aria-label"), initial_label)
            self.assertEqual(track.evaluate("el => getComputedStyle(el).animationPlayState"), "paused")
            self.assertIn("tech-carousel-paused", desktop.locator(".tech-carousel").get_attribute("class"))
            desktop.mouse.move(2, 2)
            self.assertEqual(track.evaluate("el => getComputedStyle(el).animationPlayState"), "paused")
            control.click()
            self.assertEqual(track.evaluate("el => getComputedStyle(el).animationPlayState"), "running")
            self.assertEqual(
                track.evaluate("el => getComputedStyle(el).animationPlayState"),
                "running",
            )
            desktop.locator(".tech-carousel").hover()
            self.assertEqual(
                track.evaluate("el => getComputedStyle(el).animationPlayState"),
                "paused",
            )
            desktop.mouse.move(2, 2)
            self.assertEqual(
                track.evaluate("el => getComputedStyle(el).animationPlayState"),
                "running",
            )
        finally:
            desktop.close()

        mobile = self.page_for(390, reduced_motion="no-preference")
        try:
            carousel = mobile.locator(".tech-carousel")
            self.assertFalse(mobile.locator(".tech-motion-toggle").is_visible())
            self.assertEqual(mobile.locator(".hero-typing-stop").count(), 0)
            self.assertTrue(mobile.locator(".hero-role-static").is_visible())
            self.assertEqual(mobile.locator(".tech-track").evaluate("el => getComputedStyle(el).animationName"), "none")
            self.assertEqual(
                carousel.evaluate("el => getComputedStyle(el).overflowX"), "auto"
            )
            self.assertGreater(
                carousel.evaluate("el => el.scrollWidth - el.clientWidth"), 0
            )
        finally:
            mobile.close()

    def test_mobile_menu_focus_trap_and_escape(self) -> None:
        """The modal navigation must preserve keyboard operation at mobile size."""
        page = self.page_for(390)
        try:
            trigger = page.locator(".bento-button")
            trigger.click()
            dialog = page.get_by_role("dialog")
            menu = page.locator("#mobile-menu")
            self.assertTrue(menu.is_visible())
            self.assertEqual(dialog.get_attribute("aria-modal"), "true")
            # The close control and all navigation destinations belong to the same accessible modal.
            self.assertEqual(dialog.locator(".bento-button").count(), 1)
            self.assertEqual(dialog.locator("#mobile-menu").count(), 1)
            self.assertEqual(trigger.get_attribute("aria-expanded"), "true")
            self.assertTrue(
                page.locator('.bento-link[href="#about"]').evaluate(
                    "el => document.activeElement === el"
                )
            )
            for selector in ("main", "footer", ".skip-link", ".back-to-top", ".brand", ".language-button", ".icon-button"):
                self.assertTrue(page.locator(selector).evaluate("el => el.inert"), selector)
            # The toggle is part of the focus loop so it remains reachable.
            last = page.locator(".bento-contact-cta")
            last.focus()
            page.keyboard.press("Tab")
            self.assertTrue(trigger.evaluate("el => document.activeElement === el"))
            page.keyboard.press("Tab")
            self.assertTrue(page.locator('.bento-link[href="#about"]').evaluate("el => document.activeElement === el"))
            page.keyboard.press("Shift+Tab")
            self.assertTrue(trigger.evaluate("el => document.activeElement === el"))
            page.keyboard.press("Shift+Tab")
            self.assertTrue(last.evaluate("el => document.activeElement === el"))
            page.keyboard.press("Escape")
            menu.wait_for(state="hidden")
            self.assertEqual(dialog.count(), 0)
            for selector in ("main", "footer", ".skip-link", ".back-to-top", ".brand", ".language-button", ".icon-button"):
                self.assertFalse(page.locator(selector).evaluate("el => el.inert"), selector)
            self.assertEqual(trigger.get_attribute("aria-expanded"), "false")
            page.wait_for_function(
                "() => document.activeElement?.classList.contains('bento-button')"
            )
        finally:
            page.close()

    def test_mobile_menu_short_viewport(self) -> None:
        # Landscape and viewport equivalents of 200%/400% desktop zoom.
        for width, height in ((568, 320), (640, 400), (320, 200)):
            with self.subTest(width=width, height=height):
                page = self.page_for(width, height)
                try:
                    trigger = page.locator(".bento-button")
                    trigger.click()
                    menu = page.locator("#mobile-menu")
                    menu.wait_for(state="visible")
                    bounds = menu.bounding_box()
                    self.assertLessEqual(bounds["y"] + bounds["height"], height + 1)
                    self.assertEqual(menu.evaluate("el => getComputedStyle(el).overflowY"), "auto")
                    last = page.locator(".bento-contact-cta")
                    last.focus()
                    last.scroll_into_view_if_needed()
                    item = last.bounding_box()
                    self.assertLessEqual(item["y"] + item["height"], height + 1)
                    page.keyboard.press("Tab")
                    self.assertTrue(trigger.evaluate("el => document.activeElement === el"))
                    page.keyboard.press("Escape")
                    menu.wait_for(state="hidden")
                    page.wait_for_function("document.activeElement?.classList.contains('bento-button')")
                finally:
                    page.close()

    def test_scroll_performance_diagnostics(self) -> None:
        """Report observed frame timings; shared CI hardware is not a performance gate."""
        for width, motion in ((1366, "no-preference"), (1366, "reduce"), (390, "no-preference")):
            with self.subTest(width=width, motion=motion):
                page = self.page_for(width, reduced_motion=motion)
                try:
                    page.evaluate("() => document.fonts.ready")
                    result = page.evaluate("""async () => {
                        const times = [];
                        const end = Math.min(900, document.documentElement.scrollHeight - innerHeight);
                        await new Promise(resolve => {
                            let start, previous;
                            function tick(now) {
                                if (start === undefined) start = now;
                                if (previous !== undefined) times.push(now - previous);
                                previous = now;
                                const progress = Math.min((now - start) / 900, 1);
                                window.scrollTo({ top: Math.round(end * progress), behavior: 'instant' });
                                if (progress < 1) requestAnimationFrame(tick);
                                else resolve();
                            }
                            requestAnimationFrame(tick);
                        });
                        const sorted = times.slice().sort((a, b) => a - b);
                        const percentile = q => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] * 10) / 10;
                        const canvas = document.querySelector('.constellation-canvas');
                        return { frames: times.length, p50_ms: percentile(.5), p95_ms: percentile(.95),
                                 over_50ms: times.filter(t => t > 50).length,
                                 canvas_pixels: canvas.width * canvas.height,
                                 nav_filter: getComputedStyle(document.querySelector('.nav-container')).backdropFilter };
                    }""")
                    print("Scroll frame diagnostics:", json.dumps({"width": width, "motion": motion, **result}), flush=True)
                    self.assertGreater(result["frames"], 0)
                finally:
                    page.close()

    def test_history_back_forward_and_deep_links(self) -> None:
        page = self.page_for(1366)
        try:
            page.locator('.nav-links a[href="#projects"]').click()
            page.locator('.nav-links a[href="#skills"]').click()
            self.assertTrue(page.url.endswith("#skills"))
            page.go_back(wait_until="domcontentloaded")
            page.wait_for_url("**/#projects")
            self.assertLess(page.locator("#projects-heading").bounding_box()["y"], 220)
            page.go_forward(wait_until="domcontentloaded")
            page.wait_for_url("**/#skills")
            page.wait_for_function("document.activeElement?.id === 'skills-heading'")
            self.assert_heading_in_view(page, "#skills-heading")
            page.goto(BASE_URL + "/#about", wait_until="domcontentloaded")
            page.locator("#about-heading").wait_for()
            page.wait_for_function(
                "() => document.activeElement?.id === 'about-heading'"
            )
        finally:
            page.close()

    def test_section_navigation_directly_reaches_target(self) -> None:
        for width in (390, 1366):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    if width < 1025:
                        page.locator(".bento-button").click()
                        page.locator('.mobile-bento-menu a[href="#projects"]').click()
                    else:
                        page.locator('.nav-links a[href="#projects"]').click()
                    self.assertTrue(page.url.endswith("#projects"))
                    heading = page.locator("#projects-heading")
                    self.assertTrue(heading.is_visible())
                    self.assert_heading_in_view(page, "#projects-heading")
                finally:
                    page.close()

    def assert_heading_in_view(self, page, selector: str) -> None:
        page.wait_for_function(
            """selector => {
              const heading = document.querySelector(selector).getBoundingClientRect();
              const nav = document.querySelector('.nav-container').getBoundingClientRect();
              return heading.top >= nav.bottom - 2 && heading.bottom <= innerHeight + 1;
            }""",
            arg=selector,
        )

    def test_about_headings_share_a_row_without_content_beside_eyebrow(self) -> None:
        for width in (320, 390, 599, 600, 768, 899, 900, 1100, 1366, 1920, 2560):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    page.evaluate("document.fonts.ready")
                    for theme in ("light", "dark"):
                        if page.locator("html").get_attribute("data-theme") != theme:
                            page.locator(".nav-actions .icon-button").click()
                        page.wait_for_function("theme => document.documentElement.dataset.theme === theme", arg=theme)
                        for language in ("es", "en"):
                            if not page.locator("html").get_attribute("lang").startswith(language):
                                page.locator(".language-button").click()
                            page.wait_for_function(
                                "lang => document.documentElement.lang.startsWith(lang)",
                                arg=language,
                            )
                            layout = page.evaluate("""() => {
                              const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
                              return {
                                eyebrow: box('#about .eyebrow'),
                                profile: box('#about-heading'),
                                credentials: box('#certifications-heading'),
                                intro: box('.about-intro'),
                                introText: box('.about-intro .stable-text'),
                                badges: box('.credential-badges'),
                                linksTop: box('.credential-badge').top,
                                columns: getComputedStyle(document.querySelector('.about-layout')).gridTemplateColumns.split(' ').map(parseFloat),
                                rows: [...document.querySelectorAll('.about-intro')].map(el => ({
                                  width: el.clientWidth, scroll: el.scrollWidth
                                })),
                                links: [...document.querySelectorAll('.credential-badge')].map(el => ({
                                  width: el.clientWidth, scroll: el.scrollWidth, height: el.getBoundingClientRect().height,
                                  artWidth: el.querySelector('.credential-art').getBoundingClientRect().width,
                                  artHeight: el.querySelector('.credential-art').getBoundingClientRect().height,
                                  href: el.href, target: el.target, rel: el.rel
                                })),
                              };
                            }""")
                            self.assertGreaterEqual(layout["profile"]["top"], layout["eyebrow"]["bottom"] - 1)
                            self.assertEqual(len(layout["rows"]), 1)
                            self.assertEqual(page.locator("#about .about-copy, #about .about-body, #about .about-university, #about .about-timeline").count(), 0)
                            descriptions = page.locator(".about-intro .stable-text-variant:not([aria-hidden])")
                            self.assertEqual(descriptions.count(), 1)
                            for description in descriptions.all():
                                self.assertEqual(description.get_attribute("lang"), language)
                            self.assertGreaterEqual(layout["intro"]["top"], layout["profile"]["bottom"] - 1)
                            self.assertEqual(len(layout["links"]), 3)
                            for row in layout["rows"]:
                                self.assertLessEqual(row["scroll"], row["width"] + 1)
                            for link in layout["links"]:
                                self.assertGreaterEqual(link["height"], 64)
                                self.assertLessEqual(link["scroll"], link["width"] + 1)
                                self.assertAlmostEqual(link["artWidth"], 48, delta=0.5)
                                self.assertAlmostEqual(link["artHeight"], 48, delta=0.5)
                                self.assertTrue(link["href"].startswith("https://"))
                                self.assertEqual(link["target"], "_blank")
                                self.assertIn("noopener", link["rel"])
                                self.assertIn("noreferrer", link["rel"])
                            self.assertEqual(page.locator("#certifications").get_by_role("list").count(), 1)
                            self.assertEqual(page.locator("#certifications").get_by_role("link").count(), 3)
                            self.assertEqual(len(set(link["href"] for link in layout["links"])), 3)
                            if width >= 900:
                                self.assertEqual(len(layout["columns"]), 2)
                                self.assertAlmostEqual(layout["columns"][0] / sum(layout["columns"]), 0.55, delta=0.002)
                                self.assertGreaterEqual(layout["credentials"]["top"], layout["eyebrow"]["bottom"] - 1)
                                self.assertAlmostEqual(layout["profile"]["bottom"], layout["credentials"]["bottom"], delta=2)
                                self.assertAlmostEqual(layout["introText"]["top"], layout["linksTop"], delta=2)
                                self.assertGreater(layout["credentials"]["left"], layout["profile"]["left"])
                            else:
                                self.assertEqual(len(layout["columns"]), 1)
                                self.assertGreaterEqual(layout["credentials"]["top"], layout["intro"]["bottom"] - 1)
                finally:
                    page.close()

    def test_sections_use_content_led_heights(self) -> None:
        """Only the Hero uses a viewport minimum; the rest follow their content."""
        page = self.page_for(1366, height=900)
        try:
            layout = page.evaluate(
                """() => {
                  const ids = ['home', 'about', 'projects', 'skills', 'contact'];
                  return ids.map(id => {
                    const node = document.getElementById(id);
                    const rect = node.getBoundingClientRect();
                    return { id, top: rect.top + window.scrollY, height: rect.height };
                  });
                }"""
            )
            self.assertEqual(
                [item["id"] for item in layout],
                ["home", "about", "projects", "skills", "contact"],
            )
            self.assertTrue(all(a["top"] < b["top"] for a, b in zip(layout, layout[1:])))
            clearance = page.evaluate("parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)")
            for item in layout:
                if item["id"] == "home":
                    self.assertGreaterEqual(item["height"], 899)
                else:
                    minimum = page.locator("#" + item["id"]).evaluate("el => parseFloat(getComputedStyle(el).minBlockSize) || 0")
                    self.assertEqual(minimum, 0, item["id"])
                if item["id"] == "about":
                    self.assertLess(item["height"], 900 - clearance - 1)
            about = page.locator("#about")
            self.assertEqual(about.evaluate("el => parseFloat(getComputedStyle(el).minBlockSize) || 0"), 0)
            page.locator('.nav-links a[href="#about"]').click()
            self.assert_heading_in_view(page, "#about-heading")
            self.assertLess(page.locator("#projects").bounding_box()["y"], 900)
            footer = page.locator("footer.footer")
            self.assertLess(footer.bounding_box()["height"], 900 - clearance - 1)
            self.assertEqual(footer.locator("#contact").count(), 1)
            self.assertEqual(footer.locator(".footer-email, .footer-socials a").count(), 3)
            page.locator('.nav-contact-cta[href="#contact"]').click()
            self.assert_heading_in_view(page, "#contact-heading")
            self.assertAlmostEqual(footer.bounding_box()["y"] + footer.bounding_box()["height"], 900, delta=2)
            for section, following in (("projects", "skills"), ("skills", "contact")):
                page.locator(f'.nav-links a[href="#{section}"]').click()
                self.assert_heading_in_view(page, f"#{section}-heading")
                # Compact neighbouring sections may share the viewport.
                self.assertGreater(page.locator("#" + following).bounding_box()["y"], page.locator(f"#{section}-heading").bounding_box()["y"])
            # Wait for the explicit anchor focus transaction before simulating a new scroll.
            page.wait_for_function("document.activeElement?.id === 'skills-heading'")
            page.evaluate("() => new Promise(resolve => requestAnimationFrame(resolve))")
            page.locator("#projects").evaluate("el => window.scrollTo({top: el.getBoundingClientRect().top + scrollY - 100, behavior: 'instant'})")
            page.wait_for_function("Math.abs(document.querySelector('#projects').getBoundingClientRect().top - 100) <= 1")
            page.wait_for_function("document.querySelector('.nav-links a[href=\"#projects\"]').getAttribute('aria-current') === 'location'")
            self.assertEqual(page.locator(".skill-card").count(), 4)
            desktop_media = page.locator(".compact-project .project-media")
            self.assertEqual(desktop_media.count(), 3)
            media_heights = desktop_media.evaluate_all(
                "(nodes) => nodes.map(node => Math.round(node.getBoundingClientRect().height))"
            )
            self.assertEqual(len(set(media_heights)), 1, f"Uneven project media: {media_heights}")
            self.assertTrue(all(219 <= height <= 261 for height in media_heights))
            self.assertTrue(page.locator(".project-content").first.evaluate(
                "node => node.firstElementChild.tagName === 'H3'"
            ))
            self.assertEqual(page.locator(".skill-card-cloud .skill-group").count(), 3)
            self.assertEqual(
                page.locator(".skill-card-cloud").evaluate(
                    "node => getComputedStyle(node).gridColumnStart"
                ),
                "1",
            )
            self.assertEqual(page.locator(".project-card").count(), 4)
        finally:
            page.close()

    def test_compact_spacing_at_zoom_equivalent_viewports(self) -> None:
        # CSS viewport approximation, not native browser zoom.
        for zoom in (50, 67, 80, 100, 125, 150, 200, 400):
            width, height = round(1280 * 100 / zoom), round(800 * 100 / zoom)
            with self.subTest(zoom=zoom):
                page = self.page_for(width, height)
                try:
                    page.evaluate("document.fonts.ready")
                    rhythm = 32 if width >= 1025 else 24 if width >= 641 else 16
                    inner_gap = 24 if width >= 1025 else 20 if width >= 641 else 16
                    layout = page.evaluate("""() => [...document.querySelectorAll('main > section, #contact .footer-contact-inner')].map(section => {
                        const style = getComputedStyle(section);
                        const box = section.getBoundingClientRect();
                        return {id: section.id || 'contact', min: parseFloat(style.minBlockSize) || 0,
                            start: parseFloat(style.paddingBlockStart), end: parseFloat(style.paddingBlockEnd),
                            top: box.top, bottom: box.bottom};
                    })""")
                    self.assertEqual([item["id"] for item in layout], ["home", "about", "projects", "skills", "contact"])
                    for item in layout:
                        minimum = min(height, 900) if item["id"] == "home" and width >= 1025 else 0
                        self.assertAlmostEqual(item["min"], minimum, delta=1, msg=item["id"])
                        self.assertAlmostEqual(item["end"], rhythm * 1.5 if item["id"] == "contact" else rhythm, delta=0.5, msg=item["id"])
                        if item["id"] != "home":
                            self.assertAlmostEqual(item["start"], rhythm, delta=0.5, msg=item["id"])
                    for previous, current in zip(layout, layout[1:]):
                        gap = current["top"] - previous["bottom"] + previous["end"] + current["start"]
                        # Contact includes the footer's one-pixel separator.
                        self.assertAlmostEqual(gap, 2 * rhythm, delta=2, msg=current["id"])
                    for selector in (".projects-grid", ".skills-grid"):
                        self.assertAlmostEqual(page.locator(selector).evaluate("el => parseFloat(getComputedStyle(el).rowGap)"), inner_gap, delta=0.5)
                    for selector in ("#projects .section-header", "#skills .section-header"):
                        self.assertAlmostEqual(page.locator(selector).evaluate("el => parseFloat(getComputedStyle(el).marginBlockEnd)"), inner_gap, delta=0.5)
                    self.assertAlmostEqual(page.locator(".footer-contact-intro").evaluate("el => parseFloat(getComputedStyle(el).rowGap)"), 8, delta=0.5)
                    self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth - innerWidth"), 1)
                finally:
                    page.close()

    def test_tall_hero_and_single_column_project_titles(self) -> None:
        page = self.page_for(1920, height=1200)
        try:
            page.evaluate("document.fonts.ready")
            hero = page.locator("#home")
            self.assertAlmostEqual(hero.evaluate("el => parseFloat(getComputedStyle(el).minBlockSize)"), 900, delta=1)
            self.assertLess(hero.bounding_box()["height"], 1200)
            self.assertGreaterEqual(page.locator("#about").bounding_box()["y"], hero.bounding_box()["height"] - 1)
        finally:
            page.close()

        for width in (320, 390, 768):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    for language in ("es", "en"):
                        if page.locator("html").get_attribute("lang") != language:
                            page.locator(".language-button").click()
                        page.wait_for_function("lang => document.documentElement.lang === lang", arg=language)
                        page.evaluate("document.fonts.ready")
                        for title in page.locator(".project-content h3").all():
                            active = title.locator(".stable-text-variant:not([aria-hidden])")
                            inactive = title.locator(".stable-text-variant[aria-hidden]")
                            self.assertTrue(active.is_visible())
                            self.assertEqual(inactive.evaluate("el => getComputedStyle(el).display"), "none")
                            self.assertAlmostEqual(title.bounding_box()["height"], active.bounding_box()["height"], delta=1)
                        self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth - innerWidth"), 1)
                finally:
                    page.close()

    def test_short_page_anchor_retains_active_destination(self) -> None:
        page = self.page_for(1920, height=1200)
        try:
            for section in ("about", "projects", "skills", "contact"):
                page.locator(f'.nav-container a[href="#{section}"]').first.click()
                page.wait_for_function("(id) => document.activeElement?.id === id + '-heading'", arg=section)
                self.assert_heading_in_view(page, f"#{section}-heading")
                page.wait_for_function(
                    """id => [...document.querySelectorAll('.nav-container a')].some(a => a.hash === '#' + id && a.getAttribute('aria-current') === 'location')""",
                    arg=section,
                )
        finally:
            page.close()

    def test_skills_to_contact_keeps_distinct_scroll_and_current_link(self) -> None:
        for width, height in ((390, 844), (768, 1024), (1366, 600), (1366, 900), (1920, 1200), (1920, 1600)):
            with self.subTest(width=width, height=height):
                page = self.page_for(width, height)
                try:
                    page.evaluate("document.fonts.ready")
                    mobile = width <= 1024
                    def navigate(section):
                        if mobile:
                            page.locator(".bento-button").click()
                            link = page.locator(f'#mobile-menu a[href="#{section}"]')
                        else:
                            link = page.locator(f'.nav-container a[href="#{section}"]')
                        link.click()
                        page.wait_for_function("id => document.activeElement?.id === id + '-heading'", arg=section)
                        self.assert_heading_in_view(page, f"#{section}-heading")
                        self.assertEqual(link.get_attribute("aria-current"), "location")
                        self.assertTrue(page.url.endswith("#" + section))
                    navigate("skills")
                    alignment = page.evaluate("""() => {
                        const section = document.getElementById('skills');
                        const clearance = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
                        const ideal = Math.max(0, scrollY + section.getBoundingClientRect().top - clearance);
                        const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
                        return { actual: scrollY, target: Math.min(ideal, max),
                                 sectionTop: section.getBoundingClientRect().top, clearance };
                    }""")
                    # Any remaining gap must be explained by the physical page end,
                    # not by the former artificial 96px retreat.
                    self.assertGreaterEqual(alignment["actual"], alignment["target"] - 5, alignment)
                    self.assertLessEqual(alignment["actual"], alignment["target"] + 1, alignment)
                    start = page.evaluate("scrollY")
                    navigate("contact")
                    end = page.evaluate("scrollY")
                    self.assertGreater(end, start)
                    if not mobile:
                        self.assertIn("underline", page.locator(".nav-contact-cta").evaluate("el => getComputedStyle(el).textDecorationLine"))
                    self.assertIsNone(page.locator('.nav-links a[href="#skills"]').get_attribute("aria-current"))
                    navigate("skills")
                    self.assertAlmostEqual(page.evaluate("scrollY"), start, delta=2)
                    # A manual scroll to the real page end resumes scrollspy.
                    page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                    page.wait_for_function("document.querySelector('.nav-contact-cta').getAttribute('aria-current') === 'location'")
                finally:
                    page.close()

    def test_compact_navigation_and_footer_contact_links(self) -> None:
        for width in (390, 1366):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    links = page.locator(".nav-links .nav-link")
                    self.assertEqual(links.count(), 3)
                    self.assertEqual(
                        [link.get_attribute("href") for link in links.all()],
                        ["#about", "#projects", "#skills"],
                    )
                    if width <= 1024:
                        page.locator(".bento-button").click()
                        page.locator('.bento-contact-cta[href="#contact"]').click()
                    else:
                        page.locator('.nav-contact-cta[href="#contact"]').click()
                    self.assertTrue(page.url.endswith("#contact"))
                    self.assertEqual(page.locator("#contact").count(), 1)
                    self.assertTrue(page.locator("#contact-heading").is_visible())
                finally:
                    page.close()

    def assert_availability_readable(self, page, language: str, curved_expected: bool) -> None:
        status = page.locator(".hero-availability")
        active = status.locator(".stable-text-variant:not([aria-hidden])")
        curved = status.locator(".availability-text")
        expected = "Disponible para oportunidades" if language == "es" else "Available for opportunities"
        self.assertEqual(active.text_content(), expected)
        self.assertEqual(curved.get_attribute("aria-hidden"), "true")
        self.assertEqual(curved.locator("textPath").text_content(), expected)
        self.assertEqual(curved.is_visible(), curved_expected)
        self.assertEqual(status.evaluate("el => getComputedStyle(el).fontWeight"), "500")
        root_size = page.locator("html").evaluate("el => parseFloat(getComputedStyle(el).fontSize)")
        self.assertAlmostEqual(status.evaluate("el => parseFloat(getComputedStyle(el).fontSize)"), root_size * 0.875, delta=0.05)
        self.assertEqual(status.evaluate("el => getComputedStyle(el).opacity"), "1")
        self.assertTrue(status.evaluate("""el => {
            if (matchMedia('(forced-colors: active)').matches) return true;
            const cs = getComputedStyle(el);
            const ctx = document.createElement('canvas').getContext('2d');
            ctx.fillStyle = cs.getPropertyValue('--muted').trim();
            const muted = ctx.fillStyle;
            ctx.fillStyle = cs.color;
            return ctx.fillStyle === muted;
        }"""))
        self.assertEqual(status.evaluate("el => getComputedStyle(el, '::before').content"), "none")
        self.assertEqual(status.evaluate("el => getComputedStyle(el).backgroundImage"), "none")
        visible = curved.locator("text") if curved_expected else active
        box = visible.bounding_box()
        visual = page.locator(".hero-visual").bounding_box()
        band = page.locator(".tech-strip-row").bounding_box()
        portrait = page.locator(".portrait-image").bounding_box()
        card = page.locator(".portrait-card").bounding_box()
        self.assertIsNotNone(box)
        self.assertTrue(status.evaluate("el => Boolean(el.closest('.portrait-card'))"))
        self.assertAlmostEqual(portrait["y"] + portrait["height"], band["y"], delta=1)
        self.assertGreaterEqual(box["y"], card["y"] - 1)
        self.assertLessEqual(box["y"] + box["height"], card["y"] + card["height"] + 1)
        self.assertGreater(box["width"], 0)
        self.assertGreater(box["height"], 0)
        self.assertGreaterEqual(box["x"], visual["x"] - 2)
        self.assertLessEqual(box["x"] + box["width"], visual["x"] + visual["width"] + 2)
        self.assertLessEqual(box["y"] + box["height"], band["y"] + 1)
        if curved_expected:
            self.assertEqual(curved.get_attribute("viewBox"), "0 0 360 44")
            self.assertAlmostEqual(curved.evaluate("el => parseFloat(getComputedStyle(el).fontSize) * el.getScreenCTM().a"), root_size * 0.875, delta=0.05)
            self.assertEqual(curved.locator("textPath").get_attribute("startOffset"), "3%")
            self.assertTrue(curved.evaluate("el => el.querySelector('text').getComputedTextLength() <= el.querySelector('path').getTotalLength() * 0.97"))
            self.assertEqual(curved.evaluate("el => getComputedStyle(el).strokeWidth"), "3px")
            self.assertTrue(curved.evaluate("el => getComputedStyle(el).paintOrder.startsWith('stroke')"))
        else:
            self.assertEqual(status.locator(".availability-readable").evaluate("el => getComputedStyle(el).position"), "static")
            self.assertTrue(active.evaluate("el => el.scrollWidth <= el.clientWidth + 1"))
            if not page.evaluate("matchMedia('(forced-colors: active)').matches"):
                self.assertEqual(active.evaluate("el => getComputedStyle(el).webkitTextStrokeWidth"), "3px")
                self.assertTrue(active.evaluate("el => getComputedStyle(el).paintOrder.startsWith('stroke')"))

    def test_availability_orbit_stays_readable_and_inside_portrait(self) -> None:
        for width in (320, 390, 640, 768, 900, 1199, 1200, 1366, 1920):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    for theme in ("light", "dark"):
                        if page.locator("html").get_attribute("data-theme") != theme:
                            page.locator(".nav-actions .icon-button").click()
                        page.wait_for_function("(theme) => document.documentElement.dataset.theme === theme", arg=theme)
                        for language in ("es", "en"):
                            if not page.locator("html").get_attribute("lang").startswith(language):
                                page.locator(".language-button").click()
                            page.wait_for_function("lang => document.documentElement.lang.startsWith(lang)", arg=language)
                            page.evaluate("document.fonts.ready")
                            self.assert_availability_readable(page, language, width >= 1200)
                            status = page.locator(".hero-availability")
                            self.assertEqual(status.evaluate("el => getComputedStyle(el).backgroundColor"), "rgba(0, 0, 0, 0)")
                            # The idle marker must stay near the actual visible legend, not just its container.
                            proximity = status.evaluate("""el => {
                                const visual = el.closest('.hero-visual');
                                const marker = visual.querySelector('.availability-satellite-front .availability-indicator');
                                const p = new DOMPoint(marker.cx.baseVal.value, marker.cy.baseVal.value).matrixTransform(marker.getScreenCTM());
                                const curved = el.querySelector('.availability-text');
                                let rects;
                                if (getComputedStyle(curved).display !== 'none') {
                                    const text = curved.querySelector('text');
                                    const matrix = text.getScreenCTM();
                                    rects = Array.from({length: text.getNumberOfChars()}, (_, i) => {
                                        const r = text.getExtentOfChar(i);
                                        const a = new DOMPoint(r.x, r.y).matrixTransform(matrix);
                                        const b = new DOMPoint(r.x + r.width, r.y + r.height).matrixTransform(matrix);
                                        return {left: a.x, top: a.y, right: b.x, bottom: b.y};
                                    });
                                } else {
                                    const range = document.createRange();
                                    range.selectNodeContents(el.querySelector('.stable-text-variant:not([aria-hidden])'));
                                    rects = [...range.getClientRects()];
                                }
                                const distance = Math.min(...rects.map(r => Math.hypot(Math.max(r.left-p.x, 0, p.x-r.right), Math.max(r.top-p.y, 0, p.y-r.bottom))));
                                const portrait = visual.querySelector('.portrait-image').getBoundingClientRect();
                                const band = document.querySelector('.tech-strip').getBoundingClientRect();
                                return {distance, gap: band.top - portrait.bottom};
                            }""")
                            self.assertLessEqual(proximity["distance"], 32, proximity)
                            self.assertAlmostEqual(proximity["gap"], 0, delta=1, msg=str(proximity))
                            rear = page.locator(".availability-orbit-back")
                            front = page.locator(".availability-orbit-front")
                            self.assertEqual(rear.get_attribute("aria-hidden"), "true")
                            self.assertEqual(front.get_attribute("aria-hidden"), "true")
                            self.assertEqual(front.locator(".availability-indicator").count(), 1)
                            self.assertEqual(rear.locator(".availability-indicator").count(), 1)
                            self.assertEqual(rear.locator(".availability-satellite").evaluate("el => getComputedStyle(el).visibility"), "hidden")
                            for key in ("x", "y", "width", "height"):
                                self.assertAlmostEqual(rear.bounding_box()[key], front.bounding_box()[key], delta=1)
                            self.assertEqual(rear.evaluate("el => getComputedStyle(el).zIndex"), "1")
                            self.assertEqual(front.evaluate("el => getComputedStyle(el).zIndex"), "3")
                            self.assertEqual(front.evaluate("el => getComputedStyle(el).strokeWidth"), "1.2px")
                            # Nested arc viewports must share the same screen transform as their parent.
                            for layer in (rear, front):
                                self.assertLessEqual(layer.evaluate("""el => {
                                    const outer = el.getScreenCTM();
                                    const arc = el.querySelector('.availability-arc path').getScreenCTM();
                                    return Math.max(...['a','b','c','d','e','f'].map(key => Math.abs(outer[key] - arc[key])));
                                }"""), 0.5)
                            # Browsers serialize gradient percentages with different rounding.
                            stops = front.locator(".availability-arc").evaluate("el => [...getComputedStyle(el).maskImage.matchAll(/([\\d.]+)%/g)].map(m => Number(m[1]))")
                            self.assertEqual(len(stops), 2)
                            self.assertAlmostEqual(stops[0], 24.7, delta=0.01)
                            self.assertAlmostEqual(stops[1], 45.1, delta=0.01)
                            marker = front.locator(".availability-indicator")
                            self.assertEqual(marker.evaluate("el => getComputedStyle(el).fill"), "rgb(150, 201, 107)" if theme == "light" else "rgb(141, 170, 115)")
                            self.assertEqual(marker.evaluate("el => getComputedStyle(el).stroke"), "rgb(67, 84, 52)" if theme == "light" else "rgb(36, 49, 78)")
                            rear_arc = rear.locator(".availability-arc-rear")
                            self.assertEqual(rear_arc.evaluate("el => getComputedStyle(el).maskImage"), "none")
                            self.assertIn("availability-rear-fade", rear_arc.locator("path").evaluate("el => getComputedStyle(el).stroke"))
                            self.assertEqual(rear_arc.locator("stop").evaluate_all("nodes => nodes.map(el => parseFloat(getComputedStyle(el).stopOpacity))"), [1, 0, 0, 0.6, 0])
                            self.assertAlmostEqual(float(rear.evaluate("el => getComputedStyle(el).opacity")), 0.55)
                            # Extend the right tip near the portrait edge without enlarging the left arc.
                            tip = rear_arc.locator("path").evaluate("""el => {
                                const box = el.getBBox();
                                const p = new DOMPoint(box.x + box.width, box.y).matrixTransform(el.getScreenCTM());
                                const card = el.closest('.portrait-card').getBoundingClientRect();
                                return { ratio: (p.x - card.left) / card.width, x: p.x, y: p.y, bottom: card.bottom };
                            }""")
                            self.assertGreaterEqual(tip["ratio"], 0.95)
                            self.assertGreater(tip["bottom"] - tip["y"], rear.bounding_box()["height"] * 0.8)
                            self.assertLessEqual(tip["x"], width)
                            self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth - innerWidth"), 1)
                            self.assertTrue(page.evaluate("() => [...document.querySelectorAll('.hero-availability, .hero-availability *, .availability-orbit, .availability-orbit *')].every(node => getComputedStyle(node).animationName === 'none')"))
                finally:
                    page.close()

    def test_availability_orbit_moves_and_respects_shared_pause(self) -> None:
        # Include the sides of layout, menu, text and portrait breakpoints.
        viewports = [(w, 800) for w in (320, 360, 375, 390, 480, 481, 640, 641, 720, 721,
                                        768, 899, 900, 1024, 1025, 1199, 1200, 1279, 1280, 1366, 1920, 2560)]
        viewports += [(667, 375), (844, 390), (1024, 600)]
        for width, height in viewports:
            with self.subTest(width=width, height=height):
                page = self.page_for(width, height)
                try:
                    satellite = page.locator(".availability-satellite-front")
                    control = page.locator(".tech-motion-toggle")
                    self.assertEqual(satellite.evaluate("el => getComputedStyle(el).animationName"), "none")
                    page.emulate_media(reduced_motion="no-preference")
                    small = width <= 720
                    self.assertEqual(control.is_visible(), not small)
                    page.locator(".hero-visual").scroll_into_view_if_needed()
                    page.wait_for_function("!document.querySelector('.hero-visual').hasAttribute('data-orbit-offscreen')")
                    if not page.evaluate('CSS.supports("transform", "translate(1px, 1px)")'):
                        self.assertEqual(satellite.evaluate("el => getComputedStyle(el).animationName"), "none")
                        self.assertEqual(page.locator(".availability-satellite-back").evaluate("el => getComputedStyle(el).visibility"), "hidden")
                        continue
                    self.assertEqual(satellite.evaluate("el => getComputedStyle(el).animationName.replace(/\\s/g, '')"), "availability-travel,availability-depth")
                    if small:
                        # Freeze the finite animation for deterministic geometry sampling,
                        # without introducing a user-facing control.
                        page.locator("#home").evaluate("el => el.setAttribute('data-motion-paused', '')")
                    else:
                        control.click()
                    self.assertIsNotNone(page.locator("#home").get_attribute("data-motion-paused"))
                    for selector in (".availability-satellite", ".availability-indicator", ".availability-halo"):
                        self.assertTrue(page.locator(selector).evaluate_all("nodes => nodes.every(el => getComputedStyle(el).animationPlayState.split(', ').every(state => state === 'paused'))"))
                    layers = page.evaluate("""() => {
                        const nodes = [...document.querySelectorAll('.availability-satellite')];
                        return [0, 4780, 4820, 5520, 5570, 6400].map(time => {
                            nodes.forEach(node => node.getAnimations().forEach(animation => { animation.currentTime = time * animation.effect.getTiming().duration / 8000; }));
                            return nodes.map(node => getComputedStyle(node).visibility);
                        });
                    }""")
                    self.assertEqual(layers, [["hidden", "visible"], ["hidden", "visible"], ["visible", "hidden"], ["visible", "hidden"], ["hidden", "visible"], ["hidden", "visible"]])
                    alignment = page.evaluate("""() => {
                        const layers = [...document.querySelectorAll('.availability-orbit')];
                        return [0, 4100, 4400, 4750, 4900, 5200, 5450, 5650, 5900, 6400].map(time => {
                            for (const layer of layers) {
                                for (const animation of layer.getAnimations({subtree: true})) animation.currentTime = time * animation.effect.getTiming().duration / 8000;
                            }
                            const visible = layers.filter(layer => getComputedStyle(layer.querySelector('.availability-satellite')).visibility === 'visible');
                            if (visible.length !== 1) return {time, distance: 1000, diameter: 0, visible: visible.length};
                            const active = visible[0];
                            const marker = active.querySelector('.availability-indicator');
                            const center = new DOMPoint(marker.cx.baseVal.value, marker.cy.baseVal.value).matrixTransform(marker.getScreenCTM());
                            const path = active.querySelector('.availability-arc path');
                            const length = path.getTotalLength();
                            const matrix = path.getScreenCTM();
                            let distance = Infinity;
                            for (let i = 0; i <= 1200; i++) {
                                const point = path.getPointAtLength(length * i / 1200).matrixTransform(matrix);
                                distance = Math.min(distance, Math.hypot(point.x - center.x, point.y - center.y));
                            }
                            const rect = marker.getBoundingClientRect();
                            return {time, distance, diameter: rect.width, visible: visible.length};
                        });
                    }""")
                    for sample in alignment:
                        self.assertEqual(sample["visible"], 1, sample)
                        self.assertLessEqual(sample["distance"], 2, sample)
                        self.assertGreaterEqual(sample["diameter"], 6.5, sample)
                        self.assertLessEqual(sample["diameter"], 14, sample)
                    points = satellite.evaluate("""el => {
                        const animation = el.getAnimations().find(a => a.animationName === 'availability-travel');
                        const position = time => {
                            animation.currentTime = time * animation.effect.getTiming().duration / 8000;
                            const p = new DOMPoint(72.083, 114.225).matrixTransform(el.getCTM());
                            return { x: p.x, y: p.y };
                        };
                        return { start: position(0), moving: position(4880), end: position(6400),
                                 duration: animation.effect.getTiming().duration,
                                 infinite: animation.effect.getTiming().iterations === Infinity,
                                 single: animation.effect.getTiming().iterations === 1 };
                    }""")
                    self.assertEqual(points["duration"], 4800 if small else 8000)
                    self.assertEqual(points["infinite"], not small)
                    self.assertEqual(points["single"], small)
                    self.assertGreater(abs(points["moving"]["x"] - points["start"]["x"]), 10)
                    self.assertAlmostEqual(points["start"]["x"], points["end"]["x"], delta=1)
                    self.assertAlmostEqual(points["start"]["y"], points["end"]["y"], delta=1)
                    self.assertTrue(page.locator(".availability-text").evaluate("el => getComputedStyle(el).animationName === 'none'"))
                    if small:
                        page.locator("#home").evaluate("el => el.removeAttribute('data-motion-paused')")
                        # Finish the one allowed cycle and verify the static resting state.
                        page.locator(".hero-visual").evaluate("""el => {
                            el.getAnimations({subtree: true}).forEach(a => a.finish());
                        }""")
                        self.assertEqual(satellite.evaluate("el => getComputedStyle(el).visibility"), "visible")
                        self.assertEqual(page.locator(".availability-satellite-back").evaluate("el => getComputedStyle(el).visibility"), "hidden")
                        self.assertTrue(satellite.evaluate("el => el.getAnimations().every(a => a.playState === 'finished')"))
                    else:
                        control.click()
                        page.locator(".hero-visual").scroll_into_view_if_needed()
                        page.wait_for_function("!document.querySelector('.hero-visual').hasAttribute('data-orbit-offscreen')")
                        self.assertTrue(satellite.evaluate("el => getComputedStyle(el).animationPlayState.split(', ').every(state => state === 'running')"))
                    page.emulate_media(forced_colors="active")
                    self.assertEqual(satellite.evaluate("el => getComputedStyle(el).animationName"), "none")
                    page.emulate_media(forced_colors="none", reduced_motion="reduce")
                    self.assertEqual(satellite.evaluate("el => getComputedStyle(el).animationName"), "none")
                finally:
                    page.close()

    def test_availability_orbit_suspends_offscreen(self) -> None:
        for width, height in ((390, 844), (1366, 768)):
            with self.subTest(width=width, height=height):
                page = self.page_for(width, height)
                try:
                    page.emulate_media(reduced_motion="no-preference")
                    visual = page.locator(".hero-visual")
                    marker = page.locator(".availability-satellite-front")
                    visual.scroll_into_view_if_needed()
                    page.wait_for_function("!document.querySelector('.hero-visual').hasAttribute('data-orbit-offscreen')")
                    if marker.evaluate("el => getComputedStyle(el).animationName") == "none":
                        continue
                    page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                    page.wait_for_function("document.querySelector('.hero-visual').hasAttribute('data-orbit-offscreen')")
                    self.assertTrue(marker.evaluate("el => getComputedStyle(el).animationPlayState.split(', ').every(state => state === 'paused')"))
                    elapsed = marker.evaluate("""async el => {
                        const a = el.getAnimations().find(animation => animation.animationName === 'availability-travel');
                        await a.ready;
                        const before = a.currentTime;
                        for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
                        return Math.abs(a.currentTime - before);
                    }""")
                    self.assertLessEqual(elapsed, 1)
                    visual.scroll_into_view_if_needed()
                    page.wait_for_function("!document.querySelector('.hero-visual').hasAttribute('data-orbit-offscreen')")
                    self.assertTrue(marker.evaluate("el => getComputedStyle(el).animationPlayState.split(', ').every(state => state === 'running')"))
                    control = page.locator(".tech-motion-toggle")
                    if width > 720:
                        control.click()
                        page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                        page.wait_for_function("document.querySelector('.hero-visual').hasAttribute('data-orbit-offscreen')")
                        visual.scroll_into_view_if_needed()
                        page.wait_for_function("!document.querySelector('.hero-visual').hasAttribute('data-orbit-offscreen')")
                        self.assertTrue(marker.evaluate("el => getComputedStyle(el).animationPlayState.split(', ').every(state => state === 'paused')"))
                    else:
                        self.assertFalse(control.is_visible())
                finally:
                    page.close()

    def test_skip_link_remains_keyboard_accessible_at_large_text(self) -> None:
        page = self.page_for(320)
        try:
            page.add_style_tag(content="html { font-size: 200% !important; }")
            skip = page.locator(".skip-link")
            self.assertEqual(skip.evaluate("el => getComputedStyle(el).pointerEvents"), "none")
            page.keyboard.press("Tab")
            self.assertTrue(skip.evaluate("el => el === document.activeElement"))
            self.assertEqual(skip.evaluate("el => getComputedStyle(el).pointerEvents"), "auto")
            self.assertEqual(skip.evaluate("el => getComputedStyle(el).clipPath"), "none")
            page.keyboard.press("Enter")
            page.wait_for_function("document.activeElement?.id === 'main-content'")
            self.assertTrue(page.url.endswith("#main-content"))
            # The hash restoration frame must not redirect focus to the Hero.
            page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
            self.assertEqual(page.evaluate("document.activeElement.id"), "main-content")
            page.reload(wait_until="domcontentloaded")
            page.wait_for_function("document.activeElement?.id === 'main-content'")
        finally:
            page.close()

    def test_availability_text_resize_spacing_and_forced_colors(self) -> None:
        # 640px and 320px approximate a 1280px viewport at 200% and 400% zoom.
        # Root font enlargement separately checks text-only resizing.
        for width, root_size, forced, spacing, curved_expected in (
            (1366, "100%", "none", True, True),
            (640, "100%", "none", True, False),
            (320, "100%", "none", True, False),
            (1366, "200%", "none", True, False),
            (320, "200%", "none", True, False),
            (1366, "100%", "active", True, False),
        ):
            with self.subTest(width=width, root_size=root_size, forced=forced):
                page = self.page_for(width)
                try:
                    page.emulate_media(forced_colors=forced)
                    page.add_style_tag(content="html { font-size: " + root_size + " !important; }")
                    if spacing:
                        page.add_style_tag(content="""
                            .hero-availability, .hero-availability * {
                                line-height: 1.5 !important;
                                letter-spacing: 0.12em !important;
                                word-spacing: 0.16em !important;
                            }
                            .hero-availability { margin-block-end: 2em !important; }
                        """)
                    for language in ("es", "en"):
                        if not page.locator("html").get_attribute("lang").startswith(language):
                            page.locator(".language-button").click()
                        page.wait_for_function("lang => document.documentElement.lang.startsWith(lang)", arg=language)
                        page.evaluate("document.fonts.ready")
                        self.assert_availability_readable(page, language, curved_expected)
                        if forced == "active":
                            self.assertNotEqual(page.locator(".hero-availability").evaluate("el => getComputedStyle(el).backgroundColor"), "rgba(0, 0, 0, 0)")
                finally:
                    page.close()

    def test_portrait_and_footer_typography_have_room(self) -> None:
        """Check the reported portrait overlap and clipped footer surname."""
        for width in (390, 768, 1366, 1920):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    portrait = page.locator(".portrait-image").bounding_box()
                    band = page.locator(".tech-strip").bounding_box()
                    self.assertIsNotNone(portrait)
                    self.assertIsNotNone(band)
                    self.assertAlmostEqual(
                        portrait["y"] + portrait["height"],
                        band["y"],
                        delta=1,
                        msg=f"Portrait must meet the technology strip at {width}px",
                    )

                    name = page.locator(".footer-identity small")
                    typography = name.evaluate(
                        """el => {
                          const cs = getComputedStyle(el);
                          const bounds = el.getBoundingClientRect();
                          return {
                            text: el.textContent.trim(),
                            paddingEnd: parseFloat(cs.paddingInlineEnd),
                            tracking: cs.letterSpacing,
                            width: bounds.width,
                            scrollWidth: el.scrollWidth,
                          };
                        }"""
                    )
                    self.assertIn("Andrea Carrillo Oporto", typography["text"])
                    self.assertLessEqual(typography["scrollWidth"], typography["width"] + 1)
                finally:
                    page.close()

    def test_projects_link_to_documentation_without_disclosures(self) -> None:
        page = self.page_for(1366)
        try:
            cards = page.locator(".projects-grid .project-card")
            self.assertEqual(cards.count(), 4)
            for card in cards.all():
                self.assertEqual(card.locator("details, summary").count(), 0)
                self.assertEqual(card.locator("h3").count(), 1)
                self.assertEqual(card.locator(".project-content > p").count(), 1)
                self.assertGreater(card.locator(".tag-cloud .tag").count(), 0)
                self.assertEqual(card.locator(".project-media").count(), 1)
                repo = card.locator('.project-links a[href^="https://github.com/"]')
                self.assertEqual(repo.count(), 1)
                self.assertEqual(repo.get_attribute("target"), "_blank")
                self.assertEqual(card.locator(".project-demo-link").count(), 1)
            self.assertEqual(page.locator(".projects-more-link").count(), 1)
        finally:
            page.close()

    def test_hero_social_links_include_email(self) -> None:
        for width in (320, 390, 1366):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    links = page.locator(".hero-social-links a")
                    self.assertEqual(links.count(), 3)
                    hrefs = links.evaluate_all("nodes => nodes.map(node => node.getAttribute('href'))")
                    self.assertTrue(hrefs[0].startswith("https://github.com/"))
                    self.assertTrue(hrefs[1].startswith("https://www.linkedin.com/"))
                    self.assertEqual(hrefs[2], page.locator(".footer-email").get_attribute("href"))
                    self.assertTrue(hrefs[2].startswith("mailto:"))
                    email = links.nth(2)
                    self.assertIsNone(email.get_attribute("target"))
                    self.assertTrue(email.get_attribute("aria-label"))
                    self.assertTrue(email.get_attribute("title"))
                    self.assertGreaterEqual(email.bounding_box()["width"], 44)
                    self.assertGreaterEqual(email.bounding_box()["height"], 44)
                finally:
                    page.close()

    def test_footer_and_external_credentials(self) -> None:
        page = self.page_for(390)
        try:
            page.locator("#contact").scroll_into_view_if_needed()
            self.assertEqual(page.locator('.footer-email[href^="mailto:"]').count(), 1)
            self.assertEqual(page.locator('.footer-socials a[target="_blank"]').count(), 2)
            self.assertEqual(
                page.locator('.credential-badge[target="_blank"]').count(), 3
            )
            self.assertTrue(page.locator("#contact-heading").is_visible())
        finally:
            page.close()


    def test_axe_accessibility_in_both_themes(self) -> None:
        """Audit actual browser-computed accessibility in light and dark themes.

        axe-core detects contrast after CSS colors, transparent surfaces, and
        component styles resolve. Gradient/image contrast may still require
        manual review; axe marks some cases as incomplete.
        """
        axe_source = os.environ.get("AXE_SOURCE")
        if not axe_source:
            self.skipTest("Set AXE_SOURCE to a pinned axe-core/axe.min.js to run this audit")
        self.assertTrue(Path(axe_source).is_file(), "axe-core source file is missing")

        for theme in ("light", "dark"):
            with self.subTest(theme=theme):
                page = self.page_for(1366)
                try:
                    if page.locator("html").get_attribute("data-theme") != theme:
                        page.locator(".nav-actions .icon-button").click()
                    page.wait_for_function(
                        "(theme) => document.documentElement.dataset.theme === theme",
                        arg=theme,
                    )
                    # Audit the settled theme, not the transient blended frame of
                    # the theme switch. Confirm the architecture label has updated
                    # to the current semantic accent before running axe.
                    page.wait_for_function("""() => {
                        const root = document.documentElement;
                        if (root.classList.contains('theme-transitioning')) return false;
                        const label = document.querySelector('.project-architecture-heading');
                        if (!label) return false;
                        const context = document.createElement('canvas').getContext('2d');
                        context.fillStyle = getComputedStyle(root).getPropertyValue('--accent-tertiary').trim();
                        const expected = context.fillStyle;
                        context.fillStyle = getComputedStyle(label).color;
                        return context.fillStyle === expected;
                    }""")
                    page.evaluate("""async () => {
                        await document.fonts.ready;
                        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                    }""")
                    page.add_script_tag(path=axe_source)
                    result = page.evaluate(
                        """async () => {
                          const report = await window.axe.run(document, {
                            runOnly: {
                              type: 'tag',
                              values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
                            },
                            rules: { 'color-contrast': { enabled: true } },
                          });
                          return {
                            violations: report.violations.map(v => ({
                              id: v.id,
                              impact: v.impact,
                              nodes: v.nodes.map(n => ({
                                target: n.target,
                                summary: n.failureSummary,
                              })),
                            })),
                            incomplete: report.incomplete.map(v => ({
                              id: v.id, count: v.nodes.length,
                            })),
                            passes: report.passes.map(v => v.id),
                          };
                        }"""
                    )
                    if result["violations"]:
                        AUDITS.mkdir(parents=True, exist_ok=True)
                        (AUDITS / f"axe-{theme}.json").write_text(
                            json.dumps(result, ensure_ascii=False, indent=2),
                            encoding="utf-8",
                        )
                    failures = json.dumps(result["violations"], ensure_ascii=False, indent=2)
                    self.assertEqual(
                        result["violations"], [],
                        f"axe-core violations in {theme} theme:\\n{failures}",
                    )
                finally:
                    page.close()

    def test_axe_mobile_dialog(self) -> None:
        axe_source = os.environ.get("AXE_SOURCE")
        if not axe_source:
            self.skipTest("Set AXE_SOURCE to a pinned axe-core/axe.min.js to run this audit")
        for theme in ("light", "dark"):
            with self.subTest(theme=theme):
                page = self.browser.new_page(viewport={"width": 390, "height": 800},
                                             reduced_motion="reduce", color_scheme=theme)
                try:
                    page.add_init_script(f"localStorage.setItem('theme', '{theme}');")
                    page.goto(BASE_URL, wait_until="domcontentloaded")
                    page.locator("#home-heading").wait_for()
                    page.wait_for_function("(theme) => document.documentElement.dataset.theme === theme", arg=theme)
                    page.locator(".bento-button").click()
                    page.get_by_role("dialog").wait_for()
                    page.add_script_tag(path=axe_source)
                    result = page.evaluate("""async () => {
                        await document.fonts.ready;
                        const report = await window.axe.run(document, {
                            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
                        });
                        return report.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({target: n.target, summary: n.failureSummary})) }));
                    }""")
                    self.assertEqual(result, [], json.dumps(result, ensure_ascii=False, indent=2))
                finally:
                    page.close()

    def test_keyboard_focus_is_visually_apparent(self) -> None:
        """Focusable controls need a visible outline in both themes."""
        for theme in ("light", "dark"):
            with self.subTest(theme=theme):
                page = self.page_for(1366)
                try:
                    if page.locator("html").get_attribute("data-theme") != theme:
                        page.locator(".nav-actions .icon-button").click()
                    page.wait_for_function(
                        "(theme) => document.documentElement.dataset.theme === theme",
                        arg=theme,
                    )
                    # Keyboard modality activates :focus-visible.
                    page.keyboard.press("Tab")
                    for selector in (
                        '.nav-links a[href="#projects"]',
                        '.hero-cta-row a[href="#projects"]',
                        '.credential-badge',
                        '.hero-social-links a[href^="mailto:"]',
                        '.footer-email',
                    ):
                        element = page.locator(selector).first
                        element.focus()
                        page.wait_for_function(
                            """node => node.matches(':focus-visible') &&
                                parseFloat(getComputedStyle(node).outlineWidth) >= 2""",
                            arg=element.element_handle(),
                        )
                        state = element.evaluate(
                            """node => {
                              const css = getComputedStyle(node);
                              return {
                                focusVisible: node.matches(':focus-visible'),
                                outline: css.outlineStyle,
                                width: parseFloat(css.outlineWidth),
                              };
                            }"""
                        )
                        self.assertTrue(
                            state["focusVisible"] and
                            state["outline"] not in ("none", "hidden") and
                            state["width"] >= 2,
                            f"Missing keyboard focus indication for {selector} in {theme}: {state}",
                        )
                finally:
                    page.close()

    def test_satin_button_states(self) -> None:
        for width in (390, 1366):
            for theme in ("light", "dark"):
                with self.subTest(width=width, theme=theme):
                    page = self.page_for(width)
                    try:
                        if page.locator("html").get_attribute("data-theme") != theme:
                            page.locator(".nav-actions .icon-button").click()
                        page.wait_for_function("theme => document.documentElement.dataset.theme === theme", arg=theme)
                        page.wait_for_function("!document.documentElement.classList.contains('theme-transitioning')")
                        page.mouse.move(0, 0)
                        primary = page.locator(".hero-cta-primary")
                        self.assertEqual(primary.evaluate("el => getComputedStyle(el).getPropertyValue('--button-fill').trim()"), primary.evaluate("el => getComputedStyle(el).getPropertyValue('--primary').trim()"))
                        for selector in (".hero-cta-primary", ".hero-social-links .social-link",
                                         ".nav-actions .icon-button", ".nav-actions .language-button",
                                         ".project-links a", ".footer-email",
                                         ".footer-socials a",
                                         ".bento-button" if width < 1025 else ".nav-contact-cta"):
                            element = page.locator(selector).first
                            page.mouse.move(0, 0)
                            element.evaluate("el => el.blur()")
                            element.scroll_into_view_if_needed()
                            page.wait_for_function("el => getComputedStyle(el).getPropertyValue('--button-state').trim() === '0%'", arg=element.element_handle())
                            normal = element.evaluate("el => {const s = getComputedStyle(el); return [s.backgroundImage, s.boxShadow]}")
                            self.assertIn("linear-gradient", normal[0], selector)
                            self.assertNotEqual(normal[1], "none", selector)
                            # Verify the rendered bevel and 4px molded base, not just any shadow.
                            finish = "dark" if (theme == "light") == selector.startswith(".footer") else "light"
                            bevel = "0px 1px 0px" if finish == "dark" else "0px 2px 0px"
                            self.assertIn(bevel, normal[1], selector)
                            self.assertIn("0px 4px 1px", normal[1], selector)
                            self.assertIn("58%" if finish == "dark" else "42%", normal[0], selector)
                            material = element.evaluate("""el => {
                                const s = getComputedStyle(el);
                                const read = key => s.getPropertyValue(key).trim();
                                return {relief: read("--button-relief"), dark: read("--button-relief-dark"),
                                        light: read("--button-relief-light"), highlight: read("--button-highlight"),
                                        weight: read("--button-hover-weight")};
                            }""")
                            self.assertNotEqual(material["dark"], material["light"], selector)
                            self.assertEqual(material["relief"], material[finish], selector)
                            if selector != ".hero-cta-primary":
                                self.assertEqual(material["highlight"], "8%" if finish == "dark" else "18%", selector)
                                self.assertEqual(material["weight"], "4%" if finish == "dark" else "8%", selector)
                            element.hover()
                            hover = element.evaluate("el => getComputedStyle(el).boxShadow")
                            self.assertNotEqual(normal[1], hover, selector)
                            self.assertIn(bevel, hover, selector)
                            self.assertIn("0px 4px 2px", hover, selector)
                            page.mouse.down()
                            try:
                                pressed = element.evaluate("el => {const s = getComputedStyle(el); return [s.boxShadow, s.transform]}")
                                self.assertNotEqual(pressed[0], hover, selector)
                                self.assertIn("0px 1px 0px", pressed[0], selector)
                                if finish == "dark":
                                    self.assertNotIn("0px 2px 3px", pressed[0], selector)
                                self.assertEqual(pressed[1], "none", selector)
                            finally:
                                page.mouse.move(0, 0)
                                page.mouse.up()
                            page.keyboard.press("Tab")
                            element.focus()
                            self.assertGreaterEqual(element.evaluate("el => parseFloat(getComputedStyle(el).outlineWidth)"), 3)
                            element.evaluate("el => el.blur()")
                        page.emulate_media(forced_colors="active")
                        if page.evaluate("matchMedia('(forced-colors: active)').matches"):
                            for selector in (".hero-cta-primary", ".project-links a", ".footer-email"):
                                element = page.locator(selector).first
                                self.assertEqual(element.evaluate("el => getComputedStyle(el).backgroundImage"), "none")
                    finally:
                        page.close()

    def test_responsive_button_geometry(self) -> None:
        for width in (320, 360, 390, 480, 481, 640, 641, 720, 768, 900, 1024, 1025, 1279, 1280, 1366, 1920, 2560):
            with self.subTest(width=width):
                page = self.page_for(width)
                try:
                    page.evaluate("() => document.fonts.ready")
                    for theme in ("light", "dark"):
                        if page.locator("html").get_attribute("data-theme") != theme:
                            page.locator(".nav-actions .icon-button").click()
                        page.wait_for_function("theme => document.documentElement.dataset.theme === theme", arg=theme)
                        for language in ("es", "en"):
                            with self.subTest(theme=theme, language=language):
                                if page.locator("html").get_attribute("lang") != language:
                                    page.locator(".language-button").click()
                                page.wait_for_function("lang => document.documentElement.lang === lang", arg=language)
                                page.mouse.move(0, 0)
                                page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
                                buttons = page.evaluate("""() => {
                                    const selectors = [
                                        '.hero-cta-row .btn', '.nav-actions .icon-button', '.language-button',
                                        '.bento-button', '.nav-contact-cta', '.hero-social-links .social-link',
                                        '.project-links a', '.footer-email', '.footer-socials a', '.projects-more-link'
                                    ];
                                    return selectors.flatMap(selector => [...document.querySelectorAll(selector)]
                                        .filter(el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
                                        .map(el => {
                                            const r = el.getBoundingClientRect();
                                            const s = getComputedStyle(el);
                                            return {selector, width: r.width, height: r.height, x: r.x, y: r.y,
                                                right: r.right, radius: parseFloat(s.borderTopLeftRadius),
                                                minHeight: parseFloat(s.minHeight) || 0,
                                                overflow: el.scrollWidth - el.clientWidth};
                                        }));
                                }""")
                                for button in buttons:
                                    self.assertGreaterEqual(button["width"], 43.5, button)
                                    self.assertGreaterEqual(button["height"], 43.5, button)
                                    self.assertGreaterEqual(button["x"], -1, button)
                                    self.assertLessEqual(button["right"], width + 1, button)
                                    self.assertLessEqual(button["overflow"], 1, button)
                                    selector = button["selector"]
                                    if selector != ".projects-more-link":
                                        self.assertAlmostEqual(button["radius"], 10, delta=0.1, msg=str(button))
                                    if selector in (".hero-social-links .social-link", ".nav-actions .icon-button", ".language-button", ".bento-button"):
                                        self.assertAlmostEqual(button["width"], 44, delta=0.5, msg=str(button))
                                        self.assertAlmostEqual(button["height"], 44, delta=0.5, msg=str(button))
                                    if selector in (".project-links a", ".footer-email", ".footer-socials a"):
                                        self.assertGreaterEqual(button["height"], (48 if width <= 640 else 44) - 0.5, button)
                                primary, = [b for b in buttons if b["selector"] == ".hero-cta-row .btn"]
                                self.assertGreaterEqual(primary["height"], (52 if width >= 1025 else 48) - 0.5)
                                self.assertGreaterEqual(primary["width"], 176 - 0.5)
                                if width > 480:
                                    self.assertAlmostEqual(primary["width"], 176, delta=0.5)
                                controls = page.locator(".hero-controls")
                                available = controls.bounding_box()["width"]
                                socials = [b for b in buttons if b["selector"] == ".hero-social-links .social-link"]
                                self.assertEqual(len(socials), 3)
                                meta = controls.locator(".hero-meta")
                                one_row = width >= 1280 and available >= 352
                                if one_row:
                                    self.assertAlmostEqual(primary["y"] + primary["height"] / 2,
                                                           socials[0]["y"] + socials[0]["height"] / 2,
                                                           delta=0.5)
                                    self.assertAlmostEqual(socials[0]["x"] - primary["right"], 25, delta=0.5)
                                    self.assertEqual(meta.evaluate("el => getComputedStyle(el, '::before').height"), "32px")
                                    for previous, current in zip(socials, socials[1:]):
                                        self.assertAlmostEqual(current["x"] - previous["right"], 8, delta=0.5)
                                else:
                                    self.assertGreaterEqual(socials[0]["y"], primary["y"] + primary["height"] + 7)
                                    self.assertEqual(meta.evaluate("el => getComputedStyle(el, '::before').content"), "none")
                                # DOM order must also be the actual keyboard order.
                                actions = controls.locator("a")
                                self.assertEqual(actions.count(), 4)
                                actions.first.focus()
                                for index in range(1, 4):
                                    page.keyboard.press("Tab")
                                    self.assertTrue(actions.nth(index).evaluate("el => document.activeElement === el"))
                                actions.last.evaluate("el => el.blur()")
                                if width == 1366:
                                    # A narrow column on a wide viewport must still wrap cleanly.
                                    controls.evaluate("el => el.style.maxInlineSize = '320px'")
                                    try:
                                        row = controls.locator(".hero-cta-row").bounding_box()
                                        social = controls.locator(".hero-social-links").bounding_box()
                                        self.assertGreaterEqual(social["y"], row["y"] + row["height"] + 7)
                                        self.assertEqual(meta.evaluate("el => getComputedStyle(el, '::before').content"), "none")
                                        self.assertLessEqual(social["x"] + social["width"], controls.bounding_box()["x"] + 321)
                                    finally:
                                        controls.evaluate("el => el.style.removeProperty('max-inline-size')")
                                self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth - innerWidth"), 1)
                                if width <= 1024:
                                    page.locator(".bento-button").click()
                                    contact = page.locator(".bento-contact-cta")
                                    self.assertTrue(contact.is_visible())
                                    self.assertGreaterEqual(contact.bounding_box()["height"], 43.5)
                                    self.assertEqual(contact.evaluate("el => getComputedStyle(el).borderTopLeftRadius"), "10px")
                                    page.keyboard.press("Escape")
                                    self.assertFalse(page.locator("#mobile-menu").is_visible())
                finally:
                    page.close()

    def test_theme_and_language_controls(self) -> None:
        page = self.page_for(1366)
        try:
            original = page.locator("html").get_attribute("data-theme")
            page.locator(".nav-actions .icon-button").click()
            self.assertNotEqual(page.locator("html").get_attribute("data-theme"), original)
            initial_language = page.locator("html").get_attribute("lang")
            page.locator(".language-button").click()
            self.assertNotEqual(page.locator("html").get_attribute("lang"), initial_language)
        finally:
            page.close()

        for detected, expected in (("es-CR", "es"), ("en-US", "en"), ("fr-FR", "es")):
            with self.subTest(detected=detected):
                page = self.browser.new_page(viewport={"width": 1366, "height": 800}, locale=detected, reduced_motion="reduce")
                try:
                    page.add_init_script(f"localStorage.setItem('i18nextLng', '{detected}');")
                    page.goto(BASE_URL, wait_until="domcontentloaded")
                    page.locator("#home-heading").wait_for()
                    for language in (expected, "en" if expected == "es" else "es"):
                        page.wait_for_function("lang => document.documentElement.lang === lang", arg=language)
                        carousel_name = "Tecnologías" if language == "es" else "Technologies"
                        self.assertEqual(page.get_by_role("region", name=carousel_name, exact=True).count(), 1)
                        other = "en" if language == "es" else "es"
                        seo = json.loads((ROOT / "src" / "i18n" / language / f"{language}.json").read_text(encoding="utf-8"))["seo"]
                        other_seo = json.loads((ROOT / "src" / "i18n" / other / f"{other}.json").read_text(encoding="utf-8"))["seo"]
                        self.assertEqual(page.title(), seo["title"])
                        for selector, value in (
                            ('meta[name="description"]', seo["description"]),
                            ('meta[property="og:title"]', seo["title"]),
                            ('meta[property="og:description"]', seo["description"]),
                            ('meta[property="og:locale"]', seo["locale"]),
                            ('meta[property="og:locale:alternate"]', other_seo["locale"]),
                            ('meta[property="og:image:alt"]', seo["imageAlt"]),
                            ('meta[name="twitter:title"]', seo["title"]),
                            ('meta[name="twitter:description"]', seo["description"]),
                            ('meta[name="twitter:image:alt"]', seo["imageAlt"]),
                        ):
                            self.assertEqual(page.locator(selector).get_attribute("content"), value)
                        self.assertEqual(page.locator(".language-button").inner_text(), other.upper())
                        self.assertEqual(page.locator(".hero-cta-primary span").inner_text(), "Ver proyectos" if language == "es" else "View Projects")
                        self.assertEqual(page.get_by_role("link", name="Ver proyectos" if language == "es" else "View Projects", exact=True).count(), 1)
                        self.assertEqual(page.locator("#home a[download]").count(), 0)
                        location = page.locator("#contact .contact-location")
                        self.assertEqual(location.count(), 1)
                        country = location.locator(".contact-country")
                        self.assertTrue(country.is_visible())
                        self.assertEqual(country.inner_text().strip(), "Costa Rica")
                        flag = location.locator("svg.contact-flag")
                        self.assertEqual(flag.get_attribute("aria-hidden"), "true")
                        self.assertEqual(flag.get_attribute("focusable"), "false")
                        self.assertTrue(flag.is_visible())
                        description = page.locator("#contact .footer-contact-intro p")
                        copy = json.loads((ROOT / "src" / "i18n" / language / f"{language}.json").read_text(encoding="utf-8"))["contact"]
                        self.assertEqual(" ".join(description.inner_text().split()), f'{copy["descriptionLead"]} Costa Rica {copy["descriptionTail"]}')
                        location.scroll_into_view_if_needed()
                        self.assertTrue(country.is_visible())
                        self.assertEqual(country.inner_text().strip(), "Costa Rica")
                        cv = page.locator(".footer-cv")
                        filename = f"Andrea-Carrillo-CV-{language.upper()}.pdf"
                        self.assertEqual(cv.get_attribute("download"), filename)
                        self.assertTrue(cv.get_attribute("href").endswith("/cv/" + filename))
                        self.assertEqual(cv.inner_text(), "Descargar CV" if language == "es" else "Download CV")
                        response = page.request.get(BASE_URL + "/cv/" + filename)
                        self.assertTrue(response.ok)
                        self.assertTrue(response.body().startswith(b"%PDF-"))
                        page.locator(".language-button").click()
                finally:
                    page.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
