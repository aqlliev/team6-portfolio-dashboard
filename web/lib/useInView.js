'use client';
// Adds the class "in" to an element the first time it scrolls into view, so CSS can animate it.
// If the browser cannot tell (very old browsers) the element is simply shown.
import { useEffect, useRef, useState } from 'react';

export default function useInView(options = { rootMargin: '0px 0px -12% 0px' }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setInView(true); io.disconnect(); }
    }, options);
    io.observe(el);
    return () => io.disconnect();
  }, [inView]);   // eslint-disable-line react-hooks/exhaustive-deps
  return [ref, inView];
}
