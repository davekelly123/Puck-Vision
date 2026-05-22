import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/api/client';
import type { Round } from '@/lib/types';

export function RoundsList() {
  const [rounds, setRounds] = useState<Round[]>([]);

  useEffect(() => {
    api.get<Round[]>('/rounds').then(setRounds);
  }, []);

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">All rounds</h1>
      <ul className="space-y-2">
        {rounds.map((r) => (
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
        {rounds.length === 0 && <li className="text-ink/60">No rounds yet.</li>}
      </ul>
    </div>
  );
}
