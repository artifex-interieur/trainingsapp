/* Snowboard Performance (gevorderd, piste): 8 weken, 2 trainingen per week.
   Pure functies zonder React of opslag, zodat ze los te testen zijn. */

export interface SessionLike {
  date: string;            // YYYY-MM-DD, lokale datum
  workoutId: string;
  programId?: string;
}

export const SNOW_PROGRAM_ID = 'snowboard';
export const SNOW_WORKOUT_IDS = ['SB-A', 'SB-B'] as const;
export const SNOW_WEEKS = 8;

export const SNOW_PROFILE = {
  name: 'Snowboard Performance',
  level: 'Gevorderd · piste / carving',
  perWeek: 2,
  gap: '48–72 uur tussen SB-A en SB-B',
  duration: '60–70 min per training',
  intensity: 'Hoofdsets RPE 7–8: minimaal 2 herhalingen over, nooit tot falen.',
  warning: 'Dit programma vervangt twee reguliere trainingen. Doe het niet bovenop drie zware krachttrainingen per week.',
};

export interface SnowPhase {
  weeks: [number, number];
  name: string;
  strength: string;
  power: string;
  conditioning: string;
  bikeRounds: number;
  note: string;
}

export const SNOW_PROGRESSION: SnowPhase[] = [
  { weeks: [1, 2], name: 'Techniek & belastbaarheid', strength: '3 sets bij hoofdoefeningen, RPE 7', power: '3 × 4 skater bounds per kant', conditioning: '4 × 40 sec stevig / 80 sec rustig', bikeRounds: 4, note: 'Kalibreer je gewichten. Alle landingen stil en stabiel; geen spierfalen.' },
  { weeks: [3, 4], name: 'Kracht opbouwen', strength: 'Alle voorgeschreven sets, RPE 7–8', power: '4 × 4 bounds per kant', conditioning: '5 × 40/80 sec', bikeRounds: 5, note: 'Gewicht alleen omhoog als alle herhalingen technisch goed blijven.' },
  { weeks: [5, 6], name: 'Piek kracht & power', strength: 'Hoofdsets 4 × 5–6, RPE 8', power: '4 × 4 bounds per kant, kwaliteit leidend', conditioning: '6 × 40/80 sec', bikeRounds: 6, note: 'Zwaar maar beheerst: minimaal 2 herhalingen over.' },
  { weeks: [7, 7], name: 'Specificiteit behouden', strength: 'Volume 20–25% omlaag, RPE 7', power: '3 × 3 bounds per kant', conditioning: '4 × 40/80 sec', bikeRounds: 4, note: 'Snelheid en techniek houden, totale belasting omlaag.' },
  { weeks: [8, 8], name: 'Taper / pisteklaar', strength: '1–2 lichte sets, RPE 5–6; geen zware beentraining in de laatste 5–7 dagen', power: 'Geen nieuwe sprongprikkels', conditioning: '2–3 rustige intervallen of 15–20 min rustig fietsen', bikeRounds: 2, note: 'Kom uitgerust aan. Vertrek je eerder of later? Gebruik dit als je laatste week voor vertrek.' },
];

export const SNOW_READINESS = [
  { id: 'split_squat_control', label: '8 gecontroleerde split squats per been', pass: 'Knie volgt voet, bekken stabiel, geen pijn.' },
  { id: 'single_leg_balance', label: '30 seconden eenbenige balans per kant', pass: 'Zonder grote correcties of wegzakkend bekken.' },
  { id: 'wall_sit', label: '45–60 seconden wall sit', pass: 'Rustige ademhaling, houding blijft stabiel.' },
  { id: 'skater_landing', label: '4 stille skater-landingen per kant', pass: 'Elke landing 2 seconden stabiel.' },
] as const;

/** Hoort een gelogde training bij het snowboardprogramma? Oude logs hebben geen programId. */
export function isSnowSession(s: SessionLike): boolean {
  return s.programId === SNOW_PROGRAM_ID || (SNOW_WORKOUT_IDS as readonly string[]).includes(s.workoutId);
}

const dayNumber = (iso: string) => Math.round(Date.parse(iso + 'T12:00:00Z') / 864e5);

/** Snowboardweek (1–8): telt vanaf je eerste snowboardtraining; zonder training week 1. */
export function snowWeek(sessions: SessionLike[], today: string): number {
  const first = sessions.filter(isSnowSession).map((s) => s.date).sort()[0];
  if (!first) return 1;
  const week = Math.floor((dayNumber(today) - dayNumber(first)) / 7) + 1;
  return Math.min(SNOW_WEEKS, Math.max(1, week));
}

export function snowPhase(week: number): SnowPhase {
  return SNOW_PROGRESSION.find((p) => week >= p.weeks[0] && week <= p.weeks[1]) ?? SNOW_PROGRESSION[SNOW_PROGRESSION.length - 1];
}

/** Aantal trainingen deze week (vanaf `monday`) dat bij de gegeven trainings-ID's hoort. */
export function countThisWeek(sessions: SessionLike[], workoutIds: readonly string[], monday: string): number {
  return sessions.filter((s) => s.date >= monday && workoutIds.includes(s.workoutId)).length;
}

export interface SnowItem { series?: number; rpe?: string; plyo?: boolean }

/** Aantal sets in een snowboardweek. Hoofdsets (met RPE) en sprongen volgen de 8-wekenopbouw. */
export function snowSets(item: SnowItem, week: number): number {
  const base = item.series ?? 0;
  if (!base) return 0;
  if (week >= 8) return item.plyo ? 1 : Math.min(base, item.rpe ? 2 : 1);          // taper
  if (week === 7) return item.plyo ? 3 : item.rpe ? Math.max(1, base - 1) : base;   // volume omlaag
  if (week <= 2) return item.plyo ? 3 : item.rpe ? Math.min(base, 3) : base;        // techniek
  return base;
}

/** Fase voor het gewichtsadvies: week 7 gewicht vasthouden, week 8 lichter (taper). */
export function snowLoadPhase(week: number): { reduced: boolean; deload: boolean } {
  return { reduced: week >= 7, deload: week >= 8 };
}
