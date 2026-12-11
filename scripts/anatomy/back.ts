/**
 * Back body map (body-back.svg). Same outline as the front (copied curve for curve from the
 * front sketch). Viewer's left half = the figure's left side (x < 200); mirrored about x = 200.
 *
 * Checked against Gray's Anatomy (1918) plates 409 (superficial back), 412 (scapula, triceps),
 * 389 (deep back), 434 (gluteal region, back of thigh), 437-439 (back of leg).
 */
import { closedSegs, fibersAlong, hatch, rays, sample, Sketch, type Pt } from './lib';
import { Builder, type Model } from './model';

export function backModel(front: Model): Model {
  const s = new Sketch('back');
  const b = new Builder(s);
  s.adopt(front.sketch, ['head', 'neck', 'deltOut', 'armLat', 'hand', 'armMed', 'trunkLat', 'legLat', 'foot', 'legMed', 'thighMed', 'wristLine']);

  // junctions on the shared outline (the curve is not changed)
  s.split('neck', 'trapNeckB', [170.2, 132]);
  s.split('armMed', 'tlhLowOut', [110.6, 326]);
  s.split('armLat', 'brEndB', [49.6, 410]);
  s.split('wristLine', 'ulnWrist', [55.6, 471.6]);
  s.split('trunkLat', 'gmaxOut', [116.2, 455]);
  s.split('trunkLat', 'itTop', [115, 472]);
  s.split('thighMed', 'gmaxLowMed', [198, 499.2]);
  s.split('legLat', 'bfEnd', [135.3, 655]);
  s.split('legLat', 'glOut', [130.1, 722]);
  s.split('legLat', 'solLatOut', [139, 812]);

  s.defs({
    // neck and trapezius
    inion: [200, 108.4],
    trapTopMed: [198.4, 108.6],
    trapOccLat: [180, 110.8],
    c7: [198.4, 158],
    t4: [198.4, 214],
    t12: [198.4, 314],
    spineRoot: [167.6, 209.6],
    deltSpineMed: [144, 198.4],
    latTrap: [180.2, 268],
    latEsTop: [190.6, 298.6],
    // scapular muscles
    tmDeltTop: [122.6, 231],
    tmDeltBot: [112.4, 240.2],
    tlhDelt: [92.6, 255],
    tminMed: [146, 256],
    tlhTop: [124.5, 246],
    angInf: [158, 274],
    // arm and forearm
    tendonTop: [86.4, 300],
    tlhLowIn: [94.2, 324],
    tricLatLow: [78.2, 326],
    olecLat: [80.8, 350],
    olecMed: [91.2, 350],
    olecBot: [86, 355.6],
    brTopB: [71.6, 319],
    ancTop: [69.8, 342],
    ancBot: [85.4, 368],
    aplTop: [62, 414],
    // trunk and pelvis
    latCrestLat: [138.6, 383.4],
    latCrest: [155, 389],
    esLatTop: [176, 336],
    gmaxCrest: [164, 396.4],
    psis: [177.6, 414],
    esBotMed: [197.6, 434],
    coccyx: [198.4, 472],
    // thigh
    graTopB: [190.6, 502.8],
    amTopLat: [176.2, 509.4],
    hamSplitTop: [165, 512.8],
    bfTopLat: [150, 517],
    gmaxLowLat: [124.6, 519.6],
    smTop: [178.6, 552],
    amBot: [185.4, 582],
    vlBot: [136.8, 612],
    popTop: [162.4, 588],
    popLat: [149.4, 624],
    popMed: [175, 624],
    // leg
    popBot: [159.6, 662],
    glBot: [155.6, 744],
    achTop: [163.6, 776],
    solLatEnd: [158.6, 826],
    solMedEnd: [167, 826],
    heelL: [157.6, 878],
    heelM: [169, 878],
  });

  // ---------------------------------------------------------------- neck, trapezius, scapula
  s.chain('occ', ['earLow', [168, 109.6], 'trapOccLat', [190, 109.4], 'trapTopMed', 'inion']);
  s.chain('trapLatB', ['trapOccLat', [176.6, 117], [173.2, 124.6], 'trapNeckB']);
  s.chain('midline', ['trapTopMed', 'c7', 't4', 't12']);
  s.chain('trapUM', ['c7', [182, 160.8], [164, 164.6], [146, 169.2], [128, 173.4], [113, 176.2], 'acromion']);
  s.chain('scapSpine', ['spineRoot', [156, 204.6], 'deltSpineMed', [130, 191.2], [116, 184.4], [107, 179.8], 'acromion']);
  s.chain('trapML', ['t4', [184, 212.6], 'spineRoot']);
  s.chain('trapLowLat', ['spineRoot', [171.4, 232], [175.8, 251], 'latTrap', [184.6, 283], 'latEsTop', 't12']);
  s.chain('deltSplitB', ['acromion', [99.4, 190], [95, 205], [90, 221], [85, 237], [80.6, 251], 'deltIns']);
  s.chain('deltPostB', ['deltSpineMed', [139, 209], [131.6, 220.6], 'tmDeltTop', 'tmDeltBot', [101.6, 248.4], 'tlhDelt', [84, 259.4], 'deltIns']);
  s.chain('tminUp', ['tmDeltTop', [130, 238.6], [138, 247], 'tminMed']);
  s.chain('tminLow', ['tmDeltBot', 'tlhTop', [135, 250.6], 'tminMed']);
  s.chain('infLow', ['tminMed', [152.4, 265], 'angInf']);
  s.chain('latUp', ['latTrap', [170, 272.6], 'angInf', [148, 271], [138, 265.6], [130.6, 260], 'axilla']);
  s.chain('tlhMedTop', ['tlhTop', [125.6, 251], 'axilla']);

  // ---------------------------------------------------------------- arm and forearm
  s.chain('tricSplit', ['tlhDelt', [90.6, 270], [88.4, 286], 'tendonTop']);
  s.chain('tendonMed', ['tendonTop', [91.6, 310], 'tlhLowIn', [94.2, 338], 'olecMed', 'olecBot']);
  s.chain('tendonLat', ['tendonTop', [80.8, 311], 'tricLatLow', [78.4, 339], 'olecLat', 'olecBot']);
  s.chain('tlhLow', ['tlhLowOut', [103, 327.6], 'tlhLowIn']);
  s.chain('brTopEdge', ['brOrigin', 'brTopB']);
  s.chain('tricLatBot', ['brTopB', [75, 323.4], 'tricLatLow']);
  s.chain('brMedB', ['brEndB', [55.6, 392], [61, 374], [66, 357], 'ancTop', [71.6, 330], 'brTopB']);
  s.chain('ancTopEdge', ['olecLat', [75.4, 345.6], 'ancTop']);
  s.chain('ancLat', ['ancTop', [75.2, 351.6], [80.6, 360.6], 'ancBot']);
  s.chain('ulnaLine', ['olecBot', 'ancBot', [83.6, 382], [79.4, 400], [73.4, 420], [66.6, 440], [60.6, 458], 'ulnWrist']);
  s.chain('fcuTop', ['olecBot', [92, 356.4], [99, 355], 'elbowMed']);
  s.chain('aplUp', ['aplTop', [55, 424], [48.4, 438], 'brEnd']);
  s.chain('aplLow', ['wristLat', [46, 457], [53.6, 443], [59, 428], 'aplTop']);

  // ---------------------------------------------------------------- trunk and pelvis
  s.chain('latMedB', ['latEsTop', [184.4, 316], 'esLatTop', [167, 356], [160, 372], 'latCrest']);
  s.chain('esLat', ['esLatTop', [170.6, 356], [167, 376], 'gmaxCrest']);
  s.chain('latLatB', ['latLow', [136.2, 354], [137.8, 370], 'latCrestLat']);
  s.chain('crest', ['crestLat', [132.6, 386], 'latCrestLat', [146.6, 384.6], 'latCrest', 'gmaxCrest', [171.4, 405], 'psis']);
  s.chain('esMid', ['t12', [197.6, 340], [197.4, 380], [197.4, 410], 'esBotMed']);
  s.chain('esBot', ['psis', [184.6, 424], [191.6, 430.6], 'esBotMed']);
  s.chain('sacMid', ['esBotMed', [198.4, 455], 'coccyx']);
  s.chain('gmaxMed', ['psis', [183.4, 427], [189, 441], [194.4, 456], 'coccyx']);
  s.chain('cleft', ['coccyx', [199.4, 484], 'crotch']);
  s.chain('gmaxUp', ['gmaxCrest', [156, 413], [145, 425], [133, 437], [123, 447.6], 'gmaxOut']);
  s.chain('gmaxLatB', ['itTop', [118, 490], [121.4, 506], 'gmaxLowLat']);

  // ---------------------------------------------------------------- thigh
  s.chain('gmaxLow', ['gmaxLowMed', 'graTopB', [185, 505.4], 'amTopLat', [170.6, 511.2], 'hamSplitTop', [157.6, 515], 'bfTopLat', [137.6, 519], 'gmaxLowLat']);
  s.chain('graLatB', ['graTopB', [187.4, 530], [185.6, 560], 'amBot', [187.4, 596], 'sartContour']);
  s.chain('stMedB', ['popMed', [178.4, 600], [179, 576], 'smTop', [177.4, 530], 'amTopLat']);
  s.chain('amLatB', ['smTop', [181.4, 566], 'amBot']);
  s.chain('stLatB', ['hamSplitTop', [164.2, 535], [163.4, 560], 'popTop']);
  s.chain('fossaUM', ['popTop', [168.4, 606], 'popMed']);
  s.chain('fossaUL', ['popTop', [155.4, 606], 'popLat']);
  s.chain('bfBot', ['popLat', [141.6, 640], 'bfEnd']);
  s.chain('bfLatB', ['bfTopLat', [145.6, 540], [141.8, 565], [139, 590], 'vlBot', [135.6, 628], 'kneeLat']);
  s.chain('itMed', ['gmaxLowLat', [126.6, 545], [129.4, 572], [132.6, 596], 'vlBot']);
  s.chain('smBot', ['popMed', [182.2, 632], 'kneeMed']);

  // ---------------------------------------------------------------- leg
  s.chain('fossaLL', ['popLat', [154.4, 645], 'popBot']);
  s.chain('fossaLM', ['popMed', [169.4, 645], 'popBot']);
  s.chain('calfGroove', ['popBot', [157.6, 690], [156.4, 718], 'glBot']);
  s.chain('glLowB', ['glOut', [136, 734], [145, 741], 'glBot']);
  s.chain('gmLatLow', ['glBot', [159, 762], 'achTop']);
  s.chain('gmLowB', ['gmBotC', [182, 750], [173.6, 764], 'achTop']);
  s.chain('achLatB', ['achTop', [159.8, 796], 'solLatEnd', [158.4, 850], 'heelL']);
  s.chain('achMedB', ['achTop', [166.6, 796], 'solMedEnd', [167, 850], 'heelM']);
  s.chain('heelLine', ['heelL', [163.2, 881], 'heelM']);
  s.chain('solLatLow', ['solLatEnd', [150, 822], 'solLatOut']);
  s.chain('solMedLow', ['solMedEnd', [172, 822], 'solMedBot']);

  // Erector spinae columns (detail-lower-back): spinalis (medial), longissimus, iliocostalis (lateral).
  s.split('trapLowLat', 'esSpTop', [194.4, 306]);
  s.split('esMid', 'esSpBot', [197.4, 372]);
  s.split('latMedB', 'esLiTop', [182, 322]);
  s.chain('spinLong', ['esSpTop', [193.2, 328], [194.2, 352], 'esSpBot']);
  s.chain('longIlio', ['esLiTop', [180.4, 340], [179, 362], [178.4, 388], 'psis']);

  // ---------------------------------------------------------------- shapes (surface)
  const under = [{ key: 'head', kind: 'bone' as const, pieces: [{ segs: s.path(['top', 'earLow@head', 'inion@occ'], false) }], mirror: true }];

  b.context('splenius', [['earLow', 'trapOccLat@occ', 'trapNeckB@trapLatB', 'earLow@neck']]);
  b.muscle('trapezius-upper', [['trapTopMed', 'trapOccLat@occ', 'trapNeckB@trapLatB', 'acromion@neck', 'c7@trapUM', 'trapTopMed@midline']]);
  b.muscle('trapezius-middle', [['c7', 'acromion@trapUM', 'spineRoot@scapSpine', 't4@trapML', 'c7@midline']]);
  b.muscle('trapezius-lower', [['t4', 'spineRoot@trapML', 't12@trapLowLat', 't4@midline']]);
  b.muscle('deltoid-lateral', [['acromion', 'deltIns@deltOut', 'acromion@deltSplitB']]);
  b.muscle('deltoid-posterior', [['acromion', 'deltSpineMed@scapSpine', 'deltIns@deltPostB', 'acromion@deltSplitB']]);
  b.muscle('infraspinatus', [['spineRoot', 'deltSpineMed@scapSpine', 'tmDeltTop@deltPostB', 'tminMed@tminUp', 'angInf@infLow', 'latTrap@latUp', 'spineRoot@trapLowLat']]);
  b.muscle('teres-minor', [['tmDeltTop', 'tminMed@tminUp', 'tmDeltBot@tminLow', 'tmDeltTop@deltPostB']]);
  b.muscle('teres-major', [['tminMed', 'tlhTop@tminLow', 'axilla@tlhMedTop', 'angInf@latUp', 'tminMed@infLow']]);
  b.muscle('triceps-long-head', [['tmDeltBot', 'tlhTop@tminLow', 'axilla@tlhMedTop', 'tlhLowOut@armMed', 'tlhLowIn@tlhLow', 'tendonTop@tendonMed', 'tlhDelt@tricSplit', 'tmDeltBot@deltPostB']]);
  b.muscle('triceps-lateral-head', [['deltIns', 'brOrigin@armLat', 'brTopB@brTopEdge', 'tricLatLow@tricLatBot', 'tendonTop@tendonLat', 'tlhDelt@tricSplit', 'deltIns@deltPostB']]);
  b.bone('triceps-tendon', [['tendonTop', 'olecBot@tendonMed', 'tendonTop@tendonLat']]);
  b.muscle('brachioradialis', [['brOrigin', 'brEndB@armLat', 'brTopB@brMedB', 'brOrigin@brTopEdge']]);
  b.context('anconeus', [['ancTop', 'ancBot@ancLat', 'olecBot@ulnaLine', 'olecLat@tendonLat', 'ancTop@ancTopEdge']]);
  b.muscle('wrist-extensors', [['ancTop', 'ancBot@ancLat', 'ulnWrist@ulnaLine', 'wristLat@wristLine', 'aplTop@aplLow', 'brEnd@aplUp', 'brEndB@armLat', 'ancTop@brMedB']]);
  b.context('abductor-pollicis-longus', [['aplTop', 'brEnd@aplUp', 'wristLat@armLat', 'aplTop@aplLow']]);
  b.muscle('wrist-flexors', [['olecBot', 'ulnWrist@ulnaLine', 'wristMed@wristLine', 'elbowMed@armMed', 'olecBot@fcuTop']]);

  b.muscle('latissimus-dorsi', [['axilla', 'latLow@trunkLat', 'latCrestLat@latLatB', 'latCrest@crest', 'latEsTop@latMedB', 'latTrap@trapLowLat', 'angInf@latUp', 'axilla@latUp']]);
  b.muscle('external-oblique', [['latLow', 'crestLat@trunkLat', 'latCrestLat@crest', 'latLow@latLatB']]);
  b.muscle('erector-spinae', [['esLatTop', 'latEsTop@latMedB', 't12@trapLowLat', 'esBotMed@esMid', 'psis@esBot', 'gmaxCrest@crest', 'esLatTop@esLat']], {
    parts: [
      { part: 'iliocostalis', segs: s.path(['esLiTop', 'esLatTop@latMedB', 'gmaxCrest@esLat', 'psis@crest', 'esLiTop@longIlio']) },
      { part: 'longissimus', segs: s.path(['esSpTop', 'latEsTop@trapLowLat', 'esLiTop@latMedB', 'psis@longIlio', 'esBotMed@esBot', 'esSpBot@esMid', 'esSpTop@spinLong']) },
      { part: 'spinalis', segs: s.path(['esSpTop', 't12@trapLowLat', 'esSpBot@esMid', 'esSpTop@spinLong']) },
    ],
  });
  b.bone('thoracolumbar-fascia', [['esLatTop', 'latCrest@latMedB', 'gmaxCrest@crest', 'esLatTop@esLat']]);
  b.bone('sacrum', [['psis', 'coccyx@gmaxMed', 'esBotMed@sacMid', 'psis@esBot']]);
  b.muscle('gluteus-medius', [['crestLat', 'gmaxCrest@crest', 'gmaxOut@gmaxUp', 'crestLat@trunkLat']]);
  b.muscle('gluteus-maximus', [['gmaxCrest', 'psis@crest', 'coccyx@gmaxMed', 'crotch@cleft', 'gmaxLowMed@thighMed', 'gmaxLowLat@gmaxLow', 'itTop@gmaxLatB', 'gmaxOut@trunkLat', 'gmaxCrest@gmaxUp']]);

  b.muscle('gracilis', [['gmaxLowMed', 'graTopB@gmaxLow', 'sartContour@graLatB', 'gmaxLowMed@thighMed']]);
  b.muscle('adductor-magnus', [['graTopB', 'amTopLat@gmaxLow', 'smTop@stMedB', 'amBot@amLatB', 'graTopB@graLatB']]);
  b.muscle('semimembranosus', [['smTop', 'popMed@stMedB', 'kneeMed@smBot', 'sartContour@thighMed', 'amBot@graLatB', 'smTop@amLatB']]);
  b.muscle('semitendinosus', [['amTopLat', 'hamSplitTop@gmaxLow', 'popTop@stLatB', 'popMed@fossaUM', 'amTopLat@stMedB']]);
  b.muscle('biceps-femoris-long-head', [['bfTopLat', 'hamSplitTop@gmaxLow', 'popTop@stLatB', 'popLat@fossaUL', 'bfEnd@bfBot', 'kneeLat@legLat', 'bfTopLat@bfLatB']]);
  b.muscle('vastus-lateralis', [['gmaxLowLat', 'bfTopLat@gmaxLow', 'vlBot@bfLatB', 'gmaxLowLat@itMed']]);
  b.bone('iliotibial-band', [['itTop', 'kneeLat@trunkLat', 'vlBot@bfLatB', 'gmaxLowLat@itMed', 'itTop@gmaxLatB']]);

  b.muscle('gastrocnemius-lateral', [['bfEnd', 'popLat@bfBot', 'popBot@fossaLL', 'glBot@calfGroove', 'glOut@glLowB', 'bfEnd@legLat']]);
  b.muscle('gastrocnemius-medial', [['kneeMed', 'popMed@smBot', 'popBot@fossaLM', 'glBot@calfGroove', 'achTop@gmLatLow', 'gmBotC@gmLowB', 'kneeMed@legMed']]);
  b.muscle('soleus', [
    ['glOut', 'glBot@glLowB', 'achTop@gmLatLow', 'solLatEnd@achLatB', 'solLatOut@solLatLow', 'glOut@legLat'],
    ['gmBotC', 'achTop@gmLowB', 'solMedEnd@achMedB', 'solMedBot@solMedLow', 'gmBotC@legMed'],
  ]);
  b.bone('calcaneal-tendon', [['achTop', 'heelL@achLatB', 'heelM@heelLine', 'achTop@achMedB']]);

  // ---------------------------------------------------------------- deep muscles (true positions, deepest first)
  const deep = (key: string, pts: Array<[number, number] | [number, number, number]>) =>
    b.shapes.push({ key, kind: 'muscle', pieces: [{ segs: closedSegs(pts) }] });
  // Beside the spinous processes from the sacrum to the neck, thickest in the lumbar region.
  deep('multifidus', [[197.6, 122, 1], [197.6, 300], [197.6, 466, 1], [190, 456], [185.6, 432], [184.4, 400], [186, 360], [189, 320], [191, 260], [190.6, 200], [189.4, 160], [190.6, 128]]);
  // Iliac crest to the 12th rib and the lumbar transverse processes.
  deep('quadratus-lumborum', [[185, 326, 1], [185.6, 345], [185.4, 365], [183.6, 384], [178, 398, 1], [168, 394.6], [158, 390.6], [149.6, 388.6, 1], [151.6, 372], [154.6, 354], [158, 338], [163, 328, 1], [174, 326.4]]);
  // Spinous processes C7-T5 to the medial border of the scapula.
  deep('rhomboids', [[197.4, 160, 1], [197.4, 196], [197.4, 232, 1], [186, 248], [173, 262], [158.4, 276, 1], [162.6, 266], [166.4, 250], [168.4, 230], [168.2, 210], [167, 204, 1], [176, 189], [187, 174]]);
  // Supraspinous fossa, tendon under the acromion to the greater tubercle.
  deep('supraspinatus', [[167, 195, 1], [158, 191.6], [146, 188], [134, 184.8], [122, 182], [110, 179.6], [101, 181], [95.6, 188, 1], [104, 189.6], [114, 189.4], [126, 192.4], [138, 197.4], [150, 202.6], [161, 207], [167.6, 209.6, 1]]);
  // Back of the humerus below the radial groove to the olecranon, under the other two heads.
  deep('triceps-medial-head', [[84, 268, 1], [91.6, 276], [97.6, 292], [101.6, 312], [102.4, 330], [97.6, 346], [90.6, 354, 1], [84, 350], [76, 344], [71.4, 330], [71, 312], [73.6, 294], [78, 280]]);
  // Outer ilium under the gluteus medius to the front of the greater trochanter.
  deep('gluteus-minimus', [[126, 402], [136, 398.6], [148, 400], [158, 405], [163, 412, 1], [154, 420], [143, 429], [132, 438], [122.6, 446, 1], [120.4, 432], [121.6, 416]]);
  // Lower linea aspera to the head of the fibula, under the long head.
  deep('biceps-femoris-short-head', [[152, 540, 1], [154.6, 560], [154.4, 585], [151, 608], [146, 628], [141.6, 646, 1], [138.4, 632], [137.6, 610], [139.6, 588], [143, 566], [147.6, 550]]);

  // ---------------------------------------------------------------- fibers
  const poly = (key: string, i = 0) => sample(b.shapes.find((d) => d.key === key)!.pieces[i].segs, 1.5);
  const fib = (key: string, gen: (k: number) => Pt[][]) => {
    const d = b.shapes.find((x) => x.key === key)!;
    d.fibers = [...(d.fibers ?? []), gen];
  };
  // Fiber generators take a density factor k (1 in the body maps, higher in the detail views).
  const H = (pl: Pt[], angle: number, spacing: number, trim?: number, minLen?: number) => (k: number) => hatch(pl, angle, spacing / k, trim, minLen);
  const R = (pl: Pt[], focus: Pt, count: number, trimNear?: number, trimFar?: number) => (k: number) => rays(pl, focus, Math.max(1, Math.round(count * k)), trimNear, trimFar);
  const A = (r0: Pt[], r1: Pt[], count: number, t0?: number, t1?: number) => (k: number) => fibersAlong(r0, r1, Math.max(1, Math.round(count * k)), t0, t1);
  fib('trapezius-upper', H(poly('trapezius-upper'), 150, 6, 0.1));
  fib('trapezius-middle', H(poly('trapezius-middle'), 172, 6, 0.08));
  fib('trapezius-lower', H(poly('trapezius-lower'), 71, 6, 0.1));
  fib('deltoid-posterior', R(poly('deltoid-posterior'), s.get('deltIns'), 4, 0.25, 0.1));
  fib('deltoid-lateral', R(poly('deltoid-lateral'), s.get('deltIns'), 2, 0.25, 0.1));
  fib('infraspinatus', R(poly('infraspinatus'), [100, 200], 5, 0.3, 0.1));
  fib('teres-minor', A(b.rail(['tmDeltTop', 'tminMed@tminUp']), b.rail(['tmDeltBot', 'tminMed@tminLow']), 1, 0.08, 0.8));
  fib('teres-major', H(poly('teres-major'), 33, 4, 0.1));
  fib('latissimus-dorsi', R(poly('latissimus-dorsi'), s.get('axilla'), 9, 0.22, 0.06));
  fib('triceps-long-head', A(b.rail(['tlhTop', 'axilla@tlhMedTop', 'tlhLowOut@armMed']), b.rail(['tlhDelt', 'tendonTop@tricSplit', 'tlhLowIn@tendonMed']), 2, 0.1, 0.9));
  fib('triceps-lateral-head', A(b.rail(['deltIns', 'brOrigin@armLat']), b.rail(['tlhDelt', 'tendonTop@tricSplit', 'tricLatLow@tendonLat']), 1, 0.1, 0.85));
  fib('brachioradialis', A(b.rail(['brOrigin', 'brEndB@armLat']), b.rail(['brTopB', 'brEndB@brMedB']), 1, 0.05, 0.85));
  fib('wrist-extensors', A(b.rail(['ancTop', 'brEndB@brMedB', 'brEnd@armLat']), b.rail(['ancBot', 'ulnWrist@ulnaLine']), 3, 0.06, 0.92));
  fib('erector-spinae', A(b.rail(['latEsTop', 'esLatTop@latMedB', 'gmaxCrest@esLat']), b.rail(['t12', 'esBotMed@esMid']), 2, 0.05, 0.95));
  fib('gluteus-maximus', H(poly('gluteus-maximus'), 139, 7, 0.08));
  fib('gluteus-medius', R(poly('gluteus-medius'), s.get('troch'), 4, 0.3, 0.08));
  fib('adductor-magnus', A(b.rail(['graTopB', 'amBot@graLatB']), b.rail(['amTopLat', 'smTop@stMedB', 'amBot@amLatB']), 1, 0.05, 0.85));
  fib('semitendinosus', A(b.rail(['amTopLat', 'popMed@stMedB']), b.rail(['hamSplitTop', 'popTop@stLatB', 'popMed@fossaUM']), 1, 0.05, 0.85));
  fib('biceps-femoris-long-head', A(b.rail(['bfTopLat', 'kneeLat@bfLatB']), b.rail(['hamSplitTop', 'popTop@stLatB', 'popLat@fossaUL']), 2, 0.05, 0.92));
  fib('vastus-lateralis', A(b.rail(['gmaxLowLat', 'vlBot@itMed']), b.rail(['bfTopLat', 'vlBot@bfLatB']), 1, 0.05, 0.9));
  fib('gastrocnemius-medial', A(b.rail(['popBot', 'glBot@calfGroove', 'achTop@gmLatLow']), b.rail(['popMed', 'kneeMed@smBot', 'gmBotC@legMed', 'achTop@gmLowB']), 2, 0.1, 0.9));
  fib('gastrocnemius-lateral', A(b.rail(['popLat', 'bfEnd@bfBot', 'glOut@legLat']), b.rail(['popBot', 'glBot@calfGroove']), 1, 0.12, 0.92));

  return {
    view: 'back',
    width: front.width,
    height: front.height,
    outline: front.outline,
    under,
    shapes: b.shapes,
    sketch: s,
  };
}
