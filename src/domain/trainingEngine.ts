export interface SetLog {
  kg?: string | number;
  reps?: string | number;
  done?: boolean;
}

export type Difficulty = 'makkelijk' | 'middel' | 'zwaar';

export interface ExerciseLog {
  sets?: SetLog[];
  diff?: Difficulty | null;
}

export interface SessionLog {
  date?: string;
  week?: number;
  log?: Record<string, ExerciseLog>;
}

export interface ProgressionItem {
  id: string;
  min?: number;
  max?: number;
  reps?: number;
  series?: number;
}

export interface ProgressionInput {
  item: ProgressionItem;
  week?: number;
  history: SessionLog[];
  exercise: { start: number; inc: number };
  phase: { reduced: boolean; deload: boolean };
  /** Number of sets that were prescribed in a past session (fewer in restart and deload weeks).
   *  Falls back to item.series when not given. */
  setsForSession?: (session: SessionLog) => number;
}

export interface Suggestion {
  kg: number;
  why: string;
}

const EPS = 1e-9;
const clean = (value: number) => Math.round(value * 100) / 100;
const roundTo = (value: number, step: number) => clean(Math.round(value / step) * step);

/** Accepts numbers and Dutch or English decimal notation ("12,5" and "12.5"). */
export const parsePositive = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

/**
 * Whether a logged set counts as performed.
 * - `done: true`  → performed (ticked).
 * - `done: false` → explicitly unticked, does not count.
 * - `done` missing → older logs (before the tick existed) or numbers typed without ticking:
 *   counts when a weight or a number of reps was entered, so existing history is not lost.
 */
export function isCompletedSet(set: SetLog | null | undefined): boolean {
  if (!set) return false;
  if (set.done === true) return true;
  if (set.done === false) return false;
  return parsePositive(set.reps) !== null || parsePositive(set.kg) !== null;
}

export function completedSets(sets: SetLog[] | undefined): SetLog[] {
  return (sets ?? []).filter(isCompletedSet);
}

/**
 * Double progression: first build reps at one working weight, then add load.
 * Only sets at the working weight (the heaviest weight used) are judged, so lighter
 * ramp-up sets can never make the advice too optimistic. Every decision explains itself.
 */
export function suggestProgression({ item, history, exercise, phase, setsForSession }: ProgressionInput): Suggestion {
  const past = history.filter((session) =>
    completedSets(session.log?.[item.id]?.sets).some((set) => parsePositive(set.kg) !== null));
  if (!past.length) {
    return { kg: exercise.start, why: 'startgewicht — bewust onder je oude niveau' };
  }

  const last = past[past.length - 1];
  const entry = last.log?.[item.id];
  const done = completedSets(entry?.sets);
  const weights = done.map((set) => parsePositive(set.kg)).filter((kg): kg is number => kg !== null);
  const top = Math.max(...weights);
  const increment = exercise.inc;

  if (phase.deload) return { kg: Math.max(increment, roundTo(top * 0.85, increment)), why: 'deload — circa 15% lichter, rustig en strak' };
  if (phase.reduced) return { kg: top, why: 'herstartweek — zelfde gewicht, houd 2 herhalingen over' };

  const low = item.min ?? item.reps;
  const high = item.max ?? item.reps;
  const expected = Math.max(1, setsForSession ? setsForSession(last) : (item.series ?? done.length));

  const workSets = done
    .map((set) => ({ kg: parsePositive(set.kg), reps: parsePositive(set.reps) }))
    .filter((set): set is { kg: number; reps: number } => set.kg !== null && set.reps !== null && set.kg >= top - EPS);

  if (!workSets.length) return { kg: top, why: 'herhalingen ontbreken — zelfde gewicht' };

  // Exercises without a rep range (e.g. a complex) progress on feel alone.
  if (low === undefined || high === undefined) {
    if (entry?.diff === 'makkelijk') return { kg: clean(top + increment), why: `voelde makkelijk → +${increment} kg` };
    return { kg: top, why: 'zelfde gewicht tot het makkelijk voelt' };
  }

  if (workSets.length < expected) {
    return { kg: top, why: `nog niet alle ${expected} series op ${top} kg — eerst alle series op dit gewicht` };
  }

  const atTop = workSets.filter((set) => set.reps >= high).length;
  const wayOver = workSets.filter((set) => set.reps >= high + 4).length;
  const missedLow = workSets.filter((set) => set.reps < low).length;
  const diff = entry?.diff ?? null;

  if (missedLow >= 2 && diff === 'zwaar') {
    return { kg: Math.max(increment, clean(top - increment)), why: `meerdere series onder de ${low} en geen marge → −${increment} kg` };
  }
  if (atTop >= expected && !diff) {
    return { kg: top, why: 'bovenkant gehaald, maar zwaarte niet ingevuld — zelfde gewicht. Kies volgende keer hoeveel je over had' };
  }
  if (wayOver >= expected && diff !== 'zwaar') {
    return { kg: clean(top + 2 * increment), why: `alle series ruim boven de ${high} → +${clean(2 * increment)} kg` };
  }
  if (atTop >= expected && diff !== 'zwaar') {
    return { kg: clean(top + increment), why: `alle series ${high}+ gehaald → +${increment} kg, begin weer onderaan de range` };
  }
  if (atTop >= expected) return { kg: top, why: 'bovenkant gehaald maar zwaar → zelfde gewicht, nog één keer bevestigen' };
  if (missedLow) return { kg: top, why: `nog niet overal ${low} gehaald → zelfde gewicht, langere rust helpt` };
  return { kg: top, why: 'zelfde gewicht, probeer in één serie een herhaling meer' };
}

/** Tonnage of performed sets (kg × reps). */
export function calculateCompletedVolume(log: Record<string, ExerciseLog>): number {
  let volume = 0;
  for (const entry of Object.values(log)) {
    for (const set of completedSets(entry.sets)) {
      const kg = parsePositive(set.kg);
      const reps = parsePositive(set.reps);
      if (kg !== null && reps !== null) volume += kg * reps;
    }
  }
  return clean(volume);
}
