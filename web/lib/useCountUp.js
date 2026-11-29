'use client';
// Animates a number from its previous value to a new one (used for the big ₩ figure).
// Pure display effect: the real value comes from the API; this only eases between two of them.
import { useEffect, useRef, useState } from 'react';

export default function useCountUp(target, duration = 800) {
  const [value, setValue] = useState(target);
  const from = useRef(target);

  useEffect(() => {
    // Respect the operating system's "reduce motion" setting: jump straight to the answer.
    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || from.current === target) { setValue(target); from.current = target; return; }

    const start = performance.now();
    const begin = from.current;
    let frame;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);            // ease-out: fast start, gentle landing
      setValue(begin + (target - begin) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); from.current = target; };
  }, [target, duration]);

  return value;
}
