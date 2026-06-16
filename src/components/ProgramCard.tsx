import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Program, EnrolledProgram } from '../types';
import { Colors, Spacing, Radius, Typography, Shadow } from '../../constants/theme';
import { ProgressBar } from './ProgressBar';
import { getTotalWorkouts } from '../data/programs';
import { difficultyLabel } from '../utils/helpers';

interface ProgramCardProps {
  program: Program;
  enrollment?: EnrolledProgram;
  completedCount: number;
  onPress: () => void;
}

const DIFFICULTY_COLOR: Record<string, string> = {
  beginner: Colors.walk,
  intermediate: Colors.warning,
  advanced: Colors.run,
};

export function ProgramCard({ program, enrollment, completedCount, onPress }: ProgramCardProps) {
  const total = getTotalWorkouts(program);
  const progress = enrollment ? completedCount / total : 0;
  const isComplete = enrollment?.completedAt != null;
  const isEnrolled = enrollment != null;
  const diffColor = DIFFICULTY_COLOR[program.difficulty] ?? Colors.textSecondary;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      {/* Header row */}
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.name} numberOfLines={1}>{program.name}</Text>
          <View style={styles.tags}>
            <View style={[styles.pill, { borderColor: diffColor }]}>
              <Text style={[styles.pillText, { color: diffColor }]}>
                {difficultyLabel(program.difficulty)}
              </Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{program.durationWeeks} weeks</Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{program.workoutsPerWeek}×/week</Text>
            </View>
          </View>
        </View>

        {isComplete ? (
          <View style={styles.completeBadge}>
            <Ionicons name="checkmark-circle" size={28} color={Colors.walk} />
          </View>
        ) : isEnrolled ? (
          <View style={styles.enrolledBadge}>
            <Ionicons name="play-circle" size={28} color={Colors.primary} />
          </View>
        ) : null}
      </View>

      {/* Description */}
      <Text style={styles.description} numberOfLines={2}>
        {program.shortDescription}
      </Text>

      {/* Progress — only if enrolled */}
      {isEnrolled && !isComplete && (
        <View style={styles.progressBlock}>
          <View style={styles.progressLabelRow}>
            <Text style={styles.progressLabel}>
              Week {enrollment!.currentWeek}, Day {enrollment!.currentDay}
            </Text>
            <Text style={styles.progressPct}>{Math.round(progress * 100)}%</Text>
          </View>
          <ProgressBar progress={progress} color={Colors.primary} height={3} />
        </View>
      )}

      {isComplete && (
        <Text style={styles.completeText}>Program complete — great work!</Text>
      )}

      {!isEnrolled && (
        <View style={styles.ctaRow}>
          <Text style={styles.ctaText}>Tap to enroll</Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.textTertiary} />
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  titleBlock: {
    flex: 1,
    marginRight: Spacing.md,
  },
  name: {
    ...Typography.title3,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  pill: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  pillText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  completeBadge: {
    marginTop: 2,
  },
  enrolledBadge: {
    marginTop: 2,
  },
  description: {
    ...Typography.subhead,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  progressBlock: {
    gap: Spacing.xs,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    ...Typography.footnote,
    color: Colors.textSecondary,
  },
  progressPct: {
    ...Typography.footnote,
    color: Colors.primary,
    fontWeight: '600',
  },
  completeText: {
    ...Typography.footnote,
    color: Colors.walk,
    fontWeight: '600',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ctaText: {
    ...Typography.footnote,
    color: Colors.textTertiary,
  },
});
