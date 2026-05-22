import { describe, it, expect } from 'vitest';
import { computeRoundStats, computeAggregateStats, isBlowUp } from '../server/lib/stats';
import type { Hole, Round } from '../src/lib/types';

const baseRound: Round = {
  id: 'r1', courseId: 'c1', date: '2025-01-01', tee: null as any,
  totalScore: null, totalPutts: null, fairwaysHit: null, greensInRegulation: null,
  threePuttCount: 0, blowUpHoleCount: 0, status: 'complete',
  mentalStateId: null, createdAt: '', completedAt: null,
};

function mkHole(holeNumber: number, par: 3 | 4 | 5, score: number, putts: number, fairwayHit: boolean | null = par === 3 ? null : true, gir = score - putts <= par - 2): Hole {
  return {
    id: `h${holeNumber}`, roundId: 'r1', holeNumber, par, score,
    fairwayHit, fairwayMissDirection: null,
    gir, putts, obCount: 0,
    upAndDownAttempted: false, upAndDownSuccess: null,
  };
}

describe('isBlowUp', () => {
  it('treats score +3 vs par as a blow-up', () => {
    expect(isBlowUp({ par: 4, score: 7 })).toBe(true);
    expect(isBlowUp({ par: 4, score: 6 })).toBe(false);
    expect(isBlowUp({ par: 3, score: 6 })).toBe(true);
    expect(isBlowUp({ par: 5, score: 8 })).toBe(true);
  });
});

describe('computeRoundStats', () => {
  it('computes FIR / GIR / putts / three-putt / blow-up correctly', () => {
    const holes: Hole[] = [
      mkHole(1, 4, 4, 2, true, true),       // par
      mkHole(2, 4, 6, 2, false, false),     // bogey, missed fairway
      mkHole(3, 3, 4, 2, null, false),      // par 3, bogey
      mkHole(4, 5, 8, 3, false, false),     // +3 = blow-up, 3-putt
      mkHole(5, 4, 4, 1, true, false),      // par with scramble (gir false but at par)
    ];
    const stats = computeRoundStats(baseRound, holes);
    expect(stats.totalScore).toBe(26);
    expect(stats.totalPar).toBe(20);
    expect(stats.scoreToPar).toBe(6);
    expect(stats.fairwaysAttempted).toBe(4);
    expect(stats.fairwaysHit).toBe(2);
    expect(stats.firPct).toBeCloseTo(50);
    expect(stats.threePuttCount).toBe(1);
    expect(stats.blowUpHoleCount).toBe(1);
    expect(stats.totalPutts).toBe(10);
  });

  it('returns zeros when no holes logged', () => {
    const stats = computeRoundStats(baseRound, []);
    expect(stats.totalScore).toBe(0);
    expect(stats.firPct).toBe(0);
    expect(stats.girPct).toBe(0);
  });
});

describe('computeAggregateStats', () => {
  it('marks low confidence below 3 rounds', () => {
    const oneRound = { ...baseRound, holes: [mkHole(1, 4, 4, 2)] };
    const agg = computeAggregateStats([oneRound as any]);
    expect(agg.roundsPlayed).toBe(1);
    expect(agg.lowConfidence).toBe(true);
  });

  it('removes low confidence at 3 rounds', () => {
    const holes = Array.from({ length: 18 }, (_, i) => mkHole(i + 1, 4, 5, 2));
    const r = { ...baseRound, holes };
    const agg = computeAggregateStats([r as any, r as any, r as any]);
    expect(agg.roundsPlayed).toBe(3);
    expect(agg.lowConfidence).toBe(false);
    expect(agg.scoringAverage).toBe(90);
  });
});
