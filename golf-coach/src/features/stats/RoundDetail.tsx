import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '@/api/client';
import type { Hole, HoleTemplate, Round, RoundStats } from '@/lib/types';

interface RoundResponse {
  round: Round;
  holes: Hole[];
  stats: RoundStats;
  templates: HoleTemplate[];
}

export function RoundDetail() {
  const { roundId } = useParams<{ roundId: string }>();
  const [data, setData] = useState<RoundResponse | null>(null);

  useEffect(() => {
    if (!roundId) return;
    api.get<RoundResponse>(`/rounds/${roundId}`).then(setData);
  }, [roundId]);

  if (!data) return <div className="text-ink/60">Loading…</div>;
  const { round, holes, stats, templates } = data;

  return (
    <div className="space-y-4 pb-4">
      <header>
        <Link to="/stats/rounds" className="text-sm text-ink/60">← All rounds</Link>
        <h1 className="text-2xl font-bold">{round.courseName}</h1>
        <p className="text-sm text-ink/60">{round.date} · {round.status}</p>
      </header>

      <div className="card grid grid-cols-3 gap-2 text-center">
        <div><div className="text-xs text-ink/60">Score</div><div className="text-2xl font-bold">{stats.totalScore}</div></div>
        <div><div className="text-xs text-ink/60">To par</div><div className="text-2xl font-bold">{stats.scoreToPar > 0 ? `+${stats.scoreToPar}` : stats.scoreToPar}</div></div>
        <div><div className="text-xs text-ink/60">Putts</div><div className="text-2xl font-bold">{stats.totalPutts}</div></div>
        <div><div className="text-xs text-ink/60">FIR</div><div className="font-semibold">{stats.fairwaysHit}/{stats.fairwaysAttempted}</div></div>
        <div><div className="text-xs text-ink/60">GIR</div><div className="font-semibold">{stats.greensInRegulation}/{holes.length}</div></div>
        <div><div className="text-xs text-ink/60">3-putts</div><div className="font-semibold">{stats.threePuttCount}</div></div>
        <div><div className="text-xs text-ink/60">Blow-ups</div><div className="font-semibold">{stats.blowUpHoleCount}</div></div>
        <div><div className="text-xs text-ink/60">Scrambling</div><div className="font-semibold">{stats.scramblingPct.toFixed(0)}%</div></div>
        <div><div className="text-xs text-ink/60">Putts/hole</div><div className="font-semibold">{stats.puttsPerHole.toFixed(2)}</div></div>
      </div>

      <div className="card overflow-x-auto">
        <h2 className="font-semibold mb-2">Hole-by-hole</h2>
        <table className="w-full text-sm">
          <thead className="text-ink/60 text-xs">
            <tr>
              <th className="text-left">#</th>
              <th>Par</th>
              <th>Score</th>
              <th>+/−</th>
              <th>FIR</th>
              <th>GIR</th>
              <th>Putts</th>
              <th>OB</th>
            </tr>
          </thead>
          <tbody>
            {templates.map((t) => {
              const h = holes.find((x) => x.holeNumber === t.number);
              if (!h) {
                return (
                  <tr key={t.number} className="text-ink/30 text-center">
                    <td className="text-left">{t.number}</td><td>{t.par}</td><td>–</td><td>–</td><td>–</td><td>–</td><td>–</td><td>–</td>
                  </tr>
                );
              }
              const diff = h.score - h.par;
              return (
                <tr key={t.number} className="text-center border-t border-ink/5">
                  <td className="text-left font-medium">{t.number}</td>
                  <td>{h.par}</td>
                  <td className="font-semibold">{h.score}</td>
                  <td className={diff > 0 ? 'text-danger' : diff < 0 ? 'text-primary' : ''}>{diff > 0 ? `+${diff}` : diff}</td>
                  <td>{h.fairwayHit === null ? '–' : h.fairwayHit ? '✓' : (h.fairwayMissDirection ?? '✗')}</td>
                  <td>{h.gir ? '✓' : '·'}</td>
                  <td>{h.putts}</td>
                  <td>{h.obCount || ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
