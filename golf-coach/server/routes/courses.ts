import { Router } from 'express';
import { db, tx } from '../db';
import {
  mapCourse,
  mapHoleTemplate,
  type CourseRow,
  type HoleTemplateRow,
} from '../lib/rowMappers';

export const coursesRouter = Router();

function loadCourse(id: string) {
  const row = db.prepare('SELECT * FROM courses WHERE id = ?').get(id) as CourseRow | undefined;
  if (!row) return null;
  const holes = (db.prepare(
    'SELECT * FROM hole_templates WHERE course_id = ? ORDER BY hole_number ASC',
  ).all(id) as HoleTemplateRow[]).map(mapHoleTemplate);
  return mapCourse(row, holes);
}

coursesRouter.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM courses ORDER BY name ASC').all() as CourseRow[];
  res.json(rows.map((r) => mapCourse(r, [])));
});

coursesRouter.get('/:id', (req, res) => {
  const course = loadCourse(req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found' });
  res.json(course);
});

coursesRouter.post('/', (req, res) => {
  const { id, name, location, par, holes } = req.body ?? {};
  if (!id || !name || typeof par !== 'number' || !Array.isArray(holes) || holes.length !== 18) {
    return res.status(400).json({ error: 'id, name, par and 18 holes required' });
  }
  for (const h of holes) {
    if (![3, 4, 5].includes(h.par)) {
      return res.status(400).json({ error: `Invalid par on hole ${h.number}` });
    }
  }
  try {
    tx(() => {
      db.prepare('INSERT INTO courses (id, name, location, par) VALUES (?, ?, ?, ?)').run(
        id, name, location ?? null, par,
      );
      const ins = db.prepare(
        'INSERT INTO hole_templates (course_id, hole_number, par, yardage, notes) VALUES (?, ?, ?, ?, ?)',
      );
      for (const h of holes) {
        ins.run(id, h.number, h.par, h.yardage ?? null, h.notes ?? null);
      }
    });
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }
  res.status(201).json(loadCourse(id));
});

coursesRouter.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM courses WHERE id = ?').run(req.params.id);
  res.status(204).end();
});
