import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { api } from '@/api/client';
import type { AggregateStats, Round } from '@/lib/types';

export function StatsOverview() {
  const [agg, setAgg] = useState<AggregateStats | null>(null);
  const [rounds, setRounds] = useState<Round[]>([]);

  useEffect(() => {
    api.get<AggregateStats>('/rounds/aggregate').then(setAgg);
    api.get<Round[]>('/rounds').then(setRounds);
  }, []);

  const chartData = [...rounds]
    .filter((r) => r.totalScore !== null)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({ date: r.date.slice(5), score: r.totalScore!, putts: r.totalPutts ?? 0 }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Stats</h1>
        <Link to="/stats/rounds" className="text-sm text-primary">All rounds →</Link>
      </div>

      {!agg || agg.roundsPlayed === 0 ? (
        <div className="card text-ink/60">No rounds logged yet.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Rounds" value={agg.roundsPlayed} />
            <Stat label="Score avg" value={agg.scoringAverage?.toFixed(1) ?? '–'} />
            <Stat label="Putts / rd" value={agg.averagePutts?.toFixed(1) ?? '–'} />
            <Stat label="FIR" value={`${agg.averageFirPct?.toFixed(0) ?? '–'}%`} />
            <Stat label="GIR" value={`${agg.averageGirPct?.toFixed(0) ?? '–'}%`} />
            <Stat label="3-putts / rd" value={agg.averageThreePutts?.toFixed(1) ?? '–'} />
            <Stat label="Blow-ups / rd" value={agg.averageBlowUps?.toFixed(1) ?? '–'} />
          </div>
          {agg.lowConfidence && (
            <div className="text-xs text-ink/50">Low confidence — fewer than 3 rounds logged.</div>
          )}
          {chartData.length >= 2 && (
            <div className="card">
              <div className="font-semibold mb-2">Score trend</div>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#0001" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} domain={['dataMin - 2', 'dataMax + 2']} />
                    <Tooltip />
                    <Line type="monotone" dataKey="score" stroke="#0F4C2C" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <div className="text-xs text-ink/60">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
