import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import MapView, { MapType } from 'react-native-maps';
import { useApp } from '../../src/context/AppContext';
import { getProgramById, getWorkoutRunDuration } from '../../src/data/programs';
import { Colors, Spacing, Radius, Typography, Shadow } from '../../constants/theme';
import { computeStats, formatDuration, formatRelativeDate, estimateDistance } from '../../src/utils/helpers';
import { formatDistance, formatPace } from '../../src/utils/geo';
import { CompletedWorkout } from '../../src/types';
import { RoutePolylines } from '../../src/components/RoutePolylines';

export default function HistoryScreen() {
  const router = useRouter();
  const { state, redoWorkout } = useApp();
  const { completedWorkouts, userSettings } = state;

  const stats = useMemo(
    () => computeStats(completedWorkouts, userSettings.pace),
    [completedWorkouts, userSettings.pace],
  );

  const handleRedo = (workout: CompletedWorkout) => {
    Alert.alert(
      'Redo Workout',
      `This will un-mark Week ${workout.weekNum}, Day ${workout.dayNum} as complete so you can run it again. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Redo', style: 'destructive', onPress: () => redoWorkout(workout.id) },
      ],
    );
  };

  const handleCardPress = (workout: CompletedWorkout) => {
    if (workout.route) {
      router.push(`/route/${workout.id}`);
    }
  };

  const mapType: MapType = userSettings.mapStyle === 'satellite' ? 'satellite' : 'standard';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Aggregate stats */}
        <View style={styles.statsRow}>
          <BigStat icon="time-outline" value={formatDuration(stats.totalTimeSeconds)} label="Time" />
          <BigStat icon="footsteps-outline" value={String(stats.totalWorkouts)} label="Workouts" />
          <BigStat
            icon="navigate-outline"
            value={`${stats.estimatedDistanceKm.toFixed(1)}`}
            label={userSettings.paceUnit === 'mile' ? 'mi est' : 'km est'}
          />
        </View>

        {/* Workout list */}
        {completedWorkouts.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="walk-outline" size={48} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>No workouts yet</Text>
            <Text style={styles.emptyBody}>Complete your first workout and it'll appear here.</Text>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>All Workouts</Text>
            {completedWorkouts.map(workout => (
              <WorkoutCard
                key={workout.id}
                workout={workout}
                pace={userSettings.pace}
                paceUnit={userSettings.paceUnit}
                mapType={mapType}
                onRedo={handleRedo}
                onPress={handleCardPress}
              />
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Big stat chip ─────────────────────────────────────────────────────────────

function BigStat({ icon, value, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; value: string; label: string }) {
  return (
    <View style={styles.bigStat}>
      <Ionicons name={icon} size={20} color={Colors.primary} />
      <Text style={styles.bigStatValue}>{value}</Text>
      <Text style={styles.bigStatLabel}>{label}</Text>
    </View>
  );
}

// ─── Workout card ──────────────────────────────────────────────────────────────

function WorkoutCard({
  workout,
  pace,
  paceUnit,
  mapType,
  onRedo,
  onPress,
}: {
  workout: CompletedWorkout;
  pace: number;
  paceUnit: 'km' | 'mile';
  mapType: MapType;
  onRedo: (w: CompletedWorkout) => void;
  onPress: (w: CompletedWorkout) => void;
}) {
  const program = getProgramById(workout.programId);
  const runSec = program ? getWorkoutRunDuration(program, workout.weekNum, workout.dayNum) : 0;

  const hasRoute = !!workout.route && workout.route.coordinates.length >= 2;
  const hasGpsStats = workout.distance != null && workout.distance > 0;

  const distStr = hasGpsStats && workout.distance != null
    ? `${workout.distance.toFixed(2)} ${paceUnit}`
    : `~${estimateDistance(runSec, pace, paceUnit).toFixed(1)} ${paceUnit}`;

  const paceStr = hasGpsStats && workout.pace != null
    ? formatPace(workout.pace, paceUnit)
    : '—';

  const bb = workout.route?.boundingBox;
  const mapRegion = bb
    ? {
        latitude: (bb.minLat + bb.maxLat) / 2,
        longitude: (bb.minLng + bb.maxLng) / 2,
        latitudeDelta: Math.max((bb.maxLat - bb.minLat) * 1.4, 0.002),
        longitudeDelta: Math.max((bb.maxLng - bb.minLng) * 1.4, 0.002),
      }
    : null;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress(workout)}
      activeOpacity={hasRoute ? 0.75 : 1}
    >
      {/* Route thumbnail */}
      {hasRoute && mapRegion && (
        <View style={styles.mapThumb}>
          <MapView
            style={StyleSheet.absoluteFillObject}
            mapType={mapType}
            region={mapRegion}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            showsUserLocation={false}
            showsMyLocationButton={false}
            showsCompass={false}
            toolbarEnabled={false}
            pointerEvents="none"
            liteMode
          >
            <RoutePolylines coordinates={workout.route!.coordinates} />
          </MapView>
          <View style={styles.mapChevron}>
            <Ionicons name="chevron-forward" size={14} color="#fff" />
          </View>
        </View>
      )}

      {/* Card body */}
      <View style={styles.cardBody}>
        <View style={styles.cardTop}>
          <View style={styles.workoutIcon}>
            <Ionicons name="checkmark-circle" size={24} color={Colors.walk} />
          </View>
          <View style={styles.workoutInfo}>
            <Text style={styles.workoutTitle}>
              {program?.name ?? workout.programId} — W{workout.weekNum} D{workout.dayNum}
            </Text>
            <Text style={styles.workoutDate}>{formatRelativeDate(workout.completedAt)}</Text>
          </View>
          <TouchableOpacity
            style={styles.redoBtn}
            onPress={() => onRedo(workout)}
            hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
          >
            <Ionicons name="refresh-outline" size={18} color={Colors.textTertiary} />
          </TouchableOpacity>
        </View>

        {/* Stats row */}
        <View style={styles.statChips}>
          <StatChip icon="time-outline" value={formatDuration(workout.totalDuration)} />
          <StatChip icon="navigate-outline" value={distStr} gps={hasGpsStats} />
          {hasGpsStats && <StatChip icon="flash-outline" value={paceStr} gps />}
        </View>
      </View>
    </TouchableOpacity>
  );
}

function StatChip({ icon, value, gps }: { icon: React.ComponentProps<typeof Ionicons>['name']; value: string; gps?: boolean }) {
  return (
    <View style={[styles.chip, gps && styles.chipGps]}>
      <Ionicons name={icon} size={12} color={gps ? Colors.primary : Colors.textTertiary} />
      <Text style={[styles.chipText, gps && styles.chipTextGps]}>{value}</Text>
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.md },
  title: { ...Typography.largeTitle, color: Colors.textPrimary },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },

  statsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.xl },
  bigStat: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, alignItems: 'center', gap: Spacing.xs,
    borderWidth: 1, borderColor: Colors.border,
  },
  bigStatValue: { ...Typography.title3, color: Colors.textPrimary },
  bigStatLabel: { ...Typography.caption, color: Colors.textSecondary, textAlign: 'center' },

  sectionTitle: { ...Typography.title3, color: Colors.textPrimary, marginBottom: Spacing.md },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Shadow.sm,
  },

  mapThumb: { height: 130, width: '100%', backgroundColor: Colors.surfaceElevated },
  mapChevron: {
    position: 'absolute', bottom: Spacing.sm, right: Spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: Radius.full,
    width: 24, height: 24, alignItems: 'center', justifyContent: 'center',
  },

  cardBody: { padding: Spacing.md, gap: Spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  workoutIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.walkMuted, alignItems: 'center', justifyContent: 'center',
  },
  workoutInfo: { flex: 1 },
  workoutTitle: { ...Typography.subhead, color: Colors.textPrimary, fontWeight: '600', marginBottom: 2 },
  workoutDate: { ...Typography.footnote, color: Colors.textSecondary },
  redoBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center', justifyContent: 'center',
  },

  statChips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 4,
  },
  chipGps: { backgroundColor: Colors.primaryMuted ?? Colors.surfaceElevated, borderWidth: 1, borderColor: Colors.primary + '40' },
  chipText: { ...Typography.caption, color: Colors.textSecondary },
  chipTextGps: { color: Colors.primary, fontWeight: '600' },

  empty: { alignItems: 'center', paddingTop: Spacing.xxl, gap: Spacing.md },
  emptyTitle: { ...Typography.title3, color: Colors.textPrimary },
  emptyBody: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center', lineHeight: 24 },
});
