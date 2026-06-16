import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Animated,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import MapView, { Marker, MapType } from "react-native-maps";
import { useApp } from "../../src/context/AppContext";
import {
  getProgramById,
  decodeWorkoutId,
  getWorkoutDay,
} from "../../src/data/programs";
import { useWorkoutTimer } from "../../src/hooks/useWorkoutTimer";
import { useLocationTracking } from "../../src/hooks/useLocationTracking";
import { RoutePolylines } from "../../src/components/RoutePolylines";
import { ProgressBar } from "../../src/components/ProgressBar";
import { Colors, Spacing, Radius, Typography } from "../../constants/theme";
import { formatTime } from "../../src/utils/helpers";
import {
  formatDistance,
  formatPace,
  calcPace,
  metersToUnit,
} from "../../src/utils/geo";

// Pulsing dot — current position marker
function PulsingDot({ color }: { color: string }) {
  const pulse = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 2.2,
            duration: 900,
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 1,
            duration: 900,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 0,
            duration: 900,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0.6,
            duration: 900,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ).start();
  }, [pulse, opacity]);

  return (
    <View style={dotStyles.container}>
      <Animated.View
        style={[
          dotStyles.ring,
          { borderColor: color, transform: [{ scale: pulse }], opacity },
        ]}
      />
      <View style={[dotStyles.dot, { backgroundColor: color }]} />
    </View>
  );
}

const dotStyles = StyleSheet.create({
  container: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#fff",
  },
});

// Completion overlay
function CompletionOverlay({ onDone }: { onDone: () => void }) {
  const scale = useRef(new Animated.Value(0.5)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        friction: 6,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scale, opacity]);

  return (
    <Animated.View style={[complStyles.overlay, { opacity }]}>
      <Animated.View style={[complStyles.card, { transform: [{ scale }] }]}>
        <View style={complStyles.iconWrap}>
          <Ionicons name="checkmark-circle" size={72} color={Colors.walk} />
        </View>
        <Text style={complStyles.title}>Workout Complete!</Text>
        <Text style={complStyles.body}>
          Great job. Take a moment to recover and hydrate.
        </Text>
        <TouchableOpacity
          style={complStyles.btn}
          onPress={onDone}
          activeOpacity={0.8}
        >
          <Text style={complStyles.btnText}>Back to Home</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

const complStyles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.85)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: "center",
    marginHorizontal: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.walkMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...Typography.title2,
    color: Colors.textPrimary,
    textAlign: "center",
  },
  body: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 24,
  },
  btn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: 14,
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.sm,
    minHeight: 52,
    justifyContent: "center",
  },
  btnText: { ...Typography.headline, color: "#fff" },
});

// Interval strip
function IntervalStrip({
  intervals,
  currentIndex,
}: {
  intervals: { type: string }[];
  currentIndex: number;
}) {
  return (
    <View style={stripStyles.row}>
      {intervals.map((interval, i) => (
        <View
          key={i}
          style={[
            stripStyles.dot,
            {
              backgroundColor:
                i < currentIndex
                  ? Colors.textTertiary
                  : i === currentIndex
                    ? interval.type === "run"
                      ? Colors.run
                      : Colors.walk
                    : Colors.surfaceElevated,
              width: i === currentIndex ? 16 : 6,
            },
          ]}
        />
      ))}
    </View>
  );
}

const stripStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 4,
    paddingHorizontal: Spacing.xl,
  },
  dot: { height: 6, borderRadius: 3 },
});

// Main screen
export default function WorkoutScreen() {
  const router = useRouter();
  const { workoutId } = useLocalSearchParams<{ workoutId: string }>();
  const { state, completeWorkout, isWorkoutCompleted } = useApp();
  const { userSettings } = state;

  const [showComplete, setShowComplete] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(true);

  const decoded = workoutId ? decodeWorkoutId(workoutId) : null;
  const program = decoded ? getProgramById(decoded.programId) : null;
  const workoutDay =
    decoded && program
      ? getWorkoutDay(program, decoded.weekNum, decoded.dayNum)
      : null;

  // Location tracking
  const {
    permissionStatus,
    requestPermission,
    coordinates,
    currentPosition,
    distanceMeters,
    paceMinPerUnit,
    gpsSignalLost,
    treadmillPrompt,
    dismissTreadmillPrompt,
    startTracking,
    pauseTracking,
    resumeTracking,
    stopTracking,
    updateIntervalType,
  } = useLocationTracking(
    userSettings.gpsEnabled,
    userSettings.gpsAccuracy,
    userSettings.paceUnit,
  );

  // Map
  const mapRef = useRef<MapView>(null);
  const mapAnim = useRef(new Animated.Value(mapExpanded ? 1 : 0)).current;

  const toggleMap = useCallback(() => {
    const next = !mapExpanded;
    setMapExpanded(next);
    Animated.timing(mapAnim, {
      toValue: next ? 1 : 0,
      duration: 250,
      useNativeDriver: false,
    }).start();
  }, [mapExpanded, mapAnim]);

  const mapHeight = mapAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 220],
  });

  // Auto-pan map to current position
  useEffect(() => {
    if (currentPosition && mapRef.current && mapExpanded) {
      mapRef.current.animateToRegion(
        {
          ...currentPosition,
          latitudeDelta: 0.004,
          longitudeDelta: 0.004,
        },
        800,
      );
    }
  }, [currentPosition, mapExpanded]);

  // Timer
  const handleComplete = useCallback(
    async (elapsed: number) => {
      if (!decoded) return;
      const routeData = stopTracking();
      const dist = routeData
        ? metersToUnit(distanceMeters, userSettings.paceUnit)
        : undefined;
      const pace =
        routeData && distanceMeters > 10
          ? calcPace(distanceMeters, elapsed, userSettings.paceUnit)
          : undefined;

      await completeWorkout({
        programId: decoded.programId,
        weekNum: decoded.weekNum,
        dayNum: decoded.dayNum,
        totalDuration: elapsed,
        distance: dist,
        pace,
        route: routeData ?? undefined,
      });
      setShowComplete(true);
    },
    [
      decoded,
      stopTracking,
      distanceMeters,
      userSettings.paceUnit,
      completeWorkout,
    ],
  );

  const {
    timerState,
    currentInterval,
    nextInterval,
    totalDuration,
    progress,
    start,
    pause,
    resume,
    stop,
  } = useWorkoutTimer(
    workoutDay?.intervals ?? [],
    state.userSettings.soundEnabled,
    handleComplete,
  );

  // Sync interval type → GPS tracker
  const prevIntervalIndexRef = useRef(-1);
  useEffect(() => {
    if (timerState.currentIntervalIndex !== prevIntervalIndexRef.current) {
      prevIntervalIndexRef.current = timerState.currentIntervalIndex;
      if (currentInterval) updateIntervalType(currentInterval.type);
    }
  }, [timerState.currentIntervalIndex, currentInterval, updateIntervalType]);

  // Segment label pulse
  const labelScale = useRef(new Animated.Value(1)).current;
  const prevLabelIndexRef = useRef(-1);
  useEffect(() => {
    if (prevLabelIndexRef.current !== timerState.currentIntervalIndex) {
      prevLabelIndexRef.current = timerState.currentIntervalIndex;
      Animated.sequence([
        Animated.timing(labelScale, {
          toValue: 1.15,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.spring(labelScale, {
          toValue: 1,
          useNativeDriver: true,
          friction: 5,
        }),
      ]).start();
    }
  }, [timerState.currentIntervalIndex, labelScale]);

  // Treadmill prompt
  useEffect(() => {
    if (treadmillPrompt) {
      Alert.alert(
        "Treadmill Mode?",
        "No GPS movement detected. Running on a treadmill? Distance will be estimated from your pace setting.",
        [
          { text: "Keep GPS", onPress: dismissTreadmillPrompt },
          {
            text: "Switch to Estimate",
            style: "cancel",
            onPress: dismissTreadmillPrompt,
          },
        ],
      );
    }
  }, [treadmillPrompt, dismissTreadmillPrompt]);

  // Start/pause GPS with workout
  const handleStart = useCallback(async () => {
    start();
    if (userSettings.gpsEnabled) {
      if (permissionStatus === "undetermined") {
        const granted = await requestPermission();
        if (granted) await startTracking(currentInterval?.type ?? "walk");
      } else if (permissionStatus === "granted") {
        await startTracking(currentInterval?.type ?? "walk");
      }
    }
  }, [
    start,
    userSettings.gpsEnabled,
    permissionStatus,
    requestPermission,
    startTracking,
    currentInterval,
  ]);

  const handlePause = useCallback(() => {
    pause();
    if (userSettings.pauseTrackingOnPause) pauseTracking();
  }, [pause, userSettings.pauseTrackingOnPause, pauseTracking]);

  const handleResume = useCallback(async () => {
    resume();
    if (
      userSettings.pauseTrackingOnPause &&
      userSettings.gpsEnabled &&
      permissionStatus === "granted"
    ) {
      await resumeTracking(currentInterval?.type ?? "walk");
    }
  }, [resume, userSettings, permissionStatus, resumeTracking, currentInterval]);

  const handleStop = useCallback(() => {
    if (timerState.status === "idle" || timerState.status === "complete") {
      router.back();
      return;
    }
    Alert.alert(
      "Stop Workout",
      "Are you sure you want to stop? Progress will not be saved.",
      [
        { text: "Keep Going", style: "cancel" },
        {
          text: "Stop",
          style: "destructive",
          onPress: () => {
            stop();
            stopTracking();
            router.back();
          },
        },
      ],
    );
  }, [timerState.status, stop, stopTracking, router]);

  // Render guards
  if (!workoutDay || !decoded || !program) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Workout not found</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: Colors.primary, ...Typography.body }}>
            Go back
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isRun = currentInterval?.type === "run";
  const segColor = isRun ? Colors.run : Colors.walk;
  const segBg = isRun ? Colors.runMuted : Colors.walkMuted;
  const alreadyDone = isWorkoutCompleted(
    decoded.programId,
    decoded.weekNum,
    decoded.dayNum,
  );
  const mapType: MapType =
    userSettings.mapStyle === "satellite" ? "satellite" : "standard";

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      {showComplete && (
        <CompletionOverlay onDone={() => router.replace("/(tabs)")} />
      )}

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={handleStop}
          hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
        >
          <Ionicons
            name="chevron-down"
            size={24}
            color={Colors.textSecondary}
          />
        </TouchableOpacity>
        <View style={styles.headerTitle}>
          <Text style={styles.headerProgram}>{program.name}</Text>
          <Text style={styles.headerWorkout}>
            Week {decoded.weekNum}, Day {decoded.dayNum}
          </Text>
        </View>
        {/* Map toggle */}
        {userSettings.gpsEnabled && (
          <TouchableOpacity
            style={styles.mapToggleBtn}
            onPress={toggleMap}
            hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
          >
            <Ionicons
              name={mapExpanded ? "map" : "map-outline"}
              size={22}
              color={mapExpanded ? Colors.primary : Colors.textTertiary}
            />
          </TouchableOpacity>
        )}
        {!userSettings.gpsEnabled && <View style={{ width: 40 }} />}
      </View>

      {alreadyDone && timerState.status === "idle" && (
        <View style={styles.alreadyDoneBanner}>
          <Ionicons name="checkmark-circle" size={16} color={Colors.walk} />
          <Text style={styles.alreadyDoneText}>
            Already completed — run again for fun!
          </Text>
        </View>
      )}

      {/* Live map */}
      {userSettings.gpsEnabled && (
        <Animated.View style={[styles.mapWrap, { height: mapHeight }]}>
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFillObject}
            mapType={mapType}
            showsUserLocation={false}
            showsMyLocationButton={false}
            showsCompass={false}
            rotateEnabled={false}
            pitchEnabled={false}
          >
            <RoutePolylines coordinates={coordinates} />
            {currentPosition && timerState.status === "running" && (
              <Marker
                coordinate={currentPosition}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false}
              >
                <PulsingDot color={segColor} />
              </Marker>
            )}
          </MapView>

          {/* GPS status overlays */}
          {gpsSignalLost && timerState.status === "running" && (
            <View style={styles.signalBadge}>
              <Ionicons name="warning" size={12} color={Colors.warning} />
              <Text style={styles.signalText}>GPS signal lost</Text>
            </View>
          )}
          {permissionStatus === "denied" && (
            <View style={styles.permissionOverlay}>
              <Ionicons
                name="location-outline"
                size={28}
                color={Colors.textTertiary}
              />
              <Text style={styles.permissionText}>
                Location permission denied
              </Text>
              <Text style={styles.permissionSub}>
                Route tracking unavailable
              </Text>
            </View>
          )}
        </Animated.View>
      )}

      {/* Hero timer area */}
      <View style={styles.timerArea}>
        <Animated.View
          style={[
            styles.segmentBadge,
            { backgroundColor: segBg, transform: [{ scale: labelScale }] },
          ]}
        >
          <Text style={[styles.segmentLabel, { color: segColor }]}>
            {timerState.status === "idle"
              ? "READY"
              : currentInterval
                ? (currentInterval.label ?? currentInterval.type.toUpperCase())
                : "—"}
          </Text>
        </Animated.View>

        <Text style={styles.timerHero}>
          {timerState.status === "idle"
            ? formatTime(workoutDay.intervals[0]?.duration ?? 0)
            : formatTime(timerState.timeRemaining)}
        </Text>

        <Text style={styles.timerSub}>
          {timerState.status === "paused" ? "paused" : "remaining"}
        </Text>

        {/* Live GPS stats */}
        {userSettings.gpsEnabled && timerState.status !== "idle" && (
          <View style={styles.liveStats}>
            <View style={styles.liveStat}>
              <Ionicons name="location" size={14} color={Colors.textTertiary} />
              <Text style={styles.liveStatValue}>
                {distanceMeters > 0
                  ? formatDistance(distanceMeters, userSettings.paceUnit)
                  : "—"}
              </Text>
            </View>
            <View style={styles.liveStatDivider} />
            <View style={styles.liveStat}>
              <Ionicons name="flash" size={14} color={Colors.textTertiary} />
              <Text style={styles.liveStatValue}>
                {formatPace(paceMinPerUnit, userSettings.paceUnit)}
              </Text>
            </View>
          </View>
        )}

        {/* Next interval */}
        <View style={styles.nextBlock}>
          {nextInterval && timerState.status !== "idle" ? (
            <>
              <Text style={styles.nextLabel}>Next</Text>
              <View
                style={[
                  styles.nextPill,
                  {
                    borderColor:
                      nextInterval.type === "run" ? Colors.run : Colors.walk,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.nextPillText,
                    {
                      color:
                        nextInterval.type === "run" ? Colors.run : Colors.walk,
                    },
                  ]}
                >
                  {nextInterval.label ?? nextInterval.type.toUpperCase()} ·{" "}
                  {formatTime(nextInterval.duration)}
                </Text>
              </View>
            </>
          ) : (
            <Text style={styles.nextLabel}> </Text>
          )}
        </View>
      </View>

      {/* Progress */}
      <View style={styles.progressSection}>
        <View style={styles.progressLabelRow}>
          <Text style={styles.progressPct}>
            {Math.round(progress * 100)}% complete
          </Text>
          <Text style={styles.progressTime}>
            {formatTime(timerState.elapsedTotal)} / {formatTime(totalDuration)}
          </Text>
        </View>
        <ProgressBar
          progress={progress}
          color={segColor}
          height={5}
          backgroundColor={Colors.surfaceElevated}
        />
        <View style={styles.stripWrap}>
          <IntervalStrip
            intervals={workoutDay.intervals}
            currentIndex={timerState.currentIntervalIndex}
          />
        </View>
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        {timerState.status === "idle" && (
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: segColor }]}
            onPress={handleStart}
            activeOpacity={0.8}
          >
            <Ionicons name="play" size={28} color="#fff" />
            <Text style={styles.primaryBtnText}>Start Workout</Text>
          </TouchableOpacity>
        )}

        {(timerState.status === "running" ||
          timerState.status === "paused") && (
          <View style={styles.controlsRow}>
            <TouchableOpacity
              style={styles.stopBtn}
              onPress={handleStop}
              activeOpacity={0.8}
            >
              <Ionicons name="stop" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pauseBtn, { backgroundColor: segColor }]}
              onPress={
                timerState.status === "running" ? handlePause : handleResume
              }
              activeOpacity={0.8}
            >
              <Ionicons
                name={timerState.status === "running" ? "pause" : "play"}
                size={32}
                color="#fff"
              />
            </TouchableOpacity>
            <View style={{ width: 56 }} />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

// Styles
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  errorText: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: Spacing.xxl,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    justifyContent: "space-between",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mapToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  headerTitle: { alignItems: "center" },
  headerProgram: {
    ...Typography.footnote,
    color: Colors.textTertiary,
    letterSpacing: 1,
  },
  headerWorkout: { ...Typography.headline, color: Colors.textPrimary },

  alreadyDoneBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.walkMuted,
    marginHorizontal: Spacing.lg,
    borderRadius: Radius.sm,
    marginBottom: Spacing.xs,
  },
  alreadyDoneText: { ...Typography.footnote, color: Colors.walk },

  // Map
  mapWrap: {
    width: "100%",
    overflow: "hidden",
    backgroundColor: Colors.surfaceElevated,
  },
  signalBadge: {
    position: "absolute",
    top: Spacing.sm,
    right: Spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.7)",
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  signalText: { ...Typography.caption, color: Colors.warning },
  permissionOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10,10,10,0.85)",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs,
  },
  permissionText: { ...Typography.subhead, color: Colors.textSecondary },
  permissionSub: { ...Typography.footnote, color: Colors.textTertiary },

  // Timer
  timerArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
  },
  segmentBadge: {
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
    minWidth: 140,
    alignItems: "center",
  },
  segmentLabel: { fontSize: 28, fontWeight: "800", letterSpacing: 4 },
  timerHero: {
    ...Typography.timerHero,
    color: Colors.textPrimary,
    textAlign: "center",
  },
  timerSub: {
    ...Typography.timerLabel,
    color: Colors.textTertiary,
    textAlign: "center",
    marginTop: -Spacing.sm,
    marginBottom: Spacing.md,
  },

  // Live stats
  liveStats: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  liveStat: { flexDirection: "row", alignItems: "center", gap: 6 },
  liveStatValue: {
    ...Typography.subhead,
    color: Colors.textPrimary,
    fontWeight: "600",
  },
  liveStatDivider: { width: 1, height: 16, backgroundColor: Colors.border },

  nextBlock: {
    alignItems: "center",
    gap: Spacing.xs,
    minHeight: 52,
    justifyContent: "center",
  },
  nextLabel: {
    ...Typography.caption,
    color: Colors.textTertiary,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  nextPill: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  nextPillText: {
    ...Typography.subhead,
    fontWeight: "600",
    letterSpacing: 0.5,
  },

  // Progress
  progressSection: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  progressLabelRow: { flexDirection: "row", justifyContent: "space-between" },
  progressPct: {
    ...Typography.footnote,
    color: Colors.textSecondary,
    fontWeight: "600",
  },
  progressTime: { ...Typography.footnote, color: Colors.textTertiary },
  stripWrap: { paddingTop: Spacing.sm },

  // Controls
  controls: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.xl,
    paddingVertical: 20,
    gap: Spacing.sm,
    minHeight: 64,
  },
  primaryBtnText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fff",
    letterSpacing: 0.3,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xl,
  },
  stopBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pauseBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
