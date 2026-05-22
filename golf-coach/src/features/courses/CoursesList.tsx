import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/api/client';
import type { Course } from '@/lib/types';

export function CoursesList() {
  const [courses, setCourses] = useState<Course[]>([]);

  useEffect(() => {
    api.get<Course[]>('/courses').then(setCourses);
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Courses</h1>
        <Link to="/courses/new" className="btn-primary text-sm">Add course</Link>
      </div>
      <ul className="space-y-2">
        {courses.map((c) => (
          <li key={c.id}>
            <Link to={`/courses/${c.id}`} className="card block hover:bg-primary/5">
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-ink/60">{c.location} · Par {c.par}</div>
            </Link>
          </li>
        ))}
        {courses.length === 0 && <li className="text-ink/60">No courses yet.</li>}
      </ul>
    </div>
  );
}
