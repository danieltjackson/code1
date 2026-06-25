import React from 'react';
import { ScrollView, Alert } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Screen, Card, Title, Subtitle, Dim, Body, Button } from '../src/components/ui.tsx';
import { appStore } from '../src/services/store.ts';
import { spacing } from '../src/theme/theme.ts';

export default function Home() {
  async function importMedia() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow library access to import a video or image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 1,
      videoMaxDuration: 60,
    });
    if (result.canceled || result.assets.length === 0) return;

    const asset = result.assets[0];
    const isVideo = asset.type === 'video';
    appStore.reset();
    appStore.setState({
      media: {
        uri: asset.uri,
        type: isVideo ? 'video' : 'image',
        durationMs: asset.duration ?? undefined,
        width: asset.width,
        height: asset.height,
      },
    });
    router.push(isVideo ? '/trim' : '/subject');
  }

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <Title>BioMotion</Title>
        <Dim style={{ marginBottom: spacing.lg }}>
          Markerless biomechanical analysis of movement from a video or photo. Capture or import a clip,
          trim to the movement of interest, enter the subject's details, and get joint-level kinematics
          and estimated kinetics.
        </Dim>

        <Card>
          <Subtitle>Record</Subtitle>
          <Body style={{ marginBottom: spacing.sm }}>Use the in-app camera to film or photograph the movement.</Body>
          <Button label="Open camera" variant="accent" onPress={() => router.push('/camera')} />
        </Card>

        <Card>
          <Subtitle>Import</Subtitle>
          <Body style={{ marginBottom: spacing.sm }}>Choose an existing video or image from your library.</Body>
          <Button label="Import from library" onPress={importMedia} />
        </Card>

        <Card>
          <Subtitle>How it works</Subtitle>
          <Dim>
            1. Capture or import{'\n'}
            2. Trim a video to the movement window{'\n'}
            3. Enter mass, height, age and gender{'\n'}
            4. Pose estimation extracts 33 body landmarks per frame{'\n'}
            5. The engine computes angles, velocities, accelerations and estimated joint moments, forces
            and power — per joint and whole-body
          </Dim>
        </Card>
      </ScrollView>
    </Screen>
  );
}
