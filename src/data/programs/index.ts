import { Program } from '../../types';
import { c25k } from './c25k';

// Drop new programs here — the rest of the app picks them up automatically
export const PROGRAMS: Program[] = [c25k];

export function getProgramById(id: string): Program | undefined {
  return PROGRAMS.find(p => p.id === id);
}

export function getWorkoutDay(program: Program, weekNum: number, dayNum: number) {
  return program.weeks.find(w => w.week === weekNum)?.days.find(d => d.day === dayNum);
}

export function getTotalWorkouts(program: Program): number {
  return program.weeks.reduce((acc, w) => acc + w.days.length, 0);
}

export function getWorkoutTotalDuration(program: Program, weekNum: number, dayNum: number): number {
  const day = getWorkoutDay(program, weekNum, dayNum);
  if (!day) return 0;
  return day.intervals.reduce((acc, i) => acc + i.duration, 0);
}

export function getWorkoutRunDuration(program: Program, weekNum: number, dayNum: number): number {
  const day = getWorkoutDay(program, weekNum, dayNum);
  if (!day) return 0;
  return day.intervals.filter(i => i.type === 'run').reduce((acc, i) => acc + i.duration, 0);
}

export function encodeWorkoutId(programId: string, weekNum: number, dayNum: number): string {
  return `${programId}_w${weekNum}d${dayNum}`;
}

export function decodeWorkoutId(workoutId: string): { programId: string; weekNum: number; dayNum: number } | null {
  const match = workoutId.match(/^(.+)_w(\d+)d(\d+)$/);
  if (!match) return null;
  return { programId: match[1], weekNum: parseInt(match[2], 10), dayNum: parseInt(match[3], 10) };
}
