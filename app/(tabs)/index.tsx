import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { ProgressRing } from '@/components/ProgressRing';
import { MacroBar } from '@/components/MacroBar';
import { useApp } from '@/lib/context';

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { profile, todayMeals, todayWater, setTodayWater, todaySteps, streak } = useApp();

  if (!profile) return null;

  const totalCals = todayMeals.reduce((s, m) => s + m.food.calories * m.servings, 0);
  const totalProtein = todayMeals.reduce((s, m) => s + m.food.protein * m.servings, 0);
  const totalCarbs = todayMeals.reduce((s, m) => s + m.food.carbs * m.servings, 0);
  const totalFat = todayMeals.reduce((s, m) => s + m.food.fat * m.servings, 0);
  const calPct = profile.targetCalories > 0 ? totalCals / profile.targetCalories : 0;
  const remaining = profile.targetCalories - totalCals;

  const addWater = (amount: number) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTodayWater(Math.round((todayWater + amount) * 10) / 10);
  };

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={[styles.container]}>
      <LinearGradient
        colors={['rgba(0, 229, 160, 0.06)', 'transparent']}
        style={[StyleSheet.absoluteFill]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.3 }}
      />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8 + webTopInset, paddingBottom: 100 + (Platform.OS === 'web' ? 34 : 0) }]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.greetingRow}>
          <View>
            <Text style={styles.greeting}>Hoje</Text>
            <Text style={styles.dateText}>
              {new Date().toLocaleDateString('pt-BR', { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
          </View>
          {streak > 0 && (
            <View style={styles.streakBadge}>
              <Ionicons name="flame" size={18} color={Colors.dark.streak} />
              <Text style={styles.streakText}>{streak}</Text>
            </View>
          )}
        </View>

        <GlassCard style={styles.calCard}>
          <View style={styles.calRow}>
            <ProgressRing
              progress={calPct}
              size={100}
              strokeWidth={8}
              color={calPct > 1 ? Colors.dark.danger : Colors.dark.accent}
              value={Math.round(totalCals).toString()}
              label="kcal"
            />
            <View style={styles.calInfo}>
              <Text style={styles.remainingLabel}>
                {remaining > 0 ? 'Restante' : 'Excedido'}
              </Text>
              <Text style={[styles.remainingValue, remaining < 0 && { color: Colors.dark.danger }]}>
                {Math.abs(Math.round(remaining))} kcal
              </Text>
              <Text style={styles.targetLabel}>
                Meta: {profile.targetCalories} kcal
              </Text>
            </View>
          </View>
          <View style={styles.macros}>
            <MacroBar label="Proteína" current={totalProtein} target={profile.targetProtein} color={Colors.dark.protein} />
            <MacroBar label="Carboidratos" current={totalCarbs} target={profile.targetCarbs} color={Colors.dark.carbs} />
            <MacroBar label="Gordura" current={totalFat} target={profile.targetFat} color={Colors.dark.fat} />
          </View>
        </GlassCard>

        <View style={styles.quickActions}>
          <QuickActionBtn icon="add" label="Refeição" onPress={() => router.push('/(tabs)/diary')} color={Colors.dark.accent} />
          <QuickActionBtn icon="fitness" label="Treino" onPress={() => router.push('/(tabs)/workout')} color={Colors.dark.protein} />
          <QuickActionBtn icon="checkbox" label="Check-in" onPress={() => router.push('/(tabs)/checkin')} color={Colors.dark.streak} />
        </View>

        <View style={styles.rowCards}>
          <GlassCard style={styles.halfCard}>
            <View style={styles.halfHeader}>
              <Ionicons name="water" size={20} color={Colors.dark.water} />
              <Text style={styles.halfTitle}>Água</Text>
            </View>
            <Text style={styles.halfValue}>
              <Text style={{ color: Colors.dark.water }}>{todayWater.toFixed(1)}</Text>
              <Text style={styles.halfUnit}> / {profile.targetWater}L</Text>
            </Text>
            <View style={styles.waterTrack}>
              <View style={[styles.waterFill, { width: `${Math.min(todayWater / profile.targetWater, 1) * 100}%` }]} />
            </View>
            <View style={styles.waterBtns}>
              <Pressable onPress={() => addWater(0.25)} style={styles.waterBtn}>
                <Text style={styles.waterBtnText}>+250ml</Text>
              </Pressable>
              <Pressable onPress={() => addWater(0.5)} style={styles.waterBtn}>
                <Text style={styles.waterBtnText}>+500ml</Text>
              </Pressable>
            </View>
          </GlassCard>

          <GlassCard style={styles.halfCard}>
            <View style={styles.halfHeader}>
              <MaterialCommunityIcons name="shoe-print" size={20} color={Colors.dark.warning} />
              <Text style={styles.halfTitle}>Passos</Text>
            </View>
            <Text style={styles.halfValue}>
              <Text style={{ color: Colors.dark.warning }}>{todaySteps.toLocaleString()}</Text>
              <Text style={styles.halfUnit}> / {(profile.targetSteps / 1000).toFixed(0)}k</Text>
            </Text>
            <View style={styles.stepsTrack}>
              <View style={[styles.stepsFill, { width: `${Math.min(todaySteps / profile.targetSteps, 1) * 100}%` }]} />
            </View>
          </GlassCard>
        </View>

        <GlassCard style={styles.weekCard}>
          <Text style={styles.weekTitle}>Esta Semana</Text>
          <WeekDots />
        </GlassCard>
      </ScrollView>
    </View>
  );
}

function QuickActionBtn({ icon, label, onPress, color }: { icon: string; label: string; onPress: () => void; color: string }) {
  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [styles.quickBtn, pressed && { opacity: 0.8, transform: [{ scale: 0.95 }] }]}
    >
      <View style={[styles.quickIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon as any} size={22} color={color} />
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
    </Pressable>
  );
}

function WeekDots() {
  const { allCheckins } = useApp();
  const days = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const today = new Date();
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  return (
    <View style={styles.weekDots}>
      {days.map((d, i) => {
        const date = new Date(today);
        date.setDate(today.getDate() + mondayOffset + i);
        const key = date.toISOString().split('T')[0];
        const checkin = allCheckins.find((c) => c.date === key);
        const completed = checkin ? [checkin.workout, checkin.proteinHit, checkin.caloriesOnTarget, checkin.waterGoal, checkin.stepsGoal, checkin.sleep].filter(Boolean).length : 0;
        const isToday = key === today.toISOString().split('T')[0];

        return (
          <View key={i} style={styles.weekDotItem}>
            <Text style={[styles.weekDayLabel, isToday && { color: Colors.dark.accent }]}>{d}</Text>
            <View style={[
              styles.weekDot,
              completed >= 4 && styles.weekDotDone,
              completed > 0 && completed < 4 && styles.weekDotPartial,
              isToday && !checkin && styles.weekDotToday,
            ]} />
          </View>
        );
      })}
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
  greetingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  greeting: {
    fontSize: 32,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
  },
  dateText: {
    fontSize: 14,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.dark.streakDim,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  streakText: {
    fontSize: 16,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.streak,
  },
  calCard: {
    gap: 20,
  },
  calRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
  },
  calInfo: {
    flex: 1,
    gap: 4,
  },
  remainingLabel: {
    fontSize: 13,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textSecondary,
  },
  remainingValue: {
    fontSize: 24,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  targetLabel: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
  },
  macros: {
    gap: 12,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
  },
  quickBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 16,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 12,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  rowCards: {
    flexDirection: 'row',
    gap: 12,
  },
  halfCard: {
    flex: 1,
    gap: 8,
  },
  halfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  halfTitle: {
    fontSize: 13,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  halfValue: {
    fontSize: 20,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  halfUnit: {
    fontSize: 13,
    color: Colors.dark.textTertiary,
  },
  waterTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  waterFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: Colors.dark.water,
  },
  waterBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  waterBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.dark.waterDim,
    alignItems: 'center',
  },
  waterBtnText: {
    fontSize: 11,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.water,
  },
  stepsTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  stepsFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: Colors.dark.warning,
  },
  weekCard: {
    gap: 12,
  },
  weekTitle: {
    fontSize: 15,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  weekDots: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  weekDotItem: {
    alignItems: 'center',
    gap: 6,
  },
  weekDayLabel: {
    fontSize: 12,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textTertiary,
  },
  weekDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  weekDotDone: {
    backgroundColor: Colors.dark.accentDim,
    borderWidth: 2,
    borderColor: Colors.dark.accent,
  },
  weekDotPartial: {
    backgroundColor: Colors.dark.warningDim,
    borderWidth: 2,
    borderColor: Colors.dark.warning,
  },
  weekDotToday: {
    borderWidth: 2,
    borderColor: Colors.dark.textTertiary,
  },
});
