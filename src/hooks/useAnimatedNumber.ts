import { useState, useEffect, useRef } from 'react';

export function useAnimatedNumber(
  target: number | null,
  duration: number = 500
): number | null {
  const [display, setDisplay] = useState<number | null>(target);
  const startRef = useRef<number>(0);
  const fromRef = useRef<number | null>(target);
  const toRef = useRef<number | null>(target);
  const rafRef = useRef<number>(0);
  const prefersReduced = useRef<boolean>(false);

  useEffect(() => {
    prefersReduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  useEffect(() => {
    if (target === null) {
      setDisplay(null);
      return;
    }
    if (display === null) {
      setDisplay(target);
      return;
    }
    if (prefersReduced.current) {
      setDisplay(target);
      return;
    }
    fromRef.current = display;
    toRef.current = target;
    startRef.current = performance.now();

    const step = (now: number) => {
      const elapsed = now - startRef.current;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const from = fromRef.current ?? 0;
      const to = toRef.current ?? 0;
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target, duration]);

  return display;
}
