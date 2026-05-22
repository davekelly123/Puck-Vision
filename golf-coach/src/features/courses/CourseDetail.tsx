import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '@/api/client';
import type { Course } from '@/lib/types';

export function CourseDetail() {
  const { courseId } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<Course | null>(null);

  useEffect(() => {
    if (!courseId) return;
    api.get<Course>(`/courses/${courseId}`).then(setCourse);
  }, [courseId]);

  if (!course) return <div className="text-ink/60">Loading…</div>;

  return (
    <div className="space-y-4">
      <Link to="/courses" className="text-sm text-ink/60">← Courses</Link>
      <h1 className="text-2xl font-bold">{course.name}</h1>
      <p className="text-sm text-ink/60">{course.location} · Par {course.par}</p>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-ink/60 text-xs">
            <tr><th className="text-left">Hole</th><th>Par</th><th>Yards</th></tr>
          </thead>
          <tbody>
            {course.holes.map((h) => (
              <tr key={h.number} className="text-center border-t border-ink/5">
                <td className="text-left font-medium">{h.number}</td>
                <td>{h.par}</td>
                <td>{h.yardage ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
