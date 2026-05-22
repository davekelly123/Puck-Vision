import { randomUUID } from 'node:crypto';
import { db, tx } from '../db';

const now = new Date().toISOString();

interface SeedClub {
  id: string;
  name: string;
  type: 'driver' | 'wood' | 'iron' | 'wedge' | 'putter';
  loft?: number;
  sort_order: number;
}

const BAG: SeedClub[] = [
  { id: 'driver', name: 'Driver', type: 'driver', loft: 10.5, sort_order: 0 },
  { id: '3w', name: '3-wood', type: 'wood', loft: 15, sort_order: 1 },
  { id: '5w', name: '5-wood', type: 'wood', loft: 19, sort_order: 2 },
  { id: '3i', name: '3-iron', type: 'iron', loft: 21, sort_order: 3 },
  { id: '4i', name: '4-iron', type: 'iron', loft: 24, sort_order: 4 },
  { id: '5i', name: '5-iron', type: 'iron', loft: 27, sort_order: 5 },
  { id: '6i', name: '6-iron', type: 'iron', loft: 30, sort_order: 6 },
  { id: '7i', name: '7-iron', type: 'iron', loft: 34, sort_order: 7 },
  { id: '8i', name: '8-iron', type: 'iron', loft: 38, sort_order: 8 },
  { id: '9i', name: '9-iron', type: 'iron', loft: 42, sort_order: 9 },
  { id: 'pw', name: 'Pitching wedge', type: 'wedge', loft: 46, sort_order: 10 },
  { id: '56', name: '56°', type: 'wedge', loft: 56, sort_order: 11 },
  { id: 'sw', name: 'Sand wedge', type: 'wedge', loft: 58, sort_order: 12 },
  { id: 'putter', name: 'Putter', type: 'putter', sort_order: 13 },
];

interface SeedCourse {
  id: string;
  name: string;
  location?: string;
  par: number;
  holes: Array<{ number: number; par: 3 | 4 | 5; yardage?: number }>;
}

function genericHoles(pars: (3 | 4 | 5)[]): SeedCourse['holes'] {
  return pars.map((par, i) => ({ number: i + 1, par, yardage: par === 3 ? 165 : par === 5 ? 510 : 380 }));
}

const COURSES: SeedCourse[] = [
  {
    id: 'raffeen-creek',
    name: 'Raffeen Creek',
    location: 'Cork, Ireland',
    par: 70,
    holes: genericHoles([4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 4, 3, 4, 5, 4, 3, 4, 4]),
  },
  {
    id: 'mahon',
    name: 'Mahon',
    location: 'Cork, Ireland',
    par: 71,
    holes: genericHoles([4, 5, 4, 3, 4, 4, 4, 3, 4, 4, 4, 5, 3, 4, 4, 4, 3, 5]),
  },
  {
    id: 'clonakilty',
    name: 'Clonakilty',
    location: 'Cork, Ireland',
    par: 72,
    holes: genericHoles([4, 4, 5, 4, 3, 4, 4, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 4]),
  },
];

interface SeedHole {
  number: number;
  par: 3 | 4 | 5;
  score: number;
  fairwayHit: boolean | null;
  fairwayMissDirection: 'left' | 'right' | null;
  gir: boolean;
  putts: number;
  obCount: number;
}

// Hand-built realistic-ish hole splits that sum to the target totals.
function buildHoles(course: SeedCourse, scores: number[], putts: number[]): SeedHole[] {
  return course.holes.map((tmpl, i) => {
    const score = scores[i];
    const putt = putts[i];
    const par = tmpl.par;
    const overPar = score - par;
    const isPar3 = par === 3;
    const fairwayHit = isPar3 ? null : overPar <= 0;
    const gir = score - putt <= par - 2;
    const obCount = overPar >= 3 ? 1 : 0;
    return {
      number: tmpl.number,
      par,
      score,
      fairwayHit,
      fairwayMissDirection: fairwayHit === false ? (i % 2 === 0 ? 'left' : 'right') : null,
      gir,
      putts: putt,
      obCount,
    };
  });
}

const raffeenCreek = COURSES[0];
const mahon = COURSES[1];
const clonakilty = COURSES[2];

const ROUND_SEEDS = [
  {
    courseId: raffeenCreek.id,
    date: '2025-09-02',
    holes: buildHoles(
      raffeenCreek,
      [5, 6, 4, 6, 7, 5, 4, 5, 6, 5, 5, 4, 6, 7, 5, 4, 6, 4], // total 94
      [2, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 3, 2, 2, 2, 2], // total 40
    ),
  },
  {
    courseId: mahon.id,
    date: '2025-06-02',
    holes: buildHoles(
      mahon,
      [5, 6, 5, 4, 5, 5, 5, 4, 5, 5, 5, 6, 4, 5, 5, 5, 4, 8], // total 91
      [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1], // total 35
    ),
  },
  {
    courseId: clonakilty.id,
    date: '2025-05-17',
    holes: buildHoles(
      clonakilty,
      [5, 5, 6, 5, 4, 5, 5, 5, 7, 5, 4, 5, 6, 5, 5, 4, 5, 6], // total 92
      [2, 2, 2, 2, 2, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 2, 2], // total 38
    ),
  },
];

interface SeedDrill {
  id: string;
  code: string;
  title: string;
  description: string;
  successCriteria: string;
}

const DRILLS: SeedDrill[] = [
  {
    id: 'p1a',
    code: 'P1a',
    title: 'Square face setup drill',
    description: '50 balls with 7-iron, full pre-shot routine on every shot. Camera behind to check clubface alignment.',
    successCriteria: '30 of 50 balls start within 5 yards of intended aim line.',
  },
  {
    id: 'p1b',
    code: 'P1b',
    title: 'Ladder putting drill',
    description: 'Putt from 10, 20, 30 and 40 feet — 4 balls each distance, 4 sets. Carpet drill, 3x per week.',
    successCriteria: '3 of 4 putts finish inside 3 feet at every distance by week 4.',
  },
];

tx(() => {
  // Clear in FK-safe order
  db.prepare('DELETE FROM holes').run();
  db.prepare('DELETE FROM rounds').run();
  db.prepare('DELETE FROM range_shots').run();
  db.prepare('DELETE FROM range_sessions').run();
  db.prepare('DELETE FROM drill_sessions').run();
  db.prepare('DELETE FROM drills').run();
  db.prepare('DELETE FROM hole_templates').run();
  db.prepare('DELETE FROM courses').run();
  db.prepare('DELETE FROM club_profiles').run();
  db.prepare('DELETE FROM clubs').run();
  db.prepare('DELETE FROM handicap_entries').run();
  db.prepare('DELETE FROM mental_states').run();
  db.prepare('DELETE FROM player_profile').run();
  db.prepare(`
    INSERT INTO player_profile (id, name, handedness, current_handicap, goal_handicap_short_term, goal_handicap_long_term, known_faults, created_at, updated_at)
    VALUES (1, ?, 'right', 20, 16, 12, ?, ?, ?)
  `).run(
    'Player',
    JSON.stringify(['OTT path', 'closed face at address', 'pull-draw']),
    now,
    now,
  );

  // Bag
  const insertClub = db.prepare('INSERT INTO clubs (id, name, type, loft, in_bag, sort_order) VALUES (?, ?, ?, ?, 1, ?)');
  for (const c of BAG) insertClub.run(c.id, c.name, c.type, c.loft ?? null, c.sort_order);

  // Initial empty club profiles
  const insertCp = db.prepare(`
    INSERT INTO club_profiles (club_id, average_carry, min_carry, max_carry, data_points, updated_at)
    VALUES (?, NULL, NULL, NULL, 0, ?)
    ON CONFLICT(club_id) DO NOTHING
  `);
  for (const c of BAG) insertCp.run(c.id, now);

  // Courses + holes
  const insertCourse = db.prepare('INSERT INTO courses (id, name, location, par) VALUES (?, ?, ?, ?)');
  const insertHoleTemplate = db.prepare(
    'INSERT INTO hole_templates (course_id, hole_number, par, yardage) VALUES (?, ?, ?, ?)',
  );
  for (const c of COURSES) {
    insertCourse.run(c.id, c.name, c.location ?? null, c.par);
    for (const h of c.holes) insertHoleTemplate.run(c.id, h.number, h.par, h.yardage ?? null);
  }

  // Rounds + holes
  const insertRound = db.prepare(`
    INSERT INTO rounds (id, course_id, date, tee, total_score, total_putts, fairways_hit, greens_in_regulation, three_putt_count, blow_up_hole_count, status, created_at, completed_at)
    VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, 'complete', ?, ?)
  `);
  const insertHole = db.prepare(`
    INSERT INTO holes (id, round_id, hole_number, par, score, fairway_hit, fairway_miss_direction, gir, putts, ob_count, up_and_down_attempted, up_and_down_success)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL)
  `);

  for (const r of ROUND_SEEDS) {
    const id = randomUUID();
    const totalScore = r.holes.reduce((sum, h) => sum + h.score, 0);
    const totalPutts = r.holes.reduce((sum, h) => sum + h.putts, 0);
    const par3Count = r.holes.filter((h) => h.par !== 3).length;
    const fairwaysHit = r.holes.filter((h) => h.fairwayHit === true).length;
    const gir = r.holes.filter((h) => h.gir).length;
    const threePutts = r.holes.filter((h) => h.putts >= 3).length;
    const blowUps = r.holes.filter((h) => h.score - h.par >= 3).length;
    insertRound.run(
      id, r.courseId, r.date,
      totalScore, totalPutts, fairwaysHit, gir, threePutts, blowUps,
      r.date + 'T12:00:00.000Z', r.date + 'T18:00:00.000Z',
    );
    for (const h of r.holes) {
      insertHole.run(
        randomUUID(), id, h.number, h.par, h.score,
        h.fairwayHit === null ? null : (h.fairwayHit ? 1 : 0),
        h.fairwayMissDirection,
        h.gir ? 1 : 0,
        h.putts,
        h.obCount,
      );
    }
    console.log(`Seeded round: ${r.courseId} ${r.date} → score ${totalScore} putts ${totalPutts} FIR ${fairwaysHit}/${par3Count} GIR ${gir}/18`);
  }

  // Drills
  const insertDrill = db.prepare(`
    INSERT INTO drills (id, code, title, description, success_criteria, status, prescribed_at, prescribed_by)
    VALUES (?, ?, ?, ?, ?, 'active', ?, 'manual')
  `);
  for (const d of DRILLS) {
    insertDrill.run(d.id, d.code, d.title, d.description, d.successCriteria, now);
  }

  // Initial handicap entry
  db.prepare('INSERT INTO handicap_entries (id, date, handicap, source) VALUES (?, ?, ?, ?)').run(
    randomUUID(), '2025-09-02', 20, 'manual',
  );
});

console.log('Seed complete.');
