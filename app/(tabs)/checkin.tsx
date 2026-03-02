import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { useApp } from '@/lib/context';
import { CheckIn, getDateKey } from '@/lib/storage';

interface CheckItem {
  key: keyof Omit<CheckIn, 'date' | 'weight'>;
  label: string;
  icon: string;
  iconSet: 'ion' | 'mci';
  color: string;
}

const CHECK_ITEMS: CheckItem[] = [
  { key: 'workout', label: 'Treino realizado', icon: 'fitness', iconSet: 'ion', color: Colors.dark.protein },
  { key: 'proteinHit', label: 'Meta de proteína atingida', icon: 'flash', iconSet: 'ion', color: Colors.dark.accent },
  { key: 'caloriesOnTarget', label: 'Calorias dentro da meta', icon: 'flame', iconSet: 'ion', color: Colors.dark.streak },
  { key: 'waterGoal', label: 'Meta de água atingida', icon: 'water', iconSet: 'ion', color: Colors.dark.water },
  { key: 'stepsGoal', label: 'Meta de passos atingida', icon: 'shoe-print', iconSet: 'mci', color: Colors.dark.warning },
  { key: 'sleep', label: 'Boa noite de sono (7h+)', icon: 'bed', iconSet: 'ion', color: '#A78BFA' },
];

export default function CheckinScreen() {
  const insets = useSafeAreaInsets();
  const { todayCheckin, saveCheckin, streak, allCheckins } = useApp();

  const [checkin, setCheckin] = useState<CheckIn>({
    date: getDateKey(),
    workout: false,
    proteinHit: false,
    caloriesOnTarget: false,
    waterGoal: false,
    stepsGoal: false,
    sleep: false,
  });
  const [weight, setWeight] = useState('');

  useEffect(() => {
    if (todayCheckin) {
      setCheckin(todayCheckin);
      if (todayCheckin.weight) setWeight(todayCheckin.weight.toString());
    }
  }, [todayCheckin]);

  const toggle = async (key: keyof Omit<CheckIn, 'date' | 'weight'>) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const updated = { ...checkin, [key]: !checkin[key] };
    if (weight) updated.weight = parseFloat(weight);
    setCheckin(updated);
    await saveCheckin(updated);
  };

  const saveWeight = async () => {
    if (!weight) return;
    const updated = { ...checkin, weight: parseFloat(weight) };
    setCheckin(updated);
    await saveCheckin(updated);
  };

  const completedCount = CHECK_ITEMS.filter(item => checkin[item.key]).length;
  const totalCount = CHECK_ITEMS.length;
  const pct = Math.round((completedCount / totalCount) * 100);

  const getWeeklyBadge = () => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    let count = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + mondayOffset + i);
      const key = getDateKey(d);
      const c = allCheckins.find(ch => ch.date === key);
      if (c) {
        const s = [c.workout, c.proteinHit, c.caloriesOnTarget, c.waterGoal, c.stepsGoal, c.sleep].filter(Boolean).length;
        if (s >= 4) count++;
      }
    }
    return count;
  };

  const weeklyDays = getWeeklyBadge();
  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8 + webTopInset, paddingBottom: 100 + (Platform.OS === 'web' ? 34 : 0) }]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Text style={styles.title}>Check-in Diário</Text>

        <View style={styles.streakRow}>
          <GlassCard style={styles.streakCard}>
            <Ionicons name="flame" size={28} color={Colors.dark.streak} />
            <Text style={styles.streakNum}>{streak}</Text>
            <Text style={styles.streakLabel}>Dias Seguidos</Text>
          </GlassCard>
          <GlassCard style={styles.streakCard}>
            <Ionicons name="trophy" size={28} color={Colors.dark.warning} />
            <Text style={styles.streakNum}>{weeklyDays}/7</Text>
            <Text style={styles.streakLabel}>Esta Semana</Text>
          </GlassCard>
          <GlassCard style={styles.streakCard}>
            <Ionicons name="checkmark-done" size={28} color={Colors.dark.accent} />
            <Text style={styles.streakNum}>{pct}%</Text>
            <Text style={styles.streakLabel}>Hoje</Text>
          </GlassCard>
        </View>

        <GlassCard style={styles.checklistCard}>
          <Text style={styles.checklistTitle}>Lista de Hoje</Text>
          {CHECK_ITEMS.map(item => (
            <Pressable
              key={item.key}
              onPress={() => toggle(item.key)}
              style={({ pressed }) => [styles.checkRow, pressed && { opacity: 0.7 }]}
            >
              <View style={[styles.checkIcon, { backgroundColor: item.color + '20' }]}>
                {item.iconSet === 'ion' ? (
                  <Ionicons name={item.icon as any} size={20} color={item.color} />
                ) : (
                  <MaterialCommunityIcons name={item.icon as any} size={20} color={item.color} />
                )}
              </View>
              <Text style={[styles.checkLabel, checkin[item.key] && styles.checkLabelDone]}>
                {item.label}
              </Text>
              <View style={[styles.checkbox, checkin[item.key] && styles.checkboxDone]}>
                {checkin[item.key] && <Ionicons name="checkmark" size={16} color="#000" />}
              </View>
            </Pressable>
          ))}
        </GlassCard>

        <GlassCard style={styles.weightCard}>
          <View style={styles.weightHeader}>
            <Ionicons name="scale" size={20} color={Colors.dark.textSecondary} />
            <Text style={styles.weightTitle}>Peso (opcional)</Text>
          </View>
          <View style={styles.weightRow}>
            <TextInput
              style={styles.weightInput}
              value={weight}
              onChangeText={setWeight}
              placeholder="0.0"
              placeholderTextColor={Colors.dark.textTertiary}
              keyboardType="decimal-pad"
              onBlur={saveWeight}
            />
            <Text style={styles.weightUnit}>kg</Text>
          </View>
        </GlassCard>
      </ScrollView>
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
    gap: 16,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
    marginBottom: 4,
  },
  streakRow: {
    flexDirection: 'row',
    gap: 10,
  },
  streakCard: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 16,
  },
  streakNum: {
    fontSize: 22,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
  },
  streakLabel: {
    fontSize: 11,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
  },
  checklistCard: {
    gap: 0,
  },
  checklistTitle: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
    marginBottom: 12,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.surfaceBorder,
    gap: 12,
  },
  checkIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
  checkLabelDone: {
    color: Colors.dark.textSecondary,
    textDecorationLine: 'line-through',
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: Colors.dark.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: {
    backgroundColor: Colors.dark.accent,
    borderColor: Colors.dark.accent,
  },
  weightCard: {
    gap: 12,
  },
  weightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  weightTitle: {
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  weightInput: {
    flex: 1,
    height: 48,
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 20,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  weightUnit: {
    fontSize: 16,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
});
