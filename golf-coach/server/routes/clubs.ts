import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db } from '../db';
import { mapClub, type ClubRow } from '../lib/rowMappers';

export const clubsRouter = Router();

clubsRouter.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM clubs ORDER BY sort_order ASC').all() as ClubRow[];
  res.json(rows.map(mapClub));
});

clubsRouter.post('/', (req, res) => {
  const { name, type, loft, inBag = true } = req.body ?? {};
  if (!name || !type) return res.status(400).json({ error: 'name and type are required' });
  if (!['driver', 'wood', 'iron', 'wedge', 'putter'].includes(type)) {
    return res.status(400).json({ error: 'invalid club type' });
  }
  const id = randomUUID();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS max FROM clubs').get() as { max: number };
  db.prepare('INSERT INTO clubs (id, name, type, loft, in_bag, sort_order) VALUES (?, ?, ?, ?, ?, ?)').run(
    id, name, type, loft ?? null, inBag ? 1 : 0, maxOrder.max + 1,
  );
  db.prepare('INSERT INTO club_profiles (club_id, updated_at) VALUES (?, ?) ON CONFLICT(club_id) DO NOTHING').run(
    id, new Date().toISOString(),
  );
  const row = db.prepare('SELECT * FROM clubs WHERE id = ?').get(id) as ClubRow;
  res.status(201).json(mapClub(row));
});

clubsRouter.patch('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM clubs WHERE id = ?').get(req.params.id) as ClubRow | undefined;
  if (!existing) return res.status(404).json({ error: 'Club not found' });
  const {
    name = existing.name,
    type = existing.type,
    loft = existing.loft,
    inBag = existing.in_bag === 1,
  } = req.body ?? {};
  db.prepare('UPDATE clubs SET name = ?, type = ?, loft = ?, in_bag = ? WHERE id = ?').run(
    name, type, loft, inBag ? 1 : 0, req.params.id,
  );
  const row = db.prepare('SELECT * FROM clubs WHERE id = ?').get(req.params.id) as ClubRow;
  res.json(mapClub(row));
});

clubsRouter.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM clubs WHERE id = ?').run(req.params.id);
  res.status(204).end();
});
