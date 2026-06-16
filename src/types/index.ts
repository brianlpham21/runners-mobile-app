// ─── Interval / Workout data model ───────────────────────────────────────────

export type IntervalType = 'walk' | 'run';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export interface Interval {
  type: IntervalType;
  duration: number; // seconds
  label?: string;
}

export interface WorkoutDay {
  day: number;
  title?: string;
  description?: string;
  intervals: Interval[];
}

export interface ProgramWeek {
  week: number;
  description?: string;
  days: WorkoutDay[];
}

export interface Program {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  durationWeeks: number;
  workoutsPerWeek: number;
  difficulty: Difficulty;
  tags: string[];
  weeks: ProgramWeek[];
}

// ─── GPS / Route data ─────────────────────────────────────────────────────────

export interface RouteCoordinate {
  latitude: number;
  longitude: number;
  timestamp: number;
  type: IntervalType; // walk or run — for polyline color coding
  altitude?: number;  // metres above sea level, if available
}

export interface RouteBoundingBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface RouteData {
  coordinates: RouteCoordinate[];
  boundingBox: RouteBoundingBox;
}

// ─── Persisted state ──────────────────────────────────────────────────────────

export interface EnrolledProgram {
  programId: string;
  enrolledAt: string;
  currentWeek: number;
  currentDay: number;
  completedAt?: string;
}

export interface CompletedWorkout {
  id: string;
  programId: string;
  weekNum: number;
  dayNum: number;
  completedAt: string;
  totalDuration: number;      // seconds
  distance?: number;          // in user's paceUnit (km or miles), GPS-based
  pace?: number;              // min/unit, GPS-based average pace
  averageHeartRate?: null;    // placeholder for future HRM
  route?: RouteData;          // absent if GPS disabled or no permission
}

export interface UserSettings {
  pace: number;               // min/km — used only when GPS disabled
  paceUnit: 'km' | 'mile';
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  // GPS / Map settings (new)
  gpsEnabled: boolean;
  gpsAccuracy: 'high' | 'balanced';
  mapStyle: 'standard' | 'satellite';
  pauseTrackingOnPause: boolean; // pause GPS when workout is paused
}

// ─── Derived helpers ──────────────────────────────────────────────────────────

export interface WorkoutProgress {
  totalWorkouts: number;
  completedCount: number;
  percentComplete: number;
  currentWeek: number;
  currentDay: number;
}
