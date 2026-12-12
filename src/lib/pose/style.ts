/** Colours of the mannequin style. Tuned for the app's dark background but readable on white too. */
export const POSE_COLORS = {
  near: '#E6EAF0',
  far: '#9CA4B1',
  torso: '#D3D9E1',
  /** Palm side of a hand, so the grip reads at a glance. */
  palm: '#E8B984',
  outline: '#0B0D11',
  metal: '#A3ACB9',
  metalDark: '#5F6976',
  plate: '#363E4A',
  pad: '#2A313B',
  padTop: '#3B4452',
  padEdge: '#596474',
  cable: '#C9D0DA',
  floor: '#4A525E',
  mark: '#F1F4F8',
  wrong: '#FF6B5E',
  right: '#46D39A',
} as const;

/** Limb thickness (cm) of the mannequin. */
export const LIMB_WIDTH = {
  upperArm: 11,
  forearm: 8.5,
  thigh: 16,
  shank: 11.5,
  foot: 6.5,
  neck: 9,
  hand: 7.5,
  headRadius: 11.5,
  outline: 1.4,
} as const;

/** How far behind the body's centre (cm) a limb has to be to get the full "far" colour. */
export const DEPTH_SHADE_SPAN = 14;

/** Mixes two #RRGGBB colours (t = 0 → a, 1 → b). */
export function mixColor(a: string, b: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  let out = '#';
  for (const shift of [16, 8, 0]) {
    const ca = (pa >> shift) & 255;
    const cb = (pb >> shift) & 255;
    out += Math.round(ca + (cb - ca) * k)
      .toString(16)
      .padStart(2, '0');
  }
  return out.toUpperCase();
}
