import { RouteCoordinate, RouteBoundingBox, IntervalType } from '../types';

// ─── Distance ─────────────────────────────────────────────────────────────────

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Haversine great-circle distance between two points, in metres. */
export function haversineDistanceMeters(a: LatLng, b: LatLng): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const aSq =
    sinDLat * sinDLat +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinDLon * sinDLon;
  return R * 2 * Math.atan2(Math.sqrt(aSq), Math.sqrt(1 - aSq));
}

/** Sum of Haversine distances along a coordinate array, in metres. */
export function totalDistanceMeters(coords: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineDistanceMeters(coords[i - 1], coords[i]);
  }
  return total;
}

// ─── Unit conversion ──────────────────────────────────────────────────────────

export function metersToUnit(meters: number, unit: 'km' | 'mile'): number {
  return unit === 'km' ? meters / 1000 : meters / 1609.344;
}

export function formatDistance(meters: number, unit: 'km' | 'mile'): string {
  const d = metersToUnit(meters, unit);
  if (d < 0.01) return `0.00 ${unit}`;
  return `${d.toFixed(2)} ${unit}`;
}

// ─── Pace ─────────────────────────────────────────────────────────────────────

/** Returns pace in min/unit. Returns 0 if no movement. */
export function calcPace(
  distanceMeters: number,
  durationSeconds: number,
  unit: 'km' | 'mile',
): number {
  if (distanceMeters < 1 || durationSeconds < 1) return 0;
  const distInUnit = metersToUnit(distanceMeters, unit);
  return durationSeconds / 60 / distInUnit;
}

/** Format pace as "M:SS /unit" or "—" */
export function formatPace(paceMinPerUnit: number, unit: 'km' | 'mile'): string {
  if (paceMinPerUnit <= 0 || !isFinite(paceMinPerUnit) || paceMinPerUnit > 60) return '—';
  const minutes = Math.floor(paceMinPerUnit);
  const seconds = Math.round((paceMinPerUnit - minutes) * 60);
  return `${minutes}:${String(seconds).padStart(2, '0')} /${unit}`;
}

/** Rolling pace over the most recent `windowSeconds` of coordinates. */
export function recentPace(
  coordinates: RouteCoordinate[],
  windowSeconds: number,
  unit: 'km' | 'mile',
): number {
  if (coordinates.length < 2) return 0;
  const cutoff = coordinates[coordinates.length - 1].timestamp - windowSeconds * 1000;
  const recent = coordinates.filter(c => c.timestamp >= cutoff);
  if (recent.length < 2) return 0;
  const dist = totalDistanceMeters(recent);
  const dur = (recent[recent.length - 1].timestamp - recent[0].timestamp) / 1000;
  return calcPace(dist, dur, unit);
}

// ─── Bounding box ─────────────────────────────────────────────────────────────

export function calculateBoundingBox(coords: LatLng[]): RouteBoundingBox | null {
  if (coords.length === 0) return null;
  let minLat = Infinity, maxLat = -Infinity;
  let minLng = Infinity, maxLng = -Infinity;
  for (const c of coords) {
    if (c.latitude < minLat) minLat = c.latitude;
    if (c.latitude > maxLat) maxLat = c.latitude;
    if (c.longitude < minLng) minLng = c.longitude;
    if (c.longitude > maxLng) maxLng = c.longitude;
  }
  return { minLat, maxLat, minLng, maxLng };
}

// ─── Polyline segments ────────────────────────────────────────────────────────

export interface PolylineSegment {
  type: IntervalType;
  coords: LatLng[];
}

/**
 * Groups consecutive same-type coordinates into segments.
 * Bridges the gap between segments so polylines connect visually.
 */
export function buildPolylineSegments(coordinates: RouteCoordinate[]): PolylineSegment[] {
  if (coordinates.length === 0) return [];

  const segments: PolylineSegment[] = [];
  let currentType = coordinates[0].type;
  let currentCoords: LatLng[] = [
    { latitude: coordinates[0].latitude, longitude: coordinates[0].longitude },
  ];

  for (let i = 1; i < coordinates.length; i++) {
    const coord = coordinates[i];
    const pt: LatLng = { latitude: coord.latitude, longitude: coord.longitude };

    if (coord.type !== currentType) {
      currentCoords.push(pt); // include transition point as bridge
      segments.push({ type: currentType, coords: currentCoords });
      currentType = coord.type;
      currentCoords = [pt]; // next segment starts from bridge point
    } else {
      currentCoords.push(pt);
    }
  }

  if (currentCoords.length >= 1) {
    segments.push({ type: currentType, coords: currentCoords });
  }

  return segments;
}

// ─── Elevation ────────────────────────────────────────────────────────────────

export function elevationGainMeters(coordinates: RouteCoordinate[]): number {
  let gain = 0;
  for (let i = 1; i < coordinates.length; i++) {
    const prev = coordinates[i - 1].altitude;
    const curr = coordinates[i].altitude;
    if (prev != null && curr != null && curr > prev) {
      gain += curr - prev;
    }
  }
  return gain;
}

// ─── Fastest run-segment pace ─────────────────────────────────────────────────

export function fastestRunSegmentPace(
  coordinates: RouteCoordinate[],
  unit: 'km' | 'mile',
): number {
  const runCoords = coordinates.filter(c => c.type === 'run');
  if (runCoords.length < 2) return 0;
  let fastest = Infinity;

  // Walk through consecutive run coords to find the fastest 30-second window
  for (let i = 0; i < runCoords.length - 1; i++) {
    const windowEnd = runCoords[i].timestamp + 30_000;
    const window = runCoords.filter(
      (c, idx) => idx >= i && c.timestamp <= windowEnd,
    );
    if (window.length < 2) continue;
    const dist = totalDistanceMeters(window);
    const dur = (window[window.length - 1].timestamp - window[0].timestamp) / 1000;
    const pace = calcPace(dist, dur, unit);
    if (pace > 0 && pace < fastest) fastest = pace;
  }

  return fastest === Infinity ? 0 : fastest;
}
