import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db, tx } from '../db';
import {
  mapRound,
  mapHole,
  mapHoleTemplate,
  type RoundRow,
  type HoleRow,
  type HoleTemplateRow,
} from '../lib/rowMappers';
import { computeRoundStats, computeAggregateStats } from '../lib/stats';

export const roundsRouter = Router();

function loadHoles(roundId: string) {
  const rows = db.prepare('SELECT * FROM holes WHERE round_id = ? ORDER BY hole_number ASC').all(roundId) as HoleRow[];
  return rows.map(mapHole);
}

function loadRoundRow(id: string): RoundRow | undefined {
  return db.prepare(`
    SELECT rounds.*, courses.name AS course_name
    FROM rounds JOIN courses ON courses.id = rounds.course_id
    WHERE rounds.id = ?
  `).get(id) as RoundRow | undefined;
}

function refreshRoundAggregates(roundId: string) {
  const holes = loadHoles(roundId);
  const row = loadRoundRow(roundId);
  if (!row) return;
  const stats = computeRoundStats(mapRound(row), holes);
  db.prepare(`
    UPDATE rounds
    SET total_score = ?, total_putts = ?, fairways_hit = ?, greens_in_regulation = ?, three_putt_count = ?, blow_up_hole_count = ?
    WHERE id = ?
  `).run(
    stats.totalScore || null,
    stats.totalPutts || null,
    stats.fairwaysAttempted ? stats.fairwaysHit : null,
    holes.length ? stats.greensInRegulation : null,
    stats.threePuttCount,
    stats.blowUpHoleCount,
    roundId,
  );
}

roundsRouter.get('/', (_req, res) => {
  const rows = db.prepare(`
    SELECT rounds.*, courses.name AS course_name
    FROM rounds JOIN courses ON courses.id = rounds.course_id
    ORDER BY rounds.date DESC, rounds.created_at DESC
  `).all() as RoundRow[];
  res.json(rows.map(mapRound));
});

roundsRouter.get('/aggregate', (_req, res) => {
  const rows = db.prepare(`SELECT rounds.*, courses.name AS course_name FROM rounds JOIN courses ON courses.id = rounds.course_id`).all() as RoundRow[];
  const withHoles = rows.map((r) => ({ ...mapRound(r), holes: loadHoles(r.id) }));
  res.json(computeAggregateStats(withHoles));
});

roundsRouter.get('/:id', (req, res) => {
  const row = loadRoundRow(req.params.id);
  if (!row) return res.status(404).json({ error: 'Round not found' });
  const round = mapRound(row);
  const holes = loadHoles(round.id);
  const stats = computeRoundStats(round, holes);
  const templates = (db.prepare(
    'SELECT * FROM hole_templates WHERE course_id = ? ORDER BY hole_number ASC',
  ).all(round.courseId) as HoleTemplateRow[]).map(mapHoleTemplate);
  res.json({ round, holes, stats, templates });
});

roundsRouter.post('/', (req, res) => {
  const { courseId, date, tee } = req.body ?? {};
  if (!courseId) return res.status(400).json({ error: 'courseId required' });
  const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);
  if (!course) return res.status(404).json({ error: 'Course not found' });
  const id = randomUUID();
  const now = new Date().toISOString();
  const roundDate = (date ?? now).slice(0, 10);
  db.prepare(`
    INSERT INTO rounds (id, course_id, date, tee, status, three_putt_count, blow_up_hole_count, created_at)
    VALUES (?, ?, ?, ?, 'in_progress', 0, 0, ?)
  `).run(id, courseId, roundDate, tee ?? null, now);
  const row = loadRoundRow(id)!;
  res.status(201).json(mapRound(row));
});

roundsRouter.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM rounds WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

roundsRouter.post('/:id/complete', (req, res) => {
  const row = loadRoundRow(req.params.id);
  if (!row) return res.status(404).json({ error: 'Round not found' });
  refreshRoundAggregates(req.params.id);
  db.prepare("UPDATE rounds SET status = 'complete', completed_at = ? WHERE id = ?").run(
    new Date().toISOString(), req.params.id,
  );
  res.json(mapRound(loadRoundRow(req.params.id)!));
});

roundsRouter.post('/:id/abandon', (req, res) => {
  const row = loadRoundRow(req.params.id);
  if (!row) return res.status(404).json({ error: 'Round not found' });
  db.prepare("UPDATE rounds SET status = 'abandoned' WHERE id = ?").run(req.params.id);
  res.json(mapRound(loadRoundRow(req.params.id)!));
});

// Holes -----------------------------------------------------------

roundsRouter.put('/:id/holes/:holeNumber', (req, res) => {
  const round = loadRoundRow(req.params.id);
  if (!round) return res.status(404).json({ error: 'Round not found' });
  const holeNumber = Number(req.params.holeNumber);
  if (!Number.isInteger(holeNumber) || holeNumber < 1 || holeNumber > 18) {
    return res.status(400).json({ error: 'Invalid hole number' });
  }
  const tmpl = db.prepare(
    'SELECT * FROM hole_templates WHERE course_id = ? AND hole_number = ?',
  ).get(round.course_id, holeNumber) as HoleTemplateRow | undefined;
  if (!tmpl) return res.status(404).json({ error: 'No hole template for this course' });

  const {
    score,
    fairwayHit = null,
    fairwayMissDirection = null,
    gir = false,
    putts,
    obCount = 0,
    upAndDownAttempted = false,
    upAndDownSuccess = null,
    notes = null,
  } = req.body ?? {};

  if (typeof score !== 'number' || score < 1 || score > 15) {
    return res.status(400).json({ error: 'score must be 1–15' });
  }
  if (typeof putts !== 'number' || putts < 0 || putts > 10) {
    return res.status(400).json({ error: 'putts must be 0–10' });
  }

  const existing = db.prepare(
    'SELECT id FROM holes WHERE round_id = ? AND hole_number = ?',
  ).get(req.params.id, holeNumber) as { id: string } | undefined;

  const id = existing?.id ?? randomUUID();

  tx(() => {
    if (existing) {
      db.prepare(`
        UPDATE holes
        SET par = ?, score = ?, fairway_hit = ?, fairway_miss_direction = ?, gir = ?, putts = ?, ob_count = ?, up_and_down_attempted = ?, up_and_down_success = ?, notes = ?
        WHERE id = ?
      `).run(
        tmpl.par,
        score,
        fairwayHit === null ? null : fairwayHit ? 1 : 0,
        fairwayMissDirection,
        gir ? 1 : 0,
        putts,
        obCount,
        upAndDownAttempted ? 1 : 0,
        upAndDownSuccess === null ? null : upAndDownSuccess ? 1 : 0,
        notes,
        id,
      );
    } else {
      db.prepare(`
        INSERT INTO holes (id, round_id, hole_number, par, score, fairway_hit, fairway_miss_direction, gir, putts, ob_count, up_and_down_attempted, up_and_down_success, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        req.params.id,
        holeNumber,
        tmpl.par,
        score,
        fairwayHit === null ? null : fairwayHit ? 1 : 0,
        fairwayMissDirection,
        gir ? 1 : 0,
        putts,
        obCount,
        upAndDownAttempted ? 1 : 0,
        upAndDownSuccess === null ? null : upAndDownSuccess ? 1 : 0,
        notes,
      );
    }
    refreshRoundAggregates(req.params.id);
  });

  const holeRow = db.prepare('SELECT * FROM holes WHERE id = ?').get(id) as HoleRow;
  res.json(mapHole(holeRow));
});

roundsRouter.delete('/:id/holes/:holeNumber', (req, res) => {
  const holeNumber = Number(req.params.holeNumber);
  tx(() => {
    db.prepare('DELETE FROM holes WHERE round_id = ? AND hole_number = ?').run(req.params.id, holeNumber);
    refreshRoundAggregates(req.params.id);
  });
  res.status(204).end();
});
