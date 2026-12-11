import { useEffect, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import { fitPatterns, setRing } from '../lib/svg';

interface Props {
  /** Markup from prepareSvg(). */
  html: string;
  className?: string;
  style?: CSSProperties;
  /** A muscle button was activated (tap, click, Enter or Space). */
  onMuscle?: (id: string, el: Element) => void;
  /** Tap on the figure outside any muscle button. */
  onBackground?: () => void;
  /** Muscle under the mouse or keyboard focus (null when none). */
  onHover?: (id: string | null) => void;
  /** Muscles drawn with the selection ring. */
  selected?: string | null;
}

const muscleButton = (t: EventTarget | null): Element | null =>
  t instanceof Element ? t.closest('[data-muscle][role="button"]') : null;

/**
 * An inlined anatomy SVG. Muscle regions are real buttons (tabindex, role, aria-label set by prepareSvg);
 * events are handled here by delegation. Focus, hover and selection rings are drawn as clones on top.
 */
export function AnatomyFigure({ html, className, style, onMuscle, onBackground, onHover, selected }: Props) {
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

  const activate = (g: Element) => onMuscle?.(g.getAttribute('data-muscle') ?? '', g);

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
        if (g) onHover?.(g.getAttribute('data-muscle'));
      }}
      onBlur={() => {
        if (ref.current) setRing(ref.current, null, 'focus');
        onHover?.(null);
      }}
      onPointerOver={(e) => {
        if (e.pointerType !== 'mouse') return;
        const g = muscleButton(e.target);
        if (ref.current) setRing(ref.current, g, 'hover');
        onHover?.(g ? g.getAttribute('data-muscle') : null);
      }}
      onPointerLeave={() => {
        if (ref.current) setRing(ref.current, null, 'hover');
        onHover?.(null);
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
