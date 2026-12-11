/**
 * Front body map (body-front.svg). Viewer's left half = the figure's right side (x < 200);
 * everything is mirrored about x = 200. 178 cm figure: top of head y = 20, soles y = 900
 * (4.94 units per cm), anatomical position, arms slightly abducted, feet a little apart.
 *
 * Checked against Gray's Anatomy (1918) plates 392 (external oblique, rectus sheath),
 * 410/411 (pectoral region, front of arm), 413/414 (front of forearm), 430 (front of thigh),
 * 437 (front of leg).
 */
import { closedSegs, hatch, rays, sample, Sketch, fibersAlong, type Pt } from './lib';
import { Builder, type Model } from './model';

export function frontModel(): Model {
  const s = new Sketch('front');
  const b = new Builder(s);

  s.defs({
    // head, neck, clavicle
    top: [200, 20],
    earLow: [161, 107],
    chin: [200, 138.6],
    trapNeck: [171, 146.5],
    acromion: [102, 177.4],
    clavMed: [191, 184.6],
    scmClav: [180, 184.8],
    scmStern: [195.6, 183.4],
    clavDp: [138, 181.6],
    clavTrap: [128, 180.4],
    acJoint: [109, 177.9],
    // shoulder, chest, arm
    deltIns: [76, 263],
    jPecDelt: [113, 226],
    bicLatTop: [89, 252],
    pecSplitMed: [194, 193.6],
    sternBot: [195.2, 273],
    raTop: [165, 283],
    serrPec: [153, 279],
    axilla: [126, 256],
    bicMedLeave: [117.8, 298],
    elbowMed: [104.6, 352],
    ptLowMed: [104, 358],
    wristMed: [62.6, 473.2],
    brTopIn: [80, 309],
    bicTendonLat: [83, 333],
    bicTendonMed: [96.6, 333],
    bicTip: [88, 350],
    brOrigin: [66.6, 307.6],
    elbowLat: [62.2, 343],
    brEnd: [41, 455],
    wristLat: [38.6, 466.6],
    fossaApex: [75, 368],
    ptIns: [68.6, 391],
    // trunk
    latLow: [133.6, 338],
    serrLow: [135.6, 312],
    crestLat: [127.4, 391],
    tflContour: [120.6, 422],
    troch: [117, 445],
    tflEnd: [114.7, 480],
    vlLowContour: [133.6, 622],
    kneeLat: [136, 640],
    pubis: [198.9, 470],
    eoMedLow: [166, 371],
    pubTub: [186.6, 470],
    asis: [138, 414],
    tflCrest: [130.6, 396.6],
    sartMedTop: [143.6, 421],
    pecLatTop: [165, 452.6],
    // thigh
    rfTop: [137, 436],
    vlTop: [131.6, 458],
    vmTop: [163.4, 546],
    vmLowSart: [178.6, 625],
    sartEnd: [188.2, 654],
    alSartTop: [171.4, 512],
    alSartLow: [176.8, 542],
    graSart: [187, 591],
    sartContour: [190.5, 604],
    kneeMed: [188, 640],
    graTopMed: [197.2, 502],
    crotch: [200, 494.8],
    alTop: [190.6, 476],
    alGraLow: [184.8, 535],
    pecLow: [174.3, 506.6],
    rfBotLat: [151.6, 602],
    rfBotMed: [158.8, 602],
    // lower leg
    perTop: [134.4, 662],
    perEnd: [141.8, 846],
    ankleLat: [141.2, 862],
    ankleMed: [174, 857],
    solMedBot: [177.2, 815],
    gmBotC: [189.2, 735],
    gmTopC: [189.4, 668],
    tibTub: [161, 668],
    taTop: [161.3, 680],
    taBotMed: [165.6, 786],
    taTopLat: [148, 664],
    taTip: [160, 798],
    edlTop: [140.4, 668],
    edlBot: [152.4, 842],
    gmTopT: [179, 672],
    gmBotT: [176.6, 716],
  });

  // ---------------------------------------------------------------- head, neck, shoulders
  s.chain('head', ['top', [187, 21], [175, 26], [166, 35], [161, 48], [159, 62], [160, 76], [157, 79], [154, 86], [154, 95], [157, 103], 'earLow', [164, 112], [167, 119], [172, 126], [179, 132], [187, 136], [194, 138], 'chin']);
  s.chain('neck', ['earLow', [164.5, 113], [167.5, 121], [169.8, 130], [171.2, 138.6], 'trapNeck', [167.4, 150.8], [160.4, 155.2], [149.4, 161], [137.4, 166.6], [124.6, 171.6], [112.6, 175.2], [106.6, 176.6], 'acromion']);
  s.chain('clavicle', ['clavMed', [186, 184.9], 'scmClav', [172, 184.4], [163, 183.8], [153, 183], [143, 182.1], 'clavDp', [133, 181], 'clavTrap', [120, 179.2], [113, 178.3], 'acJoint', [105, 177.6], 'acromion']);
  s.chain('trapAnt', ['clavTrap', [138, 177.6], [148, 173.6], [157, 168], [164, 160.6], [168.4, 154], 'trapNeck']);
  s.chain('scmLat', ['trapNeck', [174.6, 153], [177.8, 164], [179.6, 174.5], 'scmClav']);
  s.chain('scmMed', ['scmStern', [194, 172], [190, 158], [184, 143], [177, 128], [169.6, 114.5], 'earLow']);
  s.chain('scmBot', ['clavMed', 'scmStern']);

  s.chain('deltOut', ['acromion', [94, 179], [86, 184], [79.6, 192], [75.6, 203], [73.6, 216], [73, 230], [73.4, 244], [74.6, 255], 'deltIns']);
  s.chain('deltSplit', ['acJoint', [102.6, 189], [96.6, 203], [91.6, 219], [87, 235], [82.4, 250], 'deltIns']);
  s.chain('deltMed', ['clavDp', [133, 193], [127, 205], [120, 216], 'jPecDelt', [105.4, 236], [97.4, 244.6], 'bicLatTop', [82, 258], 'deltIns']);

  s.chain('sternEdge', ['clavMed', [192.6, 188.6], 'pecSplitMed', [194.5, 210], [195, 235], [195.1, 258], 'sternBot']);
  s.chain('pecSplit', ['pecSplitMed', [181, 198.6], [166, 204.2], [151, 210.6], [137, 216.6], [124.6, 221.6], 'jPecDelt']);
  s.chain('pecLow', ['sternBot', [189, 279.6], [177, 283.6], 'raTop', 'serrPec', [143, 272.6], [134.4, 264.6], 'axilla', [120.6, 245], [116.4, 235], 'jPecDelt']);

  // ---------------------------------------------------------------- arm and forearm
  s.chain('armMed', ['axilla', [124.4, 266], [122.6, 277], [120.4, 288], 'bicMedLeave', [114.8, 309.6], [111.6, 322], [108.4, 335], [105.6, 346.6], 'elbowMed', 'ptLowMed', [102.2, 368.6], [96.6, 384.2], [89.2, 401.8], [81.4, 419.4], [74.4, 437.2], [68, 455], 'wristMed']);
  s.chain('bicLatEdge', ['bicLatTop', [84.6, 265], [81.6, 280], [80.2, 295], 'brTopIn', [81, 321.6], 'bicTendonLat']);
  s.chain('bicMedLow', ['bicMedLeave', [112.6, 310], [106, 322.6], 'bicTendonMed']);
  s.chain('bicBot', ['bicTendonLat', [85, 341.6], 'bicTip!', [92, 341.6], 'bicTendonMed']);
  s.chain('bicSplit', ['jPecDelt', [110, 240], [106, 256], [103, 272], [100.6, 288], [98, 304], [95.6, 318], [93, 331], 'bicTip']);
  s.chain('armLat', ['deltIns', [72.6, 275], [70.2, 287], [68.2, 298.6], 'brOrigin', [64.8, 319], [63.6, 331], 'elbowLat', [59.2, 355], [55.8, 367], [53.4, 379], [51.8, 392], [50.2, 405], [48.4, 418], [46.2, 431], [43.6, 444], 'brEnd', 'wristLat']);
  s.chain('brTop', ['brOrigin', [73, 307.2], 'brTopIn']);
  s.chain('brMed', ['bicTendonLat', [81.2, 345], [78.2, 356.6], 'fossaApex', [71.6, 380], 'ptIns', [63.6, 402], [57.6, 413], [52.6, 424], [49, 436], [46.4, 447], 'brEnd']);
  s.chain('ptUp', ['elbowMed', [97, 351.6], [89.6, 354.6], [82, 360.6], 'fossaApex']);
  s.chain('ptLow', ['ptLowMed', [96, 365], [87.6, 373], [78, 382.6], 'ptIns']);
  s.chain('medArmLow', ['bicTendonMed', [100.6, 342], 'elbowMed']);
  s.chain('wristLine', ['wristLat', [50.6, 470.6], 'wristMed']);
  s.chain('hand', ['wristLat', [35, 474], [31.6, 483], [28.6, 493], [25.6, 503], [23, 513], [22.6, 521], [24.6, 527], [28, 525.6], [31, 519], [33.8, 511.6, '!'], [35, 520], [34.8, 532], [35, 544], [36.6, 554], [40, 561], [45.6, 565], [51.6, 565.6], [56.6, 562], [60, 555], [62.6, 545], [64.2, 533], [65.4, 519], [66, 505], [65.8, 491], [64.6, 481], 'wristMed']);

  // ---------------------------------------------------------------- trunk
  s.chain('trunkLat', ['axilla', [125.8, 266], [125.6, 278], [126.4, 290], [128, 303], [130.2, 318], [132.6, 331], 'latLow', [134, 345], [133.6, 357], [132, 370], [129.8, 382], 'crestLat', [124.8, 401], [122.6, 411.6], 'tflContour', [118.6, 433], 'troch', [115.8, 458], [115, 470], 'tflEnd', [114.6, 490], [115, 505], [116.4, 525], [118.6, 545], [121.6, 565], [125.2, 585], [128.8, 602], [131.6, 614], 'vlLowContour', [135, 631], 'kneeLat']);
  s.chain('latAnt', ['axilla', [128.6, 265], [130.8, 277], [132.8, 291], [134.6, 305], 'serrLow', [136.2, 320], [135.4, 330], 'latLow']);
  s.chain('serrZig', ['serrLow', [141, 314.4, '!'], [139.4, 307.6, '!'], [146, 307.4, '!'], [143, 298.6, '!'], [150.4, 296.6, '!'], [147, 287.6, '!'], 'serrPec']);
  s.chain('lineaAlba', ['sternBot', [196.4, 284], [196.6, 300], [196.7, 320], [196.8, 340], [197.2, 356], [198, 372], [198.5, 395], [198.7, 420], [198.8, 445], [198.9, 462], 'pubis']);
  s.chain('linSemi', ['raTop', [162.4, 298], [161.6, 316], [162, 336], [163.6, 354], 'eoMedLow', [169.6, 390], [175, 412], [180.6, 434], [184.6, 453], 'pubTub']);
  s.chain('raBot', ['pubTub', [192.6, 471], 'pubis']);
  s.chain('eoLow', ['eoMedLow', [161, 382], [155.6, 392], [149.6, 401], [143.6, 408.6], 'asis']);
  s.chain('crest', ['asis', [135, 406], [132.2, 399.4], 'tflCrest', [129, 393.8], 'crestLat']);
  s.chain('inguinal', ['asis', 'sartMedTop', [152, 430.4], [162, 441.4], [172, 452.6], [180, 461.6], 'pubTub']);
  s.chain('pecTop', ['pubTub', [180.6, 464], [173.4, 458], 'pecLatTop']);

  // ---------------------------------------------------------------- hip and thigh
  s.chain('tflMed', ['asis', [137.6, 425], 'rfTop', [134.6, 447], 'vlTop', [126.6, 470], [120.6, 477], 'tflEnd']);
  s.chain('tflLat', ['tflCrest', [126.4, 409], 'tflContour']);
  s.chain('sartL', ['rfTop', [140.4, 448], [144.4, 463], [148.6, 479], [152.8, 496], [156.6, 513], [160.2, 530], 'vmTop', [166.6, 563], [169.8, 580], [173, 597], [176.2, 612], 'vmLowSart', [181.6, 637], [184.8, 647], 'sartEnd']);
  s.chain('sartM', ['sartMedTop', [150, 438], [157, 458], [163, 478], [168, 497], 'alSartTop', [174.2, 527], 'alSartLow', [179.4, 557], [182.4, 572], [185.4, 584], 'graSart', [189, 598], 'sartContour']);
  s.chain('thighMed', ['kneeMed', [189.2, 630], [190, 617], 'sartContour', [190.8, 590], [191.4, 575], [192.2, 560], [193.2, 545], [194.4, 530], [195.8, 515], 'graTopMed', [198.6, 496.6], 'crotch']);
  s.chain('graLat', ['alTop', [188, 490], [186.2, 505], [185.2, 520], 'alGraLow', [185.4, 550], [186.4, 563], [186.8, 577], 'graSart']);
  s.chain('graTopEdge', ['graTopMed', [194, 489], 'alTop']);
  s.chain('alLat', ['alTop', [185.8, 485], [181, 494], 'pecLow', 'alSartTop']);
  s.chain('alLow', ['alGraLow', [181, 538.6], 'alSartLow']);
  s.chain('pubEdge', ['pubTub', [188.8, 472.6], 'alTop']);
  s.chain('pecLat', ['pecLatTop', [164.6, 466], [166.4, 480], [169.6, 494], 'pecLow']);
  s.chain('rfLat', ['vlTop', [133, 475], [134.6, 495], [136.8, 515], [139.4, 535], [142.4, 555], [145.6, 575], [149, 591], 'rfBotLat']);
  s.chain('rfMed', ['vmTop', [162.2, 561], [160.8, 576], [159.6, 590], 'rfBotMed']);
  s.chain('rfBot', ['rfBotLat', [155.2, 606.6], 'rfBotMed']);
  s.chain('vlLow', ['vlLowContour', [139.6, 622], [145, 619.6], [149, 614], 'rfBotLat']);
  s.chain('vmLow', ['vmLowSart', [174.6, 622.6], [170.4, 618], [167, 612], [162.6, 606.6], 'rfBotMed']);

  // ---------------------------------------------------------------- lower leg and foot
  s.chain('legLat', ['kneeLat', [135.6, 652], 'perTop', [132, 680], [130.4, 696], [129.8, 712], [130.4, 730], [132, 750], [134.6, 772], [137.4, 795], [139.8, 818], [141.2, 834], 'perEnd', [141.9, 855], 'ankleLat']);
  s.chain('foot', ['ankleLat', [138.6, 871], [135.2, 880.6], [133.2, 889.6], [134.4, 896.6], [139.8, 900], [150.8, 901], [162.8, 901], [172.8, 900.2], [178.4, 896.4], [179.2, 888.6], [177.6, 878.6], [175.4, 867.6], 'ankleMed']);
  s.chain('legMed', ['ankleMed', [173.6, 850], [174.4, 838], [175.8, 826], 'solMedBot', [179, 804], [180.4, 796], [184.4, 772], [187.8, 748], 'gmBotC', [190.2, 725], [191, 705], [190.4, 686], 'gmTopC', [188.6, 660], 'sartEnd', [188, 647], 'kneeMed']);
  s.chain('shin', ['tibTub', 'taTop', [161.8, 695], [162.4, 715], [163.2, 740], [164.4, 765], 'taBotMed', [166.6, 800], [168.4, 818], [170.8, 836], [173, 850], 'ankleMed']);
  s.chain('taTopEdge', ['taTopLat', [155, 668], 'taTop']);
  s.chain('taLat', ['taTopLat', [146.4, 678], [145.2, 694], [145.4, 712], [146.6, 732], [148.6, 752], [151.6, 770], [155.6, 786], 'taTip!']);
  s.chain('taBot', ['taBotMed', 'taTip']);
  s.chain('edlLat', ['edlTop', [138.6, 684], [138, 700], [138.6, 720], [140.4, 742], [142.8, 765], [145.6, 788], [148.2, 808], [150.6, 826], 'edlBot']);
  s.chain('edlTopEdge', ['edlTop', [144, 665], 'taTopLat']);
  s.chain('edlBotEdge', ['taTip', [156.4, 822], 'edlBot']);
  s.chain('perTopEdge', ['perTop', [137.6, 664], 'edlTop']);
  s.chain('perLow', ['perEnd', [147, 845], 'edlBot']);
  s.chain('tibMed', ['gmTopT', [178.2, 690], 'gmBotT', [175.6, 735], [175, 755], [174.6, 775], [174.8, 795], 'solMedBot']);
  s.chain('gmTopF', ['gmTopC', [184.4, 670], 'gmTopT']);
  s.chain('gmLowF', ['gmBotT', [183, 726], 'gmBotC']);
  s.chain('tibTop', ['gmTopT', [172, 666.5], 'tibTub']);

  // ---------------------------------------------------------------- shapes (surface)
  const head = s.path(['top', 'chin'], false);
  const under = [{ key: 'head', kind: 'bone' as const, pieces: [{ segs: head }], mirror: true }];

  b.context('sternocleidomastoid', [['earLow', 'trapNeck', 'scmClav', 'clavMed', 'scmStern']]);
  b.muscle('trapezius-upper', [['trapNeck', 'acromion', 'clavTrap', 'trapNeck@trapAnt']]);
  b.muscle('deltoid-anterior', [['acJoint', 'clavDp', 'deltIns', 'acJoint@deltSplit']]);
  b.muscle('deltoid-lateral', [['acromion', 'acJoint', 'deltIns', 'acromion@deltOut']]);
  b.muscle('pectoralis-major-clavicular', [['clavDp', 'clavMed', 'pecSplitMed', 'jPecDelt', 'clavDp@deltMed']]);
  b.muscle('pectoralis-major-sternocostal', [['pecSplitMed', 'sternBot', 'jPecDelt', 'pecSplitMed@pecSplit']]);
  b.muscle('serratus-anterior', [['serrPec', 'axilla', 'serrLow', 'serrPec@serrZig']]);
  b.muscle('latissimus-dorsi', [['axilla', 'latLow@trunkLat', 'axilla@latAnt']]);
  b.muscle('biceps-long-head', [['jPecDelt', 'bicLatTop', 'bicTendonLat', 'bicTip', 'jPecDelt@bicSplit']]);
  b.muscle('biceps-short-head', [['axilla', 'jPecDelt', 'bicTip@bicSplit', 'bicTendonMed', 'bicMedLeave', 'axilla@armMed']]);
  b.muscle('triceps-lateral-head', [['deltIns', 'brOrigin', 'brTopIn', 'bicLatTop', 'deltIns@deltMed']]);
  b.context('arm-medial', [['bicMedLeave', 'elbowMed', 'bicTendonMed', 'bicMedLeave@bicMedLow']]);
  b.muscle('brachioradialis', [['brOrigin', 'brEnd@armLat', 'bicTendonLat@brMed', 'brTopIn', 'brOrigin@brTop']]);
  b.context('pronator-teres', [['elbowMed', 'fossaApex', 'ptIns', 'ptLowMed', 'elbowMed@armMed']]);
  b.muscle('wrist-flexors', [['ptLowMed', 'wristMed', 'wristLat@wristLine', 'brEnd', 'ptIns', 'ptLowMed@ptLow']]);
  b.muscle('rectus-abdominis', [['sternBot', 'pubis', 'pubTub', 'raTop', 'sternBot@pecLow']]);
  b.muscle('external-oblique', [['raTop', 'serrPec', 'serrLow@serrZig', 'latLow@latAnt', 'crestLat', 'asis', 'eoMedLow', 'raTop@linSemi']]);
  b.muscle('gluteus-medius', [['crestLat', 'tflCrest', 'tflContour', 'crestLat@trunkLat']]);
  b.muscle('tensor-fasciae-latae', [['asis', 'tflCrest', 'tflContour', 'tflEnd', 'asis@tflMed']]);
  b.muscle('sartorius', [['rfTop', 'sartEnd', 'kneeMed', 'sartContour', 'sartMedTop', 'asis', 'rfTop@tflMed']]);
  b.muscle('rectus-femoris', [['rfTop', 'vmTop', 'rfBotMed', 'rfBotLat', 'vlTop', 'rfTop@tflMed']]);
  b.muscle('vastus-lateralis', [['tflEnd', 'vlLowContour', 'rfBotLat', 'vlTop', 'tflEnd@tflMed']]);
  b.muscle('vastus-medialis', [['vmTop', 'vmLowSart', 'rfBotMed', 'vmTop@rfMed']]);
  b.muscle('pectineus', [['pubTub', 'pecLatTop@pecTop', 'pecLow@pecLat', 'alTop@alLat', 'pubTub@pubEdge']]);
  // Non-muscle areas drawn as silhouette shapes so their borders (inguinal ligament) show.
  b.bone('abdominal-aponeurosis', [['eoMedLow', 'asis@eoLow', 'pubTub@inguinal', 'eoMedLow@linSemi']]);
  b.bone('femoral-triangle', [['sartMedTop', 'pubTub@inguinal', 'pecLatTop@pecTop', 'pecLow@pecLat', 'alSartTop@alLat', 'sartMedTop@sartM']]);
  b.muscle('adductor-longus', [['alTop', 'alSartTop@alLat', 'alSartLow', 'alGraLow', 'alTop@graLat']]);
  b.muscle('adductor-magnus', [['alGraLow', 'graSart', 'alSartLow', 'alGraLow@alLow']]);
  b.muscle('gracilis', [['alTop', 'graSart', 'sartContour', 'graTopMed', 'alTop@graTopEdge']]);
  b.muscle('tibialis-anterior', [['taTop', 'taBotMed', 'taTip', 'taTopLat', 'taTop@taTopEdge']]);
  b.context('extensor-digitorum-longus', [['taTopLat', 'taTip@taLat', 'edlBot', 'edlTop', 'taTopLat@edlTopEdge']]);
  b.context('fibularis', [['perTop', 'perEnd', 'edlBot', 'edlTop', 'perTop@perTopEdge']]);
  b.muscle('gastrocnemius-medial', [['gmTopT', 'gmBotT', 'gmBotC', 'gmTopC', 'gmTopT@gmTopF']]);
  b.muscle('soleus', [['gmBotT', 'solMedBot', 'gmBotC', 'gmBotT@gmLowF']]);
  b.bone('tibia', [['tibTub', 'ankleMed', 'solMedBot', 'gmTopT', 'tibTub@tibTop']]);

  // ---------------------------------------------------------------- deep muscles (true positions)
  const deep = (key: string, pts: Array<[number, number] | [number, number, number]>) =>
    b.shapes.push({ key, kind: 'muscle', pieces: [{ segs: closedSegs(pts) }] });
  // On the front of the shoulder blade, converging on the lesser tubercle.
  deep('subscapularis', [[117.5, 205, 1], [124, 201], [134, 199], [146, 198], [158, 198], [167, 200, 1], [170, 218], [170, 240], [168, 262], [162, 282, 1], [154, 270], [145, 255], [136, 238], [128, 222], [122, 211]]);
  // Ribs 3-5 to the coracoid process.
  deep('pectoralis-minor', [[124, 195, 1], [136, 205], [148, 216], [157, 226, 1], [161.4, 238], [158.6, 246], [162, 255], [159.6, 266], [155, 279, 1], [148, 268], [141, 252], [134, 232], [128, 212]]);
  // Lower front of the humerus to the ulna, under the biceps (shows at the outer arm).
  deep('brachialis', [[79, 262, 1], [96, 264], [108, 272], [112, 290], [111.6, 310], [108.6, 328], [103, 342], [95.6, 354], [88, 362, 1], [80, 355], [73.6, 343], [69.6, 327], [69, 310], [71, 292], [74.6, 275]]);
  // Drawn deepest first: iliopsoas (back wall), transversus, internal oblique.
  // Psoas along the lumbar spine + iliacus in the iliac fossa, to the lesser trochanter.
  deep('iliopsoas', [[192, 318, 1], [194, 345], [193.5, 370], [191.5, 392], [186, 412], [178.5, 432], [171.5, 452], [167.5, 468], [166.5, 482, 1], [160.5, 476], [155, 461], [149, 445], [142, 428], [136.5, 413], [132.5, 398], [132.5, 386], [140, 380], [151, 381], [162, 386], [171, 392, 1], [176, 380], [180, 360], [182.5, 338], [184, 318, 1]]);
  // Deepest layer: lower six costal cartilages, thoracolumbar fascia, iliac crest, inguinal ligament.
  // Its upper fibres run on behind the lateral part of the rectus abdominis.
  deep('transversus-abdominis', [[127.4, 391], [131, 398], [134.6, 406], [138, 414, 1], [143, 419], [148, 426, 1], [154, 420], [159, 408], [162.6, 392], [164.4, 372], [165.6, 354], [168.4, 336], [172.4, 318], [176.4, 300], [179, 287, 1], [170, 287.4], [160, 291], [150, 297], [141, 305], [134.6, 314], [131.4, 328], [133.4, 342], [133.6, 356], [132, 372]]);
  // Iliac crest and inguinal ligament fanning up to the lower ribs and the rectus sheath.
  deep('internal-oblique', [[127.4, 391], [131, 398], [134.6, 406], [138, 414, 1], [146, 423], [154, 432], [160.6, 440, 1], [163.6, 428], [165.6, 410], [166.4, 390], [165.4, 370], [163.6, 350], [162.6, 330], [163.4, 318, 1], [155, 316], [146.6, 322], [139.6, 328], [134.6, 334], [133.6, 345], [133, 360], [131, 375]]);
  // Pubis to the upper back of the femur, under pectineus and adductor longus.
  deep('adductor-brevis', [[183, 473, 1], [190, 477], [195, 485], [190.6, 497], [183, 510], [174, 522], [164, 534, 1], [160, 522], [160, 508], [163.6, 496], [171, 485]]);
  // Front of the femur under the rectus femoris.
  deep('vastus-intermedius', [[137, 470], [146, 466], [155, 468], [162.6, 476], [164.6, 498], [164, 525], [162, 552], [159.6, 578], [156.6, 596, 1], [150, 601], [144.6, 596], [140, 578], [136, 552], [133, 524], [132.6, 496], [134, 478]]);

  // ---------------------------------------------------------------- fibers and tendinous lines
  const poly = (key: string) => sample(b.shapes.find((d) => d.key === key)!.pieces[0].segs, 1.5);
  const fib = (key: string, gen: (k: number) => Pt[][]) => {
    const d = b.shapes.find((x) => x.key === key)!;
    d.fibers = [...(d.fibers ?? []), gen];
  };
  // Fiber generators take a density factor k (1 in the body maps, higher in the detail views).
  const H = (pl: Pt[], angle: number, spacing: number, trim?: number, minLen?: number) => (k: number) => hatch(pl, angle, spacing / k, trim, minLen);
  const R = (pl: Pt[], focus: Pt, count: number, trimNear?: number, trimFar?: number) => (k: number) => rays(pl, focus, Math.max(1, Math.round(count * k)), trimNear, trimFar);
  const A = (r0: Pt[], r1: Pt[], count: number, t0?: number, t1?: number) => (k: number) => fibersAlong(r0, r1, Math.max(1, Math.round(count * k)), t0, t1);
  fib('pectoralis-major-sternocostal', R(poly('pectoralis-major-sternocostal'), s.get('jPecDelt'), 7, 0.32, 0.1));
  fib('pectoralis-major-clavicular', R(poly('pectoralis-major-clavicular'), s.get('jPecDelt'), 3, 0.3, 0.1));
  fib('deltoid-anterior', R(poly('deltoid-anterior'), s.get('deltIns'), 3, 0.25, 0.1));
  fib('deltoid-lateral', R(poly('deltoid-lateral'), s.get('deltIns'), 2, 0.25, 0.1));
  fib('trapezius-upper', H(poly('trapezius-upper'), 157, 5, 0.12));
  fib('external-oblique', H(poly('external-oblique'), 55, 7, 0.1));
  fib('serratus-anterior', H(poly('serratus-anterior'), 25, 7, 0.15));
  fib('latissimus-dorsi', H(poly('latissimus-dorsi'), 80, 4, 0.1));
  fib('biceps-long-head', A(b.rail(['jPecDelt', 'bicLatTop', 'bicTendonLat']), b.rail(['jPecDelt', 'bicTip@bicSplit']), 1, 0.12, 0.86));
  fib('biceps-short-head', A(b.rail(['axilla', 'bicMedLeave@armMed', 'bicTendonMed']), b.rail(['jPecDelt', 'bicTip@bicSplit']), 1, 0.12, 0.86));
  fib('brachioradialis', A(b.rail(['brOrigin', 'brEnd@armLat']), b.rail(['brTopIn', 'bicTendonLat', 'brEnd@brMed']), 1, 0.05, 0.8));
  fib('wrist-flexors', A(b.rail(['ptLowMed', 'wristMed@armMed']), b.rail(['ptIns', 'brEnd@brMed', 'wristLat@armLat']), 3, 0.08, 0.92));
  fib('tensor-fasciae-latae', A(b.rail(['tflCrest', 'tflContour', 'tflEnd']), b.rail(['asis', 'tflEnd@tflMed']), 1, 0.1, 0.9));
  fib('sartorius', A(b.rail(['asis', 'rfTop@tflMed', 'sartEnd@sartL']), b.rail(['sartMedTop', 'sartContour@sartM', 'kneeMed', 'sartEnd@legMed']), 1, 0.04, 0.95));
  fib('rectus-femoris', A(b.rail(['vlTop', 'rfBotLat@rfLat']), b.rail(['rfTop', 'vmTop@sartL', 'rfBotMed@rfMed']), 2, 0.05, 0.95));
  fib('vastus-lateralis', A(b.rail(['tflEnd', 'vlLowContour@trunkLat']), b.rail(['vlTop', 'rfBotLat@rfLat']), 2, 0.05, 0.92));
  fib('vastus-medialis', R(poly('vastus-medialis'), [160, 612], 3, 0.25, 0.12));
  fib('adductor-longus', R(poly('adductor-longus'), s.get('alTop'), 3, 0.15, 0.1));
  fib('gracilis', A(b.rail(['graTopMed', 'sartContour@thighMed']), b.rail(['alTop', 'graSart@graLat']), 1, 0.05, 0.9));
  fib('tibialis-anterior', A(b.rail(['taTopLat', 'taTip@taLat']), b.rail(['taTop', 'taBotMed@shin']), 2, 0.06, 0.9));
  fib('soleus', A(b.rail(['gmBotC', 'solMedBot@legMed']), b.rail(['gmBotT', 'solMedBot@tibMed']), 1, 0.1, 0.85));

  // Rectus abdominis: three tendinous intersections (the "six-pack") per side.
  const intersections: Pt[][] = [
    [[163.4, 303.6], [171, 301.6], [180, 302.8], [189, 301.2], [195.2, 302.4]],
    [[163, 329], [171, 327.4], [180, 328.6], [189, 327], [195.3, 328.2]],
    [[164.2, 353.4], [172, 352], [181, 353.2], [189, 351.6], [195.6, 352.8]],
  ];
  fib('rectus-abdominis', () => intersections);

  return {
    view: 'front',
    width: 400,
    height: 920,
    outline: s.path(['top', 'earLow', 'acromion', 'deltIns', 'wristLat', 'wristMed@hand', 'axilla', 'kneeLat', 'ankleLat', 'ankleMed@foot', 'kneeMed', 'crotch'], false),
    under,
    shapes: b.shapes,
    ellipses: [
      { cx: 158.5, cy: 628, rx: 10.5, ry: 13, layer: 'silhouette' }, // patella
      { cx: 200, cy: 363, rx: 2.4, ry: 3.4, layer: 'details', mirror: false }, // navel
    ],
    sketch: s,
  };
}
