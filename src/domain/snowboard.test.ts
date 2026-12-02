import { describe, expect, it } from 'vitest';
import { countThisWeek, isSnowSession, snowLoadPhase, snowPhase, snowSets, snowWeek, SNOW_PROGRESSION } from './snowboard';
import { isValidTrainingBackup } from '../data/storage';

const sb = (date: string, workoutId = 'SB-A') => ({ date, workoutId, programId: 'snowboard' });

describe('snowboard: logging en compatibiliteit', () => {
  it('herkent snowboardtrainingen aan programId en aan SB-ID', () => {
    expect(isSnowSession(sb('2026-12-01'))).toBe(true);
    expect(isSnowSession({ date: '2026-12-01', workoutId: 'SB-B' })).toBe(true);   // zonder programId
    expect(isSnowSession({ date: '2026-12-01', workoutId: 'A' })).toBe(false);      // oude log, basis
  });
  it('accepteert oude back-ups en back-ups met SB-trainingen', () => {
    expect(isValidTrainingBackup({ sessions: [{ date: '2026-11-24', workoutId: 'A', log: {} }] })).toBe(true);
    expect(isValidTrainingBackup({ sessions: [{ ...sb('2026-12-01'), log: {} }, { ...sb('2026-12-04', 'SB-B'), log: {} }] })).toBe(true);
  });
});

describe('snowboard: weektelling', () => {
  it('begint in week 1 zonder snowboardtraining', () => {
    expect(snowWeek([{ date: '2026-11-01', workoutId: 'A' }], '2026-12-02')).toBe(1);
  });
  it('telt vanaf de eerste snowboardtraining en stopt bij week 8', () => {
    expect(snowWeek([sb('2026-12-01')], '2026-12-07')).toBe(1);
    expect(snowWeek([sb('2026-12-01')], '2026-12-08')).toBe(2);
    expect(snowWeek([sb('2026-12-01')], '2027-03-01')).toBe(8);
  });
  it('telt SB-trainingen los van de A/B/C-week', () => {
    const sessions = [{ date: '2026-11-30', workoutId: 'A' }, sb('2026-12-01'), { date: '2026-12-02', workoutId: 'B' }, sb('2026-12-03', 'SB-B')];
    expect(countThisWeek(sessions, ['A', 'B', 'C'], '2026-11-30')).toBe(2);
    expect(countThisWeek(sessions, ['SB-A', 'SB-B'], '2026-11-30')).toBe(2);
  });
});

describe('snowboard: 8-wekenopbouw', () => {
  const main = { series: 4, rpe: '7–8' }, accessory = { series: 3 }, bounds = { series: 4, plyo: true };
  it('week 1–2: hoofdsets 3, sprongen 3', () => {
    expect(snowSets(main, 1)).toBe(3); expect(snowSets(bounds, 2)).toBe(3); expect(snowSets(accessory, 1)).toBe(3);
  });
  it('week 3–6: volledige sets', () => {
    expect(snowSets(main, 5)).toBe(4); expect(snowSets(bounds, 4)).toBe(4);
  });
  it('week 7: volume omlaag, week 8: taper', () => {
    expect(snowSets(main, 7)).toBe(3); expect(snowSets(bounds, 7)).toBe(3);
    expect(snowSets(main, 8)).toBe(2); expect(snowSets(accessory, 8)).toBe(1); expect(snowSets(bounds, 8)).toBe(1);
  });
  it('fietsintervallen per fase: 4, 5, 6, 4, 2 rondes', () => {
    expect([1, 3, 5, 7, 8].map((w) => snowPhase(w).bikeRounds)).toEqual([4, 5, 6, 4, 2]);
    expect(SNOW_PROGRESSION).toHaveLength(5);
  });
  it('gewichtsadvies: week 7 vasthouden, week 8 lichter', () => {
    expect(snowLoadPhase(5)).toEqual({ reduced: false, deload: false });
    expect(snowLoadPhase(7)).toEqual({ reduced: true, deload: false });
    expect(snowLoadPhase(8)).toEqual({ reduced: true, deload: true });
  });
});
