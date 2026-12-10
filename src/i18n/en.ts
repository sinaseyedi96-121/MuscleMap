/**
 * Every user-facing string lives here, so another language can be added later by copying this file.
 * Content text (exercise steps, muscle functions...) lives in data/ instead.
 *
 * Starter version written in Phase 0. The UI adds keys as it needs them; keep the enum label maps
 * complete (they are checked by the TypeScript types below).
 */
import type {
  DetailRegion,
  Equipment,
  EvidenceLevel,
  ExerciseRegion,
  JointAtRisk,
  Layer,
  MuscleRegion,
  Role,
} from '../schema/constants';

export const en = {
  appName: 'MuscleMap',
  tagline: 'See which muscles each exercise works, and how to train them safely.',
  footer: {
    disclaimer: 'For education only, not medical advice.',
  },
  mode: {
    label: 'Detail level',
    beginner: 'Beginner',
    advanced: 'Advanced',
  },
  roles: {
    primary: 'Primary',
    secondary: 'Secondary',
    stabilizer: 'Stabilizer',
  } satisfies Record<Role, string>,
  equipment: {
    barbell: 'Barbell',
    dumbbell: 'Dumbbell',
    cable: 'Cable',
    machine: 'Machine',
    bodyweight: 'Bodyweight',
  } satisfies Record<Equipment, string>,
  exerciseRegions: {
    chest: 'Chest',
    back: 'Back',
    shoulders: 'Shoulders',
    arms: 'Arms',
    legs: 'Legs',
    core: 'Core',
  } satisfies Record<ExerciseRegion, string>,
  muscleRegions: {
    shoulder: 'Shoulder',
    chest: 'Chest',
    'upper-arm': 'Upper arm',
    forearm: 'Forearm',
    back: 'Back',
    core: 'Core',
    hip: 'Hip',
    thigh: 'Thigh',
    'lower-leg': 'Lower leg',
  } satisfies Record<MuscleRegion, string>,
  detailRegions: {
    shoulder: 'Shoulder',
    chest: 'Chest',
    'upper-arm': 'Upper arm',
    forearm: 'Forearm',
    'upper-back': 'Upper back',
    'lower-back': 'Lower back',
    core: 'Core',
    hip: 'Hip and glutes',
    'thigh-front': 'Front of the thigh',
    'thigh-back': 'Back of the thigh',
    'lower-leg': 'Lower leg',
  } satisfies Record<DetailRegion, string>,
  /** Named parts inside one muscle group (data-part in the detail SVGs). */
  muscleParts: {
    iliocostalis: 'Iliocostalis',
    longissimus: 'Longissimus',
    spinalis: 'Spinalis',
  } as Record<string, string>,
  /** Captions for side-by-side panels in a detail SVG (data-panel). */
  panels: {
    front: 'Front',
    back: 'Back',
    side: 'Side',
  } as Record<string, string>,
  layers: {
    superficial: 'Surface',
    deep: 'Deep',
  } satisfies Record<Layer, string>,
  evidence: {
    strong: 'Strong evidence',
    moderate: 'Moderate evidence',
    limited: 'Limited evidence',
    anecdotal: 'Anecdotal',
  } satisfies Record<EvidenceLevel, string>,
  evidenceHelp: {
    strong: 'Consistent findings from several good studies, or basic anatomy that is not in doubt.',
    moderate: 'Supported by some studies, but with small samples or short-term measures.',
    limited: 'Little or mixed research; treat it as a reasonable idea, not a fact.',
    anecdotal: 'Based on coaching experience only; no real research support.',
  } satisfies Record<EvidenceLevel, string>,
  joints: {
    back: 'Back',
    shoulder: 'Shoulder',
    knee: 'Knee',
    elbow: 'Elbow',
    wrist: 'Wrist',
    neck: 'Neck',
  } satisfies Record<JointAtRisk, string>,
  difficulty: {
    1: 'Beginner-friendly',
    2: 'Intermediate',
    3: 'Technical',
  } as Record<1 | 2 | 3, string>,
};

export type Strings = typeof en;
