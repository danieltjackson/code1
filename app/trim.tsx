import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, PanResponder, LayoutChangeEvent } from 'react-native';
import { ResizeMode, Video, AVPlaybackStatus } from 'expo-av';
import { router } from 'expo-router';
import { Screen, Title, Dim, Button, Card } from '../src/components/ui.tsx';
import { appStore, useAppState } from '../src/services/store.ts';
import { colors, radius, spacing } from '../src/theme/theme.ts';

const HANDLE = 22;

const fmt = (ms: number): string => {
  const s = ms / 1000;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${String(Math.floor((ms % 1000) / 100))}`;
};

export default function TrimScreen() {
  const { media } = useAppState();
  const videoRef = useRef<Video>(null);
  const [duration, setDuration] = useState<number>(media?.durationMs ?? 0);
  const [startMs, setStartMs] = useState(0);
  const [endMs, setEndMs] = useState<number>(media?.durationMs ?? 0);
  const [trackW, setTrackW] = useState(0);

  const usable = duration > 0 && trackW > 0;
  const toX = (ms: number) => (usable ? (ms / duration) * trackW : 0);
  const toMs = (x: number) => (usable ? Math.max(0, Math.min(duration, (x / trackW) * duration)) : 0);

  const startResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: (_e, g) => {
          const ms = Math.min(toMs(g.moveX - HANDLE), endMs - 100);
          setStartMs(Math.max(0, ms));
        },
        onPanResponderRelease: () => videoRef.current?.setPositionAsync(startMs),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trackW, duration, endMs, startMs],
  );

  const endResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: (_e, g) => {
          const ms = Math.max(toMs(g.moveX - HANDLE), startMs + 100);
          setEndMs(Math.min(duration, ms));
        },
        onPanResponderRelease: () => videoRef.current?.setPositionAsync(Math.max(startMs, endMs - 500)),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trackW, duration, endMs, startMs],
  );

  function onStatus(status: AVPlaybackStatus) {
    if (!status.isLoaded) return;
    if (status.durationMillis && status.durationMillis !== duration) {
      setDuration(status.durationMillis);
      if (endMs === 0) setEndMs(status.durationMillis);
    }
    // Loop playback within the selected window.
    if (status.positionMillis >= endMs && status.isPlaying) {
      videoRef.current?.setPositionAsync(startMs);
    }
  }

  function onTrackLayout(e: LayoutChangeEvent) {
    setTrackW(e.nativeEvent.layout.width);
  }

  function proceed() {
    appStore.setState({ trim: { startMs, endMs: endMs || duration } });
    router.push('/subject');
  }

  if (!media || media.type !== 'video') {
    return (
      <Screen>
        <Title>No video</Title>
        <Dim>Go back and capture or import a video.</Dim>
        <Button label="Back" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Trim clip</Title>
      <Dim style={{ marginBottom: spacing.md }}>
        Drag the handles to isolate the movement you want analysed. A shorter, well-framed window gives
        cleaner results.
      </Dim>

      <Video
        ref={videoRef}
        source={{ uri: media.uri }}
        style={styles.video}
        resizeMode={ResizeMode.CONTAIN}
        useNativeControls
        isLooping={false}
        onPlaybackStatusUpdate={onStatus}
      />

      <Card>
        <View style={styles.labels}>
          <Text style={styles.timeLabel}>Start {fmt(startMs)}</Text>
          <Text style={styles.timeLabel}>{fmt(Math.max(0, (endMs || duration) - startMs))} selected</Text>
          <Text style={styles.timeLabel}>End {fmt(endMs || duration)}</Text>
        </View>

        <View style={styles.track} onLayout={onTrackLayout}>
          <View style={styles.trackBase} />
          <View style={[styles.trackSel, { left: toX(startMs), width: Math.max(0, toX(endMs || duration) - toX(startMs)) }]} />
          <View {...startResponder.panHandlers} style={[styles.handle, { left: toX(startMs) }]} />
          <View {...endResponder.panHandlers} style={[styles.handle, { left: toX(endMs || duration) - HANDLE }]} />
        </View>
      </Card>

      <Button label="Continue" variant="accent" onPress={proceed} disabled={!usable} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  video: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: radius.md, marginBottom: spacing.md },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md },
  timeLabel: { color: colors.textDim, fontSize: 12 },
  track: { height: HANDLE + 12, justifyContent: 'center' },
  trackBase: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt },
  trackSel: { position: 'absolute', height: 6, borderRadius: 3, backgroundColor: colors.accent },
  handle: {
    position: 'absolute', width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2,
    backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.bg, top: 6,
  },
});
