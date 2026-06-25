import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Screen, Title, Dim, Button } from '../src/components/ui.tsx';
import { appStore } from '../src/services/store.ts';
import { createPoseEstimator } from '../src/services/poseEstimation.ts';
import { analyze } from '../src/core/pipeline/analyzer.ts';
import { colors, spacing } from '../src/theme/theme.ts';

const STAGES = ['Loading clip', 'Estimating pose', 'Computing kinematics', 'Estimating kinetics', 'Building report'];

export default function AnalyzeScreen() {
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { media, trim, subject } = appStore.getState();
      if (!media || !subject) {
        setError('Missing media or subject details.');
        return;
      }
      try {
        setStage(1);
        const estimator = createPoseEstimator();
        const frames = await estimator.estimateClip(media, trim, {
          targetFps: 30,
          onProgress: (f) => !cancelled && setProgress(f),
        });
        if (cancelled) return;

        setStage(2);
        await new Promise((r) => setTimeout(r, 30));
        const report = analyze(frames, subject);
        if (cancelled) return;

        setStage(4);
        appStore.setState({ report });
        await new Promise((r) => setTimeout(r, 150));
        if (!cancelled) router.replace('/results');
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Analysis failed.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <Screen style={styles.center}>
        <Title>Analysis failed</Title>
        <Dim style={{ textAlign: 'center', marginBottom: spacing.md }}>{error}</Dim>
        <Button label="Back" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen style={styles.center}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Title style={{ marginTop: spacing.lg }}>Analysing movement</Title>
      <Dim style={{ marginBottom: spacing.lg }}>{STAGES[stage]}…</Dim>

      <View style={styles.barOuter}>
        <View style={[styles.barInner, { width: `${Math.round(progress * 100)}%` }]} />
      </View>
      <Text style={styles.pct}>{Math.round(progress * 100)}%</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  barOuter: { width: '80%', height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  barInner: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
  pct: { color: colors.textDim, marginTop: spacing.sm },
});
