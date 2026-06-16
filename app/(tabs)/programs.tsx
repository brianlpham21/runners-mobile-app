import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  Modal,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/context/AppContext';
import { PROGRAMS, getTotalWorkouts, encodeWorkoutId, getWorkoutDay } from '../../src/data/programs';
import { Program, ProgramWeek } from '../../src/types';
import { Colors, Spacing, Radius, Typography, Shadow } from '../../constants/theme';
import { ProgressBar } from '../../src/components/ProgressBar';
import { ProgramCard } from '../../src/components/ProgramCard';
import { formatTime } from '../../src/utils/helpers';

export default function ProgramsScreen() {
  const router = useRouter();
  const { state, enrollInProgram, getEnrollment, isWorkoutCompleted, isWorkoutUnlocked } = useApp();
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);

  const handleCardPress = (program: Program) => setSelectedProgram(program);
  const handleClose = () => setSelectedProgram(null);

  const handleEnroll = async (program: Program) => {
    await enrollInProgram(program.id);
    setSelectedProgram(null);
  };

  const handleStartWorkout = (programId: string, week: number, day: number) => {
    setSelectedProgram(null);
    router.push(`/workout/${encodeWorkoutId(programId, week, day)}`);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Programs</Text>
        <Text style={styles.subtitle}>{PROGRAMS.length} training plan{PROGRAMS.length !== 1 ? 's' : ''}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {PROGRAMS.map(program => {
          const enrollment = getEnrollment(program.id);
          const completed = state.completedWorkouts.filter(c => c.programId === program.id).length;
          return (
            <ProgramCard
              key={program.id}
              program={program}
              enrollment={enrollment}
              completedCount={completed}
              onPress={() => handleCardPress(program)}
            />
          );
        })}
      </ScrollView>

      {/* Detail modal */}
      {selectedProgram && (
        <ProgramDetailModal
          program={selectedProgram}
          enrollment={getEnrollment(selectedProgram.id)}
          isWorkoutCompleted={isWorkoutCompleted}
          isWorkoutUnlocked={isWorkoutUnlocked}
          completedCount={state.completedWorkouts.filter(c => c.programId === selectedProgram.id).length}
          onClose={handleClose}
          onEnroll={() => handleEnroll(selectedProgram)}
          onStartWorkout={handleStartWorkout}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Program detail modal ─────────────────────────────────────────────────────

interface ModalProps {
  program: Program;
  enrollment: ReturnType<ReturnType<typeof useApp>['getEnrollment']>;
  isWorkoutCompleted: ReturnType<typeof useApp>['isWorkoutCompleted'];
  isWorkoutUnlocked: ReturnType<typeof useApp>['isWorkoutUnlocked'];
  completedCount: number;
  onClose: () => void;
  onEnroll: () => void;
  onStartWorkout: (programId: string, week: number, day: number) => void;
}

function ProgramDetailModal({
  program,
  enrollment,
  isWorkoutCompleted,
  isWorkoutUnlocked,
  completedCount,
  onClose,
  onEnroll,
  onStartWorkout,
}: ModalProps) {
  const total = getTotalWorkouts(program);
  const progress = total > 0 ? completedCount / total : 0;

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={modalStyles.container}>
        {/* Handle + Close */}
        <View style={modalStyles.handle} />
        <TouchableOpacity style={modalStyles.closeBtn} onPress={onClose}>
          <Ionicons name="close" size={20} color={Colors.textSecondary} />
        </TouchableOpacity>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Title block */}
          <Text style={modalStyles.name}>{program.name}</Text>
          <Text style={modalStyles.description}>{program.description}</Text>

          {/* Meta */}
          <View style={modalStyles.metaRow}>
            <MetaPill icon="calendar-outline" label={`${program.durationWeeks} weeks`} />
            <MetaPill icon="repeat-outline" label={`${program.workoutsPerWeek}×/week`} />
            <MetaPill icon="fitness-outline" label={program.difficulty} />
          </View>

          {/* Progress bar (if enrolled) */}
          {enrollment && !enrollment.completedAt && (
            <View style={modalStyles.progressBlock}>
              <View style={modalStyles.progressRow}>
                <Text style={modalStyles.progressLabel}>
                  Week {enrollment.currentWeek}, Day {enrollment.currentDay}
                </Text>
                <Text style={modalStyles.progressPct}>{Math.round(progress * 100)}%</Text>
              </View>
              <ProgressBar progress={progress} color={Colors.primary} height={4} />
            </View>
          )}

          {/* Weeks accordion */}
          <Text style={modalStyles.sectionTitle}>Schedule</Text>
          {program.weeks.map(week => (
            <WeekSection
              key={week.week}
              week={week}
              programId={program.id}
              isCompleted={isWorkoutCompleted}
              isUnlocked={isWorkoutUnlocked}
              onStartWorkout={onStartWorkout}
            />
          ))}

          <View style={{ height: Spacing.xxl }} />
        </ScrollView>

        {/* CTA */}
        <View style={modalStyles.footer}>
          {!enrollment ? (
            <TouchableOpacity style={modalStyles.enrollBtn} onPress={onEnroll} activeOpacity={0.8}>
              <Text style={modalStyles.enrollBtnText}>Enroll in Program</Text>
            </TouchableOpacity>
          ) : enrollment.completedAt ? (
            <View style={modalStyles.completeNotice}>
              <Ionicons name="checkmark-circle" size={20} color={Colors.walk} />
              <Text style={modalStyles.completeNoticeText}>Program Complete!</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={modalStyles.enrollBtn}
              onPress={() =>
                onStartWorkout(program.id, enrollment.currentWeek, enrollment.currentDay)
              }
              activeOpacity={0.8}
            >
              <Ionicons name="play" size={18} color="#fff" />
              <Text style={modalStyles.enrollBtnText}>
                Start Week {enrollment.currentWeek}, Day {enrollment.currentDay}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

function MetaPill({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={modalStyles.metaPill}>
      <Ionicons name={icon} size={14} color={Colors.textSecondary} />
      <Text style={modalStyles.metaPillText}>{label}</Text>
    </View>
  );
}

function WeekSection({
  week,
  programId,
  isCompleted,
  isUnlocked,
  onStartWorkout,
}: {
  week: ProgramWeek;
  programId: string;
  isCompleted: (p: string, w: number, d: number) => boolean;
  isUnlocked: (p: string, w: number, d: number) => boolean;
  onStartWorkout: (programId: string, week: number, day: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const allDone = week.days.every(d => isCompleted(programId, week.week, d.day));

  return (
    <View style={modalStyles.weekBlock}>
      <Pressable style={modalStyles.weekHeader} onPress={() => setOpen(v => !v)}>
        <View style={modalStyles.weekHeaderLeft}>
          {allDone && <Ionicons name="checkmark-circle" size={16} color={Colors.walk} style={{ marginRight: 4 }} />}
          <Text style={modalStyles.weekTitle}>Week {week.week}</Text>
        </View>
        <View style={modalStyles.weekHeaderRight}>
          {week.description ? (
            <Text style={modalStyles.weekDesc} numberOfLines={1}>{week.description}</Text>
          ) : null}
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.textTertiary} />
        </View>
      </Pressable>

      {open &&
        week.days.map(dayData => {
          const done = isCompleted(programId, week.week, dayData.day);
          const unlocked = isUnlocked(programId, week.week, dayData.day);
          const runSec = dayData.intervals
            .filter(i => i.type === 'run')
            .reduce((s, i) => s + i.duration, 0);
          const totalSec = dayData.intervals.reduce((s, i) => s + i.duration, 0);

          return (
            <TouchableOpacity
              key={dayData.day}
              style={[modalStyles.dayRow, !unlocked && modalStyles.dayRowLocked]}
              onPress={() => unlocked && !done && onStartWorkout(programId, week.week, dayData.day)}
              activeOpacity={unlocked && !done ? 0.7 : 1}
            >
              <View style={modalStyles.dayLeft}>
                {done ? (
                  <View style={[modalStyles.dayDot, { backgroundColor: Colors.walk }]}>
                    <Ionicons name="checkmark" size={10} color="#fff" />
                  </View>
                ) : unlocked ? (
                  <View style={[modalStyles.dayDot, { backgroundColor: Colors.primary }]}>
                    <Ionicons name="play" size={10} color="#fff" />
                  </View>
                ) : (
                  <View style={[modalStyles.dayDot, { backgroundColor: Colors.surfaceElevated }]}>
                    <Ionicons name="lock-closed" size={10} color={Colors.textTertiary} />
                  </View>
                )}
                <View>
                  <Text style={[modalStyles.dayTitle, !unlocked && { color: Colors.textTertiary }]}>
                    Day {dayData.day}
                  </Text>
                  {runSec > 0 && (
                    <Text style={modalStyles.daySubtitle}>
                      Run: {formatTime(runSec)} · Total: {formatTime(totalSec)}
                    </Text>
                  )}
                </View>
              </View>
              {unlocked && !done && (
                <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
              )}
            </TouchableOpacity>
          );
        })}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  title: {
    ...Typography.largeTitle,
    color: Colors.textPrimary,
  },
  subtitle: {
    ...Typography.subhead,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  scroll: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
});

const modalStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  closeBtn: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.lg,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  name: {
    ...Typography.title1,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    marginTop: Spacing.xs,
  },
  description: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 26,
    marginBottom: Spacing.lg,
  },
  metaRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
    marginBottom: Spacing.xl,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  metaPillText: {
    ...Typography.footnote,
    color: Colors.textSecondary,
    textTransform: 'capitalize',
  },
  progressBlock: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: { ...Typography.subhead, color: Colors.textSecondary },
  progressPct: { ...Typography.subhead, color: Colors.primary, fontWeight: '600' },
  sectionTitle: {
    ...Typography.title3,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  weekBlock: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    minHeight: 52,
  },
  weekHeaderLeft: { flexDirection: 'row', alignItems: 'center' },
  weekHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flex: 1, justifyContent: 'flex-end' },
  weekTitle: { ...Typography.headline, color: Colors.textPrimary },
  weekDesc: { ...Typography.footnote, color: Colors.textTertiary, maxWidth: 180 },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    minHeight: 52,
  },
  dayRowLocked: { opacity: 0.5 },
  dayLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  dayDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTitle: { ...Typography.subhead, color: Colors.textPrimary, fontWeight: '600' },
  daySubtitle: { ...Typography.caption, color: Colors.textTertiary, marginTop: 2 },
  footer: {
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  enrollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: 16,
    gap: Spacing.sm,
    minHeight: 56,
  },
  enrollBtnText: { ...Typography.headline, color: '#fff' },
  completeNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 16,
    backgroundColor: Colors.walkMuted,
    borderRadius: Radius.lg,
  },
  completeNoticeText: { ...Typography.headline, color: Colors.walk },
});
