import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/api/client';
import type { Round } from '@/lib/types';

export function CaddieHome() {
  const [rounds, setRounds] = useState<Round[]>([]);

  useEffect(() => {
    api.get<Round[]>('/rounds').then(setRounds).catch(() => {});
  }, []);

  const inProgress = rounds.find((r) => r.status === 'in_progress');

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Caddie</h1>
      {inProgress && (
        <div className="card border-accent border">
          <div className="text-sm text-ink/60">Round in progress</div>
          <div className="font-semibold">{inProgress.courseName} · {inProgress.date}</div>
          <Link className="btn-primary mt-3" to={`/caddie/round/${inProgress.id}`}>Resume round</Link>
        </div>
      )}
      <Link className="btn-primary w-full" to="/caddie/new">Start a new round</Link>
      <div>
        <h2 className="font-semibold mb-2">Recent rounds</h2>
        <ul className="space-y-2">
          {rounds.map((r) => (
            <li key={r.id}>
              <Link to={`/stats/rounds/${r.id}`} className="card block hover:bg-primary/5">
                <div className="flex justify-between">
                  <div>
                    <div className="font-medium">{r.courseName}</div>
                    <div className="text-xs text-ink/60">{r.date} · {r.status}</div>
                  </div>
                  <div className="text-xl font-semibold">{r.totalScore ?? '–'}</div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
