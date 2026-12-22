/**
 * Tendons for the body maps (layer "tendons", hidden until the reader turns it on). Same coordinates as front.ts and
 * back.ts: the viewer's left half, mirrored about x = 200. Each shape runs from the end of its muscle to its bone.
 * Ids and texts live in data/tendons.json. Shapes are simplified: they show where a tendon is, slightly widened so
 * that thin ones can be seen on a phone.
 *
 * Checked against Gray's Anatomy (1918) plates 411, 412, 413/414, 418 (arm), 430, 434 (thigh), 437, 438 (leg).
 */
import { closedSegs, type Seg } from './lib';

type P = [number, number] | [number, number, number];
export interface TendonDef {
  id: string;
  pieces: Seg[][];
}
const T = (id: string, ...pieces: P[][]): TendonDef => ({ id, pieces: pieces.map((p) => closedSegs(p)) });

export const TENDONS: Record<'front' | 'back', TendonDef[]> = {
  front: [
    // Supraspinatus: under the acromion to the top of the greater tubercle.
    T('rotator-cuff', [[112, 183, 1], [101, 183], [90, 188], [82, 198, 1], [87, 204, 1], [95, 197], [104, 192], [113, 190, 1]]),
    // Pectoralis major: converging on the outer lip of the groove.
    T('pectoralis', [[123, 219, 1], [111, 221], [100, 224, 1], [97, 236, 1], [106, 239], [121, 240, 1]]),
    // Long head of the biceps: over the humeral head and down the groove.
    T('biceps-shoulder', [[108, 194, 1], [103, 198], [99.5, 207], [98, 222], [97.5, 240, 1], [102.5, 240, 1], [103.4, 222], [105, 210], [110, 201, 1]]),
    // Distal biceps: into the elbow crease and down to the radius.
    T('biceps-elbow', [[84, 330, 1], [90, 332], [96, 330, 1], [92, 345], [87.4, 358], [82, 371, 1], [78.4, 368, 1], [83, 352], [85, 341]]),
    // Common flexor origin at the inner elbow.
    T('wrist-flexor-origin', [[106.6, 344, 1], [103, 350], [94, 361], [87, 373, 1], [92, 376, 1], [99, 370], [103.6, 361, 1]]),
    // Finger and wrist flexor tendons at the wrist, into the palm.
    T('finger-flexors',
      [[43, 446, 1], [48, 447, 1], [44.4, 466], [41, 487, 1], [36.6, 485, 1], [40, 465]],
      [[50.6, 447, 1], [55, 448, 1], [51.4, 468], [48.6, 491, 1], [44.4, 490, 1], [47.4, 467]],
      [[58, 449, 1], [62.4, 451, 1], [58.6, 470], [56.4, 490, 1], [52, 491, 1], [54.4, 469]]),
    // Adductor longus and its neighbors: from the pubis.
    T('adductors', [[185, 468, 1], [196, 471, 1], [196.6, 482], [194, 496, 1], [184, 498, 1], [183.4, 483]]),
    // Quadriceps tendon into the top of the kneecap.
    T('quadriceps', [[149.4, 594, 1], [156, 597], [163, 594, 1], [165, 606], [166.4, 618, 1], [158.5, 614.6], [150.6, 618, 1], [150.4, 606]]),
    // Patellar tendon: kneecap to the bump on the shin.
    T('patellar', [[151.8, 638, 1], [158.5, 642], [165.4, 638, 1], [165, 652], [164, 671, 1], [161, 673.6], [157.6, 671, 1], [154.6, 654]]),
    // Tibialis anterior: down the front of the ankle to the inner foot.
    T('tibialis-anterior', [[157.4, 789, 1], [165, 786, 1], [168, 808], [171, 832], [174, 856], [177, 877, 1], [171.4, 879, 1], [168, 858], [164.4, 834], [160.4, 810]]),
  ],
  back: [
    T('rotator-cuff', [[112, 181, 1], [101, 181], [90, 186], [81, 197, 1], [86, 204, 1], [95, 196], [104, 191], [114, 189, 1]]),
    // Flat triceps tendon to the point of the elbow.
    T('triceps', [[86.4, 296, 1], [94.6, 322], [94.6, 338], [91.6, 351], [86, 357.6, 1], [80, 351], [77.6, 338], [78.6, 322]]),
    // Common extensor origin at the outer elbow.
    T('wrist-extensor-origin', [[65, 334, 1], [71, 332, 1], [73, 344], [70.6, 360], [66, 377, 1], [60, 374, 1], [62.6, 356], [63, 344]]),
    // Gluteus medius and minimus onto the greater trochanter.
    T('gluteal', [[121, 430, 1], [134, 431, 1], [131, 443], [126, 453], [119, 462, 1], [114.6, 456, 1], [116.4, 443]]),
    // Hamstring origin: sit bone, under the gluteus maximus.
    T('hamstring-origin', [[167, 484, 1], [176, 482, 1], [177.6, 496], [174, 514], [169, 534, 1], [160, 533, 1], [162, 512], [164, 496]]),
    // Hamstrings at the knee: biceps femoris to the fibula (outer), semitendinosus group to the shin (inner).
    T('hamstring-knee',
      [[143, 604, 1], [148.6, 607, 1], [146.4, 626], [141.4, 643], [136.6, 658, 1], [132.6, 655, 1], [137, 638], [140.6, 621]],
      [[176, 590, 1], [181.4, 590, 1], [184, 612], [187, 636], [189, 660, 1], [184, 662, 1], [181.4, 638], [178, 613]]),
    // Achilles tendon.
    T('achilles', [[154, 752, 1], [163.4, 768], [174, 754, 1], [170.4, 778], [167.4, 806], [167.2, 838], [169.4, 879, 1], [163.2, 882], [157.2, 879, 1], [158.2, 838], [159.2, 806], [157.6, 778]]),
  ],
};
