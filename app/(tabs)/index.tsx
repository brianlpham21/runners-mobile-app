import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/context/AppContext';
import { PROGRAMS, getProgramById, getTotalWorkouts, encodeWorkoutId } from '../../src/data/programs';
import { Colors, Spacing, Radius, Typography, Shadow } from '../../constants/theme';
import { ProgressBar } from '../../src/components/ProgressBar';
import { computeStreak, computeStats, formatDuration } from '../../src/utils/helpers';

export default function HomeScreen() {
  const router = useRouter();
  const { state, getEnrollment, isWorkoutUnlocked } = useApp();

  const activeEnrollments = state.enrolledPrograms.filter(e => !e.completedAt);

  // Stats
  const stats = useMemo(
    () => computeStats(state.completedWorkouts, state.userSettings.pace),
    [state.completedWorkouts, state.userSettings.pace],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Greeting */}
        <View style={styles.headerRow}>
          <Text style={styles.greeting}>Let's Run</Text>
          <View style={styles.streakBadge}>
            <Ionicons name="flame" size={16} color={Colors.primary} />
            <Text style={styles.streakText}>
              {activeEnrollments.length > 0
                ? computeStreak(state.completedWorkouts, activeEnrollments[0].programId, 3)
                : 0}{' '}
              week streak
            </Text>
          </View>
        </View>

        {/* Active program card */}
        {activeEnrollments.length > 0 ? (
          activeEnrollments.map(enrollment => {
            const program = getProgramById(enrollment.programId);
            if (!program) return null;
            const total = getTotalWorkouts(program);
            const completed = state.completedWorkouts.filter(c => c.programId === program.id).length;
            const pct = total > 0 ? completed / total : 0;
            const workoutId = encodeWorkoutId(
              program.id,
              enrollment.currentWeek,
              enrollment.currentDay,
            );
            const canStart = isWorkoutUnlocked(
              program.id,
              enrollment.currentWeek,
              enrollment.currentDay,
            );

            return (
              <View key={enrollment.programId} style={styles.activeCard}>
                <View style={styles.activeCardHeader}>
                  <View>
                    <Text style={styles.activeCardTitle}>{program.name}</Text>
                    <Text style={styles.activeCardSub}>
                      Week {enrollment.currentWeek}, Day {enrollment.currentDay} — {Math.round(pct * 100)}% complete
                    </Text>
                  </View>
                  <Ionicons name="trophy-outline" size={28} color={Colors.primary} />
                </View>

                <ProgressBar progress={pct} color={Colors.primary} height={4} />

                <TouchableOpacity
                  style={[styles.startBtn, !canStart && styles.startBtnDisabled]}
                  onPress={() => canStart && router.push(`/workout/${workoutId}`)}
                  activeOpacity={0.8}
                  disabled={!canStart}
                >
                  <Ionicons name="play" size={20} color="#fff" />
                  <Text style={styles.startBtnText}>
                    {canStart ? "Start Today's Workout" : 'Complete previous workout first'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="walk-outline" size={40} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>No active program</Text>
            <Text style={styles.emptyBody}>
              Browse the Programs tab to pick a training plan and get started.
            </Text>
            <TouchableOpacity
              style={styles.browseBtn}
              onPress={() => router.push('/(tabs)/programs')}
              activeOpacity={0.8}
            >
              <Text style={styles.browseBtnText}>Browse Programs</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Quick stats */}
        <Text style={styles.sectionTitle}>Your Progress</Text>
        <View style={styles.statsGrid}>
          <StatCard
            icon="time-outline"
            value={formatDuration(stats.totalTimeSeconds)}
            label="Total Time"
          />
          <StatCard
            icon="footsteps-outline"
            value={stats.totalWorkouts.toString()}
            label="Workouts"
          />
          <StatCard
            icon="navigate-outline"
            value={`${stats.estimatedDistanceKm.toFixed(1)} km`}
            label="Est. Distance"
          />
        </View>

        {/* Browse programs shortcut */}
        <Pressable
          style={styles.browseRow}
          onPress={() => router.push('/(tabs)/programs')}
        >
          <View style={styles.browseRowLeft}>
            <Ionicons name="list" size={20} color={Colors.primary} />
            <Text style={styles.browseRowText}>Browse Programs</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ icon, value, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; value: string; label: string }) {
  return (
    <View style={styles.statCard}>
      <Ionicons name={icon} size={22} color={Colors.primary} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  greeting: {
    ...Typography.largeTitle,
    color: Colors.textPrimary,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryMuted,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    gap: 4,
  },
  streakText: {
    ...Typography.footnote,
    color: Colors.primary,
    fontWeight: '600',
  },

  // Active program card
  activeCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
    ...Shadow.md,
  },
  activeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  activeCardTitle: {
    ...Typography.title3,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  activeCardSub: {
    ...Typography.subhead,
    color: Colors.textSecondary,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: 14,
    gap: Spacing.sm,
    minHeight: 52,
  },
  startBtnDisabled: {
    backgroundColor: Colors.surfaceElevated,
  },
  startBtnText: {
    ...Typography.headline,
    color: Colors.textPrimary,
  },

  // Empty state
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyTitle: {
    ...Typography.title3,
    color: Colors.textPrimary,
  },
  emptyBody: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  browseBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: 12,
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.xs,
  },
  browseBtnText: {
    ...Typography.headline,
    color: '#fff',
  },

  // Stats grid
  sectionTitle: {
    ...Typography.title3,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: {
    ...Typography.headline,
    color: Colors.textPrimary,
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  // Browse row
  browseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 56,
  },
  browseRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  browseRowText: {
    ...Typography.headline,
    color: Colors.textPrimary,
  },
});
