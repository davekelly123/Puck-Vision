import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Check, X } from 'lucide-react';
import { api } from '@/api/client';
import type { Hole, HoleTemplate, Round, RoundStats } from '@/lib/types';

interface RoundResponse {
  round: Round;
  holes: Hole[];
  stats: RoundStats;
  templates: HoleTemplate[];
}

interface HolePayload {
  score: number;
  putts: number;
  fairwayHit: boolean | null;
  fairwayMissDirection: 'left' | 'right' | null;
  gir: boolean;
  obCount: number;
  upAndDownAttempted: boolean;
  upAndDownSuccess: boolean | null;
}

function emptyEntry(par: 3 | 4 | 5): HolePayload {
  return {
    score: par,
    putts: 2,
    fairwayHit: par === 3 ? null : null,
    fairwayMissDirection: null,
    gir: false,
    obCount: 0,
    upAndDownAttempted: false,
    upAndDownSuccess: null,
  };
}

export function ActiveRound() {
  const { roundId } = useParams<{ roundId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<RoundResponse | null>(null);
  const [holeNumber, setHoleNumber] = useState(1);
  const [entry, setEntry] = useState<HolePayload | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    if (!roundId) return;
    const fresh = await api.get<RoundResponse>(`/rounds/${roundId}`);
    setData(fresh);
  }, [roundId]);

  useEffect(() => { reload(); }, [reload]);

  const template = useMemo(
    () => data?.templates.find((t) => t.number === holeNumber),
    [data, holeNumber],
  );
  const existing = useMemo(
    () => data?.holes.find((h) => h.holeNumber === holeNumber),
    [data, holeNumber],
  );

  useEffect(() => {
    if (!template) return;
    if (existing) {
      setEntry({
        score: existing.score,
        putts: existing.putts,
        fairwayHit: existing.fairwayHit,
        fairwayMissDirection: existing.fairwayMissDirection,
        gir: existing.gir,
        obCount: existing.obCount,
        upAndDownAttempted: existing.upAndDownAttempted,
        upAndDownSuccess: existing.upAndDownSuccess,
      });
    } else {
      setEntry(emptyEntry(template.par));
    }
  }, [template, existing]);

  if (!data || !template || !entry) {
    return <div className="text-ink/60">Loading round…</div>;
  }

  const round = data.round;

  async function save(advance: 'next' | 'stay' = 'stay') {
    if (!roundId) return;
    setSaving(true);
    try {
      await api.put<Hole>(`/rounds/${roundId}/holes/${holeNumber}`, entry);
      await reload();
      if (advance === 'next' && holeNumber < 18) setHoleNumber(holeNumber + 1);
    } finally {
      setSaving(false);
    }
  }

  async function complete() {
    if (!roundId) return;
    setSaving(true);
    try {
      await api.post(`/rounds/${roundId}/complete`);
      navigate(`/stats/rounds/${roundId}`);
    } finally {
      setSaving(false);
    }
  }

  const par = template.par;
  const stepperClass = 'flex items-center gap-2';

  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-center justify-between">
        <Link to="/caddie" className="text-ink/60 text-sm">← Exit</Link>
        <div className="text-center">
          <div className="text-xs text-ink/60">{round.courseName}</div>
          <div className="font-semibold">Hole {holeNumber} of 18</div>
        </div>
        <div className="text-sm text-ink/60">{data.stats.totalScore || '–'}</div>
      </header>

      <div className="card">
        <div className="flex justify-between items-center">
          <div>
            <div className="text-xs text-ink/60">Par {par}{template.yardage ? ` · ${template.yardage}y` : ''}</div>
            <div className="text-lg font-semibold">Hole {holeNumber}</div>
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary px-3" disabled={holeNumber === 1} onClick={() => setHoleNumber(holeNumber - 1)}>
              <ChevronLeft size={20} />
            </button>
            <button className="btn-secondary px-3" disabled={holeNumber === 18} onClick={() => setHoleNumber(holeNumber + 1)}>
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>

      <div className="card space-y-4">
        <div>
          <label className="label">Score</label>
          <div className={stepperClass}>
            <button className="btn-secondary px-4" onClick={() => setEntry({ ...entry, score: Math.max(1, entry.score - 1) })}>−</button>
            <div className="text-3xl font-bold tabular-nums w-16 text-center">{entry.score}</div>
            <button className="btn-secondary px-4" onClick={() => setEntry({ ...entry, score: Math.min(15, entry.score + 1) })}>+</button>
            <span className="ml-2 text-sm text-ink/60">{entry.score - par > 0 ? `+${entry.score - par}` : entry.score - par}</span>
          </div>
        </div>

        <div>
          <label className="label">Putts</label>
          <div className={stepperClass}>
            <button className="btn-secondary px-4" onClick={() => setEntry({ ...entry, putts: Math.max(0, entry.putts - 1) })}>−</button>
            <div className="text-3xl font-bold tabular-nums w-16 text-center">{entry.putts}</div>
            <button className="btn-secondary px-4" onClick={() => setEntry({ ...entry, putts: Math.min(10, entry.putts + 1) })}>+</button>
          </div>
        </div>

        {par !== 3 && (
          <div>
            <label className="label">Fairway</label>
            <div className="flex gap-2">
              <button
                className={`flex-1 rounded-xl py-2 font-medium border ${entry.fairwayHit === true ? 'bg-primary text-white border-primary' : 'border-ink/10'}`}
                onClick={() => setEntry({ ...entry, fairwayHit: true, fairwayMissDirection: null })}
              >Hit</button>
              <button
                className={`flex-1 rounded-xl py-2 font-medium border ${entry.fairwayHit === false && entry.fairwayMissDirection === 'left' ? 'bg-danger text-white border-danger' : 'border-ink/10'}`}
                onClick={() => setEntry({ ...entry, fairwayHit: false, fairwayMissDirection: 'left' })}
              >Miss L</button>
              <button
                className={`flex-1 rounded-xl py-2 font-medium border ${entry.fairwayHit === false && entry.fairwayMissDirection === 'right' ? 'bg-danger text-white border-danger' : 'border-ink/10'}`}
                onClick={() => setEntry({ ...entry, fairwayHit: false, fairwayMissDirection: 'right' })}
              >Miss R</button>
            </div>
          </div>
        )}

        <div>
          <label className="label">Green in regulation</label>
          <div className="flex gap-2">
            <button
              className={`flex-1 rounded-xl py-2 font-medium border ${entry.gir ? 'bg-primary text-white border-primary' : 'border-ink/10'}`}
              onClick={() => setEntry({ ...entry, gir: true })}
            >
              <Check className="inline" size={18} /> GIR
            </button>
            <button
              className={`flex-1 rounded-xl py-2 font-medium border ${!entry.gir ? 'bg-ink/10 border-ink/10' : 'border-ink/10'}`}
              onClick={() => setEntry({ ...entry, gir: false })}
            >
              <X className="inline" size={18} /> Missed
            </button>
          </div>
        </div>

        <div>
          <label className="label">OB</label>
          <div className={stepperClass}>
            <button className="btn-secondary px-4" onClick={() => setEntry({ ...entry, obCount: Math.max(0, entry.obCount - 1) })}>−</button>
            <div className="text-2xl font-bold tabular-nums w-16 text-center">{entry.obCount}</div>
            <button className="btn-secondary px-4" onClick={() => setEntry({ ...entry, obCount: entry.obCount + 1 })}>+</button>
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        <button className="btn-secondary flex-1" disabled={saving} onClick={() => save('stay')}>Save</button>
        <button className="btn-primary flex-1" disabled={saving} onClick={() => save('next')}>
          {holeNumber < 18 ? 'Save & next' : 'Save'}
        </button>
      </div>

      <button className="btn-secondary w-full" disabled={saving} onClick={complete}>
        End round
      </button>

      <div className="card text-sm">
        <div className="flex justify-between"><span className="text-ink/60">Score so far</span><span className="font-semibold">{data.stats.totalScore || 0}</span></div>
        <div className="flex justify-between"><span className="text-ink/60">Putts</span><span>{data.stats.totalPutts || 0}</span></div>
        <div className="flex justify-between"><span className="text-ink/60">FIR</span><span>{data.stats.fairwaysHit}/{data.stats.fairwaysAttempted}</span></div>
        <div className="flex justify-between"><span className="text-ink/60">GIR</span><span>{data.stats.greensInRegulation}/{data.holes.length}</span></div>
      </div>
    </div>
  );
}
