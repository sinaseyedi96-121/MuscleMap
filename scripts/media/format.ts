/** Compact JSON formatting for pose files (shared by the 3D builder and the 2D → 3D converter). */
import type { PoseJoint } from '../../src/schema/constants';
import type { Pose } from '../../src/schema/pose';

const ROWS: PoseJoint[][] = [
  ['head', 'neck', 'thorax', 'lumbar', 'pelvis'],
  ['shoulderR', 'elbowR', 'wristR', 'handR'],
  ['hipR', 'kneeR', 'ankleR', 'toeR'],
  ['shoulderL', 'elbowL', 'wristL', 'handL'],
  ['hipL', 'kneeL', 'ankleL', 'toeL'],
];

/** Rounds to 0.1 and removes -0. */
export const round1 = (n: number): number => {
  const r = Math.round(n * 10) / 10;
  return Object.is(r, -0) ? 0 : r;
};

/** Rounds every number in a JSON-like value to 0.1. */
export function roundDeep<T>(v: T): T {
  if (typeof v === 'number') return round1(v) as T;
  if (Array.isArray(v)) return v.map(roundDeep) as T;
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) out[k] = roundDeep(x);
    return out as T;
  }
  return v;
}

/** Compact one-line JSON with spaces: { "type": "pad", "from": [0, 1, 2] }. */
export function inline(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(inline).join(', ')}]`;
  if (v && typeof v === 'object') {
    const parts = Object.entries(v as Record<string, unknown>)
      .filter(([, val]) => val !== undefined)
      .map(([k, val]) => `${JSON.stringify(k)}: ${inline(val)}`);
    return `{ ${parts.join(', ')} }`;
  }
  return JSON.stringify(v);
}

/** Formats a 3D pose: one row per body part, one line per prop and mark. Numbers are rounded to 0.1. */
export function formatPose(input: Pose): string {
  const p = roundDeep(input);
  const lines: string[] = ['{', `  "view": ${JSON.stringify(p.view)},`];
  if (p.camera) lines.push(`  "camera": ${inline(p.camera)},`);
  if (p.floor !== undefined) lines.push(`  "floor": ${JSON.stringify(p.floor)},`);
  if (p.note) lines.push(`  "note": ${JSON.stringify(p.note)},`);
  const rows = ROWS.map((row) =>
    row
      .filter((k) => p.joints[k])
      .map((k) => `${JSON.stringify(k)}: ${inline(p.joints[k])}`)
      .join(', '),
  ).filter(Boolean);
  const tail: string[] = [];
  if (p.palms) tail.push(`  "palms": ${inline(p.palms)}`);
  if (p.props?.length) tail.push(`  "props": [\n${p.props.map((x) => `    ${inline(x)}`).join(',\n')}\n  ]`);
  if (p.marks?.length) tail.push(`  "marks": [\n${p.marks.map((x) => `    ${inline(x)}`).join(',\n')}\n  ]`);
  lines.push(`  "joints": {\n${rows.map((r) => `    ${r}`).join(',\n')}\n  }${tail.length ? ',' : ''}`);
  if (tail.length) lines.push(tail.join(',\n'));
  lines.push('}');
  return lines.join('\n') + '\n';
}
