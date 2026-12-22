import { useEffect, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import { fitPatterns, setRing } from '../lib/svg';

interface Props {
  /** Markup from prepareSvg(). */
  html: string;
  className?: string;
  style?: CSSProperties;
  /** A muscle button was activated (tap, click, Enter or Space). */
  onMuscle?: (id: string, el: Element) => void;
  /** A tendon button was activated. */
  onTendon?: (id: string) => void;
  /** Tap on the figure outside any muscle button. */
  onBackground?: () => void;
  /** Muscle or tendon under the mouse or keyboard focus (null when none). */
  onHover?: (id: string | null, tendon: boolean) => void;
  /** Muscles drawn with the selection ring. */
  selected?: string | null;
}

const muscleButton = (t: EventTarget | null): Element | null =>
  t instanceof Element ? t.closest(':is([data-muscle], [data-tendon])[role="button"]') : null;
/** Muscle id of a button, or null for a tendon. */
const muscleId = (g: Element | null) => g?.getAttribute('data-muscle') ?? null;

/**
 * An inlined anatomy SVG. Muscle regions are real buttons (tabindex, role, aria-label set by prepareSvg);
 * events are handled here by delegation. Focus, hover and selection rings are drawn as clones on top.
 */
export function AnatomyFigure({ html, className, style, onMuscle, onTendon, onBackground, onHover, selected }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // Keep hatching and dots about the same size on screen, whatever the figure's scale.
  useLayoutEffect(() => {
    const root = ref.current;
    const svg = root?.querySelector('svg');
    if (!root || !svg) return;
    const fit = () => fitPatterns(svg);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(root);
    return () => ro.disconnect();
  }, [html]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const groups = selected ? Array.from(root.querySelectorAll(`[data-muscle="${CSS.escape(selected)}"]`)) : [];
    setRing(root, groups, 'sel');
  }, [selected, html]);

  const activate = (g: Element) => {
    const tendon = g.getAttribute('data-tendon');
    if (tendon) onTendon?.(tendon);
    else onMuscle?.(muscleId(g) ?? '', g);
  };
  const hover = (g: Element | null) => onHover?.(g?.getAttribute('data-tendon') ?? muscleId(g), Boolean(g?.hasAttribute('data-tendon')));

  const onClick = (e: MouseEvent) => {
    const g = muscleButton(e.target);
    if (g) activate(g);
    else onBackground?.();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const g = muscleButton(e.target);
    if (!g) return;
    e.preventDefault();
    activate(g);
  };

  return (
    <div
      ref={ref}
      className={['anat-host', className].filter(Boolean).join(' ')}
      style={style}
      onClick={onMuscle || onBackground ? onClick : undefined}
      onKeyDown={onMuscle ? onKeyDown : undefined}
      onFocus={(e) => {
        const g = muscleButton(e.target);
        if (ref.current) setRing(ref.current, g, 'focus');
        if (g) hover(g);
      }}
      onBlur={() => {
        if (ref.current) setRing(ref.current, null, 'focus');
        hover(null);
      }}
      onPointerOver={(e) => {
        if (e.pointerType !== 'mouse') return;
        const g = muscleButton(e.target);
        if (ref.current) setRing(ref.current, g, 'hover');
        hover(g);
      }}
      onPointerLeave={() => {
        if (ref.current) setRing(ref.current, null, 'hover');
        hover(null);
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
