import { useState, useRef, useCallback, useEffect } from 'react';
import { Interval } from '../types';
import { playTransitionBeep, playCountdownBeep, playCompleteBeep } from '../utils/audio';

export type TimerStatus = 'idle' | 'running' | 'paused' | 'complete';

export interface TimerState {
  status: TimerStatus;
  currentIntervalIndex: number;
  timeRemaining: number; // seconds in current interval
  elapsedTotal: number;  // total seconds elapsed across all intervals
}

export interface UseWorkoutTimerReturn {
  timerState: TimerState;
  currentInterval: Interval | null;
  nextInterval: Interval | null;
  totalDuration: number;
  progress: number; // 0–1 (based on elapsed time vs total time)
  start: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

const COUNTDOWN_SECONDS = 3; // beeps on 3, 2, 1 before starting

export function useWorkoutTimer(
  intervals: Interval[],
  soundEnabled: boolean,
  onComplete: (elapsedTotal: number) => void,
): UseWorkoutTimerReturn {
  const totalDuration = intervals.reduce((s, i) => s + i.duration, 0);

  // Use refs for the mutable timer state to avoid stale closures inside setInterval
  const statusRef = useRef<TimerStatus>('idle');
  const indexRef = useRef(0);
  const timeRemainingRef = useRef(intervals[0]?.duration ?? 0);
  const elapsedRef = useRef(0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const soundRef = useRef(soundEnabled);
  const countdownRef = useRef(0); // counts down before first start

  // Sync soundEnabled into ref so tick closure always has fresh value
  useEffect(() => { soundRef.current = soundEnabled; }, [soundEnabled]);

  // Display state — updated from refs on every tick
  const [displayState, setDisplayState] = useState<TimerState>({
    status: 'idle',
    currentIntervalIndex: 0,
    timeRemaining: intervals[0]?.duration ?? 0,
    elapsedTotal: 0,
  });

  const syncDisplay = useCallback(() => {
    setDisplayState({
      status: statusRef.current,
      currentIntervalIndex: indexRef.current,
      timeRemaining: timeRemainingRef.current,
      elapsedTotal: elapsedRef.current,
    });
  }, []);

  const stopTick = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
  }, []);

  const advanceInterval = useCallback(() => {
    const nextIndex = indexRef.current + 1;
    if (nextIndex >= intervals.length) {
      statusRef.current = 'complete';
      stopTick();
      playCompleteBeep(soundRef.current);
      syncDisplay();
      onComplete(elapsedRef.current);
      return;
    }
    indexRef.current = nextIndex;
    timeRemainingRef.current = intervals[nextIndex].duration;
    playTransitionBeep(soundRef.current);
    syncDisplay();
  }, [intervals, stopTick, syncDisplay, onComplete]);

  const startTick = useCallback(() => {
    stopTick();
    tickRef.current = setInterval(() => {
      if (statusRef.current !== 'running') return;

      // Handle countdown phase
      if (countdownRef.current > 0) {
        countdownRef.current -= 1;
        if (countdownRef.current === 0) {
          // Countdown finished — start real timer
          playTransitionBeep(soundRef.current);
        } else {
          playCountdownBeep(soundRef.current);
        }
        syncDisplay();
        return;
      }

      elapsedRef.current += 1;

      if (timeRemainingRef.current <= 1) {
        timeRemainingRef.current = 0;
        syncDisplay();
        advanceInterval();
      } else {
        timeRemainingRef.current -= 1;
        // Beep at 3-second mark within each interval
        if (timeRemainingRef.current === 3) {
          playCountdownBeep(soundRef.current);
        }
        syncDisplay();
      }
    }, 1000);
  }, [stopTick, syncDisplay, advanceInterval]);

  const start = useCallback(() => {
    if (statusRef.current !== 'idle') return;
    statusRef.current = 'running';
    countdownRef.current = COUNTDOWN_SECONDS;
    syncDisplay();
    startTick();
  }, [startTick, syncDisplay]);

  const pause = useCallback(() => {
    if (statusRef.current !== 'running') return;
    statusRef.current = 'paused';
    stopTick();
    syncDisplay();
  }, [stopTick, syncDisplay]);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return;
    statusRef.current = 'running';
    syncDisplay();
    startTick();
  }, [startTick, syncDisplay]);

  const stop = useCallback(() => {
    statusRef.current = 'idle';
    indexRef.current = 0;
    timeRemainingRef.current = intervals[0]?.duration ?? 0;
    elapsedRef.current = 0;
    countdownRef.current = 0;
    stopTick();
    syncDisplay();
  }, [intervals, stopTick, syncDisplay]);

  // Clean up on unmount
  useEffect(() => () => stopTick(), [stopTick]);

  const currentInterval = intervals[displayState.currentIntervalIndex] ?? null;
  const nextInterval = intervals[displayState.currentIntervalIndex + 1] ?? null;
  const progress = totalDuration > 0 ? displayState.elapsedTotal / totalDuration : 0;

  return {
    timerState: displayState,
    currentInterval,
    nextInterval,
    totalDuration,
    progress: Math.min(progress, 1),
    start,
    pause,
    resume,
    stop,
  };
}
