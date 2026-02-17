import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { useApp } from '@/lib/context';
import { calculateTargets, UserProfile } from '@/lib/storage';

type Step = 'sex' | 'age' | 'body' | 'activity' | 'goal';
const STEPS: Step[] = ['sex', 'age', 'body', 'activity', 'goal'];

function OptionButton({ label, selected, onPress, icon }: { label: string; selected: boolean; onPress: () => void; icon?: string }) {
  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        styles.optionBtn,
        selected && styles.optionSelected,
        pressed && { opacity: 0.8 },
      ]}
    >
      {icon ? <Ionicons name={icon as any} size={24} color={selected ? Colors.dark.accent : Colors.dark.textSecondary} /> : null}
      <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function NumberInput({ value, onValueChange, min, max, step, unit }: { value: number; onValueChange: (v: number) => void; min: number; max: number; step: number; unit: string }) {
  const decrease = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onValueChange(Math.max(min, value - step));
  };
  const increase = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onValueChange(Math.min(max, value + step));
  };

  return (
    <View style={styles.numberRow}>
      <Pressable onPress={decrease} style={styles.numBtn}>
        <Ionicons name="remove-circle" size={36} color={Colors.dark.accent} />
      </Pressable>
      <View style={styles.numDisplay}>
        <Text style={styles.numValue}>{value}</Text>
        <Text style={styles.numUnit}>{unit}</Text>
      </View>
      <Pressable onPress={increase} style={styles.numBtn}>
        <Ionicons name="add-circle" size={36} color={Colors.dark.accent} />
      </Pressable>
    </View>
  );
}

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { setProfile } = useApp();
  const [stepIdx, setStepIdx] = useState(0);
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState(25);
  const [height, setHeight] = useState(175);
  const [weight, setWeight] = useState(75);
  const [activity, setActivity] = useState<'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'>('moderate');
  const [goal, setGoal] = useState<'cutting' | 'maintenance' | 'bulking'>('maintenance');

  const currentStep = STEPS[stepIdx];

  const next = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (stepIdx < STEPS.length - 1) {
      setStepIdx(stepIdx + 1);
    } else {
      finishOnboarding();
    }
  };

  const back = () => {
    if (stepIdx > 0) setStepIdx(stepIdx - 1);
  };

  const finishOnboarding = async () => {
    const partial = { sex, age, height, weight, activityLevel: activity, goal };
    const targets = calculateTargets(partial);
    const profile: UserProfile = {
      ...partial,
      targetCalories: targets.targetCalories || 2000,
      targetProtein: targets.targetProtein || 150,
      targetCarbs: targets.targetCarbs || 200,
      targetFat: targets.targetFat || 60,
      targetWater: targets.targetWater || 2.5,
      targetSteps: targets.targetSteps || 8000,
      onboardingComplete: true,
    };
    await setProfile(profile);
    router.replace('/(tabs)');
  };

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <LinearGradient
        colors={['rgba(0, 229, 160, 0.08)', 'transparent']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.4 }}
      />

      <View style={styles.header}>
        {stepIdx > 0 ? (
          <Pressable onPress={back} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={Colors.dark.text} />
          </Pressable>
        ) : <View style={{ width: 40 }} />}
        <View style={styles.progressDots}>
          {STEPS.map((_, i) => (
            <View key={i} style={[styles.dot, i <= stepIdx && styles.dotActive]} />
          ))}
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {currentStep === 'sex' && (
          <>
            <Text style={styles.title}>What's your biological sex?</Text>
            <Text style={styles.subtitle}>Used to calculate your basal metabolic rate</Text>
            <View style={styles.options}>
              <OptionButton label="Male" selected={sex === 'male'} onPress={() => setSex('male')} icon="male" />
              <OptionButton label="Female" selected={sex === 'female'} onPress={() => setSex('female')} icon="female" />
            </View>
          </>
        )}

        {currentStep === 'age' && (
          <>
            <Text style={styles.title}>How old are you?</Text>
            <Text style={styles.subtitle}>Age affects your daily calorie needs</Text>
            <NumberInput value={age} onValueChange={setAge} min={14} max={80} step={1} unit="years" />
          </>
        )}

        {currentStep === 'body' && (
          <>
            <Text style={styles.title}>Your measurements</Text>
            <Text style={styles.subtitle}>Height and weight for accurate targets</Text>
            <View style={styles.bodyInputs}>
              <GlassCard style={styles.bodyCard}>
                <Text style={styles.bodyLabel}>Height</Text>
                <NumberInput value={height} onValueChange={setHeight} min={140} max={220} step={1} unit="cm" />
              </GlassCard>
              <GlassCard style={styles.bodyCard}>
                <Text style={styles.bodyLabel}>Weight</Text>
                <NumberInput value={weight} onValueChange={setWeight} min={40} max={200} step={1} unit="kg" />
              </GlassCard>
            </View>
          </>
        )}

        {currentStep === 'activity' && (
          <>
            <Text style={styles.title}>Activity level</Text>
            <Text style={styles.subtitle}>How active are you during the week?</Text>
            <View style={styles.options}>
              <OptionButton label="Sedentary" selected={activity === 'sedentary'} onPress={() => setActivity('sedentary')} />
              <OptionButton label="Light (1-2x/week)" selected={activity === 'light'} onPress={() => setActivity('light')} />
              <OptionButton label="Moderate (3-5x/week)" selected={activity === 'moderate'} onPress={() => setActivity('moderate')} />
              <OptionButton label="Active (6-7x/week)" selected={activity === 'active'} onPress={() => setActivity('active')} />
              <OptionButton label="Very Active (2x/day)" selected={activity === 'very_active'} onPress={() => setActivity('very_active')} />
            </View>
          </>
        )}

        {currentStep === 'goal' && (
          <>
            <Text style={styles.title}>What's your goal?</Text>
            <Text style={styles.subtitle}>We'll adjust calories and macros accordingly</Text>
            <View style={styles.options}>
              <OptionButton label="Cutting (-15% cals)" selected={goal === 'cutting'} onPress={() => setGoal('cutting')} icon="trending-down" />
              <OptionButton label="Maintenance" selected={goal === 'maintenance'} onPress={() => setGoal('maintenance')} icon="remove" />
              <OptionButton label="Bulking (+10% cals)" selected={goal === 'bulking'} onPress={() => setGoal('bulking')} icon="trending-up" />
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + (Platform.OS === 'web' ? 34 : 0) }]}>
        <Pressable
          onPress={next}
          style={({ pressed }) => [styles.nextBtn, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}
        >
          <LinearGradient
            colors={[Colors.dark.accent, '#00C48C']}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          <Text style={styles.nextText}>
            {stepIdx === STEPS.length - 1 ? 'Start Tracking' : 'Continue'}
          </Text>
          <Ionicons name="arrow-forward" size={20} color="#000" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressDots: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  dotActive: {
    backgroundColor: Colors.dark.accent,
    width: 24,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 32,
    flexGrow: 1,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textSecondary,
    marginBottom: 32,
  },
  options: {
    gap: 12,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    borderRadius: 16,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  optionSelected: {
    borderColor: Colors.dark.accent,
    backgroundColor: Colors.dark.accentDim,
  },
  optionText: {
    fontSize: 16,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  optionTextSelected: {
    color: Colors.dark.accent,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 16,
  },
  numBtn: {
    padding: 4,
  },
  numDisplay: {
    alignItems: 'center',
    minWidth: 100,
  },
  numValue: {
    fontSize: 48,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  numUnit: {
    fontSize: 14,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textSecondary,
    marginTop: -4,
  },
  bodyInputs: {
    gap: 16,
  },
  bodyCard: {
    gap: 4,
  },
  bodyLabel: {
    fontSize: 14,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 56,
    borderRadius: 16,
    overflow: 'hidden',
  },
  nextText: {
    fontSize: 17,
    fontFamily: 'Rubik_600SemiBold',
    color: '#000',
  },
});
