import type { Course, HoleTemplate, Hole, Round, Club, PlayerProfile } from '../../src/lib/types';

export interface PlayerRow {
  id: number;
  name: string;
  handedness: 'right' | 'left';
  current_handicap: number;
  goal_handicap_short_term: number;
  goal_handicap_long_term: number;
  known_faults: string;
  created_at: string;
  updated_at: string;
}

export interface ClubRow {
  id: string;
  name: string;
  type: Club['type'];
  loft: number | null;
  in_bag: number;
  sort_order: number;
}

export function mapClub(row: ClubRow): Club {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    loft: row.loft ?? undefined,
    inBag: row.in_bag === 1,
  };
}

export function mapPlayer(row: PlayerRow, bag: Club[]): PlayerProfile {
  return {
    id: row.id,
    name: row.name,
    handedness: row.handedness,
    currentHandicap: row.current_handicap,
    goalHandicapShortTerm: row.goal_handicap_short_term,
    goalHandicapLongTerm: row.goal_handicap_long_term,
    knownFaults: JSON.parse(row.known_faults || '[]'),
    bag,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface CourseRow {
  id: string;
  name: string;
  location: string | null;
  par: number;
}

export interface HoleTemplateRow {
  course_id: string;
  hole_number: number;
  par: 3 | 4 | 5;
  yardage: number | null;
  notes: string | null;
}

export function mapCourse(row: CourseRow, holes: HoleTemplate[]): Course {
  return {
    id: row.id,
    name: row.name,
    location: row.location ?? undefined,
    par: row.par,
    holes,
  };
}

export function mapHoleTemplate(row: HoleTemplateRow): HoleTemplate {
  return {
    number: row.hole_number,
    par: row.par,
    yardage: row.yardage ?? undefined,
    notes: row.notes ?? undefined,
  };
}

export interface RoundRow {
  id: string;
  course_id: string;
  course_name?: string;
  date: string;
  tee: string | null;
  total_score: number | null;
  total_putts: number | null;
  fairways_hit: number | null;
  greens_in_regulation: number | null;
  three_putt_count: number;
  blow_up_hole_count: number;
  status: 'in_progress' | 'complete' | 'abandoned';
  mental_state_id: string | null;
  created_at: string;
  completed_at: string | null;
}

export function mapRound(row: RoundRow): Round {
  return {
    id: row.id,
    courseId: row.course_id,
    courseName: row.course_name,
    date: row.date,
    tee: row.tee ?? undefined,
    totalScore: row.total_score,
    totalPutts: row.total_putts,
    fairwaysHit: row.fairways_hit,
    greensInRegulation: row.greens_in_regulation,
    threePuttCount: row.three_putt_count,
    blowUpHoleCount: row.blow_up_hole_count,
    status: row.status,
    mentalStateId: row.mental_state_id,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

export interface HoleRow {
  id: string;
  round_id: string;
  hole_number: number;
  par: 3 | 4 | 5;
  score: number;
  fairway_hit: number | null;
  fairway_miss_direction: 'left' | 'right' | null;
  gir: number;
  putts: number;
  ob_count: number;
  up_and_down_attempted: number;
  up_and_down_success: number | null;
  notes: string | null;
}

export function mapHole(row: HoleRow): Hole {
  return {
    id: row.id,
    roundId: row.round_id,
    holeNumber: row.hole_number,
    par: row.par,
    score: row.score,
    fairwayHit: row.fairway_hit === null ? null : row.fairway_hit === 1,
    fairwayMissDirection: row.fairway_miss_direction,
    gir: row.gir === 1,
    putts: row.putts,
    obCount: row.ob_count,
    upAndDownAttempted: row.up_and_down_attempted === 1,
    upAndDownSuccess: row.up_and_down_success === null ? null : row.up_and_down_success === 1,
    notes: row.notes ?? undefined,
  };
}
