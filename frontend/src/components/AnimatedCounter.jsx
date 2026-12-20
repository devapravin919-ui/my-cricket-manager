import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/**
 * Smooth GSAP-powered numeric counter for KPI statistics cards.
 */
export default function AnimatedCounter({ value, decimals = 0, suffix = '' }) {
  const numRef = useRef(null);
  const target = Number(value) || 0;

  useEffect(() => {
    const el = numRef.current;
    if (!el) return;
    const obj = { current: 0 };
    const tween = gsap.to(obj, {
      current: target,
      duration: target === 0 ? 0.2 : 0.95,
      ease: 'power2.out',
      onUpdate: () => {
        if (!numRef.current) return;
        if (decimals > 0) {
          numRef.current.textContent = `${obj.current.toFixed(decimals)}${suffix}`;
        } else {
          numRef.current.textContent = `${Math.round(obj.current).toLocaleString()}${suffix}`;
        }
      }
    });
    return () => tween.kill();
  }, [target, decimals, suffix]);

  const initialFormatted =
    decimals > 0 ? `${target.toFixed(decimals)}${suffix}` : `${Math.round(target).toLocaleString()}${suffix}`;

  return <span ref={numRef}>{initialFormatted}</span>;
}
