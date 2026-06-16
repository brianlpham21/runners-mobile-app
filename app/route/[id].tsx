import React, { useRef, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Share,
  ScrollView,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import MapView, { Marker, MapType } from "react-native-maps";
import { useApp } from "../../src/context/AppContext";
import { getProgramById } from "../../src/data/programs";
import {
  RoutePolylines,
  SEGMENT_COLORS,
} from "../../src/components/RoutePolylines";
import { Colors, Spacing, Radius, Typography } from "../../constants/theme";
import {
  formatDistance,
  formatPace,
  totalDistanceMeters,
  elevationGainMeters,
  fastestRunSegmentPace,
  metersToUnit,
  calcPace,
} from "../../src/utils/geo";
import { formatDuration, formatRelativeDate } from "../../src/utils/helpers";

// Pulsing endpoint marker
function EndpointMarker({ color }: { color: string }) {
  const pulse = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 2,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0.5,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ).start();
  }, [pulse, opacity]);

  return (
    <View style={markerStyles.container}>
      <Animated.View
        style={[
          markerStyles.ring,
          { borderColor: color, transform: [{ scale: pulse }], opacity },
        ]}
      />
      <View style={[markerStyles.dot, { backgroundColor: color }]} />
    </View>
  );
}

const markerStyles = StyleSheet.create({
  container: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "#fff",
  },
});

// Route Detail screen
export default function RouteDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useApp();
  const { userSettings } = state;

  const mapRef = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);
  const [sharing, setSharing] = useState(false);

  const workout = state.completedWorkouts.find((w) => w.id === id);
  const program = workout ? getProgramById(workout.programId) : null;
  const route = workout?.route;

  const mapType: MapType =
    userSettings.mapStyle === "satellite" ? "satellite" : "standard";

  // Fit map to route once ready
  useEffect(() => {
    if (!mapReady || !route || !mapRef.current) return;
    const { boundingBox: bb } = route;
    const padding = 40;
    mapRef.current.fitToCoordinates(
      [
        { latitude: bb.minLat, longitude: bb.minLng },
        { latitude: bb.maxLat, longitude: bb.maxLng },
      ],
      {
        edgePadding: {
          top: padding,
          right: padding,
          bottom: padding,
          left: padding,
        },
        animated: true,
      },
    );
  }, [mapReady, route]);

  const handleShare = async () => {
    if (!mapRef.current || sharing) return;
    try {
      setSharing(true);
      const uri = await mapRef.current.takeSnapshot({
        format: "jpg",
        quality: 0.9,
        result: "file",
      });
      await Share.share({ url: uri });
    } catch (_) {
      // Share cancelled or snapshot failed — no-op
    } finally {
      setSharing(false);
    }
  };

  // No workout / no route guards
  if (!workout) {
    return (
      <SafeAreaView style={styles.container}>
        <TouchableOpacity
          style={styles.backBtnAbs}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.centered}>
          <Text style={styles.errorText}>Workout not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!route || route.coordinates.length < 2) {
    return (
      <SafeAreaView style={styles.container}>
        <TouchableOpacity
          style={styles.backBtnAbs}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.centered}>
          <Ionicons name="map-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.errorTitle}>No route recorded</Text>
          <Text style={styles.errorBody}>
            GPS wasn't active or didn't collect enough data for this workout.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // Derived stats
  const coords = route.coordinates;
  const distMeters = totalDistanceMeters(coords);
  const distFormatted = formatDistance(distMeters, userSettings.paceUnit);
  const avgPace = calcPace(
    distMeters,
    workout.totalDuration,
    userSettings.paceUnit,
  );
  const avgPaceStr = formatPace(avgPace, userSettings.paceUnit);
  const bestPace = fastestRunSegmentPace(coords, userSettings.paceUnit);
  const bestPaceStr = formatPace(bestPace, userSettings.paceUnit);
  const elevGain = Math.round(elevationGainMeters(coords));
  const elevStr = elevGain > 0 ? `${elevGain} m` : "—";

  const startCoord = {
    latitude: coords[0].latitude,
    longitude: coords[0].longitude,
  };
  const endCoord = {
    latitude: coords[coords.length - 1].latitude,
    longitude: coords[coords.length - 1].longitude,
  };

  const bb = route.boundingBox;
  const initialRegion = {
    latitude: (bb.minLat + bb.maxLat) / 2,
    longitude: (bb.minLng + bb.maxLng) / 2,
    latitudeDelta: Math.max((bb.maxLat - bb.minLat) * 1.5, 0.004),
    longitudeDelta: Math.max((bb.maxLng - bb.minLng) * 1.5, 0.004),
  };

  const lastIntervalType = coords[coords.length - 1].type;
  const endColor =
    lastIntervalType === "run" ? SEGMENT_COLORS.run : SEGMENT_COLORS.walk;

  return (
    <View style={styles.container}>
      {/* Full-screen map */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        mapType={mapType}
        initialRegion={initialRegion}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        onMapReady={() => setMapReady(true)}
      >
        <RoutePolylines coordinates={coords} />
        <Marker
          coordinate={startCoord}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}
        >
          <EndpointMarker color={SEGMENT_COLORS.walk} />
        </Marker>
        <Marker
          coordinate={endCoord}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}
        >
          <EndpointMarker color={endColor} />
        </Marker>
      </MapView>

      {/* Back + Share buttons (float over map) */}
      <SafeAreaView style={styles.topButtons} edges={["top"]}>
        <TouchableOpacity style={styles.floatBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.floatBtn, sharing && { opacity: 0.5 }]}
          onPress={handleShare}
          disabled={sharing}
        >
          <Ionicons name="share-outline" size={20} color={Colors.textPrimary} />
        </TouchableOpacity>
      </SafeAreaView>

      {/* Bottom stats panel */}
      <View style={styles.panel}>
        <View style={styles.panelHandle} />

        {/* Header */}
        <View style={styles.panelHeader}>
          <View>
            <Text style={styles.panelTitle}>
              {program?.name ?? workout.programId} — W{workout.weekNum} D
              {workout.dayNum}
            </Text>
            <Text style={styles.panelDate}>
              {formatRelativeDate(workout.completedAt)}
            </Text>
          </View>
        </View>

        {/* Main stats grid */}
        <View style={styles.statsGrid}>
          <StatBox
            icon="navigate-outline"
            value={distFormatted}
            label="Distance"
            highlight
          />
          <StatBox
            icon="time-outline"
            value={formatDuration(workout.totalDuration)}
            label="Duration"
          />
          <StatBox
            icon="flash-outline"
            value={avgPaceStr}
            label={`Avg Pace`}
            highlight
          />
          <StatBox
            icon="trending-up-outline"
            value={bestPaceStr}
            label="Best Pace"
          />
          <StatBox
            icon="arrow-up-outline"
            value={elevStr}
            label="Elevation Gain"
          />
          <StatBox
            icon="walk-outline"
            value={String(coords.length)}
            label="GPS Points"
          />
        </View>

        {/* Legend */}
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: SEGMENT_COLORS.walk },
              ]}
            />
            <Text style={styles.legendText}>Walk</Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: SEGMENT_COLORS.run },
              ]}
            />
            <Text style={styles.legendText}>Run</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function StatBox({
  icon,
  value,
  label,
  highlight,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  value: string;
  label: string;
  highlight?: boolean;
}) {
  return (
    <View style={[styles.statBox, highlight && styles.statBoxHighlight]}>
      <Ionicons
        name={icon}
        size={16}
        color={highlight ? Colors.primary : Colors.textTertiary}
      />
      <Text style={[styles.statValue, highlight && styles.statValueHighlight]}>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// Styles
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    marginTop: 80,
  },
  errorText: { ...Typography.body, color: Colors.textSecondary },
  errorTitle: { ...Typography.title3, color: Colors.textPrimary },
  errorBody: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 24,
  },

  topButtons: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    zIndex: 10,
  },
  floatBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  backBtnAbs: {
    position: "absolute",
    top: 60,
    left: Spacing.lg,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },

  panel: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
    paddingTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  panelHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: "center",
    marginBottom: Spacing.md,
  },
  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.lg,
  },
  panelTitle: {
    ...Typography.headline,
    color: Colors.textPrimary,
    fontWeight: "700",
  },
  panelDate: {
    ...Typography.footnote,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  statBox: {
    flex: 1,
    minWidth: "28%",
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statBoxHighlight: {
    borderColor: Colors.primary + "50",
    backgroundColor: Colors.primary + "12",
  },
  statValue: {
    ...Typography.subhead,
    color: Colors.textPrimary,
    fontWeight: "700",
  },
  statValueHighlight: { color: Colors.primary },
  statLabel: {
    ...Typography.caption,
    color: Colors.textTertiary,
    textAlign: "center",
  },

  legend: {
    flexDirection: "row",
    gap: Spacing.lg,
    justifyContent: "center",
    paddingTop: Spacing.xs,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: Spacing.xs },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendText: { ...Typography.footnote, color: Colors.textSecondary },
});
