/** Colours of the mannequin style. Tuned for the app's dark background but readable on white too. */
export const POSE_COLORS = {
  near: '#E6EAF0',
  far: '#9CA4B1',
  torso: '#D3D9E1',
  outline: '#0B0D11',
  metal: '#A3ACB9',
  metalDark: '#5F6976',
  plate: '#363E4A',
  pad: '#2A313B',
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
