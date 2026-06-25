import React, { useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appStore } from '../src/services/store.ts';
import { colors, radius, spacing } from '../src/theme/theme.ts';
import { Button } from '../src/components/ui.tsx';

type Mode = 'picture' | 'video';

export default function CameraScreen() {
  const cameraRef = useRef<CameraView>(null);
  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [mode, setMode] = useState<Mode>('video');
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!camPerm || !micPerm) return <View style={styles.fill} />;

  if (!camPerm.granted) {
    return (
      <SafeAreaView style={[styles.fill, styles.center]}>
        <Text style={styles.permText}>Camera access is required to record movement.</Text>
        <Button
          label="Grant camera & mic access"
          onPress={async () => {
            await requestCam();
            await requestMic();
          }}
        />
        <Button label="Back" variant="ghost" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  function finish(uri: string, type: Mode, durationMs?: number) {
    appStore.reset();
    appStore.setState({ media: { uri, type: type === 'picture' ? 'image' : 'video', durationMs } });
    router.replace(type === 'video' ? '/trim' : '/subject');
  }

  async function takePhoto() {
    if (!cameraRef.current) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 1 });
      if (photo?.uri) finish(photo.uri, 'picture');
    } finally {
      setBusy(false);
    }
  }

  async function toggleRecord() {
    if (!cameraRef.current) return;
    if (recording) {
      cameraRef.current.stopRecording();
      return;
    }
    setRecording(true);
    const started = Date.now();
    try {
      const video = await cameraRef.current.recordAsync({ maxDuration: 60 });
      if (video?.uri) finish(video.uri, 'video', Date.now() - started);
    } finally {
      setRecording(false);
    }
  }

  return (
    <View style={styles.fill}>
      <CameraView ref={cameraRef} style={styles.fill} facing={facing} mode={mode} />
      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.pill}>
            <Text style={styles.pillText}>Close</Text>
          </Pressable>
          <View style={styles.modeToggle}>
            {(['video', 'picture'] as Mode[]).map((m) => (
              <Pressable
                key={m}
                onPress={() => !recording && setMode(m)}
                style={[styles.modeButton, mode === m && styles.modeButtonActive]}
              >
                <Text style={[styles.pillText, mode === m && { color: colors.bg }]}>
                  {m === 'video' ? 'Video' : 'Photo'}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} style={styles.pill}>
            <Text style={styles.pillText}>Flip</Text>
          </Pressable>
        </View>

        <View style={styles.bottomBar}>
          {busy ? (
            <ActivityIndicator color="#fff" size="large" />
          ) : (
            <Pressable
              onPress={mode === 'picture' ? takePhoto : toggleRecord}
              style={[styles.shutter, recording && styles.shutterRecording]}
            >
              <View style={[styles.shutterInner, recording && styles.shutterInnerRecording]} />
            </Pressable>
          )}
          <Text style={styles.hint}>
            {mode === 'picture' ? 'Tap to take a photo' : recording ? 'Recording… tap to stop' : 'Tap to record'}
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  permText: { color: colors.text, fontSize: 16, textAlign: 'center', marginBottom: spacing.md },
  overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.lg },
  pill: { backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: radius.lg, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  pillText: { color: '#fff', fontWeight: '600' },
  modeToggle: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: radius.lg, overflow: 'hidden' },
  modeButton: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  modeButtonActive: { backgroundColor: colors.accent },
  bottomBar: { alignItems: 'center', paddingBottom: spacing.xl, gap: spacing.sm },
  shutter: {
    width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  shutterRecording: { borderColor: colors.danger },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
  shutterInnerRecording: { width: 32, height: 32, borderRadius: 6, backgroundColor: colors.danger },
  hint: { color: '#fff', fontSize: 13 },
});
