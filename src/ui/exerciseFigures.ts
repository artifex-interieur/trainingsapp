/* Houdingen per oefening: `a` = start, `b` = eindpunt van de beweging.
   Hoeken in graden (0 = rechts, 90 = omlaag, -90 = omhoog), figuur kijkt naar rechts.
   t = romp (heup → schouder), ua/fa = boven-/onderarm, th/sh = boven-/onderbeen.
   Waarden met een 2 zijn de verre arm of het verre been (lichter getekend). */

export type JointName = 'h' | 's' | 'hd' | 'e' | 'w' | 'k' | 'a' | 'e2' | 'w2' | 'k2' | 'a2' | 'toe' | 'toe2' | 'h2' | 's2';

export interface Pose {
  t: number; ua: number; fa: number; th: number; sh: number;
  hd?: number; ft?: number; ft2?: number;
  ua2?: number; fa2?: number; th2?: number; sh2?: number;
  /** Extra hoogte boven het anker (sprong) en horizontale verschuiving (zijwaartse sprong). */
  lift?: number; shift?: number;
}

export interface Ref { j: JointName; dx?: number; dy?: number }

export type Gear =
  | { k: 'db'; at: Ref; behind?: boolean }
  | { k: 'plate'; at: Ref; r?: number; behind?: boolean }
  | { k: 'handle'; at: Ref; behind?: boolean }
  | { k: 'cable'; from: Ref; to: Ref; behind?: boolean }
  | { k: 'pad'; p1: Ref; p2: Ref; legs?: boolean; behind?: boolean }
  | { k: 'box'; at: Ref; x1: number; x2: number; behind?: boolean }
  | { k: 'line'; p1: Ref; p2: Ref; live?: boolean; w?: number; behind?: boolean }
  | { k: 'wheel'; at: Ref; r: number; behind?: boolean }
  | { k: 'ball'; at: Ref; r: number; behind?: boolean }
  | { k: 'roller'; seg: [JointName, JointName]; t: number | [number, number]; r: number; behind?: boolean };

export interface Figure {
  alt: string;
  /** Afbeelding in public/exercises/; zonder afbeelding toont de app alleen het bewegende figuur. */
  image?: string;
  note?: string;
  view?: 'side' | 'front';
  /** Draait het hele figuur (graden, met de klok mee), bijv. voor een side plank in vooraanzicht. */
  rot?: number;
  /** Ankerpunt en de hoogte daarvan boven de grond; standaard de voet op de grond. */
  ground?: [JointName, number];
  a: Pose;
  b?: Pose;
  gear?: Gear[];
}

const stand: Pose = { t: -90, ua: 90, fa: 90, th: 90, sh: 90, th2: 88, sh2: 92 };
const db = (j: JointName = 'w'): Gear => ({ k: 'db', at: { j } });

/* Benen voor split squat / lunge: zelfde stand in start en eind. */
const splitTop = { th: 45, sh: 95, th2: 125, sh2: 118.5 };
const splitLow = { th: 20, sh: 105, th2: 105, sh2: 161 };
const kneeLift = { th: -10, sh: 80, th2: 90, sh2: 90 };

export const FIGURES: Record<string, Figure> = {
  /* ── Foamrollen ─────────────────────────────── */
  fr_quad: {
    alt: 'Op je onderarmen, foamroller onder je bovenbeen, rollen van heup naar knie',
    ground: ['e', 0],
    a: { t: -12, th: 185, sh: 185, ua: 85, fa: 0 },
    b: { t: -12, th: 185, sh: 185, ua: 85, fa: 0 },
    gear: [{ k: 'roller', seg: ['h', 'k'], t: [0.15, 0.85], r: 7.5 }],
  },
  fr_bil: {
    alt: 'Zittend op de foamroller, enkel over de andere knie, handen achter je',
    ground: ['w', 0],
    a: { t: -150, th: -15, sh: 73, ua: 100, fa: 100, th2: -70, sh2: 41 },
    b: { t: -146, th: -12, sh: 75, ua: 100, fa: 100, th2: -68, sh2: 41 },
    gear: [{ k: 'roller', seg: ['h', 'k'], t: [0, 0.2], r: 9 }],
  },
  fr_rug: {
    alt: 'Op je rug met de foamroller onder je bovenrug, handen achter je hoofd, knieën gebogen',
    ground: ['a', 0],
    a: { t: -15, th: -150, sh: 85, ua: -45, fa: 120 },
    b: { t: -15, th: -150, sh: 85, ua: -45, fa: 120 },
    gear: [{ k: 'roller', seg: ['h', 's'], t: [0.6, 0.9], r: 9 }],
  },
  fr_ham: {
    alt: 'Zittend met de foamroller onder je hamstrings, handen achter je op de grond',
    ground: ['w', 0],
    a: { t: -140, th: 0, sh: 0, ua: 100, fa: 100 },
    b: { t: -140, th: 0, sh: 0, ua: 100, fa: 100 },
    gear: [{ k: 'roller', seg: ['h', 'k'], t: [0.3, 0.9], r: 8 }],
  },
  fr_kuit: {
    alt: 'Zittend met de foamroller onder je kuiten, handen achter je op de grond',
    ground: ['w', 0],
    a: { t: -140, th: 0, sh: 0, ua: 100, fa: 100 },
    b: { t: -140, th: 0, sh: 0, ua: 100, fa: 100 },
    gear: [{ k: 'roller', seg: ['k', 'a'], t: [0.15, 0.85], r: 8 }],
  },

  /* ── Warming-up en finishers ───────────────── */
  wu_cross: crossTrainer('Op de crosstrainer: benen en armen bewegen tegengesteld'),
  tabata_cross: crossTrainer('Op de crosstrainer: 15 seconden versnellen, 15 seconden rustig'),
  wu_roei: {
    alt: 'Roeien: van ingezakt met gebogen knieën naar benen gestrekt en handvat naar je borst',
    ground: ['a', 10],
    a: { t: -60, th: -45, sh: 60, ua: 10, fa: 0 },
    b: { t: -110, th: 0, sh: 0, ua: 120, fa: -15 },
    gear: [
      { k: 'line', p1: { j: 'a', dx: -95, dy: 6 }, p2: { j: 'a', dx: 10, dy: 6 }, w: 4 },
      { k: 'wheel', at: { j: 'a', dx: 24, dy: -4 }, r: 10 },
      { k: 'line', p1: { j: 'h', dx: -10, dy: 5 }, p2: { j: 'h', dx: 10, dy: 5 }, live: true, w: 5 },
      { k: 'cable', from: { j: 'a', dx: 24, dy: -4 }, to: { j: 'w' } },
      { k: 'handle', at: { j: 'w' } },
    ],
  },
  wave_fiets: {
    alt: 'Op de hometrainer, licht voorover, benen trappen rond',
    ground: ['h', 66],
    a: { t: -65, ua: 25, fa: 15, th: 40, sh: 110, th2: 75, sh2: 75 },
    b: { t: -65, ua: 25, fa: 15, th: 75, sh: 75, th2: 40, sh2: 110 },
    gear: [
      { k: 'line', p1: { j: 'h', dx: -10, dy: 5 }, p2: { j: 'h', dx: 10, dy: 5 }, w: 5 },
      { k: 'line', p1: { j: 'h', dx: 0, dy: 6 }, p2: { j: 'h', dx: 16, dy: 46 } },
      { k: 'line', p1: { j: 'h', dx: 16, dy: 46 }, p2: { j: 'w', dx: 2, dy: 4 } },
      { k: 'line', p1: { j: 'h', dx: -12, dy: 66 }, p2: { j: 'h', dx: 60, dy: 66 }, w: 5 },
      { k: 'line', p1: { j: 'h', dx: 16, dy: 46 }, p2: { j: 'h', dx: 16, dy: 66 } },
      { k: 'wheel', at: { j: 'h', dx: 16, dy: 46 }, r: 11 },
    ],
  },

  /* ── Mobiliteit ────────────────────────────── */
  groiner: {
    alt: 'Vanuit opdrukhouding zet je één voet naast je hand',
    ground: ['w', 0],
    a: { t: -24.6, ua: 90, fa: 90, th: 155.4, sh: 155.4 },
    b: { t: -20, ua: 90, fa: 90, th: -2.6, sh: 87, ft: 0, th2: 152, sh2: 152 },
  },
  kll_ham: {
    alt: 'Knie hoog naar je borst, daarna voorste been gestrekt met de heup naar achter',
    ground: ['a2', 0],
    a: { t: -90, ua: 50, fa: -20, ...kneeLift },
    b: { t: -45, ua: 70, fa: 70, th: 60, sh: 60, th2: 100, sh2: 100 },
  },
  mwgs: {
    alt: 'Diepe uitvalspas met één hand op de grond, andere arm draait open naar boven',
    ground: ['a', 0],
    a: { t: -10, ua: 100, fa: 100, ua2: 95, fa2: 95, th: 15, sh: 95, th2: 145, sh2: 145 },
    b: { t: -10, ua: -95, fa: -95, ua2: 95, fa2: 95, th: 15, sh: 95, th2: 145, sh2: 145 },
  },
  squat_rot: {
    alt: 'Diep in de hurk met de borst omhoog, één arm draait omhoog',
    ground: ['a', 0],
    a: { t: -55, ua: 15, fa: 15, th: 5, sh: 112 },
    b: { t: -55, ua: -95, fa: -95, ua2: 95, fa2: 95, th: 5, sh: 112 },
  },
  quadrup: {
    alt: 'Op handen en knieën, één knie draait los vanuit de heup',
    ground: ['k2', 0],
    a: { t: -16, ua: 90, fa: 90, th: 90, sh: 180 },
    b: { t: -16, ua: 90, fa: 90, th: 135, sh: 200, th2: 90, sh2: 180 },
  },
  kll: {
    alt: 'Knie hoog optrekken en daarna een grote uitvalspas',
    ground: ['a2', 3],
    a: { t: -90, ua: 50, fa: -20, ...kneeLift },
    b: { t: -88, ua: 90, fa: 90, ...splitLow },
  },

  /* ── Kracht ─────────────────────────────────── */
  goblet: {
    alt: 'Dumbbell tegen je borst, zak diep met je borst omhoog',
    a: { t: -88, ua: 75, fa: -70, th: 92, sh: 88 },
    b: { t: -62, ua: 85, fa: -60, th: 15, sh: 112, th2: 20, sh2: 108 },
    gear: [db()],
  },
  db_incline: {
    alt: 'Op een licht schuine bank, dumbbells van borsthoogte omhoog drukken',
    a: { t: -25, ua: 105, fa: -80, th: 170, sh: 95 },
    b: { t: -25, ua: -90, fa: -90, th: 170, sh: 95 },
    gear: [{ k: 'pad', p1: { j: 'h', dx: -14, dy: 8 }, p2: { j: 's', dx: 14, dy: 7 } }, db(), db('w2')],
  },
  hip_thrust: {
    alt: 'Schouders op de bank, stang op je heupen, heupen omhoog tot je lijf recht is',
    a: { t: -153, ua: 15, fa: 5, th: -30, sh: 60 },
    b: { t: 180, ua: 10, fa: 0, th: 0, sh: 90 },
    gear: [{ k: 'box', at: { j: 's', dy: 6 }, x1: -30, x2: 6 }, { k: 'plate', at: { j: 'h', dy: -10 }, r: 11 }],
  },
  pulley_row: {
    alt: 'Zittend aan de kabel: handvat naar je buik trekken, ellebogen langs je lijf',
    ground: ['a', 18],
    a: { t: -80, ua: 5, fa: 0, th: -10, sh: 20 },
    b: { t: -95, ua: 120, fa: -15, th: -10, sh: 20 },
    gear: [
      { k: 'box', at: { j: 'h', dy: 6 }, x1: -18, x2: 14 },
      { k: 'line', p1: { j: 'toe', dx: 4, dy: -12 }, p2: { j: 'toe', dx: 4, dy: 18 }, w: 4 },
      { k: 'cable', from: { j: 'a', dx: 22, dy: -10 }, to: { j: 'w' } },
      { k: 'handle', at: { j: 'w' } },
    ],
  },
  rev_fly: {
    alt: 'Vooraanzicht: armen vanuit kruislings voor je lijf zijwaarts naar buiten',
    view: 'front',
    a: { t: -90, ua: 100, fa: 98, th: 88, sh: 92 },
    b: { t: -90, ua: 2, fa: 0, th: 88, sh: 92 },
    gear: [
      { k: 'cable', from: { j: 's2', dx: -60, dy: -10 }, to: { j: 'w' } },
      { k: 'cable', from: { j: 's', dx: 60, dy: -10 }, to: { j: 'w2' } },
      { k: 'handle', at: { j: 'w' } }, { k: 'handle', at: { j: 'w2' } },
    ],
  },
  db_rdl: {
    alt: 'Dumbbells langs je benen, heup naar achter met een lange rug, en weer omhoog',
    a: { ...stand },
    b: { t: -38, ua: 92, fa: 92, th: 55, sh: 112, th2: 53, sh2: 114 },
    gear: [db()],
  },
  db_row: {
    alt: 'Knie en hand op de bank, dumbbell naar je heup trekken',
    a: { t: -15, ua: 90, fa: 90, ua2: 90, fa2: 90, th: 95, sh: 90, th2: 90, sh2: 180 },
    b: { t: -15, ua: -165, fa: 100, ua2: 90, fa2: 90, th: 95, sh: 90, th2: 90, sh2: 180 },
    gear: [{ k: 'pad', p1: { j: 'k2', dx: -30, dy: 5 }, p2: { j: 'w2', dx: 10, dy: 5 } }, db()],
  },
  db_split: {
    alt: 'Split squat met dumbbells: achterste knie zakt recht omlaag',
    ground: ['a', 0],
    a: { t: -90, ua: 90, fa: 90, ...splitTop },
    b: { t: -88, ua: 90, fa: 90, ...splitLow },
    gear: [db()],
  },
  bb_split: {
    alt: 'Split squat met de stang op je bovenrug: romp rechtop, achterste knie zakt omlaag',
    ground: ['a', 0],
    a: { t: -90, ua: 125, fa: -55, ...splitTop },
    b: { t: -88, ua: 125, fa: -55, ...splitLow },
    gear: [{ k: 'plate', at: { j: 's', dx: -9, dy: 2 }, r: 9 }],
  },
  side_raise: {
    alt: 'Vooraanzicht: dumbbells zijwaarts omhoog tot schouderhoogte',
    view: 'front',
    a: { t: -90, ua: 96, fa: 92, th: 88, sh: 92 },
    b: { t: -90, ua: 2, fa: 0, th: 88, sh: 92 },
    gear: [db(), db('w2')],
  },
  lat_pull: {
    alt: 'Zittend onder het kniekussen: stang van boven naar je bovenborst trekken',
    a: { t: -88, ua: -80, fa: -88, th: 0, sh: 90 },
    b: { t: -100, ua: 115, fa: -55, th: 0, sh: 90 },
    gear: [
      { k: 'box', at: { j: 'h', dy: 5 }, x1: -16, x2: 16 },
      { k: 'line', p1: { j: 'k', dx: -10, dy: -9 }, p2: { j: 'k', dx: 6, dy: -9 }, w: 7 },
      { k: 'cable', from: { j: 'h', dx: 4, dy: -140 }, to: { j: 'w' } },
      { k: 'handle', at: { j: 'w' } },
    ],
  },
  leg_curl: {
    alt: 'Op je buik op de machine: hielen naar je billen buigen, langzaam terug',
    note: 'De afbeelding toont de variant met een dumbbell; jij doet hem op de machine. De beweging is hetzelfde.',
    ground: ['h', 34],
    a: { t: 180, ua: 100, fa: 60, th: 0, sh: 0, ft: 90, ft2: 90 },
    b: { t: 180, ua: 100, fa: 60, th: 0, sh: -75, ft: 15, ft2: 15 },
    gear: [
      { k: 'pad', p1: { j: 's', dx: -14, dy: 7 }, p2: { j: 'k', dx: 4, dy: 7 } },
      { k: 'handle', at: { j: 'a', dy: -6 } },
    ],
  },
  db_press: {
    alt: 'Zittend met rugsteun: dumbbells van schouderhoogte recht omhoog',
    a: { t: -90, ua: 80, fa: -90, th: 0, sh: 90 },
    b: { t: -90, ua: -88, fa: -90, th: 0, sh: 90 },
    gear: [
      { k: 'box', at: { j: 'h', dy: 5 }, x1: -16, x2: 16 },
      { k: 'pad', p1: { j: 'h', dx: -9, dy: 2 }, p2: { j: 's', dx: -9, dy: 4 }, legs: false },
      db(),
    ],
  },
  woodchop: {
    alt: 'Vooraanzicht: met gestrekte armen schuin van hoog naar laag, draaien vanuit je romp',
    view: 'front',
    a: { t: -90, ua: -35, fa: -35, ua2: -35, fa2: -35, th: 80, sh: 95 },
    b: { t: -90, ua: 125, fa: 125, ua2: 125, fa2: 125, th: 80, sh: 95 },
    gear: [{ k: 'cable', from: { j: 's', dx: 75, dy: -55 }, to: { j: 'w' } }, { k: 'handle', at: { j: 'w' } }],
  },
  db_complex: {
    alt: 'Van romanian deadlift met dumbbells naar overhead press',
    a: { t: -38, ua: 92, fa: 92, th: 55, sh: 112, th2: 53, sh2: 114 },
    b: { t: -90, ua: -88, fa: -90, th: 90, sh: 90, th2: 88, sh2: 92 },
    gear: [db()],
  },

  /* ── Romp ───────────────────────────────────── */
  rollout: {
    alt: 'Op je knieën, onderarmen op de bal: bal wegrollen tot je onderrug wil doorzakken',
    ground: ['k', 0],
    a: { t: -50, ua: 100, fa: 40, th: 80, sh: 180 },
    b: { t: -12, ua: -5, fa: 0, th: 40, sh: 180 },
    gear: [{ k: 'ball', at: { j: 'w' }, r: 13 }],
  },
  pallof: {
    alt: 'Handvat voor je borst wegduwen tot gestrekte armen; de kabel trekt van opzij',
    note: 'De kabel komt van opzij: laat je romp niet meedraaien.',
    a: { t: -90, ua: 75, fa: -20, th: 92, sh: 88 },
    b: { t: -90, ua: 0, fa: 0, th: 92, sh: 88 },
    gear: [{ k: 'handle', at: { j: 'w' } }],
  },
  plank: {
    alt: 'Op je onderarmen en tenen, lichaam in één rechte lijn',
    ground: ['a', 7],
    a: { t: -6, ua: 82, fa: 0, th: 168, sh: 168 },
  },
  /* ── Snowboard Performance ─────────────────── */
  sl_rdl: {
    alt: 'Op één been, dumbbell in de hand: heup naar achter tot je romp en achterste been één lijn vormen',
    a: { t: -90, ua: 90, fa: 90, th: 90, sh: 90, th2: 95, sh2: 100 },
    b: { t: -5, ua: 90, fa: 90, th: 85, sh: 95, th2: 175, sh2: 175 },
    gear: [db()],
  },
  lat_lunge: {
    alt: 'Vooraanzicht: brede stand, zak opzij over één been terwijl het andere been gestrekt blijft',
    view: 'front',
    a: { t: -90, ua: 110, fa: -100, th: 70, sh: 75 },
    b: { t: -90, ua: 110, fa: -100, th: 45, sh: 100, th2: 120, sh2: 120 },
    gear: [db()],
  },
  step_down: {
    alt: 'Op een verhoging op één been: langzaam door de knie zakken tot de andere hiel de grond raakt',
    ground: ['a', 20],
    a: { t: -88, ua: 80, fa: 80, th: 90, sh: 90, th2: 70, sh2: 95 },
    b: { t: -60, ua: 20, fa: 10, th: 15, sh: 120, th2: 64, sh2: 66 },
    gear: [{ k: 'box', at: { j: 'a', dy: 2 }, x1: -26, x2: 8 }],
  },
  side_plank: {
    alt: 'Zijplank: op één onderarm en de zijkant van je voeten, lichaam in één rechte lijn',
    view: 'front',
    rot: 72,
    a: { t: -90, ua: 18, fa: -72, ua2: -162, fa2: -162, th: 90, sh: 90, th2: 90, sh2: 90 },
  },
  wall_sit: {
    alt: 'Rug tegen de muur, bovenbenen horizontaal, knieën boven je enkels: vasthouden',
    a: { t: -90, ua: 90, fa: 90, th: 0, sh: 90 },
    gear: [{ k: 'line', p1: { j: 'h', dx: -7, dy: 29 }, p2: { j: 'h', dx: -7, dy: -78 }, w: 5 }],
  },
  band_walk: {
    alt: 'Vooraanzicht: elastiek om je knieën, half gebogen zijwaarts stappen zonder dat je knieën naar binnen vallen',
    view: 'front',
    a: { t: -90, ua: 60, fa: 125, th: 82, sh: 96 },
    b: { t: -90, ua: 60, fa: 125, th: 65, sh: 100, th2: 98, sh2: 84 },
    gear: [{ k: 'line', p1: { j: 'k' }, p2: { j: 'k2' }, live: true, w: 3, behind: false }],
  },
  squat_jump: {
    alt: 'Vanuit een squat explosief omhoog springen en zacht landen door je knieën',
    a: { t: -55, ua: 140, fa: 140, th: 10, sh: 110 },
    b: { t: -90, ua: -100, fa: -95, th: 92, sh: 92, ft: 70, ft2: 70, lift: 18 },
  },
  skater: {
    alt: 'Vooraanzicht: van het ene been zijwaarts naar het andere springen en de landing 2 tellen vasthouden',
    view: 'front',
    a: { t: -90, ua: 60, fa: 60, ua2: 60, fa2: 60, th: 92, sh: 88, th2: 70, sh2: 15 },
    b: { t: -90, ua: 120, fa: 120, ua2: 120, fa2: 120, th: 110, sh: 165, th2: 88, sh2: 92, lift: 23.3, shift: -60 },
  },
  dead_bug: {
    alt: 'Op je rug, armen omhoog en knieën boven je heupen: tegengestelde arm en been uitstrekken, onderrug blijft op de grond',
    ground: ['h', 4],
    a: { t: 0, ua: -90, fa: -90, th: -90, sh: 180 },
    b: { t: 0, ua: 5, fa: 0, ua2: -90, fa2: -90, th: -90, sh: 180, th2: 175, sh2: 178 },
  },
  lat_hops: {
    alt: 'Vooraanzicht: met twee voeten tegelijk snel zijwaarts heen en weer springen',
    view: 'front',
    a: { t: -90, ua: 70, fa: 60, th: 85, sh: 95 },
    b: { t: -90, ua: 70, fa: 60, th: 85, sh: 95, lift: 10, shift: 34 },
  },
  sl_balance: {
    alt: 'Op één been op een balanskussen, knie licht gebogen, andere knie omhoog',
    ground: ['a', 8],
    a: { t: -90, ua: 0, fa: 0, th: 85, sh: 95, th2: 20, sh2: 100 },
    b: { t: -94, ua: 10, fa: 5, th: 85, sh: 95, th2: 20, sh2: 100 },
    gear: [{ k: 'box', at: { j: 'a', dy: 2 }, x1: -14, x2: 18 }],
  },
  air_squat: {
    alt: 'Zonder gewicht diep zakken met de borst omhoog en weer omhoog komen',
    a: { t: -90, ua: 0, fa: 0, th: 92, sh: 88 },
    b: { t: -55, ua: 10, fa: 10, th: 5, sh: 112 },
  },
  /* ── Snowboard Performance · gevorderd piste ─ */
  ankle_rocks: {
    alt: 'Halfgeknield, voorste voet plat: knie gecontroleerd over je tenen naar voren en terug',
    a: { t: -90, ua: 60, fa: 30, th: 0, sh: 90, th2: 90, sh2: 180 },
    b: { t: -90, ua: 60, fa: 30, th: 10, sh: 115, th2: 92, sh2: 180 },
  },
  squat_to_stand: {
    alt: 'Diep in de hurk je tenen vastpakken en dan je knieën strekken terwijl je de tenen vasthoudt',
    a: { t: -40, ua: 100, fa: 90, th: 0, sh: 110 },
    b: { t: 25, ua: 110, fa: 100, th: 80, sh: 95 },
  },
  sl_reach: {
    alt: 'Op één been, de vrije voet reikt gecontroleerd naar voren en daarna naar achteren',
    a: { t: -85, ua: 10, fa: 0, th: 85, sh: 95, th2: 40, sh2: 60 },
    b: { t: -70, ua: 10, fa: 0, th: 75, sh: 100, th2: 135, sh2: 120 },
  },
  single_leg_calf: {
    alt: 'Op één been met een dumbbell: langzaam op je hiel zakken en krachtig op je tenen komen',
    a: { t: -90, ua: 90, fa: 90, th: 90, sh: 90, th2: 95, sh2: 160 },
    b: { t: -90, ua: 90, fa: 90, th: 90, sh: 90, th2: 95, sh2: 160, ft: 50, lift: 6 },
    gear: [db()],
  },
  snap_down: {
    alt: 'Vanuit hoog op je tenen met armen omhoog snel en stil landen in een lage snowboardhouding',
    a: { t: -90, ua: -95, fa: -95, th: 90, sh: 90, ft: 50, ft2: 50, lift: 6 },
    b: { t: -55, ua: 60, fa: 40, th: 25, sh: 110 },
  },
  line_hops: {
    alt: 'Vooraanzicht: met twee voeten kleine, snelle sprongen zijwaarts over een lijn',
    view: 'front',
    a: { t: -90, ua: 70, fa: 60, th: 86, sh: 94 },
    b: { t: -90, ua: 70, fa: 60, th: 86, sh: 94, lift: 8, shift: 24 },
  },
  lateral_sled: {
    alt: 'Vooraanzicht: in een lage brede houding zijwaarts stappen en de slee aan een band meetrekken',
    view: 'front',
    a: { t: -90, ua: 40, fa: 10, ua2: 60, fa2: 20, th: 70, sh: 75 },
    b: { t: -90, ua: 40, fa: 10, ua2: 60, fa2: 20, th: 55, sh: 95, th2: 115, sh2: 100 },
    gear: [
      { k: 'box', at: { j: 'a', dy: -12 }, x1: 64, x2: 98 },
      { k: 'cable', from: { j: 'a', dx: 66, dy: -8 }, to: { j: 'w' } },
    ],
  },
  cable_lateral_walk: {
    alt: 'Vooraanzicht: kabel op heuphoogte, met lichte spanning beheerst zijwaarts stappen',
    view: 'front',
    a: { t: -90, ua: 110, fa: -120, ua2: 70, fa2: -60, th: 70, sh: 75 },
    b: { t: -90, ua: 110, fa: -120, ua2: 70, fa2: -60, th: 55, sh: 95, th2: 115, sh2: 100 },
    gear: [
      { k: 'line', p1: { j: 'a', dx: 84, dy: 0 }, p2: { j: 'a', dx: 84, dy: -110 }, w: 4 },
      { k: 'cable', from: { j: 'a', dx: 84, dy: -60 }, to: { j: 'w' } },
      { k: 'handle', at: { j: 'w' } },
    ],
  },
};

function crossTrainer(alt: string): Figure {
  return {
    alt,
    ground: ['h', 64],
    a: { t: -86, ua: 60, fa: -20, ua2: 110, fa2: -10, th: 70, sh: 100, th2: 105, sh2: 80 },
    b: { t: -86, ua: 110, fa: -10, ua2: 60, fa2: -20, th: 105, sh: 80, th2: 70, sh2: 100 },
    gear: [
      { k: 'line', p1: { j: 'h', dx: -40, dy: 64 }, p2: { j: 'h', dx: 52, dy: 64 }, w: 5 },
      { k: 'line', p1: { j: 'h', dx: 46, dy: 64 }, p2: { j: 'h', dx: 38, dy: -30 }, w: 4 },
      { k: 'line', p1: { j: 'a', dx: -8, dy: 3 }, p2: { j: 'a', dx: 12, dy: 3 }, live: true, w: 4 },
      { k: 'line', p1: { j: 'a2', dx: -8, dy: 3 }, p2: { j: 'a2', dx: 12, dy: 3 }, live: true, w: 4 },
    ],
  };
}

/* Afbeeldingen (gegenereerd, 480 × 480 webp), voor alle 33 oefeningen.
   De crosstrainer-afbeelding dient voor beide crosstrainer-oefeningen. */
const IMAGES: Record<string, string> = {
  fr_quad: 'fr_quad.webp', fr_bil: 'fr_bil.webp', fr_rug: 'fr_rug.webp', fr_ham: 'fr_ham.webp', fr_kuit: 'fr_kuit.webp',
  wu_cross: 'wu_cross.webp', tabata_cross: 'wu_cross.webp', wave_fiets: 'wave_fiets.webp',
  groiner: 'groiner.webp', kll_ham: 'kll_ham.webp', mwgs: 'mwgs.webp', squat_rot: 'squat_rot.webp', quadrup: 'quadrup.webp', kll: 'kll.webp',
  goblet: 'goblet.webp', db_incline: 'db_incline.webp', hip_thrust: 'hip_thrust.webp', db_rdl: 'db_rdl.webp',
  pulley_row: 'pulley_row.webp', db_row: 'db_row.webp', db_split: 'db_split.webp', side_raise: 'side_raise.webp',
  bb_split: 'bb_split.webp', lat_pull: 'lat_pull.webp', leg_curl: 'leg_curl.webp', db_press: 'db_press.webp',
  db_complex: 'db_complex.webp', rollout: 'rollout.webp', rev_fly: 'rev_fly.webp', pallof: 'pallof.webp',
  plank: 'plank.webp', woodchop: 'woodchop.webp', wu_roei: 'wu_roei.webp',
};
for (const [id, file] of Object.entries(IMAGES)) FIGURES[id].image = file;

/* Fietsintervallen gebruiken het fietsfiguur en de fietsfoto. */
FIGURES.bike_int = { ...FIGURES.wave_fiets, alt: 'Op de hometrainer: 40 seconden stevig trappen, 80 seconden rustig', image: 'wave_fiets.webp' };
