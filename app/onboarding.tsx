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

const ACTIVITY_OPTIONS = [
  { value: 'sedentary' as const, label: 'Sedentário', sub: 'Pouco ou nenhum exercício', icon: 'bed-outline' },
  { value: 'light' as const, label: 'Levemente Ativo', sub: '1–2 treinos por semana', icon: 'walk-outline' },
  { value: 'moderate' as const, label: 'Moderadamente Ativo', sub: '3–5 treinos por semana', icon: 'bicycle-outline' },
  { value: 'active' as const, label: 'Muito Ativo', sub: '6–7 treinos por semana', icon: 'barbell-outline' },
  { value: 'very_active' as const, label: 'Extremamente Ativo', sub: 'Treino intenso 2× por dia', icon: 'flash-outline' },
];

const GOAL_OPTIONS = [
  { value: 'cutting' as const, label: 'Cutting', sub: 'Perder gordura', icon: 'flame-outline' },
  { value: 'maintenance' as const, label: 'Manutenção', sub: 'Manter a forma atual', icon: 'scale-outline' },
  { value: 'bulking' as const, label: 'Bulking', sub: 'Ganhar massa muscular', icon: 'fitness-outline' },
];

function OptionCard({
  label, sub, selected, onPress, icon,
}: {
  label: string; sub?: string; selected: boolean; onPress: () => void; icon?: string;
}) {
  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        styles.optionCard,
        selected && styles.optionCardSelected,
        pressed && { opacity: 0.85 },
      ]}
    >
      {icon ? (
        <View style={[styles.optionIconWrap, selected && styles.optionIconWrapSelected]}>
          <Ionicons name={icon as any} size={22} color={selected ? Colors.dark.accent : Colors.dark.textSecondary} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>{label}</Text>
        {sub ? <Text style={styles.optionSub}>{sub}</Text> : null}
      </View>
      <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
        {selected && <View style={styles.radioInner} />}
      </View>
    </Pressable>
  );
}

function SexCard({ label, selected, onPress, icon }: { label: string; selected: boolean; onPress: () => void; icon: string }) {
  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        styles.sexCard,
        selected && styles.sexCardSelected,
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={[styles.sexIconWrap, selected && styles.sexIconWrapSelected]}>
        <Ionicons name={icon as any} size={32} color={selected ? Colors.dark.accent : Colors.dark.textTertiary} />
      </View>
      <Text style={[styles.sexLabel, selected && styles.sexLabelSelected]}>{label}</Text>
    </Pressable>
  );
}

function NumberInput({ value, onValueChange, min, max, step, unit }: {
  value: number; onValueChange: (v: number) => void;
  min: number; max: number; step: number; unit: string;
}) {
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
        <LinearGradient
          colors={['rgba(255,107,44,0.15)', 'rgba(255,107,44,0.05)']}
          style={[StyleSheet.absoluteFill, { borderRadius: 18 }]}
        />
        <Ionicons name="remove" size={22} color={Colors.dark.accent} />
      </Pressable>
      <View style={styles.numDisplay}>
        <Text style={styles.numValue}>{value}</Text>
        <Text style={styles.numUnit}>{unit}</Text>
      </View>
      <Pressable onPress={increase} style={styles.numBtn}>
        <LinearGradient
          colors={['rgba(255,107,44,0.15)', 'rgba(255,107,44,0.05)']}
          style={[StyleSheet.absoluteFill, { borderRadius: 18 }]}
        />
        <Ionicons name="add" size={22} color={Colors.dark.accent} />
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
  const progress = (stepIdx + 1) / STEPS.length;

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
      {/* Orange glow at top */}
      <LinearGradient
        colors={['rgba(255, 107, 44, 0.12)', 'transparent']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.45 }}
      />

      {/* Header */}
      <View style={styles.header}>
        {stepIdx > 0 ? (
          <Pressable onPress={back} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={22} color={Colors.dark.text} />
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
        <Text style={styles.stepLabel}>
          {stepIdx + 1} / {STEPS.length}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Progress bar */}
      <View style={styles.progressBarTrack}>
        <View style={[styles.progressBarFill, { width: `${progress * 100}%` }]} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {currentStep === 'sex' && (
          <>
            <Text style={styles.title}>Sexo Biológico</Text>
            <Text style={styles.subtitle}>Usado para calcular sua taxa metabólica basal</Text>
            <View style={styles.sexRow}>
              <SexCard
                label="Masculino"
                selected={sex === 'male'}
                onPress={() => setSex('male')}
                icon="male"
              />
              <SexCard
                label="Feminino"
                selected={sex === 'female'}
                onPress={() => setSex('female')}
                icon="female"
              />
            </View>
          </>
        )}

        {currentStep === 'age' && (
          <>
            <Text style={styles.title}>Qual a sua idade?</Text>
            <Text style={styles.subtitle}>A idade influencia suas necessidades calóricas diárias</Text>
            <NumberInput value={age} onValueChange={setAge} min={14} max={80} step={1} unit="anos" />
          </>
        )}

        {currentStep === 'body' && (
          <>
            <Text style={styles.title}>Suas Medidas</Text>
            <Text style={styles.subtitle}>Altura e peso para metas mais precisas</Text>
            <View style={styles.bodyInputs}>
              <GlassCard style={styles.bodyCard}>
                <Text style={styles.bodyLabel}>Altura</Text>
                <NumberInput value={height} onValueChange={setHeight} min={140} max={220} step={1} unit="cm" />
              </GlassCard>
              <GlassCard style={styles.bodyCard}>
                <Text style={styles.bodyLabel}>Peso</Text>
                <NumberInput value={weight} onValueChange={setWeight} min={40} max={200} step={1} unit="kg" />
              </GlassCard>
            </View>
          </>
        )}

        {currentStep === 'activity' && (
          <>
            <Text style={styles.title}>
              Nível de{'\n'}<Text style={styles.titleAccent}>Atividade</Text>
            </Text>
            <Text style={styles.subtitle}>Selecione o que melhor descreve sua rotina semanal</Text>
            <View style={styles.options}>
              {ACTIVITY_OPTIONS.map(opt => (
                <OptionCard
                  key={opt.value}
                  label={opt.label}
                  sub={opt.sub}
                  icon={opt.icon}
                  selected={activity === opt.value}
                  onPress={() => setActivity(opt.value)}
                />
              ))}
            </View>
          </>
        )}

        {currentStep === 'goal' && (
          <>
            <Text style={styles.title}>Seu Objetivo</Text>
            <Text style={styles.subtitle}>Isso nos ajuda a personalizar suas metas</Text>
            <View style={styles.options}>
              {GOAL_OPTIONS.map(opt => (
                <OptionCard
                  key={opt.value}
                  label={opt.label}
                  sub={opt.sub}
                  icon={opt.icon}
                  selected={goal === opt.value}
                  onPress={() => setGoal(opt.value)}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + (Platform.OS === 'web' ? 34 : 0) }]}>
        <Pressable
          onPress={next}
          style={({ pressed }) => [
            styles.nextBtn,
            pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
          ]}
        >
          <LinearGradient
            colors={['#FF6B2C', '#E55A20']}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          <Text style={styles.nextText}>
            {stepIdx === STEPS.length - 1 ? 'Começar' : 'Continuar'}
          </Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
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
    borderRadius: 12,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  stepLabel: {
    fontSize: 13,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textTertiary,
  },
  progressBarTrack: {
    height: 3,
    marginHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.dark.accent,
    borderRadius: 4,
    shadowColor: Colors.dark.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 32,
    flexGrow: 1,
  },
  title: {
    fontSize: 30,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
    marginBottom: 8,
    lineHeight: 36,
  },
  titleAccent: {
    color: Colors.dark.accent,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textSecondary,
    marginBottom: 28,
  },
  options: {
    gap: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  optionCardSelected: {
    backgroundColor: Colors.dark.accentDim,
    borderColor: Colors.dark.accent,
  },
  optionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconWrapSelected: {
    backgroundColor: 'rgba(255, 107, 44, 0.20)',
  },
  optionLabel: {
    fontSize: 15,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textSecondary,
  },
  optionLabelSelected: {
    color: Colors.dark.accent,
  },
  optionSub: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    marginTop: 2,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.dark.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: Colors.dark.accent,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.dark.accent,
  },
  sexRow: {
    flexDirection: 'row',
    gap: 16,
  },
  sexCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 32,
    borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  sexCardSelected: {
    backgroundColor: Colors.dark.accentDim,
    borderColor: Colors.dark.accent,
  },
  sexIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sexIconWrapSelected: {
    backgroundColor: 'rgba(255, 107, 44, 0.20)',
  },
  sexLabel: {
    fontSize: 15,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textSecondary,
  },
  sexLabelSelected: {
    color: Colors.dark.accent,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 24,
  },
  numBtn: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.dark.accentGlow,
  },
  numDisplay: {
    alignItems: 'center',
    minWidth: 110,
  },
  numValue: {
    fontSize: 54,
    fontFamily: 'Rubik_700Bold',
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
    paddingVertical: 8,
  },
  bodyLabel: {
    fontSize: 13,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textTertiary,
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
    borderRadius: 18,
    overflow: 'hidden',
  },
  nextText: {
    fontSize: 17,
    fontFamily: 'Rubik_600SemiBold',
    color: '#fff',
  },
});
