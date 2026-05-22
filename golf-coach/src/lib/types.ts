export type Handedness = 'right' | 'left';

export type ClubType = 'driver' | 'wood' | 'iron' | 'wedge' | 'putter';

export interface Club {
  id: string;
  name: string;
  type: ClubType;
  loft?: number;
  inBag: boolean;
}

export interface PlayerProfile {
  id: number;
  name: string;
  handedness: Handedness;
  currentHandicap: number;
  goalHandicapShortTerm: number;
  goalHandicapLongTerm: number;
  knownFaults: string[];
  bag: Club[];
  createdAt: string;
  updatedAt: string;
}

export interface ClubProfile {
  clubId: string;
  averageCarry: number | null;
  minCarry: number | null;
  maxCarry: number | null;
  dataPoints: number;
  confidence: 'low' | 'medium' | 'high';
  missDistribution: MissDistribution;
  updatedAt: string;
}

export interface MissDistribution {
  pull: number;
  draw: number;
  straight: number;
  fade: number;
  slice: number;
  thin: number;
  fat: number;
  sky: number;
}

export type MissType = keyof MissDistribution;

export const MISS_TYPES: MissType[] = [
  'pull', 'draw', 'straight', 'fade', 'slice', 'thin', 'fat', 'sky',
];

export interface HoleTemplate {
  number: number;
  par: 3 | 4 | 5;
  yardage?: number;
  notes?: string;
}

export interface Course {
  id: string;
  name: string;
  location?: string;
  par: number;
  holes: HoleTemplate[];
}

export type RoundStatus = 'in_progress' | 'complete' | 'abandoned';

export interface Round {
  id: string;
  courseId: string;
  courseName?: string;
  date: string;
  tee?: string;
  totalScore: number | null;
  totalPutts: number | null;
  fairwaysHit: number | null;
  greensInRegulation: number | null;
  threePuttCount: number;
  blowUpHoleCount: number;
  status: RoundStatus;
  mentalStateId: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface Hole {
  id: string;
  roundId: string;
  holeNumber: number;
  par: 3 | 4 | 5;
  score: number;
  fairwayHit: boolean | null;
  fairwayMissDirection: 'left' | 'right' | null;
  gir: boolean;
  putts: number;
  obCount: number;
  upAndDownAttempted: boolean;
  upAndDownSuccess: boolean | null;
  notes?: string;
}

export type ShotResult = 'fairway' | 'rough' | 'sand' | 'green' | 'ob' | 'water' | 'trees';

export interface Shot {
  id: string;
  holeId: string;
  sequence: number;
  club: string;
  distanceEstimate?: number;
  missType?: MissType;
  resultLocation?: ShotResult;
}

export interface RoundDetail {
  round: Round;
  holes: Hole[];
  stats: RoundStats;
}

export interface RoundStats {
  totalScore: number;
  totalPar: number;
  scoreToPar: number;
  fairwaysHit: number;
  fairwaysAttempted: number;
  firPct: number;
  greensInRegulation: number;
  girPct: number;
  totalPutts: number;
  puttsPerHole: number;
  threePuttCount: number;
  blowUpHoleCount: number;
  scramblingAttempts: number;
  scramblingSuccess: number;
  scramblingPct: number;
}

export interface AggregateStats {
  roundsPlayed: number;
  scoringAverage: number | null;
  averagePutts: number | null;
  averageFirPct: number | null;
  averageGirPct: number | null;
  averageThreePutts: number | null;
  averageBlowUps: number | null;
  lowConfidence: boolean;
}
