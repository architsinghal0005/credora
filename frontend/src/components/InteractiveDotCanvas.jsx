import { useEffect, useRef } from 'react';
import { useCredora } from '../context/CredoraContext.jsx';

export default function InteractiveDotCanvas() {
  const canvasRef = useRef(null);
  const { theme } = useCredora();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let animationFrameId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const targetMouse = { x: -9999, y: -9999, active: false };
    const smoothMouse = { x: -9999, y: -9999, intensity: 0 };

    let phase = 0;
    const lineSpacing = 3; // Dense 3px micro-guilloche spacing
    const spotlightRadius = 150;

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handleMouseMove = (e) => {
      targetMouse.x = e.clientX;
      targetMouse.y = e.clientY;
      targetMouse.active = true;
      if (smoothMouse.x < -1000) {
        smoothMouse.x = e.clientX;
        smoothMouse.y = e.clientY;
      }
    };

    const handleMouseLeave = () => {
      targetMouse.active = false;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave);

    const drawGuillocheLayer = (strokeStyle, clipSpotlight = false) => {
      ctx.save();
      if (clipSpotlight) {
        ctx.beginPath();
        ctx.arc(smoothMouse.x, smoothMouse.y, spotlightRadius, 0, Math.PI * 2);
        ctx.clip();
      }

      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 0.65;

      const xStep = 14;
      for (let baseY = -12; baseY < height + 12; baseY += lineSpacing) {
        ctx.beginPath();
        for (let x = 0; x <= width; x += xStep) {
          // Intricate overlapping micro sine-wave currency engraving
          const wave1 = Math.sin(x * 0.018 + phase + baseY * 0.04) * 3.2;
          const wave2 = Math.cos(x * 0.042 - phase * 0.6 + baseY * 0.025) * 1.4;
          const y = baseY + wave1 + wave2;
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }

      ctx.restore();
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Minute 0.02 rad/frame phase-shift for slow breathing watermark motion
      phase += 0.02;

      // Smooth momentum interpolation for cursor spotlight
      const targetIntensity = targetMouse.active ? 1 : 0;
      smoothMouse.intensity += (targetIntensity - smoothMouse.intensity) * 0.08;
      if (targetMouse.active) {
        smoothMouse.x += (targetMouse.x - smoothMouse.x) * 0.14;
        smoothMouse.y += (targetMouse.y - smoothMouse.y) * 0.14;
      }

      const isDark = theme === 'dark';

      // 1. Base ultra-delicate resting guilloche weave (0.04 opacity)
      const baseColor = isDark
        ? 'rgba(16, 185, 129, 0.04)'
        : 'rgba(13, 148, 136, 0.04)';
      drawGuillocheLayer(baseColor, false);

      // 2. Compact 150px radial spotlight revealing luminous mint-gold weave (0.12 opacity)
      if (smoothMouse.intensity > 0.01) {
        const grad = ctx.createRadialGradient(
          smoothMouse.x,
          smoothMouse.y,
          0,
          smoothMouse.x,
          smoothMouse.y,
          spotlightRadius
        );
        const peakAlpha = (0.12 * smoothMouse.intensity).toFixed(3);
        const midAlpha = (0.06 * smoothMouse.intensity).toFixed(3);

        if (isDark) {
          grad.addColorStop(0, `rgba(110, 231, 183, ${peakAlpha})`);
          grad.addColorStop(0.55, `rgba(217, 179, 108, ${midAlpha})`);
          grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
        } else {
          grad.addColorStop(0, `rgba(16, 185, 129, ${peakAlpha})`);
          grad.addColorStop(0.55, `rgba(180, 140, 60, ${midAlpha})`);
          grad.addColorStop(1, 'rgba(13, 148, 136, 0)');
        }

        drawGuillocheLayer(grad, true);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
