import { CompletedWorkout } from '../types';
import { getProgramById, getWorkoutRunDuration } from '../data/programs';

export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

export function formatDate(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatRelativeDate(isoString: string): string {
  const d = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return formatDate(isoString);
}

export function estimateDistance(runSeconds: number, paceMinPerKm: number, unit: 'km' | 'mile'): number {
  const km = runSeconds / 60 / paceMinPerKm;
  return unit === 'km' ? km : km * 0.621371;
}

export function difficultyLabel(d: string): string {
  return d.charAt(0).toUpperCase() + d.slice(1);
}

// ─── Aggregate stats ──────────────────────────────────────────────────────────

export interface Stats {
  totalWorkouts: number;
  totalTimeSeconds: number;
  totalRunSeconds: number;
  estimatedDistanceKm: number;
}

export function computeStats(
  completedWorkouts: CompletedWorkout[],
  paceMinPerKm: number,
): Stats {
  let totalRunSeconds = 0;
  let totalTimeSeconds = 0;

  for (const cw of completedWorkouts) {
    totalTimeSeconds += cw.totalDuration;
    const program = getProgramById(cw.programId);
    if (program) {
      totalRunSeconds += getWorkoutRunDuration(program, cw.weekNum, cw.dayNum);
    }
  }

  return {
    totalWorkouts: completedWorkouts.length,
    totalTimeSeconds,
    totalRunSeconds,
    estimatedDistanceKm: estimateDistance(totalRunSeconds, paceMinPerKm, 'km'),
  };
}

// ─── Streak calculation ───────────────────────────────────────────────────────

export function computeStreak(
  completedWorkouts: CompletedWorkout[],
  programId: string,
  workoutsPerWeek: number,
): number {
  const byWeek: Record<number, Set<number>> = {};
  for (const cw of completedWorkouts.filter(c => c.programId === programId)) {
    if (!byWeek[cw.weekNum]) byWeek[cw.weekNum] = new Set();
    byWeek[cw.weekNum].add(cw.dayNum);
  }

  const weeks = Object.keys(byWeek).map(Number).sort((a, b) => b - a);
  let streak = 0;
  for (const w of weeks) {
    if (byWeek[w].size >= workoutsPerWeek) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export function generateWorkoutCompletionId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
