/**
 * Places detail-view labels for their anchor dots without overlapping each other.
 * Each label has a side (left or right of its anchor). When there is free space beside the figure
 * (a "gutter"), the label goes there, like in an anatomy atlas, so it does not cover the drawing;
 * otherwise it sits right next to its anchor. Overlapping labels are then pushed apart vertically.
 * A leader line joins each label to its dot. All values are pixels in the panel's own coordinate system.
 */
export type Side = 'left' | 'right';

export interface LabelInput {
  key: string;
  /** Anchor point. */
  ax: number;
  ay: number;
  /** Measured label size. */
  w: number;
  h: number;
  side: Side;
  /** Left edge of the label when it goes into a gutter beside the figure. */
  gutterX?: number;
}

export interface LabelPlacement extends LabelInput {
  x: number;
  y: number;
}

/** Space between an anchor (or the figure's edge) and its label. */
export const LABEL_GAP = 14;
const V_SPACE = 4;

export function layoutLabels(items: LabelInput[], width: number): { placed: LabelPlacement[]; bottom: number } {
  const placed: LabelPlacement[] = items.map((it) => {
    if (it.gutterX !== undefined) return { ...it, x: it.gutterX, y: it.ay - it.h / 2 };
    const leftX = it.ax - LABEL_GAP - it.w;
    const rightX = it.ax + LABEL_GAP;
    let side = it.side;
    if (side === 'left' && leftX < 0 && rightX + it.w <= width) side = 'right';
    else if (side === 'right' && rightX + it.w > width && leftX >= 0) side = 'left';
    const x = Math.min(Math.max(side === 'left' ? leftX : rightX, 0), Math.max(0, width - it.w));
    return { ...it, side, x, y: it.ay - it.h / 2 };
  });

  for (let iter = 0; iter < 160; iter++) {
    let moved = false;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) <= 0) continue;
        const [top, bottom] = a.y + a.h / 2 < b.y + b.h / 2 || (a.y + a.h / 2 === b.y + b.h / 2 && i < j) ? [a, b] : [b, a];
        const overlap = top.y + top.h + V_SPACE - bottom.y;
        if (overlap <= 0.5) continue;
        top.y -= overlap / 2;
        bottom.y += overlap / 2;
        moved = true;
      }
    }
    for (const p of placed) if (p.y < 0) p.y = 0;
    if (!moved) break;
  }
  return { placed, bottom: placed.reduce((m, p) => Math.max(m, p.y + p.h), 0) };
}

/** End point of the leader line on the label's near edge. */
export function leaderEnd(p: LabelPlacement): [number, number] {
  const x = p.side === 'left' ? p.x + p.w : p.x;
  const y = Math.min(Math.max(p.ay, p.y + 8), p.y + p.h - 8);
  return [x, y];
}
