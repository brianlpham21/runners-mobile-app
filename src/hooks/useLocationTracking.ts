import { useState, useRef, useCallback, useEffect } from 'react';
import * as Location from 'expo-location';
import { RouteCoordinate, RouteData, IntervalType } from '../types';
import {
  haversineDistanceMeters,
  calculateBoundingBox,
  recentPace,
} from '../utils/geo';

const SIGNAL_LOST_THRESHOLD_MS = 30_000; // no update in 30s → signal lost
const SIGNAL_CHECK_INTERVAL_MS = 8_000;
const PACE_UPDATE_INTERVAL_MS = 10_000;
const TREADMILL_THRESHOLD_MS = 60_000;    // no movement in 60s → treadmill prompt

export type LocationPermission = 'undetermined' | 'granted' | 'denied';

export interface UseLocationTrackingReturn {
  permissionStatus: LocationPermission;
  requestPermission: () => Promise<boolean>;
  coordinates: RouteCoordinate[];
  currentPosition: { latitude: number; longitude: number } | null;
  distanceMeters: number;
  paceMinPerUnit: number;
  gpsSignalLost: boolean;
  treadmillPrompt: boolean;       // true → show "treadmill mode?" dialog
  dismissTreadmillPrompt: () => void;
  isTracking: boolean;
  startTracking: (initialType: IntervalType) => Promise<void>;
  pauseTracking: () => void;
  resumeTracking: (intervalType: IntervalType) => Promise<void>;
  stopTracking: () => RouteData | null;
  updateIntervalType: (type: IntervalType) => void;
}

export function useLocationTracking(
  gpsEnabled: boolean,
  accuracy: 'high' | 'balanced',
  paceUnit: 'km' | 'mile',
): UseLocationTrackingReturn {
  const [permissionStatus, setPermissionStatus] = useState<LocationPermission>('undetermined');
  const [coordinates, setCoordinates] = useState<RouteCoordinate[]>([]);
  const [currentPosition, setCurrentPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [paceMinPerUnit, setPaceMinPerUnit] = useState(0);
  const [gpsSignalLost, setGpsSignalLost] = useState(false);
  const [treadmillPrompt, setTreadmillPrompt] = useState(false);
  const [isTracking, setIsTracking] = useState(false);

  // Refs that the watchPositionAsync callback reads without stale closures
  const subscriptionRef = useRef<Location.LocationSubscription | null>(null);
  const currentTypeRef = useRef<IntervalType>('walk');
  const coordsRef = useRef<RouteCoordinate[]>([]);
  const distanceRef = useRef(0);
  const lastUpdateRef = useRef(0);
  const lastPositionRef = useRef<RouteCoordinate | null>(null);

  const signalTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const paceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const treadmillTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Permission ──────────────────────────────────────────────────────────────

  useEffect(() => {
    Location.getForegroundPermissionsAsync().then(({ status }) => {
      setPermissionStatus(
        status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined',
      );
    });
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    const granted = status === 'granted';
    setPermissionStatus(granted ? 'granted' : 'denied');
    return granted;
  }, []);

  // ── Signal-loss detector ────────────────────────────────────────────────────

  const stopSignalTimer = useCallback(() => {
    if (signalTimerRef.current) {
      clearInterval(signalTimerRef.current);
      signalTimerRef.current = null;
    }
  }, []);

  const startSignalTimer = useCallback(() => {
    stopSignalTimer();
    signalTimerRef.current = setInterval(() => {
      const lost = Date.now() - lastUpdateRef.current > SIGNAL_LOST_THRESHOLD_MS;
      setGpsSignalLost(lost);
    }, SIGNAL_CHECK_INTERVAL_MS);
  }, [stopSignalTimer]);

  // ── Rolling pace ────────────────────────────────────────────────────────────

  const stopPaceTimer = useCallback(() => {
    if (paceTimerRef.current) {
      clearInterval(paceTimerRef.current);
      paceTimerRef.current = null;
    }
  }, []);

  const startPaceTimer = useCallback(() => {
    stopPaceTimer();
    paceTimerRef.current = setInterval(() => {
      const pace = recentPace(coordsRef.current, 30, paceUnit);
      setPaceMinPerUnit(pace);
    }, PACE_UPDATE_INTERVAL_MS);
  }, [stopPaceTimer, paceUnit]);

  // ── Treadmill detector ──────────────────────────────────────────────────────

  const armTreadmillTimer = useCallback(() => {
    if (treadmillTimerRef.current) clearTimeout(treadmillTimerRef.current);
    treadmillTimerRef.current = setTimeout(() => {
      // If still tracking and less than 2 coords recorded → likely indoors
      if (coordsRef.current.length < 2) {
        setTreadmillPrompt(true);
      }
    }, TREADMILL_THRESHOLD_MS);
  }, []);

  const cancelTreadmillTimer = useCallback(() => {
    if (treadmillTimerRef.current) {
      clearTimeout(treadmillTimerRef.current);
      treadmillTimerRef.current = null;
    }
  }, []);

  const dismissTreadmillPrompt = useCallback(() => setTreadmillPrompt(false), []);

  // ── Core location handler ───────────────────────────────────────────────────

  const onLocation = useCallback((loc: Location.LocationObject) => {
    lastUpdateRef.current = Date.now();
    setGpsSignalLost(false);

    const { latitude, longitude, altitude } = loc.coords;
    const coord: RouteCoordinate = {
      latitude,
      longitude,
      timestamp: loc.timestamp,
      type: currentTypeRef.current,
      altitude: altitude ?? undefined,
    };

    // Cancel treadmill timer once we have movement
    if (coordsRef.current.length >= 1) {
      cancelTreadmillTimer();
    }

    // Accumulate distance
    if (lastPositionRef.current) {
      const delta = haversineDistanceMeters(lastPositionRef.current, coord);
      distanceRef.current += delta;
      setDistanceMeters(distanceRef.current);
    }
    lastPositionRef.current = coord;

    coordsRef.current = [...coordsRef.current, coord];
    setCoordinates(coordsRef.current);
    setCurrentPosition({ latitude, longitude });
  }, [cancelTreadmillTimer]);

  // ── Watch helpers ───────────────────────────────────────────────────────────

  const locationAccuracy = useCallback((): Location.Accuracy => {
    return accuracy === 'high'
      ? Location.Accuracy.BestForNavigation
      : Location.Accuracy.Balanced;
  }, [accuracy]);

  const startWatch = useCallback(async () => {
    subscriptionRef.current?.remove();
    subscriptionRef.current = await Location.watchPositionAsync(
      { accuracy: locationAccuracy(), timeInterval: 4000, distanceInterval: 5 },
      onLocation,
    );
    lastUpdateRef.current = Date.now();
  }, [locationAccuracy, onLocation]);

  const stopWatch = useCallback(() => {
    subscriptionRef.current?.remove();
    subscriptionRef.current = null;
  }, []);

  // ── Public API ──────────────────────────────────────────────────────────────

  const startTracking = useCallback(async (initialType: IntervalType) => {
    if (!gpsEnabled || permissionStatus !== 'granted') return;

    currentTypeRef.current = initialType;
    coordsRef.current = [];
    distanceRef.current = 0;
    lastPositionRef.current = null;
    setCoordinates([]);
    setDistanceMeters(0);
    setPaceMinPerUnit(0);
    setGpsSignalLost(false);
    setTreadmillPrompt(false);
    setIsTracking(true);

    await startWatch();
    startSignalTimer();
    startPaceTimer();
    armTreadmillTimer();
  }, [gpsEnabled, permissionStatus, startWatch, startSignalTimer, startPaceTimer, armTreadmillTimer]);

  const pauseTracking = useCallback(() => {
    stopWatch();
    stopSignalTimer();
    stopPaceTimer();
    cancelTreadmillTimer();
    setIsTracking(false);
  }, [stopWatch, stopSignalTimer, stopPaceTimer, cancelTreadmillTimer]);

  const resumeTracking = useCallback(async (intervalType: IntervalType) => {
    if (!gpsEnabled || permissionStatus !== 'granted') return;
    currentTypeRef.current = intervalType;
    setIsTracking(true);
    await startWatch();
    startSignalTimer();
    startPaceTimer();
  }, [gpsEnabled, permissionStatus, startWatch, startSignalTimer, startPaceTimer]);

  const stopTracking = useCallback((): RouteData | null => {
    stopWatch();
    stopSignalTimer();
    stopPaceTimer();
    cancelTreadmillTimer();
    setIsTracking(false);

    const coords = coordsRef.current;
    if (coords.length < 2) return null;

    const boundingBox = calculateBoundingBox(coords);
    if (!boundingBox) return null;
    return { coordinates: coords, boundingBox };
  }, [stopWatch, stopSignalTimer, stopPaceTimer, cancelTreadmillTimer]);

  const updateIntervalType = useCallback((type: IntervalType) => {
    currentTypeRef.current = type;
  }, []);

  // Cleanup on unmount
  useEffect(() => () => {
    stopWatch();
    stopSignalTimer();
    stopPaceTimer();
    cancelTreadmillTimer();
  }, [stopWatch, stopSignalTimer, stopPaceTimer, cancelTreadmillTimer]);

  return {
    permissionStatus,
    requestPermission,
    coordinates,
    currentPosition,
    distanceMeters,
    paceMinPerUnit,
    gpsSignalLost,
    treadmillPrompt,
    dismissTreadmillPrompt,
    isTracking,
    startTracking,
    pauseTracking,
    resumeTracking,
    stopTracking,
    updateIntervalType,
  };
}
