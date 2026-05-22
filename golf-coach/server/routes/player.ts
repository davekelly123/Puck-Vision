import { Router } from 'express';
import { db } from '../db';
import { mapPlayer, mapClub, type PlayerRow, type ClubRow } from '../lib/rowMappers';

export const playerRouter = Router();

function loadProfile() {
  const row = db.prepare('SELECT * FROM player_profile WHERE id = 1').get() as PlayerRow | undefined;
  if (!row) return null;
  const bag = (db.prepare('SELECT * FROM clubs ORDER BY sort_order ASC').all() as ClubRow[]).map(mapClub);
  return mapPlayer(row, bag);
}

playerRouter.get('/', (_req, res) => {
  const profile = loadProfile();
  if (!profile) return res.status(404).json({ error: 'Player profile not found. Run npm run db:seed.' });
  res.json(profile);
});

playerRouter.patch('/', (req, res) => {
  const existing = loadProfile();
  if (!existing) return res.status(404).json({ error: 'Player profile not found.' });

  const {
    name = existing.name,
    handedness = existing.handedness,
    currentHandicap = existing.currentHandicap,
    goalHandicapShortTerm = existing.goalHandicapShortTerm,
    goalHandicapLongTerm = existing.goalHandicapLongTerm,
    knownFaults = existing.knownFaults,
  } = req.body ?? {};

  if (!['right', 'left'].includes(handedness)) {
    return res.status(400).json({ error: 'handedness must be right or left' });
  }
  if (typeof currentHandicap !== 'number' || currentHandicap < 0 || currentHandicap > 54) {
    return res.status(400).json({ error: 'currentHandicap must be 0–54' });
  }

  db.prepare(`
    UPDATE player_profile
    SET name = ?, handedness = ?, current_handicap = ?, goal_handicap_short_term = ?, goal_handicap_long_term = ?, known_faults = ?, updated_at = ?
    WHERE id = 1
  `).run(
    name,
    handedness,
    currentHandicap,
    goalHandicapShortTerm,
    goalHandicapLongTerm,
    JSON.stringify(knownFaults),
    new Date().toISOString(),
  );

  res.json(loadProfile());
});
