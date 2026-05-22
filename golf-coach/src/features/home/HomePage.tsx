import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, Dumbbell, BarChart3, MapPin } from 'lucide-react';
import { api } from '@/api/client';
import { usePlayerStore } from '@/store/playerStore';
import type { AggregateStats, Round } from '@/lib/types';

export function HomePage() {
  const { profile, load } = usePlayerStore();
  const [agg, setAgg] = useState<AggregateStats | null>(null);
  const [recent, setRecent] = useState<Round[]>([]);

  useEffect(() => {
    if (!profile) load();
    api.get<AggregateStats>('/rounds/aggregate').then(setAgg).catch(() => {});
    api.get<Round[]>('/rounds').then((rs) => setRecent(rs.slice(0, 3))).catch(() => {});
  }, [profile, load]);

  return (
    <div className="space-y-4">
      <header className="card">
        <div className="flex items-baseline justify-between">
          <h1 className="text-2xl font-bold">{profile?.name ?? 'Golfer'}</h1>
          <div className="text-right">
            <div className="text-xs text-ink/60">Handicap</div>
            <div className="text-2xl font-semibold">{profile?.currentHandicap ?? '–'}</div>
          </div>
        </div>
        {profile && (
          <div className="text-sm text-ink/60 mt-1">
            Goal: {profile.goalHandicapShortTerm} (3 mo) · {profile.goalHandicapLongTerm} (12 mo)
          </div>
        )}
      </header>

      <div className="grid grid-cols-2 gap-3">
        <Link to="/caddie/new" className="card flex flex-col items-center gap-2 hover:bg-primary/5 transition-colors">
          <Flag className="text-primary" size={28} />
          <div className="font-semibold">Start round</div>
        </Link>
        <Link to="/trainer" className="card flex flex-col items-center gap-2 hover:bg-primary/5 transition-colors">
          <Dumbbell className="text-primary" size={28} />
          <div className="font-semibold">Trainer</div>
        </Link>
        <Link to="/stats" className="card flex flex-col items-center gap-2 hover:bg-primary/5 transition-colors">
          <BarChart3 className="text-primary" size={28} />
          <div className="font-semibold">Stats</div>
        </Link>
        <Link to="/courses" className="card flex flex-col items-center gap-2 hover:bg-primary/5 transition-colors">
          <MapPin className="text-primary" size={28} />
          <div className="font-semibold">Courses</div>
        </Link>
      </div>

      <section className="card">
        <h2 className="font-semibold mb-2">At a glance</h2>
        {!agg || agg.roundsPlayed === 0 ? (
          <p className="text-ink/60 text-sm">Log a round to see your averages.</p>
        ) : (
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-ink/60">Rounds played</dt><dd>{agg.roundsPlayed}</dd>
            <dt className="text-ink/60">Scoring avg</dt><dd>{agg.scoringAverage?.toFixed(1)}</dd>
            <dt className="text-ink/60">Putts / round</dt><dd>{agg.averagePutts?.toFixed(1)}</dd>
            <dt className="text-ink/60">FIR %</dt><dd>{agg.averageFirPct?.toFixed(0)}%</dd>
            <dt className="text-ink/60">GIR %</dt><dd>{agg.averageGirPct?.toFixed(0)}%</dd>
            <dt className="text-ink/60">3-putts / rd</dt><dd>{agg.averageThreePutts?.toFixed(1)}</dd>
          </dl>
        )}
        {agg?.lowConfidence && (
          <p className="text-xs text-ink/50 mt-2">Low confidence — fewer than 3 rounds logged.</p>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold">Recent rounds</h2>
          <Link to="/stats/rounds" className="text-sm text-primary">View all</Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-ink/60 text-sm">No rounds yet.</p>
        ) : (
          <ul className="space-y-2">
            {recent.map((r) => (
              <li key={r.id}>
                <Link to={`/stats/rounds/${r.id}`} className="card flex justify-between items-center hover:bg-primary/5">
                  <div>
                    <div className="font-medium">{r.courseName}</div>
                    <div className="text-xs text-ink/60">{r.date} · {r.status}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-semibold">{r.totalScore ?? '–'}</div>
                    <div className="text-xs text-ink/60">{r.totalPutts ?? '–'} putts</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
