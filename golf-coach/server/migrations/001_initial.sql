-- Single-user golf coaching app. player_id is implicit (always 1).

CREATE TABLE IF NOT EXISTS player_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  handedness TEXT NOT NULL CHECK (handedness IN ('right','left')),
  current_handicap REAL NOT NULL,
  goal_handicap_short_term REAL NOT NULL,
  goal_handicap_long_term REAL NOT NULL,
  known_faults TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clubs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('driver','wood','iron','wedge','putter')),
  loft REAL,
  in_bag INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS club_profiles (
  club_id TEXT PRIMARY KEY REFERENCES clubs(id) ON DELETE CASCADE,
  average_carry REAL,
  min_carry REAL,
  max_carry REAL,
  data_points INTEGER NOT NULL DEFAULT 0,
  miss_pull REAL NOT NULL DEFAULT 0,
  miss_draw REAL NOT NULL DEFAULT 0,
  miss_straight REAL NOT NULL DEFAULT 0,
  miss_fade REAL NOT NULL DEFAULT 0,
  miss_slice REAL NOT NULL DEFAULT 0,
  miss_thin REAL NOT NULL DEFAULT 0,
  miss_fat REAL NOT NULL DEFAULT 0,
  miss_sky REAL NOT NULL DEFAULT 0,
  manual_override INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  par INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS hole_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  hole_number INTEGER NOT NULL CHECK (hole_number BETWEEN 1 AND 18),
  par INTEGER NOT NULL CHECK (par IN (3,4,5)),
  yardage INTEGER,
  notes TEXT,
  UNIQUE(course_id, hole_number)
);

CREATE TABLE IF NOT EXISTS mental_states (
  id TEXT PRIMARY KEY,
  round_id TEXT,
  confidence INTEGER NOT NULL CHECK (confidence BETWEEN 1 AND 5),
  focus INTEGER NOT NULL CHECK (focus BETWEEN 1 AND 5),
  sleep INTEGER NOT NULL CHECK (sleep BETWEEN 1 AND 5),
  stress INTEGER NOT NULL CHECK (stress BETWEEN 1 AND 5),
  physical INTEGER NOT NULL CHECK (physical BETWEEN 1 AND 5),
  logged_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id),
  date TEXT NOT NULL,
  tee TEXT,
  total_score INTEGER,
  total_putts INTEGER,
  fairways_hit INTEGER,
  greens_in_regulation INTEGER,
  three_putt_count INTEGER NOT NULL DEFAULT 0,
  blow_up_hole_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('in_progress','complete','abandoned')),
  mental_state_id TEXT REFERENCES mental_states(id),
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS rounds_date_idx ON rounds(date DESC);
CREATE INDEX IF NOT EXISTS rounds_course_idx ON rounds(course_id);

CREATE TABLE IF NOT EXISTS holes (
  id TEXT PRIMARY KEY,
  round_id TEXT NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  hole_number INTEGER NOT NULL CHECK (hole_number BETWEEN 1 AND 18),
  par INTEGER NOT NULL CHECK (par IN (3,4,5)),
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 15),
  fairway_hit INTEGER,
  fairway_miss_direction TEXT CHECK (fairway_miss_direction IN ('left','right') OR fairway_miss_direction IS NULL),
  gir INTEGER NOT NULL DEFAULT 0,
  putts INTEGER NOT NULL CHECK (putts BETWEEN 0 AND 10),
  ob_count INTEGER NOT NULL DEFAULT 0,
  up_and_down_attempted INTEGER NOT NULL DEFAULT 0,
  up_and_down_success INTEGER,
  notes TEXT,
  UNIQUE(round_id, hole_number)
);

CREATE INDEX IF NOT EXISTS holes_round_idx ON holes(round_id);

CREATE TABLE IF NOT EXISTS shots (
  id TEXT PRIMARY KEY,
  hole_id TEXT NOT NULL REFERENCES holes(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL,
  club TEXT,
  distance_estimate INTEGER,
  miss_type TEXT,
  result_location TEXT
);

CREATE TABLE IF NOT EXISTS range_sessions (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('in_progress','complete')),
  summary TEXT
);

CREATE TABLE IF NOT EXISTS range_shots (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES range_sessions(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL,
  club_id TEXT NOT NULL REFERENCES clubs(id),
  carry INTEGER NOT NULL,
  miss_type TEXT NOT NULL,
  note TEXT
);

CREATE INDEX IF NOT EXISTS range_shots_session_idx ON range_shots(session_id);
CREATE INDEX IF NOT EXISTS range_shots_club_idx ON range_shots(club_id);

CREATE TABLE IF NOT EXISTS drills (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  success_criteria TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','progressed','paused')),
  prescribed_at TEXT NOT NULL,
  prescribed_by TEXT NOT NULL CHECK (prescribed_by IN ('coaching_brain','manual'))
);

CREATE TABLE IF NOT EXISTS drill_sessions (
  id TEXT PRIMARY KEY,
  drill_id TEXT NOT NULL REFERENCES drills(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  reps_completed INTEGER NOT NULL DEFAULT 0,
  reps_success INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  status TEXT NOT NULL CHECK (status IN ('complete','incomplete'))
);

CREATE TABLE IF NOT EXISTS handicap_entries (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  handicap REAL NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('manual','computed'))
);

CREATE TABLE IF NOT EXISTS weekly_reports (
  id TEXT PRIMARY KEY,
  week_start TEXT NOT NULL,
  week_end TEXT NOT NULL,
  markdown TEXT NOT NULL,
  improved TEXT NOT NULL DEFAULT '[]',
  regressed TEXT NOT NULL DEFAULT '[]',
  focus TEXT NOT NULL DEFAULT '',
  drill_for_week TEXT,
  generated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS swing_media (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  filename TEXT NOT NULL,
  video_path TEXT NOT NULL,
  frame_paths TEXT NOT NULL DEFAULT '[]',
  session_type TEXT NOT NULL,
  club_id TEXT,
  drill_id TEXT,
  analysis TEXT
);

CREATE TABLE IF NOT EXISTS simulations (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id),
  date TEXT NOT NULL,
  mental_state_id TEXT,
  predicted_score_median INTEGER NOT NULL,
  predicted_score_low INTEGER NOT NULL,
  predicted_score_high INTEGER NOT NULL,
  per_hole_prediction TEXT NOT NULL,
  tips TEXT NOT NULL,
  compared_round_id TEXT
);
