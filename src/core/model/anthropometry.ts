import type { Gender } from '../types.ts';
import type { SegmentKind } from './segments.ts';

/**
 * Body-segment inertial parameters (BSIP).
 *
 * Values are derived from de Leva (1996, *J. Biomech.* 29(9):1223-1230) for the
 * male/female sets and Winter (2009, *Biomechanics and Motor Control of Human
 * Movement*, Table 4.1, Dempster-based) for the gender-neutral set. They are
 * widely used reference estimates; markerless 2D analysis cannot resolve true
 * subject-specific inertia, so all kinetic outputs are reported as estimates.
 *
 * - massFraction: segment mass as a fraction of total body mass
 * - comFromProximal: centre of mass position from the proximal joint as a
 *   fraction of segment length
 * - gyrationRatio: radius of gyration about the segment CoM (sagittal axis) as a
 *   fraction of segment length; segment moment of inertia I = m * (gyrationRatio * L)^2
 * - lengthFractionOfStature: fallback segment length as a fraction of standing
 *   height, used when a landmark is missing
 */
export interface SegmentParams {
  massFraction: number;
  comFromProximal: number;
  gyrationRatio: number;
  lengthFractionOfStature: number;
}

type Table = Record<SegmentKind, SegmentParams>;

// de Leva (1996), adjusted, male.
const MALE: Table = {
  head: { massFraction: 0.0694, comFromProximal: 0.500, gyrationRatio: 0.303, lengthFractionOfStature: 0.130 },
  trunk: { massFraction: 0.4346, comFromProximal: 0.449, gyrationRatio: 0.328, lengthFractionOfStature: 0.288 },
  upperArm: { massFraction: 0.0271, comFromProximal: 0.577, gyrationRatio: 0.285, lengthFractionOfStature: 0.186 },
  forearm: { massFraction: 0.0162, comFromProximal: 0.457, gyrationRatio: 0.276, lengthFractionOfStature: 0.146 },
  hand: { massFraction: 0.0061, comFromProximal: 0.790, gyrationRatio: 0.628, lengthFractionOfStature: 0.108 },
  thigh: { massFraction: 0.1416, comFromProximal: 0.410, gyrationRatio: 0.329, lengthFractionOfStature: 0.245 },
  shank: { massFraction: 0.0433, comFromProximal: 0.446, gyrationRatio: 0.255, lengthFractionOfStature: 0.246 },
  foot: { massFraction: 0.0137, comFromProximal: 0.442, gyrationRatio: 0.257, lengthFractionOfStature: 0.152 },
};

// de Leva (1996), adjusted, female.
const FEMALE: Table = {
  head: { massFraction: 0.0668, comFromProximal: 0.484, gyrationRatio: 0.295, lengthFractionOfStature: 0.130 },
  trunk: { massFraction: 0.4257, comFromProximal: 0.415, gyrationRatio: 0.307, lengthFractionOfStature: 0.288 },
  upperArm: { massFraction: 0.0255, comFromProximal: 0.575, gyrationRatio: 0.278, lengthFractionOfStature: 0.186 },
  forearm: { massFraction: 0.0138, comFromProximal: 0.456, gyrationRatio: 0.261, lengthFractionOfStature: 0.146 },
  hand: { massFraction: 0.0056, comFromProximal: 0.747, gyrationRatio: 0.531, lengthFractionOfStature: 0.108 },
  thigh: { massFraction: 0.1478, comFromProximal: 0.361, gyrationRatio: 0.369, lengthFractionOfStature: 0.245 },
  shank: { massFraction: 0.0481, comFromProximal: 0.442, gyrationRatio: 0.271, lengthFractionOfStature: 0.246 },
  foot: { massFraction: 0.0129, comFromProximal: 0.401, gyrationRatio: 0.299, lengthFractionOfStature: 0.152 },
};

// Winter (2009), Dempster-based, gender-neutral.
const NEUTRAL: Table = {
  head: { massFraction: 0.0810, comFromProximal: 0.500, gyrationRatio: 0.495, lengthFractionOfStature: 0.130 },
  trunk: { massFraction: 0.4970, comFromProximal: 0.500, gyrationRatio: 0.500, lengthFractionOfStature: 0.288 },
  upperArm: { massFraction: 0.0280, comFromProximal: 0.436, gyrationRatio: 0.322, lengthFractionOfStature: 0.186 },
  forearm: { massFraction: 0.0160, comFromProximal: 0.430, gyrationRatio: 0.303, lengthFractionOfStature: 0.146 },
  hand: { massFraction: 0.0060, comFromProximal: 0.506, gyrationRatio: 0.297, lengthFractionOfStature: 0.108 },
  thigh: { massFraction: 0.1000, comFromProximal: 0.433, gyrationRatio: 0.323, lengthFractionOfStature: 0.245 },
  shank: { massFraction: 0.0465, comFromProximal: 0.433, gyrationRatio: 0.302, lengthFractionOfStature: 0.246 },
  foot: { massFraction: 0.0145, comFromProximal: 0.500, gyrationRatio: 0.475, lengthFractionOfStature: 0.152 },
};

/** Return the BSIP table appropriate for the subject's gender. */
export function tableFor(gender: Gender): Table {
  if (gender === 'male') return MALE;
  if (gender === 'female') return FEMALE;
  return NEUTRAL;
}

/** Look up inertial parameters for one segment kind and gender. */
export function segmentParams(kind: SegmentKind, gender: Gender): SegmentParams {
  return tableFor(gender)[kind];
}
