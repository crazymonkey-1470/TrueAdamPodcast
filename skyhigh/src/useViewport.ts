import { useEffect } from 'react';

/**
 * Pins the app root to the *visual* viewport so the prompt, timer, input and
 * bird stay visible when the iOS keyboard opens. Writes --vv-top / --vv-h.
 */
export function useVisualViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const apply = () => {
      const h = vv ? vv.height : window.innerHeight;
      const top = vv ? vv.offsetTop : 0;
      root.style.setProperty('--vv-h', `${h}px`);
      root.style.setProperty('--vv-top', `${top}px`);
      // iOS may scroll the layout viewport when focusing; undo it.
      if (window.scrollY !== 0 && !vv) window.scrollTo(0, 0);
    };
    apply();
    vv?.addEventListener('resize', apply);
    vv?.addEventListener('scroll', apply);
    window.addEventListener('resize', apply);
    return () => {
      vv?.removeEventListener('resize', apply);
      vv?.removeEventListener('scroll', apply);
      window.removeEventListener('resize', apply);
    };
  }, []);
}

export function usePrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
