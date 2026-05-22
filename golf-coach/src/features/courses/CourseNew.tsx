import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '@/api/client';
import type { Course, HoleTemplate } from '@/lib/types';

function defaultHoles(): HoleTemplate[] {
  return Array.from({ length: 18 }, (_, i) => ({ number: i + 1, par: 4 as 3 | 4 | 5, yardage: undefined }));
}

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function CourseNew() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [holes, setHoles] = useState<HoleTemplate[]>(defaultHoles());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const totalPar = holes.reduce((sum, h) => sum + h.par, 0);

  function updateHole(idx: number, patch: Partial<HoleTemplate>) {
    setHoles(holes.map((h, i) => (i === idx ? { ...h, ...patch } : h)));
  }

  async function submit() {
    if (!name.trim()) return setError('Name required');
    const id = slugify(name);
    if (!id) return setError('Name must include letters or digits');
    setBusy(true);
    setError(null);
    try {
      await api.post<Course>('/courses', {
        id,
        name: name.trim(),
        location: location.trim() || undefined,
        par: totalPar,
        holes,
      });
      navigate(`/courses/${id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Link to="/courses" className="text-sm text-ink/60">← Courses</Link>
      <h1 className="text-2xl font-bold">Add course</h1>
      <div>
        <label className="label">Name</label>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className="label">Location</label>
        <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
      </div>
      <div className="card">
        <div className="flex justify-between mb-2"><span className="font-semibold">Hole layout</span><span className="text-sm text-ink/60">Par {totalPar}</span></div>
        <div className="grid grid-cols-3 gap-2">
          {holes.map((h, i) => (
            <div key={h.number} className="border border-ink/10 rounded-xl p-2">
              <div className="text-xs text-ink/60">Hole {h.number}</div>
              <select
                className="input mt-1 py-1"
                value={h.par}
                onChange={(e) => updateHole(i, { par: Number(e.target.value) as 3 | 4 | 5 })}
              >
                <option value={3}>Par 3</option>
                <option value={4}>Par 4</option>
                <option value={5}>Par 5</option>
              </select>
              <input
                className="input mt-1 py-1"
                type="number"
                inputMode="numeric"
                placeholder="Yards"
                value={h.yardage ?? ''}
                onChange={(e) => updateHole(i, { yardage: e.target.value ? Number(e.target.value) : undefined })}
              />
            </div>
          ))}
        </div>
      </div>
      {error && <p className="text-danger text-sm">{error}</p>}
      <button className="btn-primary w-full" disabled={busy} onClick={submit}>Save course</button>
    </div>
  );
}
