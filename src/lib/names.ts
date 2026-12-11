/**
 * The one place that formats muscle names: "Common name (Anatomical name)".
 * When both are the same (e.g. "Brachialis"), the name is shown once.
 */
import type { Muscle } from '../schema/muscle';
import { en } from '../i18n/en';

export interface MuscleName {
  common: string;
  /** Undefined when it equals the common name. */
  anatomical?: string;
  /** parentGroup, for callers that want extra context when the name appears only once. */
  tag?: string;
  /** "Common (Anatomical)" or just the name. */
  full: string;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function muscleName(m: Muscle): MuscleName {
  if (same(m.commonName, m.anatomicalName)) return { common: m.commonName, tag: m.parentGroup, full: m.commonName };
  return { common: m.commonName, anatomical: m.anatomicalName, full: `${m.commonName} (${m.anatomicalName})` };
}

export const fullName = (m: Muscle) => muscleName(m).full;

/** Full name plus "(deep)" for deep muscles, for legends and lists. */
export const fullNameWithLayer = (m: Muscle) => (m.layer === 'deep' ? `${fullName(m)} ${en.common.deepTag}` : fullName(m));
