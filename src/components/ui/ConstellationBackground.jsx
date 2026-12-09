import { useEffect, useRef } from "react";

const PALETTE_TRANSITION_MS = 340;
const FRAME_INTERVAL_MS = 1000 / 30;
const FRAME_REFERENCE_MS = 1000 / 60;
const HOVER_RADIUS = 120;
const HOVER_RADIUS_SQUARED = HOVER_RADIUS ** 2;
const MAX_HOVER_CONNECTIONS = 4;
const HOVER_LIGHT_GAIN = 0.3;

const LIGHT_PALETTE = {
  point: [36, 51, 79],
  line: [36, 56, 101],
  glow: [184, 198, 214],
  sparkle: [75, 54, 32], // dark bronze for occasional highlighted stars
  lineAlpha: 0.27,
  glowAlpha: 0.12,
  pointAlpha: 0.84,
  lineWidth: 1,
};

const DARK_PALETTE = {
  point: [220, 227, 238],
  line: [184, 198, 214],
  glow: [178, 199, 236],
  sparkle: [210, 183, 126], // muted champagne for occasional highlighted stars
  lineAlpha: 0.14,
  glowAlpha: 0.1,
  pointAlpha: 0.78,
  lineWidth: 0.75,
};

function createParticles(width, height, count, isSmallViewport) {
  const speed = isSmallViewport ? 0.09 : 0.14;

  return Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * speed,
    vy: (Math.random() - 0.5) * speed,
    radius: Math.random() * 1.5 + 0.7,
    twinkle: Math.random() * Math.PI * 2,
    twinkleSpeed: Math.random() * 0.014 + 0.006,
  }));
}

function getParticleCount(width, height) {
  const area = width * height;
  const isSmallViewport = width <= 720;
  const density = isSmallViewport ? 36000 : 26000;
  const max = isSmallViewport ? 38 : 62;
  const min = isSmallViewport ? 18 : 26;

  return Math.max(min, Math.min(max, Math.round(area / density)));
}

function interpolateValue(from, to, progress) {
  return from + (to - from) * progress;
}

function interpolatePalette(from, to, progress) {
  const mixChannel = (fromColor, toColor) =>
    fromColor.map((channel, index) =>
      Math.round(interpolateValue(channel, toColor[index], progress)),
    );

  return {
    point: mixChannel(from.point, to.point),
    line: mixChannel(from.line, to.line),
    glow: mixChannel(from.glow, to.glow),
    sparkle: mixChannel(from.sparkle, to.sparkle),
    lineAlpha: interpolateValue(from.lineAlpha, to.lineAlpha, progress),
    glowAlpha: interpolateValue(from.glowAlpha, to.glowAlpha, progress),
    pointAlpha: interpolateValue(from.pointAlpha, to.pointAlpha, progress),
    lineWidth: interpolateValue(from.lineWidth, to.lineWidth, progress),
  };
}

function getTargetPalette(darkMode) {
  return darkMode ? DARK_PALETTE : LIGHT_PALETTE;
}

export default function ConstellationBackground({ darkMode = true }) {
  const canvasRef = useRef(null);
  const currentPaletteRef = useRef(getTargetPalette(darkMode));
  const paletteTransitionRef = useRef(null);

  useEffect(() => {
    const targetPalette = getTargetPalette(darkMode);
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reduceMotion) {
      currentPaletteRef.current = targetPalette;
      paletteTransitionRef.current = null;
    } else {
      const now = performance.now();
      const activeTransition = paletteTransitionRef.current;
      let currentPalette = currentPaletteRef.current;

      if (activeTransition) {
        const progress = Math.min(
          1,
          (now - activeTransition.startedAt) / PALETTE_TRANSITION_MS,
        );
        currentPalette = interpolatePalette(
          activeTransition.from,
          activeTransition.to,
          progress,
        );
      }

      currentPaletteRef.current = currentPalette;
      paletteTransitionRef.current = {
        from: currentPalette,
        to: targetPalette,
        startedAt: now,
      };
    }

    window.dispatchEvent(new Event("portfolio-theme-palette-change"));
  }, [darkMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const context = canvas.getContext("2d");
    if (!context) return undefined;

    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    const forcedColorsQuery = window.matchMedia("(forced-colors: active)");
    const mouseHoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const canDraw = () => !document.hidden && !forcedColorsQuery.matches;

    let animationFrame = 0;
    let previousFrameTime = 0;
    let width = 0;
    let height = 0;
    let particles = [];
    let isRunning = false;
    let needsResize = true;
    let prefersReducedMotion = reducedMotionQuery.matches;
    const colors = { palette: null, line: "", glow: "", point: "", sparkle: "", hoverLine: "" };
    const pointer = { x: 0, y: 0, inside: false, strength: 0 };
    const canInteract = () => mouseHoverQuery.matches && !prefersReducedMotion && canDraw();

    // Events only record coordinates. The existing 30 fps loop renders the effect.
    const handlePointerMove = (event) => {
      if (event.pointerType !== "mouse" || !canInteract()) {
        pointer.inside = false;
        return;
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.inside = true;
    };

    const leavePointer = () => { pointer.inside = false; };
    const resetPointer = () => {
      pointer.inside = false;
      pointer.strength = 0;
    };

    const resolvePalette = () => {
      const transition = paletteTransitionRef.current;
      if (!transition) return currentPaletteRef.current;

      const progress = Math.min(
        1,
        (performance.now() - transition.startedAt) / PALETTE_TRANSITION_MS,
      );
      const palette = interpolatePalette(
        transition.from,
        transition.to,
        progress,
      );

      if (progress >= 1) {
        currentPaletteRef.current = transition.to;
        paletteTransitionRef.current = null;
      }

      return palette;
    };

    const draw = (timestamp = performance.now()) => {
      if (!canDraw()) return;
      // Limit background-only rendering to 30 fps to reduce CPU work.
      // Keep motion speed stable even when frames are skipped.
      if (isRunning && !prefersReducedMotion && timestamp - previousFrameTime < FRAME_INTERVAL_MS) {
        animationFrame = window.requestAnimationFrame(draw);
        return;
      }
      const elapsed = previousFrameTime ? timestamp - previousFrameTime : FRAME_INTERVAL_MS;
      previousFrameTime = timestamp;
      const movementScale = Math.min(2.5, elapsed / FRAME_REFERENCE_MS);
      const palette = resolvePalette();
      if (colors.palette !== palette) {
        colors.palette = palette;
        colors.line = `rgba(${palette.line[0]}, ${palette.line[1]}, ${palette.line[2]}, `;
        colors.glow = `rgba(${palette.glow[0]}, ${palette.glow[1]}, ${palette.glow[2]}, ${palette.glowAlpha})`;
        colors.point = `rgba(${palette.point[0]}, ${palette.point[1]}, ${palette.point[2]}, ${palette.pointAlpha})`;
        colors.sparkle = `rgba(${palette.sparkle[0]}, ${palette.sparkle[1]}, ${palette.sparkle[2]}, ${palette.pointAlpha})`;
        colors.hoverLine = `rgba(${palette.sparkle.join(", ")}, `;
      }
      const isSmallViewport = width <= 720;
      const connectionDistance = isSmallViewport
        ? Math.min(112, Math.max(72, width * 0.18))
        : Math.min(154, Math.max(96, width * 0.1));

      const connectionDistanceSquared = connectionDistance ** 2;
      context.clearRect(0, 0, width, height);

      if (!prefersReducedMotion) {
        for (const particle of particles) {
          particle.x += particle.vx * movementScale;
          particle.y += particle.vy * movementScale;
          particle.twinkle += particle.twinkleSpeed * movementScale;

          if (particle.x < -16) particle.x = width + 16;
          if (particle.x > width + 16) particle.x = -16;
          if (particle.y < -16) particle.y = height + 16;
          if (particle.y > height + 16) particle.y = -16;
        }
      }

      // Fade in/out without moving the particles or starting another animation.
      if (canInteract()) {
        const target = pointer.inside ? 1 : 0;
        pointer.strength += (target - pointer.strength) * (1 - Math.exp(-elapsed / 110));
        if (pointer.strength < 0.01) pointer.strength = 0;
      } else {
        resetPointer();
      }

      const nearby = pointer.strength > 0 ? [] : null;
      if (nearby) {
        for (const particle of particles) {
          const dx = particle.x - pointer.x;
          const dy = particle.y - pointer.y;
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared < HOVER_RADIUS_SQUARED) {
            nearby.push({ particle, distanceSquared });
          }
        }
      }

      context.lineWidth = palette.lineWidth;
      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared > connectionDistanceSquared) continue;
          const distance = Math.sqrt(distanceSquared);

          const alpha =
            (1 - distance / connectionDistance) * palette.lineAlpha;
          context.beginPath();
          context.moveTo(a.x, a.y);
          context.lineTo(b.x, b.y);
          context.strokeStyle = `${colors.line}${alpha})`;
          context.stroke();
        }
      }

      if (nearby?.length) {
        nearby.sort((a, b) => a.distanceSquared - b.distanceSquared);
        context.lineWidth = 0.8;
        for (let i = 0; i < Math.min(nearby.length, MAX_HOVER_CONNECTIONS); i += 1) {
          const { particle, distanceSquared } = nearby[i];
          const influence = (1 - Math.sqrt(distanceSquared) / HOVER_RADIUS) * pointer.strength;
          context.beginPath();
          context.moveTo(particle.x, particle.y);
          context.lineTo(pointer.x, pointer.y);
          context.strokeStyle = `${colors.hoverLine}${0.5 * influence})`;
          context.stroke();
        }
      }

      for (const [index, particle] of particles.entries()) {
        let influence = 0;
        if (nearby) {
          const dx = particle.x - pointer.x;
          const dy = particle.y - pointer.y;
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared < HOVER_RADIUS_SQUARED) {
            influence = (1 - Math.sqrt(distanceSquared) / HOVER_RADIUS) * pointer.strength;
          }
        }
        const pulse = prefersReducedMotion
          ? 0.78
          : 0.68 + Math.sin(particle.twinkle) * 0.18;
        const radius = particle.radius * pulse;
        const glowRadius = radius * (isSmallViewport ? 4.2 : 5.4) * (1 + HOVER_LIGHT_GAIN * influence);

        const gradient = context.createRadialGradient(
          particle.x,
          particle.y,
          0,
          particle.x,
          particle.y,
          glowRadius,
        );
        gradient.addColorStop(0, influence > 0
          ? `rgba(${palette.glow.join(", ")}, ${Math.min(1, palette.glowAlpha * (1 + HOVER_LIGHT_GAIN * influence))})`
          : colors.glow);
        gradient.addColorStop(1, "transparent");

        context.beginPath();
        context.fillStyle = gradient;
        context.arc(particle.x, particle.y, glowRadius, 0, Math.PI * 2);
        context.fill();

        context.beginPath();
        const isSparkle = index % 11 === 0;
        context.fillStyle = influence > 0
          ? `rgba(${(isSparkle ? palette.sparkle : palette.point).join(", ")}, ${Math.min(1, palette.pointAlpha * (1 + HOVER_LIGHT_GAIN * influence))})`
          : (isSparkle ? colors.sparkle : colors.point);
        context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
        context.fill();
      }

      if (isRunning && !prefersReducedMotion) {
        animationFrame = window.requestAnimationFrame(draw);
      }
    };

    const resize = () => {
      needsResize = false;
      resetPointer();
      const rect = canvas.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const isSmallViewport = nextWidth <= 720;

      width = nextWidth;
      height = nextHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      particles = createParticles(
        width,
        height,
        getParticleCount(width, height),
        isSmallViewport,
      );

    };

    const start = () => {
      if (isRunning || !canDraw()) return;
      isRunning = true;
      draw();
    };

    const stop = () => {
      isRunning = false;
      previousFrameTime = 0;
      window.cancelAnimationFrame(animationFrame);
    };

    const handleVisibility = () => {
      if (!canDraw()) {
        resetPointer();
        stop();
        return;
      }

      if (needsResize) resize();
      if (prefersReducedMotion) {
        stop();
        draw();
        return;
      }

      start();
    };

    const handleReducedMotionChange = (event) => {
      prefersReducedMotion = event.matches;
      resetPointer();
      handleVisibility();
    };

    const handlePaletteChange = () => {
      if (prefersReducedMotion) draw();
    };

    const handleResize = () => {
      needsResize = true;
      handleVisibility();
    };

    handleVisibility();

    window.addEventListener("resize", handleResize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", leavePointer);
    window.addEventListener("pointercancel", leavePointer);
    window.addEventListener("blur", leavePointer);
    mouseHoverQuery.addEventListener("change", resetPointer);
    window.addEventListener(
      "portfolio-theme-palette-change",
      handlePaletteChange,
    );
    document.addEventListener("visibilitychange", handleVisibility);
    reducedMotionQuery.addEventListener("change", handleReducedMotionChange);
    forcedColorsQuery.addEventListener("change", handleResize);

    return () => {
      stop();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", leavePointer);
      window.removeEventListener("pointercancel", leavePointer);
      window.removeEventListener("blur", leavePointer);
      mouseHoverQuery.removeEventListener("change", resetPointer);
      window.removeEventListener(
        "portfolio-theme-palette-change",
        handlePaletteChange,
      );
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedMotionQuery.removeEventListener("change", handleReducedMotionChange);
      forcedColorsQuery.removeEventListener("change", handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="constellation-canvas"
      aria-hidden="true"
    />
  );
}
