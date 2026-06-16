import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  TouchableOpacity,
  TextInput,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/context/AppContext';
import { PROGRAMS } from '../../src/data/programs';
import { Colors, Spacing, Radius, Typography } from '../../constants/theme';

export default function SettingsScreen() {
  const { state, updateSettings, resetProgramProgress } = useApp();
  const { userSettings } = state;

  const [paceInput, setPaceInput] = useState(String(userSettings.pace));

  useEffect(() => {
    setPaceInput(String(userSettings.pace));
  }, [userSettings.pace]);

  const handlePaceBlur = () => {
    const val = parseFloat(paceInput);
    if (!isNaN(val) && val > 0 && val <= 30) {
      updateSettings({ pace: val });
    } else {
      setPaceInput(String(userSettings.pace));
    }
  };

  const handleResetProgram = (programId: string, programName: string) => {
    Alert.alert(
      'Reset Progress',
      `This will permanently delete all progress for "${programName}". You'll start from Week 1, Day 1. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: () => resetProgramProgress(programId) },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Running */}
          <SectionHeader title="Running" />
          <View style={styles.group}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Text style={styles.rowTitle}>Target Pace</Text>
                <Text style={styles.rowSub}>Used to estimate distance</Text>
              </View>
              <View style={styles.paceInputRow}>
                <TextInput
                  style={styles.paceInput}
                  value={paceInput}
                  onChangeText={setPaceInput}
                  onBlur={handlePaceBlur}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                />
                <Text style={styles.paceUnit}>min/{userSettings.paceUnit}</Text>
              </View>
            </View>

            <Divider />

            <View style={styles.row}>
              <Text style={styles.rowTitle}>Distance Unit</Text>
              <SegmentedControl
                options={['km', 'mile']}
                value={userSettings.paceUnit}
                onChange={v => updateSettings({ paceUnit: v as 'km' | 'mile' })}
              />
            </View>
          </View>

          {/* GPS Tracking */}
          <SectionHeader title="GPS Tracking" />
          <View style={styles.group}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Text style={styles.rowTitle}>GPS Enabled</Text>
                <Text style={styles.rowSub}>Track route and distance outdoors</Text>
              </View>
              <Switch
                value={userSettings.gpsEnabled}
                onValueChange={v => updateSettings({ gpsEnabled: v })}
                trackColor={{ false: Colors.surfaceElevated, true: Colors.primary }}
                thumbColor="#fff"
              />
            </View>

            {userSettings.gpsEnabled && (
              <>
                <Divider />
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowTitle}>GPS Accuracy</Text>
                    <Text style={styles.rowSub}>High uses more battery</Text>
                  </View>
                  <SegmentedControl
                    options={['high', 'balanced']}
                    value={userSettings.gpsAccuracy}
                    onChange={v => updateSettings({ gpsAccuracy: v as 'high' | 'balanced' })}
                  />
                </View>

                <Divider />

                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowTitle}>Pause Tracking on Pause</Text>
                    <Text style={styles.rowSub}>Stop GPS when workout is paused</Text>
                  </View>
                  <Switch
                    value={userSettings.pauseTrackingOnPause}
                    onValueChange={v => updateSettings({ pauseTrackingOnPause: v })}
                    trackColor={{ false: Colors.surfaceElevated, true: Colors.primary }}
                    thumbColor="#fff"
                  />
                </View>
              </>
            )}
          </View>

          {/* Map */}
          {userSettings.gpsEnabled && (
            <>
              <SectionHeader title="Map" />
              <View style={styles.group}>
                <View style={styles.row}>
                  <Text style={styles.rowTitle}>Map Style</Text>
                  <SegmentedControl
                    options={['standard', 'satellite']}
                    value={userSettings.mapStyle}
                    onChange={v => updateSettings({ mapStyle: v as 'standard' | 'satellite' })}
                  />
                </View>
              </View>
            </>
          )}

          {/* Audio & Feedback */}
          <SectionHeader title="Audio & Feedback" />
          <View style={styles.group}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Text style={styles.rowTitle}>Sound Effects</Text>
                <Text style={styles.rowSub}>Beep on interval transitions</Text>
              </View>
              <Switch
                value={userSettings.soundEnabled}
                onValueChange={v => updateSettings({ soundEnabled: v })}
                trackColor={{ false: Colors.surfaceElevated, true: Colors.primary }}
                thumbColor="#fff"
              />
            </View>

            <Divider />

            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Text style={styles.rowTitle}>Notifications</Text>
                <Text style={styles.rowSub}>Workout reminders (UI only)</Text>
              </View>
              <Switch
                value={userSettings.notificationsEnabled}
                onValueChange={v => updateSettings({ notificationsEnabled: v })}
                trackColor={{ false: Colors.surfaceElevated, true: Colors.primary }}
                thumbColor="#fff"
              />
            </View>
          </View>

          {/* Programs */}
          <SectionHeader title="Programs" />
          <View style={styles.group}>
            {state.enrolledPrograms.length === 0 ? (
              <View style={styles.row}>
                <Text style={styles.rowSub}>No enrolled programs</Text>
              </View>
            ) : (
              state.enrolledPrograms.map((ep, i) => {
                const program = PROGRAMS.find(p => p.id === ep.programId);
                if (!program) return null;
                return (
                  <React.Fragment key={ep.programId}>
                    {i > 0 && <Divider />}
                    <View style={styles.row}>
                      <View style={styles.rowLeft}>
                        <Text style={styles.rowTitle}>{program.name}</Text>
                        <Text style={styles.rowSub}>Week {ep.currentWeek}, Day {ep.currentDay}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.resetBtn}
                        onPress={() => handleResetProgram(program.id, program.name)}
                      >
                        <Text style={styles.resetBtnText}>Reset</Text>
                      </TouchableOpacity>
                    </View>
                  </React.Fragment>
                );
              })
            )}
          </View>

          {/* About */}
          <SectionHeader title="About" />
          <View style={styles.group}>
            <View style={styles.row}>
              <Text style={styles.rowTitle}>Version</Text>
              <Text style={styles.rowValue}>1.0.0</Text>
            </View>
            <Divider />
            <View style={styles.row}>
              <Text style={styles.rowTitle}>Programs included</Text>
              <Text style={styles.rowValue}>{PROGRAMS.length}</Text>
            </View>
          </View>

          <View style={{ height: Spacing.xxl }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Shared sub-components ────────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title.toUpperCase()}</Text>;
}

function Divider() {
  return <View style={styles.divider} />;
}

function SegmentedControl({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={styles.segmentedControl}>
      {options.map(opt => (
        <TouchableOpacity
          key={opt}
          style={[styles.segment, value === opt && styles.segmentActive]}
          onPress={() => onChange(opt)}
        >
          <Text style={[styles.segmentText, value === opt && styles.segmentTextActive]}>
            {opt}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.md },
  title: { ...Typography.largeTitle, color: Colors.textPrimary },
  scroll: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl },

  sectionHeader: {
    ...Typography.footnote,
    color: Colors.textTertiary,
    letterSpacing: 0.8,
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  group: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    minHeight: 56,
    gap: Spacing.sm,
  },
  rowLeft: { flex: 1 },
  rowTitle: { ...Typography.body, color: Colors.textPrimary },
  rowSub: { ...Typography.footnote, color: Colors.textSecondary, marginTop: 2 },
  rowValue: { ...Typography.body, color: Colors.textSecondary },
  divider: { height: 1, backgroundColor: Colors.border, marginLeft: Spacing.lg },

  paceInputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  paceInput: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    width: 64,
    textAlign: 'right',
    color: Colors.textPrimary,
    ...Typography.body,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  paceUnit: { ...Typography.subhead, color: Colors.textSecondary },

  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.sm,
    padding: 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segment: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.sm - 1,
    minHeight: 32,
    justifyContent: 'center',
  },
  segmentActive: { backgroundColor: Colors.primary },
  segmentText: { ...Typography.subhead, color: Colors.textSecondary },
  segmentTextActive: { color: '#fff', fontWeight: '600' },

  resetBtn: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 36,
    justifyContent: 'center',
  },
  resetBtnText: { ...Typography.subhead, color: Colors.error },
});
