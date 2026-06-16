import React from 'react';
import { Polyline } from 'react-native-maps';
import { RouteCoordinate } from '../types';
import { buildPolylineSegments } from '../utils/geo';

const COLORS = {
  walk: '#3B82F6', // blue
  run: '#FF6B35',  // orange
};

const STROKE_WIDTH = {
  walk: 4,
  run: 5,
};

interface RoutePolylinesProps {
  coordinates: RouteCoordinate[];
}

export function RoutePolylines({ coordinates }: RoutePolylinesProps) {
  const segments = buildPolylineSegments(coordinates);

  return (
    <>
      {segments.map((seg, i) =>
        seg.coords.length >= 2 ? (
          <Polyline
            key={i}
            coordinates={seg.coords}
            strokeColor={COLORS[seg.type]}
            strokeWidth={STROKE_WIDTH[seg.type]}
            lineCap="round"
            lineJoin="round"
          />
        ) : null,
      )}
    </>
  );
}

export { COLORS as SEGMENT_COLORS };
