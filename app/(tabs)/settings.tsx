import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { useApp } from '@/lib/context';
import { calculateTargets, UserProfile } from '@/lib/storage';

type Goal = 'cutting' | 'maintenance' | 'bulking';

const GOAL_INFO: Record<Goal, { label: string; desc: string; icon: string }> = {
  cutting: { label: 'Cutting', desc: '-15% calories, 1.8g/kg protein', icon: 'trending-down' },
  maintenance: { label: 'Maintenance', desc: 'Maintain weight, 1.6g/kg protein', icon: 'remove' },
  bulking: { label: 'Bulking', desc: '+10% calories, 1.6g/kg protein', icon: 'trending-up' },
};

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useApp();

  const [cals, setCals] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [water, setWater] = useState('');
  const [steps, setSteps] = useState('');

  useEffect(() => {
    if (profile) {
      setCals(profile.targetCalories.toString());
      setProtein(profile.targetProtein.toString());
      setCarbs(profile.targetCarbs.toString());
      setFat(profile.targetFat.toString());
      setWater(profile.targetWater.toString());
      setSteps(profile.targetSteps.toString());
    }
  }, [profile]);

  if (!profile) return null;

  const switchGoal = async (goal: Goal) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const targets = calculateTargets({ ...profile, goal });
    const updated: UserProfile = {
      ...profile,
      goal,
      targetCalories: targets.targetCalories || profile.targetCalories,
      targetProtein: targets.targetProtein || profile.targetProtein,
      targetCarbs: targets.targetCarbs || profile.targetCarbs,
      targetFat: targets.targetFat || profile.targetFat,
    };
    await setProfile(updated);
    setCals(updated.targetCalories.toString());
    setProtein(updated.targetProtein.toString());
    setCarbs(updated.targetCarbs.toString());
    setFat(updated.targetFat.toString());
  };

  const saveCustomTargets = async () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const updated: UserProfile = {
      ...profile,
      targetCalories: parseInt(cals) || profile.targetCalories,
      targetProtein: parseInt(protein) || profile.targetProtein,
      targetCarbs: parseInt(carbs) || profile.targetCarbs,
      targetFat: parseInt(fat) || profile.targetFat,
      targetWater: parseFloat(water) || profile.targetWater,
      targetSteps: parseInt(steps) || profile.targetSteps,
    };
    await setProfile(updated);
  };

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8 + webTopInset, paddingBottom: 100 + (Platform.OS === 'web' ? 34 : 0) }]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Text style={styles.title}>Settings</Text>

        <GlassCard style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={styles.profileIcon}>
              <Ionicons name="person" size={24} color={Colors.dark.accent} />
            </View>
            <View>
              <Text style={styles.profileText}>
                {profile.sex === 'male' ? 'Male' : 'Female'}, {profile.age} yrs
              </Text>
              <Text style={styles.profileSub}>
                {profile.height}cm, {profile.weight}kg
              </Text>
            </View>
          </View>
        </GlassCard>

        <Text style={styles.sectionTitle}>Goal</Text>
        <View style={styles.goalOptions}>
          {(Object.keys(GOAL_INFO) as Goal[]).map(g => (
            <Pressable
              key={g}
              onPress={() => switchGoal(g)}
              style={[styles.goalBtn, profile.goal === g && styles.goalBtnActive]}
            >
              <Ionicons
                name={GOAL_INFO[g].icon as any}
                size={22}
                color={profile.goal === g ? Colors.dark.accent : Colors.dark.textSecondary}
              />
              <Text style={[styles.goalLabel, profile.goal === g && styles.goalLabelActive]}>
                {GOAL_INFO[g].label}
              </Text>
              <Text style={styles.goalDesc}>{GOAL_INFO[g].desc}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Fine-tune Targets</Text>
        <GlassCard style={styles.targetsCard}>
          <TargetRow label="Calories" value={cals} onChangeText={setCals} unit="kcal" />
          <TargetRow label="Protein" value={protein} onChangeText={setProtein} unit="g" />
          <TargetRow label="Carbs" value={carbs} onChangeText={setCarbs} unit="g" />
          <TargetRow label="Fat" value={fat} onChangeText={setFat} unit="g" />
          <TargetRow label="Water" value={water} onChangeText={setWater} unit="L" />
          <TargetRow label="Steps" value={steps} onChangeText={setSteps} unit="steps" />
          <Pressable
            onPress={saveCustomTargets}
            style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="checkmark" size={18} color="#000" />
            <Text style={styles.saveBtnText}>Save</Text>
          </Pressable>
        </GlassCard>

        <Text style={styles.sectionTitle}>Quick Water Targets</Text>
        <View style={styles.quickRow}>
          {[2.5, 3.0, 3.5].map(v => (
            <Pressable
              key={v}
              onPress={async () => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const updated = { ...profile, targetWater: v };
                await setProfile(updated);
                setWater(v.toString());
              }}
              style={[styles.quickBtn, profile.targetWater === v && styles.quickBtnActive]}
            >
              <Text style={[styles.quickBtnText, profile.targetWater === v && styles.quickBtnTextActive]}>
                {v}L
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Quick Step Targets</Text>
        <View style={styles.quickRow}>
          {[6000, 8000, 10000, 12000].map(v => (
            <Pressable
              key={v}
              onPress={async () => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const updated = { ...profile, targetSteps: v };
                await setProfile(updated);
                setSteps(v.toString());
              }}
              style={[styles.quickBtn, profile.targetSteps === v && styles.quickBtnActive]}
            >
              <Text style={[styles.quickBtnText, profile.targetSteps === v && styles.quickBtnTextActive]}>
                {v / 1000}k
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function TargetRow({ label, value, onChangeText, unit }: {
  label: string; value: string; onChangeText: (t: string) => void; unit: string;
}) {
  return (
    <View style={styles.targetRow}>
      <Text style={styles.targetLabel}>{label}</Text>
      <View style={styles.targetInputRow}>
        <TextInput
          style={styles.targetInput}
          value={value}
          onChangeText={onChangeText}
          keyboardType="decimal-pad"
        />
        <Text style={styles.targetUnit}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  scroll: {
    paddingHorizontal: 16,
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
    marginBottom: 4,
  },
  profileCard: {
    marginBottom: 4,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.dark.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  profileSub: {
    fontSize: 13,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textSecondary,
    marginTop: 8,
  },
  goalOptions: {
    gap: 10,
  },
  goalBtn: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    gap: 4,
  },
  goalBtnActive: {
    borderColor: Colors.dark.accent,
    backgroundColor: Colors.dark.accentDim,
  },
  goalLabel: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
    marginTop: 4,
  },
  goalLabelActive: {
    color: Colors.dark.accent,
  },
  goalDesc: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
  },
  targetsCard: {
    gap: 0,
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.surfaceBorder,
  },
  targetLabel: {
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
  targetInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  targetInput: {
    width: 80,
    height: 36,
    backgroundColor: Colors.dark.surface,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  targetUnit: {
    fontSize: 13,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    width: 40,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.dark.accent,
  },
  saveBtnText: {
    fontSize: 15,
    fontFamily: 'Rubik_600SemiBold',
    color: '#000',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  quickBtnActive: {
    backgroundColor: Colors.dark.accentDim,
    borderColor: Colors.dark.accent,
  },
  quickBtnText: {
    fontSize: 15,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textSecondary,
  },
  quickBtnTextActive: {
    color: Colors.dark.accent,
  },
});
