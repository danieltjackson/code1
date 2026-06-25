import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing } from '../theme/theme.ts';
import type { MetricSummary } from '../core/report.ts';

const fmt = (n: number): string => (Number.isFinite(n) ? n.toFixed(Math.abs(n) >= 100 ? 0 : 1) : '—');

/** A compact min / mean / max / range / peak-rate table for a list of metrics. */
export function StatTable({ metrics }: { metrics: MetricSummary[] }) {
  return (
    <View style={styles.table}>
      <View style={[styles.row, styles.headerRow]}>
        <Text style={[styles.cell, styles.metricCell, styles.headerText]}>Metric</Text>
        <Text style={[styles.cell, styles.headerText]}>Min</Text>
        <Text style={[styles.cell, styles.headerText]}>Mean</Text>
        <Text style={[styles.cell, styles.headerText]}>Max</Text>
        <Text style={[styles.cell, styles.headerText]}>Range</Text>
        <Text style={[styles.cell, styles.headerText]}>Peak rate</Text>
      </View>
      {metrics.map((m, i) => (
        <View key={m.label} style={[styles.row, i % 2 === 1 && styles.altRow]}>
          <View style={[styles.cell, styles.metricCell]}>
            <Text style={styles.metricName}>{shortLabel(m.label)}</Text>
            <Text style={styles.unit}>{m.unit}</Text>
          </View>
          <Text style={styles.cell}>{fmt(m.min)}</Text>
          <Text style={styles.cell}>{fmt(m.mean)}</Text>
          <Text style={styles.cell}>{fmt(m.max)}</Text>
          <Text style={styles.cell}>{fmt(m.range)}</Text>
          <Text style={styles.cell}>
            {fmt(m.peakRate)}
            <Text style={styles.unitInline}> {m.peakRateUnit}</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Drop the joint-name prefix (e.g. "Knee (L) angle" -> "angle"); the card
 *  heading already shows the joint. Global metrics without a "(...)" are kept. */
function shortLabel(label: string): string {
  const idx = label.indexOf(') ');
  return idx >= 0 ? label.slice(idx + 2) : label;
}

const styles = StyleSheet.create({
  table: { borderRadius: radius.sm, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  headerRow: { backgroundColor: colors.surfaceAlt },
  altRow: { backgroundColor: colors.surfaceAlt },
  cell: { flex: 1, color: colors.text, fontSize: 12, textAlign: 'right', paddingHorizontal: 2 },
  metricCell: { flex: 2.2, textAlign: 'left' },
  metricName: { color: colors.text, fontSize: 12, fontWeight: '600' },
  unit: { color: colors.textDim, fontSize: 10 },
  unitInline: { color: colors.textDim, fontSize: 9 },
  headerText: { color: colors.textDim, fontSize: 11, fontWeight: '700' },
});
