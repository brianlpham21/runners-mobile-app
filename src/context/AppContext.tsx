import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { EnrolledProgram, CompletedWorkout, UserSettings, RouteData } from '../types';
import { getProgramById, getTotalWorkouts } from '../data/programs';
import * as Storage from '../utils/storage';
import { generateWorkoutCompletionId } from '../utils/helpers';

// ─── State & actions ──────────────────────────────────────────────────────────

interface AppState {
  enrolledPrograms: EnrolledProgram[];
  completedWorkouts: CompletedWorkout[];
  userSettings: UserSettings;
  isLoaded: boolean;
}

type Action =
  | { type: 'LOAD'; payload: Omit<AppState, 'isLoaded'> }
  | { type: 'ENROLL'; payload: EnrolledProgram }
  | { type: 'UPDATE_ENROLLMENT'; payload: EnrolledProgram }
  | { type: 'ADD_COMPLETED_WORKOUT'; payload: CompletedWorkout }
  | { type: 'REMOVE_COMPLETED_WORKOUT'; payload: string } // id
  | { type: 'UPDATE_SETTINGS'; payload: Partial<UserSettings> }
  | { type: 'RESET_PROGRAM'; payload: string }; // programId

const initialState: AppState = {
  enrolledPrograms: [],
  completedWorkouts: [],
  userSettings: Storage.DEFAULT_SETTINGS,
  isLoaded: false,
};

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'LOAD':
      return { ...state, ...action.payload, isLoaded: true };

    case 'ENROLL':
      return {
        ...state,
        enrolledPrograms: [...state.enrolledPrograms, action.payload],
      };

    case 'UPDATE_ENROLLMENT':
      return {
        ...state,
        enrolledPrograms: state.enrolledPrograms.map(e =>
          e.programId === action.payload.programId ? action.payload : e,
        ),
      };

    case 'ADD_COMPLETED_WORKOUT':
      return {
        ...state,
        completedWorkouts: [action.payload, ...state.completedWorkouts],
      };

    case 'REMOVE_COMPLETED_WORKOUT':
      return {
        ...state,
        completedWorkouts: state.completedWorkouts.filter(c => c.id !== action.payload),
      };

    case 'UPDATE_SETTINGS':
      return {
        ...state,
        userSettings: { ...state.userSettings, ...action.payload },
      };

    case 'RESET_PROGRAM':
      return {
        ...state,
        enrolledPrograms: state.enrolledPrograms.filter(e => e.programId !== action.payload),
        completedWorkouts: state.completedWorkouts.filter(c => c.programId !== action.payload),
      };

    default:
      return state;
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────

interface AppContextValue {
  state: AppState;

  enrollInProgram: (programId: string) => Promise<void>;
  completeWorkout: (params: {
    programId: string;
    weekNum: number;
    dayNum: number;
    totalDuration: number;
    distance?: number;
    pace?: number;
    route?: RouteData;
  }) => Promise<void>;
  redoWorkout: (completedId: string) => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  resetProgramProgress: (programId: string) => Promise<void>;

  getEnrollment: (programId: string) => EnrolledProgram | undefined;
  isWorkoutCompleted: (programId: string, weekNum: number, dayNum: number) => boolean;
  isWorkoutUnlocked: (programId: string, weekNum: number, dayNum: number) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Load from AsyncStorage on mount
  useEffect(() => {
    Storage.loadAllData().then(({ enrolled, completed, settings }) => {
      dispatch({ type: 'LOAD', payload: { enrolledPrograms: enrolled, completedWorkouts: completed, userSettings: settings } });
    });
  }, []);

  // Persist enrolled programs whenever they change (after initial load)
  useEffect(() => {
    if (state.isLoaded) {
      Storage.saveEnrolledPrograms(state.enrolledPrograms);
    }
  }, [state.enrolledPrograms, state.isLoaded]);

  useEffect(() => {
    if (state.isLoaded) {
      Storage.saveCompletedWorkouts(state.completedWorkouts);
    }
  }, [state.completedWorkouts, state.isLoaded]);

  useEffect(() => {
    if (state.isLoaded) {
      Storage.saveUserSettings(state.userSettings);
    }
  }, [state.userSettings, state.isLoaded]);

  // ─── Actions ────────────────────────────────────────────────────────────

  const enrollInProgram = useCallback(async (programId: string) => {
    const existing = state.enrolledPrograms.find(e => e.programId === programId);
    if (existing) return;
    const enrollment: EnrolledProgram = {
      programId,
      enrolledAt: new Date().toISOString(),
      currentWeek: 1,
      currentDay: 1,
    };
    dispatch({ type: 'ENROLL', payload: enrollment });
  }, [state.enrolledPrograms]);

  const completeWorkout = useCallback(
    async (params: {
      programId: string;
      weekNum: number;
      dayNum: number;
      totalDuration: number;
      distance?: number;
      pace?: number;
      route?: RouteData;
    }) => {
      const { programId, weekNum, dayNum, totalDuration, distance, pace, route } = params;

      const completed: CompletedWorkout = {
        id: generateWorkoutCompletionId(),
        programId,
        weekNum,
        dayNum,
        completedAt: new Date().toISOString(),
        totalDuration,
        distance,
        pace,
        route,
      };
      dispatch({ type: 'ADD_COMPLETED_WORKOUT', payload: completed });

      // Advance enrollment cursor
      const program = getProgramById(programId);
      const enrollment = state.enrolledPrograms.find(e => e.programId === programId);
      if (!program || !enrollment) return;

      const totalWorkouts = getTotalWorkouts(program);
      const completedCount = state.completedWorkouts.filter(c => c.programId === programId).length + 1;

      let nextWeek = weekNum;
      let nextDay = dayNum + 1;
      if (nextDay > program.workoutsPerWeek) {
        nextDay = 1;
        nextWeek += 1;
      }

      const updated: EnrolledProgram = {
        ...enrollment,
        currentWeek: nextWeek,
        currentDay: nextDay,
        completedAt: completedCount >= totalWorkouts ? new Date().toISOString() : undefined,
      };
      dispatch({ type: 'UPDATE_ENROLLMENT', payload: updated });
    },
    [state.enrolledPrograms, state.completedWorkouts],
  );

  const redoWorkout = useCallback(async (completedId: string) => {
    dispatch({ type: 'REMOVE_COMPLETED_WORKOUT', payload: completedId });
  }, []);

  const updateSettings = useCallback(async (patch: Partial<UserSettings>) => {
    dispatch({ type: 'UPDATE_SETTINGS', payload: patch });
  }, []);

  const resetProgramProgress = useCallback(async (programId: string) => {
    dispatch({ type: 'RESET_PROGRAM', payload: programId });
  }, []);

  // ─── Selectors ──────────────────────────────────────────────────────────

  const getEnrollment = useCallback(
    (programId: string) => state.enrolledPrograms.find(e => e.programId === programId),
    [state.enrolledPrograms],
  );

  const isWorkoutCompleted = useCallback(
    (programId: string, weekNum: number, dayNum: number) =>
      state.completedWorkouts.some(
        c => c.programId === programId && c.weekNum === weekNum && c.dayNum === dayNum,
      ),
    [state.completedWorkouts],
  );

  const isWorkoutUnlocked = useCallback(
    (programId: string, weekNum: number, dayNum: number) => {
      if (weekNum === 1 && dayNum === 1) return true;
      // Previous workout must be completed
      let prevWeek = weekNum;
      let prevDay = dayNum - 1;
      if (prevDay < 1) {
        prevWeek -= 1;
        const program = getProgramById(programId);
        prevDay = program?.workoutsPerWeek ?? 3;
      }
      return isWorkoutCompleted(programId, prevWeek, prevDay);
    },
    [isWorkoutCompleted],
  );

  return (
    <AppContext.Provider
      value={{
        state,
        enrollInProgram,
        completeWorkout,
        redoWorkout,
        updateSettings,
        resetProgramProgress,
        getEnrollment,
        isWorkoutCompleted,
        isWorkoutUnlocked,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
