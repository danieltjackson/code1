import React, { useState } from 'react';
import { ScrollView, View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { Screen, Title, Dim, Subtitle, Button, Card } from '../src/components/ui.tsx';
import { appStore } from '../src/services/store.ts';
import type { Gender } from '../src/core/types.ts';
import { colors, radius, spacing } from '../src/theme/theme.ts';

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'numeric' | 'default';
  suffix?: string;
}

function Field({ label, value, onChangeText, placeholder, keyboardType = 'numeric', suffix }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textDim}
          keyboardType={keyboardType}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

const GENDERS: { id: Gender; label: string }[] = [
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'unspecified', label: 'Prefer not to say' },
];

export default function SubjectScreen() {
  const [mass, setMass] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('unspecified');
  const [activity, setActivity] = useState('');
  const [error, setError] = useState<string | null>(null);

  function proceed() {
    const massKg = parseFloat(mass);
    const heightM = parseFloat(heightCm) / 100;
    if (!massKg || massKg <= 0 || massKg > 400) {
      setError('Enter a valid body mass in kilograms.');
      return;
    }
    if (!heightM || heightM <= 0.3 || heightM > 2.6) {
      setError('Enter a valid height in centimetres.');
      return;
    }
    appStore.setState({
      subject: {
        massKg,
        heightM,
        ageYears: age ? parseInt(age, 10) : undefined,
        gender,
        notes: activity || undefined,
      },
    });
    router.push('/analyze');
  }

  return (
    <Screen style={{ padding: 0 }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl }}>
          <Title>Subject details</Title>
          <Dim style={{ marginBottom: spacing.md }}>
            Height scales the pose into metres; mass and gender drive the inertial model used to estimate
            joint forces, moments and power.
          </Dim>

          <Card>
            <Field label="Body mass" value={mass} onChangeText={setMass} placeholder="e.g. 72" suffix="kg" />
            <Field label="Height" value={heightCm} onChangeText={setHeightCm} placeholder="e.g. 178" suffix="cm" />
            <Field label="Age (optional)" value={age} onChangeText={setAge} placeholder="e.g. 29" suffix="yrs" />

            <View style={styles.field}>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.segment}>
                {GENDERS.map((g) => (
                  <Pressable
                    key={g.id}
                    onPress={() => setGender(g.id)}
                    style={[styles.segmentItem, gender === g.id && styles.segmentItemActive]}
                  >
                    <Text style={[styles.segmentText, gender === g.id && { color: colors.bg }]}>{g.label}</Text>
                  </Pressable>
                ))}
              </View>
              <Dim style={{ marginTop: spacing.xs }}>
                Selects sex-specific body-segment inertial parameters (de Leva, 1996).
              </Dim>
            </View>

            <Field
              label="Activity / notes (optional)"
              value={activity}
              onChangeText={setActivity}
              placeholder="e.g. bodyweight squat"
              keyboardType="default"
            />
          </Card>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Subtitle style={{ marginTop: spacing.sm }}>Ready to analyse</Subtitle>
          <Dim style={{ marginBottom: spacing.sm }}>
            Pose estimation runs on-device; no video leaves your phone.
          </Dim>
          <Button label="Analyse movement" variant="accent" onPress={proceed} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: spacing.md },
  label: { color: colors.textDim, fontSize: 13, marginBottom: spacing.xs },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.surfaceAlt, borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingHorizontal: spacing.md,
  },
  input: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: spacing.md },
  suffix: { color: colors.textDim, fontSize: 14 },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, overflow: 'hidden' },
  segmentItem: { flex: 1, paddingVertical: spacing.md, alignItems: 'center' },
  segmentItemActive: { backgroundColor: colors.accent },
  segmentText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 14, marginVertical: spacing.sm },
});
