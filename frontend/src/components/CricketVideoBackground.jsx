import React, { useEffect, useRef, useState } from 'react';

/**
 * Full-screen (100vw x 100vh) HTML5 MP4 cricket match video background:
 * - Zero player controls, pause, forward, backward, or YouTube UI overlays
 * - Autoplay, muted, continuous loop, playsInline, object-fit: cover
 * - Crisp natural colour grading (brightness 1.12, contrast 1.08, saturate 1.15)
 * - Subtle dark emerald transparent scrim for readable foreground glassmorphism
 * - Smooth opposite-direction mouse parallax (±8px max, disabled on touch/reduced-motion)
 */
export default function CricketVideoBackground() {
  const parallaxRef = useRef(null);
  const videoRef = useRef(null);
  const [videoFailed, setVideoFailed] = useState(false);

  // Ensure muted autoplay kicks in reliably across desktop & mobile browsers
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = true;
    vid.defaultMuted = true;
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Fallback poster image remains visible automatically if autoplay is restricted
      });
    }
  }, []);

  // Subtle mouse-opposite parallax (disabled on touch devices and prefers-reduced-motion)
  useEffect(() => {
    const targetEl = parallaxRef.current;
    if (!targetEl) return;

    const isTouch =
      window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (isTouch || prefersReducedMotion) {
      targetEl.style.transform = 'translate3d(0px, 0px, 0px)';
      return;
    }

    let rafId = null;
    const maxShiftPx = 8;

    const applyShift = (tx, ty) => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (parallaxRef.current) {
          parallaxRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0px)`;
        }
      });
    };

    const handleMouseMove = (e) => {
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const nx = e.clientX / vw - 0.5;
      const ny = e.clientY / vh - 0.5;
      const tx = -nx * 2 * maxShiftPx;
      const ty = -ny * 2 * maxShiftPx;
      applyShift(tx, ty);
    };

    const handleReset = () => applyShift(0, 0);

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleReset);
    window.addEventListener('blur', handleReset);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleReset);
      window.removeEventListener('blur', handleReset);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 w-screen h-screen overflow-hidden pointer-events-none select-none z-0 bg-[#03120c]"
      aria-hidden="true"
    >
      {/* Subtle Parallax Layer (slightly oversized to prevent edge gaps during ±8px shift) */}
      <div
        ref={parallaxRef}
        style={{
          transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform'
        }}
        className="absolute -inset-4 overflow-hidden"
      >
        {/* Crisp Natural Colour-Graded Media Container */}
        <div
          className="relative w-full h-full scale-[1.03]"
          style={{
            filter: 'brightness(1.12) contrast(1.08) saturate(1.15)'
          }}
        >
          {/* Fallback Background Image if video cannot play */}
          <img
            src="/cricket-bg-poster.jpg"
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Clean HTML5 Video Loop (zero controls, zero pause/forward/backward overlays) */}
          {!videoFailed && (
            <video
              ref={videoRef}
              src="/cricket-bg.mp4"
              poster="/cricket-bg-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              controls={false}
              disablePictureInPicture
              controlsList="nodownload nofullscreen noremoteplayback"
              onError={() => setVideoFailed(true)}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
          )}
        </div>
      </div>

      {/* Subtle Dark Emerald Transparent Overlay & Stadium Lighting */}
      <div className="absolute inset-0 bg-[#02120b]/36" />
      <div className="absolute inset-0 bg-gradient-to-br from-[#031a11]/65 via-[#042116]/25 to-[#031810]/58" />
      <div
        className="absolute -top-36 -left-24 w-[32rem] h-[32rem] rounded-full blur-[120px]"
        style={{ background: 'rgba(19, 168, 117, 0.18)' }}
      />
      <div
        className="absolute -bottom-36 right-0 w-[32rem] h-[32rem] rounded-full blur-[130px]"
        style={{ background: 'rgba(8, 123, 80, 0.24)' }}
      />
    </div>
  );
}
