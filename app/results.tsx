import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Screen, Title, Subtitle, Dim, Body, Button, Card } from '../src/components/ui.tsx';
import { StatTable } from '../src/components/StatTable.tsx';
import { appStore, useAppState } from '../src/services/store.ts';
import { summariseReport } from '../src/core/report.ts';
import type { Granularity } from '../src/core/types.ts';
import { colors, radius, spacing } from '../src/theme/theme.ts';

export default function ResultsScreen() {
  const { report, granularity } = useAppState();
  const [openJoint, setOpenJoint] = useState<string | null>(null);

  const summary = useMemo(
    () => (report ? summariseReport(report, granularity) : null),
    [report, granularity],
  );

  if (!report || !summary) {
    return (
      <Screen>
        <Title>No results</Title>
        <Dim>Run an analysis first.</Dim>
        <Button label="Home" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const q = report.quality;
  const setGranularity = (g: Granularity) => appStore.setState({ granularity: g });

  return (
    <Screen style={{ padding: 0 }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl * 2 }}>
        <Title>Results</Title>
        <Dim style={{ marginBottom: spacing.md }}>
          {report.subject.massKg} kg · {(report.subject.heightM * 100).toFixed(0)} cm ·{' '}
          {report.subject.gender}
          {report.subject.notes ? ` · ${report.subject.notes}` : ''}
        </Dim>

        {/* Granularity toggle */}
        <View style={styles.segment}>
          {(['summary', 'detailed'] as Granularity[]).map((g) => (
            <Pressable
              key={g}
              onPress={() => setGranularity(g)}
              style={[styles.segmentItem, granularity === g && styles.segmentItemActive]}
            >
              <Text style={[styles.segmentText, granularity === g && { color: colors.bg }]}>
                {g === 'summary' ? 'Summary' : 'Detailed'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Quality / provenance */}
        <Card>
          <Subtitle>Capture quality</Subtitle>
          <View style={styles.qGrid}>
            <Quality label="Frames" value={`${q.frameCount}`} />
            <Quality label="Sample rate" value={`${q.sampleRateHz.toFixed(0)} Hz`} />
            <Quality label="Landmark conf." value={`${(q.meanVisibility * 100).toFixed(0)}%`} />
            <Quality label="Kinetics" value={q.kineticsComputed ? 'Estimated' : 'N/A'} />
          </View>
          {q.warnings.length > 0 && (
            <View style={styles.warnBox}>
              {q.warnings.map((w, i) => (
                <Text key={i} style={styles.warnText}>• {w}</Text>
              ))}
            </View>
          )}
        </Card>

        {/* Global / whole-body */}
        <Subtitle style={{ marginTop: spacing.sm }}>Whole-body</Subtitle>
        <Card>
          <StatTable metrics={summary.global} />
        </Card>

        {/* Per-joint */}
        <Subtitle style={{ marginTop: spacing.sm }}>By joint</Subtitle>
        <Dim style={{ marginBottom: spacing.sm }}>Tap a joint to expand its metrics.</Dim>
        {summary.joints.map((j) => {
          const open = openJoint === j.joint;
          return (
            <Card key={j.joint} style={{ padding: 0 }}>
              <Pressable onPress={() => setOpenJoint(open ? null : j.joint)} style={styles.jointHeader}>
                <Text style={styles.jointTitle}>{j.label}</Text>
                <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
              </Pressable>
              {!open && (
                <View style={styles.peek}>
                  {j.metrics.slice(0, 2).map((m) => (
                    <Text key={m.label} style={styles.peekText}>
                      {peekLabel(m.label)}: {m.min.toFixed(0)}–{m.max.toFixed(0)} {m.unit}
                    </Text>
                  ))}
                </View>
              )}
              {open && (
                <View style={{ padding: spacing.md }}>
                  <StatTable metrics={j.metrics} />
                </View>
              )}
            </Card>
          );
        })}

        {report.quality.kineticsComputed && (
          <Dim style={{ marginTop: spacing.sm }}>
            Kinetics (moments, forces, power) are estimates from markerless 2D inverse dynamics using de
            Leva body-segment parameters; they are most valid for the free (swing) limb and should not be
            treated as force-plate measurements.
          </Dim>
        )}

        <Button label="Analyse another clip" variant="accent" onPress={() => { appStore.reset(); router.replace('/'); }} />
      </ScrollView>
    </Screen>
  );
}

function Quality({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.qItem}>
      <Text style={styles.qValue}>{value}</Text>
      <Text style={styles.qLabel}>{label}</Text>
    </View>
  );
}

const peekLabel = (label: string): string => {
  const idx = label.indexOf(') ');
  const s = idx >= 0 ? label.slice(idx + 2) : label;
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, overflow: 'hidden', marginBottom: spacing.md },
  segmentItem: { flex: 1, paddingVertical: spacing.md, alignItems: 'center' },
  segmentItemActive: { backgroundColor: colors.accent },
  segmentText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  qGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
  qItem: { width: '50%', paddingVertical: spacing.xs },
  qValue: { color: colors.text, fontSize: 18, fontWeight: '700' },
  qLabel: { color: colors.textDim, fontSize: 12 },
  warnBox: { marginTop: spacing.md, backgroundColor: 'rgba(251,191,36,0.08)', borderRadius: radius.sm, padding: spacing.sm },
  warnText: { color: colors.warn, fontSize: 12, lineHeight: 18 },
  jointHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg },
  jointTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  chevron: { color: colors.textDim, fontSize: 16 },
  peek: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: 2 },
  peekText: { color: colors.textDim, fontSize: 12 },
});
