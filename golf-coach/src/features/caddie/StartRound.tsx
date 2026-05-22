import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '@/api/client';
import type { Course, Round } from '@/lib/types';

export function StartRound() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState<string>('');
  const [tee, setTee] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<Course[]>('/courses').then((cs) => {
      setCourses(cs);
      if (cs[0]) setCourseId(cs[0].id);
    });
  }, []);

  async function submit() {
    if (!courseId) return;
    setBusy(true);
    setError(null);
    try {
      const round = await api.post<Round>('/rounds', { courseId, tee, date });
      navigate(`/caddie/round/${round.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">New round</h1>
      <div>
        <label className="label">Course</label>
        <select className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {courses.length === 0 && (
          <p className="text-sm text-ink/60 mt-2">
            No courses yet. <Link to="/courses/new" className="text-primary">Add one</Link>.
          </p>
        )}
      </div>
      <div>
        <label className="label">Date</label>
        <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div>
        <label className="label">Tee (optional)</label>
        <input className="input" value={tee} onChange={(e) => setTee(e.target.value)} placeholder="e.g. White" />
      </div>
      {error && <p className="text-danger text-sm">{error}</p>}
      <button className="btn-primary w-full" disabled={!courseId || busy} onClick={submit}>
        {busy ? 'Starting…' : 'Start round'}
      </button>
    </div>
  );
}
