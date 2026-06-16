import AsyncStorage from '@react-native-async-storage/async-storage';
import { EnrolledProgram, CompletedWorkout, UserSettings } from '../types';

const KEYS = {
  ENROLLED_PROGRAMS: '@runners/enrolledPrograms',
  COMPLETED_WORKOUTS: '@runners/completedWorkouts',
  USER_SETTINGS: '@runners/userSettings',
} as const;

export const DEFAULT_SETTINGS: UserSettings = {
  pace: 6,
  paceUnit: 'km',
  soundEnabled: true,
  notificationsEnabled: false,
  gpsEnabled: true,
  gpsAccuracy: 'high',
  mapStyle: 'standard',
  pauseTrackingOnPause: false,
};

// ─── Enrolled programs ────────────────────────────────────────────────────────

export async function loadEnrolledPrograms(): Promise<EnrolledProgram[]> {
  const raw = await AsyncStorage.getItem(KEYS.ENROLLED_PROGRAMS);
  return raw ? (JSON.parse(raw) as EnrolledProgram[]) : [];
}

export async function saveEnrolledPrograms(data: EnrolledProgram[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.ENROLLED_PROGRAMS, JSON.stringify(data));
}

// ─── Completed workouts ───────────────────────────────────────────────────────

export async function loadCompletedWorkouts(): Promise<CompletedWorkout[]> {
  const raw = await AsyncStorage.getItem(KEYS.COMPLETED_WORKOUTS);
  return raw ? (JSON.parse(raw) as CompletedWorkout[]) : [];
}

export async function saveCompletedWorkouts(data: CompletedWorkout[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.COMPLETED_WORKOUTS, JSON.stringify(data));
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export async function loadUserSettings(): Promise<UserSettings> {
  const raw = await AsyncStorage.getItem(KEYS.USER_SETTINGS);
  return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<UserSettings>) } : DEFAULT_SETTINGS;
}

export async function saveUserSettings(data: UserSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.USER_SETTINGS, JSON.stringify(data));
}

// ─── Bulk load / reset ────────────────────────────────────────────────────────

export async function loadAllData() {
  const [enrolled, completed, settings] = await Promise.all([
    loadEnrolledPrograms(),
    loadCompletedWorkouts(),
    loadUserSettings(),
  ]);
  return { enrolled, completed, settings };
}

export async function clearProgramData(programId: string): Promise<void> {
  const [enrolled, completed] = await Promise.all([loadEnrolledPrograms(), loadCompletedWorkouts()]);
  await Promise.all([
    saveEnrolledPrograms(enrolled.filter(e => e.programId !== programId)),
    saveCompletedWorkouts(completed.filter(c => c.programId !== programId)),
  ]);
}
