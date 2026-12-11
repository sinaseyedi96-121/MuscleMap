/** Types shared by the body models (front.ts, back.ts) and the SVG writers (build.ts). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { crSegs, sample, slicePl, type Pt, type Seg, type Sketch } from './lib';

export type MuscleLayer = 'superficial' | 'deep';

export interface Piece {
  segs: Seg[];
  /** Sub-part label (erector spinae columns: iliocostalis, longissimus, spinalis). */
  part?: string;
}

export interface ShapeDef {
  /** Muscle id from data/muscles.json, or a name for a context shape. */
  key: string;
  /**
   * muscle: a listed muscle (layer and view come from muscles.json);
   * context: an unlisted muscle shown for orientation (silhouette layer);
   * bone: bone, tendon or other non-muscle structure (silhouette layer).
   */
  kind: 'muscle' | 'context' | 'bone';
  /** Closed shapes for the viewer's left half; mirrored unless mirror === false. */
  pieces: Piece[];
  /** Alternative split into parts (used by detail views that label sub-parts). */
  parts?: Piece[];
  mirror?: boolean;
  /** Fiber / tendon line generators (open polylines, left half); k = density factor. */
  fibers?: Array<(k: number) => Pt[][]>;
}

export interface EllipseDef {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  layer: 'silhouette' | 'details';
  mirror?: boolean;
}

export interface Model {
  view: 'front' | 'back';
  width: number;
  height: number;
  /** Left half of the body outline, from the top centre (x = width / 2) to the bottom centre. */
  outline: Seg[];
  /** Silhouette shapes drawn after the body outline and before other shapes (e.g. the head). */
  under?: ShapeDef[];
  shapes: ShapeDef[];
  ellipses?: EllipseDef[];
  /** Extra lines for the details layer (left half, mirrored). */
  lines?: Pt[][];
  /** Lines along the midline (not mirrored). */
  midLines?: Pt[][];
  sketch: Sketch;
}

export interface MuscleInfo {
  id: string;
  commonName: string;
  layer: MuscleLayer;
  view: 'front' | 'back' | 'both';
}

export function loadMuscles(root: string): Map<string, MuscleInfo> {
  const list = JSON.parse(readFileSync(join(root, 'data', 'muscles.json'), 'utf8')) as MuscleInfo[];
  return new Map(list.map((m) => [m.id, m]));
}

/** Helper to build shapes and fibers from a sketch with little boilerplate. */
export class Builder {
  readonly shapes: ShapeDef[] = [];
  constructor(readonly s: Sketch) {}

  /** A listed muscle. `loops` are junction loops (see Sketch.path). */
  muscle(key: string, loops: string[][], opts: Partial<ShapeDef> = {}): ShapeDef {
    const d: ShapeDef = { key, kind: 'muscle', pieces: loops.map((l) => ({ segs: this.s.path(l) })), ...opts };
    this.shapes.push(d);
    return d;
  }
  context(key: string, loops: string[][], opts: Partial<ShapeDef> = {}): ShapeDef {
    const d: ShapeDef = { key, kind: 'context', pieces: loops.map((l) => ({ segs: this.s.path(l) })), ...opts };
    this.shapes.push(d);
    return d;
  }
  bone(key: string, loops: string[][], opts: Partial<ShapeDef> = {}): ShapeDef {
    const d: ShapeDef = { key, kind: 'bone', pieces: loops.map((l) => ({ segs: this.s.path(l) })), ...opts };
    this.shapes.push(d);
    return d;
  }
  /** Shape from raw points (smooth closed curve). */
  raw(pts: Pt[]): Seg[] {
    return crSegs([...pts, pts[0]]);
  }
  /** Polyline along junctions (open path), sampled. */
  rail(tokens: string[]): Pt[] {
    return sample(this.s.path(tokens, false), 1);
  }
  /** Part of a rail between fractions. */
  railPart(tokens: string[], t0: number, t1: number): Pt[] {
    return slicePl(this.rail(tokens), t0, t1, 40);
  }
}
