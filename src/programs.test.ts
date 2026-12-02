import { describe, expect, it } from 'vitest';
import { LIB, PROGRAMS } from './App.jsx';
import { FIGURES } from './ui/exerciseFigures';
import { isValidTrainingBackup } from './data/storage';

type Item = { id: string; series?: number; min?: number; max?: number; reps?: number; secs?: number; rest?: number; mins?: number; rounds?: number; work?: number; off?: number };
type Workout = { id: string; blocks: { label: string; items: Item[] }[] };
type Program = { key: string; workouts: Workout[]; plan: Record<number, string> };
const programs = PROGRAMS as Program[];
const lib = LIB as Record<string, { k: string; start?: number; inc?: number }>;

describe('programma\'s', () => {
  it('bevat het basisschema en het snowboardprogramma', () => {
    expect(programs.map((p) => p.key)).toEqual(['base', 'snow']);
    expect(programs[1].workouts.map((w) => w.id)).toEqual(['S1', 'S2', 'S3']);
  });

  it('heeft unieke trainings-ID\'s die de back-upcontrole accepteert', () => {
    const ids = programs.flatMap((p) => p.workouts.map((w) => w.id));
    expect(new Set(ids).size).toBe(ids.length);
    const backup = { sessions: ids.map((workoutId) => ({ date: '2026-12-02', workoutId, log: {} })) };
    expect(isValidTrainingBackup(backup)).toBe(true);
  });

  for (const program of programs) {
    for (const workout of program.workouts) {
      it(`${workout.id}: elke oefening bestaat, heeft een figuur en een geldig voorschrift`, () => {
        for (const block of workout.blocks) {
          for (const item of block.items) {
            const ex = lib[item.id];
            expect(ex, `${item.id} ontbreekt in de bibliotheek`).toBeDefined();
            expect(FIGURES[item.id], `${item.id} heeft geen figuur`).toBeDefined();
            if (ex.k === 'strength') {
              expect(ex.start).toBeGreaterThan(0);
              expect(ex.inc).toBeGreaterThan(0);
            }
            if (ex.k === 'interval') expect((item.rounds ?? 0) > 0 || (item.mins ?? 0) > 0).toBe(true);
            if (item.min !== undefined) expect(item.min).toBeLessThanOrEqual(item.max ?? item.min);
          }
        }
      });
    }
    it(`${program.key}: weekplanning verwijst naar bestaande trainingen`, () => {
      for (const id of Object.values(program.plan)) expect(program.workouts.some((w) => w.id === id)).toBe(true);
    });
  }
});
