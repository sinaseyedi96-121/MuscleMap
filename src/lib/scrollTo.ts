/**
 * Scrolls a section to the top and makes sure it ends up there: figures that load on the way change the page's
 * height, and a smooth scroll then stops in the wrong place. Any touch, wheel or key press hands control back.
 */
export function scrollToSection(el: HTMLElement, smooth: boolean): () => void {
  const go = (behavior: ScrollBehavior) => el.scrollIntoView({ behavior, block: 'start' });
  const until = performance.now() + 4000;
  let raf = 0;
  let lastY = -1;
  let still = 0;
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
  const stop = () => {
    cancelAnimationFrame(raf);
    for (const e of events) window.removeEventListener(e, stop);
  };
  const watch = () => {
    // At rest for a few frames: scroll once more without animation. That does nothing when it is already in place.
    still = Math.abs(window.scrollY - lastY) < 1 ? still + 1 : 0;
    lastY = window.scrollY;
    if (still >= 8) {
      go('instant');
      still = 0;
    }
    if (performance.now() < until) raf = requestAnimationFrame(watch);
    else stop();
  };
  for (const e of events) window.addEventListener(e, stop, { passive: true });
  go(smooth ? 'smooth' : 'instant');
  raf = requestAnimationFrame(watch);
  return stop;
}
