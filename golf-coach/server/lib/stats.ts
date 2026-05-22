import type { Hole, Round, RoundStats, AggregateStats } from '../../src/lib/types';

export function blowUpThreshold(par: 3 | 4 | 5): number {
  // A "blow-up" hole is +3 or worse vs par.
  return par + 3;
}

export function isBlowUp(hole: Pick<Hole, 'par' | 'score'>): boolean {
  return hole.score >= blowUpThreshold(hole.par);
}

export function computeRoundStats(round: Round, holes: Hole[]): RoundStats {
  const completedHoles = holes.filter((h) => h.score && h.score > 0);
  const totalScore = completedHoles.reduce((sum, h) => sum + h.score, 0);
  const totalPar = completedHoles.reduce((sum, h) => sum + h.par, 0);
  const totalPutts = completedHoles.reduce((sum, h) => sum + h.putts, 0);

  const fairwayHoles = completedHoles.filter((h) => h.par !== 3);
  const fairwaysAttempted = fairwayHoles.length;
  const fairwaysHit = fairwayHoles.filter((h) => h.fairwayHit === true).length;

  const greensInRegulation = completedHoles.filter((h) => h.gir).length;

  const threePuttCount = completedHoles.filter((h) => h.putts >= 3).length;
  const blowUpHoleCount = completedHoles.filter(isBlowUp).length;

  const scramblingAttempts = completedHoles.filter((h) => !h.gir && h.score - h.putts < h.par).length;
  const scramblingSuccess = completedHoles.filter(
    (h) => !h.gir && h.score <= h.par,
  ).length;

  void round;

  return {
    totalScore,
    totalPar,
    scoreToPar: totalScore - totalPar,
    fairwaysHit,
    fairwaysAttempted,
    firPct: fairwaysAttempted ? (fairwaysHit / fairwaysAttempted) * 100 : 0,
    greensInRegulation,
    girPct: completedHoles.length ? (greensInRegulation / completedHoles.length) * 100 : 0,
    totalPutts,
    puttsPerHole: completedHoles.length ? totalPutts / completedHoles.length : 0,
    threePuttCount,
    blowUpHoleCount,
    scramblingAttempts,
    scramblingSuccess,
    scramblingPct: scramblingAttempts ? (scramblingSuccess / scramblingAttempts) * 100 : 0,
  };
}

export function computeAggregateStats(rounds: Array<Round & { holes: Hole[] }>): AggregateStats {
  const completed = rounds.filter((r) => r.status === 'complete' && r.holes.length > 0);
  if (completed.length === 0) {
    return {
      roundsPlayed: 0,
      scoringAverage: null,
      averagePutts: null,
      averageFirPct: null,
      averageGirPct: null,
      averageThreePutts: null,
      averageBlowUps: null,
      lowConfidence: true,
    };
  }
  const perRound = completed.map((r) => computeRoundStats(r, r.holes));
  const mean = (vals: number[]) => vals.reduce((s, v) => s + v, 0) / vals.length;
  return {
    roundsPlayed: completed.length,
    scoringAverage: mean(perRound.map((s) => s.totalScore)),
    averagePutts: mean(perRound.map((s) => s.totalPutts)),
    averageFirPct: mean(perRound.map((s) => s.firPct)),
    averageGirPct: mean(perRound.map((s) => s.girPct)),
    averageThreePutts: mean(perRound.map((s) => s.threePuttCount)),
    averageBlowUps: mean(perRound.map((s) => s.blowUpHoleCount)),
    lowConfidence: completed.length < 3,
  };
}
