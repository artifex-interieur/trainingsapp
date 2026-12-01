import { describe, expect, it } from 'vitest';
import { calculateCompletedVolume, isCompletedSet, suggestProgression, type SetLog, type Difficulty } from './trainingEngine';

const goblet = { id: 'goblet', min: 8, max: 12, series: 3 };
const exercise = { start: 12, inc: 2 };
const build = { reduced: false, deload: false };
const S = (kg: number, reps: number, done: boolean | undefined = true): SetLog => ({ kg: String(kg), reps: String(reps), done });
const advise = (sets: SetLog[], diff: Difficulty | null, phase = build, extra = {}) =>
  suggestProgression({ item: goblet, history: [{ week: 6, log: { goblet: { sets, diff } } }], exercise, phase, ...extra });

describe('isCompletedSet', () => {
  it('counts ticked sets', () => expect(isCompletedSet(S(12, 10, true))).toBe(true));
  it('ignores explicitly unticked sets', () => expect(isCompletedSet(S(12, 10, false))).toBe(false));
  it('counts older sets without a tick when numbers were entered', () => expect(isCompletedSet({ kg: '12', reps: '10' })).toBe(true));
  it('ignores empty sets', () => expect(isCompletedSet({ kg: '', reps: '' })).toBe(false));
});

describe('suggestProgression', () => {
  it('starts at the start weight without history', () => {
    expect(suggestProgression({ item: goblet, history: [], exercise, phase: build }).kg).toBe(12);
  });
  it('adds one step when all sets reach the top with reps in reserve', () => {
    expect(advise([S(12, 12), S(12, 12), S(12, 12)], 'middel').kg).toBe(14);
  });
  it('confirms first when the top was reached at the limit', () => {
    const r = advise([S(12, 12), S(12, 12), S(12, 12)], 'zwaar');
    expect(r.kg).toBe(12);
    expect(r.why).toContain('bevestigen');
  });
  it('holds while reps are still being built', () => {
    expect(advise([S(12, 10), S(12, 9), S(12, 8)], 'middel').kg).toBe(12);
  });
  it('steps down after several sets under the range at the limit', () => {
    expect(advise([S(12, 7), S(12, 7), S(12, 6)], 'zwaar').kg).toBe(10);
  });
  it('judges only sets at the working weight (no jump after ramp-up sets)', () => {
    const r = advise([S(10, 12), S(10, 12), S(14, 12)], 'middel');
    expect(r.kg).toBe(14);
    expect(r.why).toContain('nog niet alle');
  });
  it('adds a double step when every set is far above the range', () => {
    expect(advise([S(12, 16), S(12, 16), S(12, 17)], 'middel').kg).toBe(16);
  });
  it('does not increase when the difficulty was not filled in', () => {
    const r = advise([S(12, 12), S(12, 12), S(12, 12)], null);
    expect(r.kg).toBe(12);
    expect(r.why).toContain('zwaarte niet ingevuld');
  });
  it('does not increase when a set was left unticked', () => {
    const r = advise([S(12, 12), S(12, 12), S(12, 12, false)], 'makkelijk');
    expect(r.kg).toBe(12);
  });
  it('keeps using older history that has no tick marks', () => {
    expect(advise([{ kg: '16', reps: '12' }, { kg: '16', reps: '12' }, { kg: '16', reps: '12' }], 'makkelijk').kg).toBe(18);
  });
  it('accepts a decimal comma', () => {
    expect(advise([{ kg: '12,5', reps: '10', done: true }, S(12.5, 10), S(12.5, 10)], 'middel').kg).toBe(12.5);
  });
  it('judges a restart-week session against the sets prescribed that week', () => {
    const r = advise([S(12, 12), S(12, 12)], 'makkelijk', build, { setsForSession: () => 2 });
    expect(r.kg).toBe(14);
  });
  it('keeps the weight in restart weeks', () => {
    expect(advise([S(12, 12), S(12, 12), S(12, 12)], 'makkelijk', { reduced: true, deload: false }).kg).toBe(12);
  });
  it('drops about 15% in a deload week, rounded to the step', () => {
    expect(advise([S(20, 10), S(20, 10), S(20, 10)], 'middel', { reduced: true, deload: true }).kg).toBe(18);
  });
  it('progresses an exercise without a rep range on feel', () => {
    const complex = { id: 'goblet', series: 3 };
    const r = suggestProgression({ item: complex, history: [{ log: { goblet: { sets: [S(7, 5), S(7, 5), S(7, 5)], diff: 'makkelijk' } } }], exercise: { start: 7, inc: 1 }, phase: build });
    expect(r.kg).toBe(8);
  });
});

describe('calculateCompletedVolume', () => {
  it('counts ticked and older unticked-but-filled sets, not explicitly unticked ones', () => {
    expect(calculateCompletedVolume({ squat: { sets: [
      { kg: '40', reps: '10', done: true },
      { kg: '40', reps: '8', done: false },
      { kg: '40', reps: '5' },
    ] } })).toBe(600);
  });
  it('ignores sets without weight', () => {
    expect(calculateCompletedVolume({ plank: { sets: [{ kg: '', reps: '30', done: true }] } })).toBe(0);
  });
});
