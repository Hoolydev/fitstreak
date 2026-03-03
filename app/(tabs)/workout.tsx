import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput,
  Modal, SectionList, Platform, Image, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/lib/context';
import { Workout, WorkoutExercise, generateId, getDateKey } from '@/lib/storage';
import { EXERCISE_CATEGORIES, ALL_EXERCISES } from '@/constants/exercises';
import { WORKOUT_MODALITIES, WorkoutModality, TemplateDay } from '@/constants/workout-templates';

// ─── Active Workout Types ───────────────────────────────────────────────────

interface CompletedSet {
  reps: number;
  weight: number;
  done: boolean;
}

interface ActiveExercise {
  exercise: WorkoutExercise;
  completedSets: CompletedSet[];
}

// ─── Helper: format timer ────────────────────────────────────────────────────

function formatTimer(secs: number): string {
  const h = Math.floor(secs / 3600).toString().padStart(2, '0');
  const m = Math.floor((secs % 3600) / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${h}:${m}:${s}`;
}

// ─── Active Workout Modal ────────────────────────────────────────────────────

function ActiveWorkoutModal({
  workout, visible, onFinish, onClose,
}: {
  workout: Workout | null;
  visible: boolean;
  onFinish: (duration: number) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [exIdx, setExIdx] = useState(0);
  const [setIdx, setSetIdx] = useState(0);
  const [activeExercises, setActiveExercises] = useState<ActiveExercise[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!visible || !workout) return;
    setElapsed(0);
    setPaused(false);
    setExIdx(0);
    setSetIdx(0);
    const init: ActiveExercise[] = workout.exercises.map(ex => ({
      exercise: ex,
      completedSets: ex.sets.map(s => ({ reps: s.reps, weight: s.weight, done: false })),
    }));
    setActiveExercises(init);
  }, [visible, workout]);

  useEffect(() => {
    if (!visible) return;
    if (paused) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [visible, paused]);

  if (!workout) return null;

  const currentExercise = activeExercises[exIdx];
  const totalSets = currentExercise?.completedSets.length ?? 0;
  const doneSets = currentExercise?.completedSets.filter(s => s.done).length ?? 0;
  const currentSet = currentExercise?.completedSets[setIdx];
  const isLastExercise = exIdx + 1 >= activeExercises.length;

  const exerciseName = currentExercise?.exercise.name ?? '';
  const exerciseGif = ALL_EXERCISES.find(e => e.name === exerciseName)?.gif ?? null;
  const exerciseCategory = EXERCISE_CATEGORIES.find(cat =>
    cat.exercises.some(e => e.name === exerciseName)
  )?.name ?? '';

  const adjustSetWeight = (delta: number) => {
    setActiveExercises(prev => prev.map((ae, i) => {
      if (i !== exIdx) return ae;
      return {
        ...ae,
        completedSets: ae.completedSets.map((cs, si) =>
          si === setIdx ? { ...cs, weight: Math.max(0, Math.round((cs.weight + delta) * 2) / 2) } : cs
        ),
      };
    }));
  };

  const completeSet = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setActiveExercises(prev => prev.map((ae, i) => {
      if (i !== exIdx) return ae;
      return {
        ...ae,
        completedSets: ae.completedSets.map((cs, si) =>
          si === setIdx ? { ...cs, done: true } : cs
        ),
      };
    }));
    const nextSetIdx = setIdx + 1;
    if (nextSetIdx < totalSets) setSetIdx(nextSetIdx);
  };

  const nextExerciseAction = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const nextIdx = exIdx + 1;
    if (nextIdx >= activeExercises.length) { onFinish(elapsed); return; }
    setExIdx(nextIdx);
    setSetIdx(0);
  };

  const handleFinish = () => {
    Alert.alert('Finalizar Treino?', 'O treino será salvo com o tempo atual.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Finalizar', style: 'destructive', onPress: () => onFinish(elapsed) },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent>
      <View style={[aw.container, { paddingTop: insets.top }]}>
        <LinearGradient
          colors={['rgba(255,107,44,0.12)', 'transparent']}
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.42 }}
        />

        {/* Header */}
        <View style={aw.header}>
          <Pressable onPress={onClose} style={aw.headerBtn}>
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={aw.headerCategory}>{exerciseCategory.toUpperCase()}</Text>
            <Text style={aw.timerSmall}>{formatTimer(elapsed)}</Text>
          </View>
          <Pressable onPress={() => setPaused(p => !p)} style={aw.headerBtn}>
            <Ionicons name={paused ? 'play' : 'pause'} size={18} color={paused ? Colors.dark.accent : '#fff'} />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={aw.scroll}>
          {/* Title */}
          <View style={aw.titleSection}>
            <Text style={aw.exTitle}>{exerciseName}</Text>
            <View style={aw.equipmentRow}>
              <Ionicons name="barbell" size={14} color={Colors.dark.accent} />
              <Text style={aw.equipmentText}>
                {exIdx + 1} / {activeExercises.length} exercícios
              </Text>
            </View>
          </View>

          {/* GIF */}
          <View style={aw.gifWrap}>
            {exerciseGif ? (
              <Image source={exerciseGif} style={aw.gifImage} resizeMode="contain" />
            ) : (
              <View style={aw.gifPlaceholder}>
                <Ionicons name="barbell-outline" size={52} color="#555" />
              </View>
            )}
            <View style={aw.gifGlow} />
          </View>

          {/* Stat cards */}
          <View style={aw.statsRow}>
            <View style={aw.statCard}>
              <Text style={aw.statLabel}>SÉRIES</Text>
              <Text style={aw.statValue}>{Math.min(doneSets + 1, totalSets)}</Text>
              <Text style={aw.statSub}>Alvo: {totalSets}</Text>
            </View>
            <View style={[aw.statCard, aw.statCardActive]}>
              <Text style={aw.statLabel}>REPS</Text>
              <Text style={[aw.statValue, { color: Colors.dark.accent }]}>
                {currentSet?.reps ?? '—'}
              </Text>
              <Text style={aw.statSub}>Alvo</Text>
            </View>
            <View style={aw.statCard}>
              <Text style={aw.statLabel}>CARGA</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 1 }}>
                <Text style={aw.statValue}>{currentSet?.weight ?? 0}</Text>
                <Text style={aw.statUnit}>kg</Text>
              </View>
              {doneSets > 0 && setIdx > 0 && (
                <View style={aw.statBadge}>
                  <Ionicons name="trending-up" size={9} color="#4ade80" />
                  <Text style={aw.statBadgeText}>
                    {(currentSet?.weight ?? 0) - (activeExercises[exIdx]?.completedSets[setIdx - 1]?.weight ?? 0) >= 0 ? '+' : ''}
                    {((currentSet?.weight ?? 0) - (activeExercises[exIdx]?.completedSets[setIdx - 1]?.weight ?? 0)).toFixed(1)}kg
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Set history */}
          <View style={aw.setsSection}>
            <View style={aw.setsSectionHeader}>
              <Text style={aw.setsSectionTitle}>Histórico da Série Atual</Text>
              <Text style={aw.setsNoteLink}>Ver notas</Text>
            </View>
            <View style={aw.setsList}>
              {currentExercise?.completedSets.map((set, si) => {
                const isDone = set.done;
                const isCurrent = si === setIdx;
                const isPending = !isDone && !isCurrent;
                return (
                  <View
                    key={si}
                    style={[
                      aw.setRow,
                      isDone && aw.setRowDone,
                      isCurrent && aw.setRowCurrent,
                      isPending && aw.setRowPending,
                    ]}
                  >
                    <View style={[
                      aw.setBadge,
                      isDone && aw.setBadgeDone,
                      isCurrent && aw.setBadgeCurrent,
                    ]}>
                      {isDone
                        ? <Ionicons name="checkmark" size={12} color="#fff" />
                        : <Text style={[aw.setBadgeText, isCurrent && { color: Colors.dark.accent }]}>{si + 1}</Text>
                      }
                    </View>
                    <Text style={[aw.setRowText, isPending && { color: Colors.dark.textTertiary }]}>
                      {set.reps} reps × {set.weight}kg
                    </Text>
                    {isCurrent && (
                      <View style={aw.setAdjust}>
                        <Pressable onPress={() => adjustSetWeight(-2.5)} style={aw.adjustBtn}>
                          <Ionicons name="remove" size={16} color={Colors.dark.textSecondary} />
                        </Pressable>
                        <Pressable onPress={() => adjustSetWeight(2.5)} style={aw.adjustBtn}>
                          <Ionicons name="add" size={16} color={Colors.dark.textSecondary} />
                        </Pressable>
                      </View>
                    )}
                    {isDone && (
                      <Ionicons name="checkmark-circle" size={20} color={Colors.dark.accent} />
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* Footer */}
        <View style={[aw.footer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <Pressable
            onPress={completeSet}
            style={({ pressed }) => [aw.secondaryBtn, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="checkmark" size={18} color={Colors.dark.textSecondary} />
            <Text style={aw.secondaryBtnText}>Concluir série</Text>
          </Pressable>
          <Pressable
            onPress={isLastExercise ? handleFinish : nextExerciseAction}
            style={({ pressed }) => [aw.primaryBtn, pressed && { opacity: 0.88 }]}
          >
            <LinearGradient
              colors={['#FF6B2C', '#E55A20']}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <Text style={aw.primaryBtnText}>
              {isLastExercise ? 'Finalizar treino' : 'Próximo exercício'}
            </Text>
            <Ionicons name={isLastExercise ? 'flag' : 'arrow-forward'} size={18} color="#fff" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const aw = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12,
  },
  headerBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center',
  },
  headerCategory: {
    fontSize: 14, fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textSecondary, letterSpacing: 1.2,
  },
  timerSmall: {
    fontSize: 11, fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary, marginTop: 2, textAlign: 'center',
  },
  scroll: { paddingHorizontal: 20, paddingBottom: 24, gap: 20 },
  titleSection: { gap: 4, marginTop: 4 },
  exTitle: { fontSize: 30, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  equipmentRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  equipmentText: { fontSize: 13, fontFamily: 'Rubik_500Medium', color: Colors.dark.accent },
  gifWrap: {
    width: '100%', aspectRatio: 4 / 3,
    backgroundColor: '#111', borderRadius: 24, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center', justifyContent: 'center',
  },
  gifImage: { width: '100%', height: '100%' },
  gifPlaceholder: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  gifGlow: {
    position: 'absolute', bottom: 0, alignSelf: 'center',
    width: '33%', height: 3,
    backgroundColor: Colors.dark.accent, borderRadius: 2, opacity: 0.5,
  },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1, backgroundColor: Colors.dark.surface,
    borderRadius: 18, padding: 14,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
    alignItems: 'center', gap: 4,
  },
  statCardActive: {
    borderColor: 'rgba(255,107,44,0.35)',
  },
  statLabel: {
    fontSize: 9, fontFamily: 'Rubik_700Bold',
    color: Colors.dark.textTertiary, letterSpacing: 1.2,
  },
  statValue: { fontSize: 26, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  statUnit: { fontSize: 12, fontFamily: 'Rubik_500Medium', color: Colors.dark.textSecondary },
  statSub: {
    fontSize: 10, fontFamily: 'Rubik_400Regular', color: Colors.dark.accent,
    backgroundColor: 'rgba(255,107,44,0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20,
  },
  statBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    backgroundColor: 'rgba(74,222,128,0.1)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 20,
  },
  statBadgeText: { fontSize: 9, fontFamily: 'Rubik_600SemiBold', color: '#4ade80' },
  setsSection: { gap: 12 },
  setsSectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  setsSectionTitle: { fontSize: 14, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.textSecondary },
  setsNoteLink: { fontSize: 13, fontFamily: 'Rubik_500Medium', color: Colors.dark.accent },
  setsList: { gap: 8 },
  setRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: 'rgba(255,255,255,0.04)', padding: 12, borderRadius: 14,
    borderWidth: 1, borderColor: 'transparent',
  },
  setRowDone: { borderColor: 'rgba(255,255,255,0.05)' },
  setRowCurrent: { borderColor: 'rgba(255,107,44,0.35)', backgroundColor: 'rgba(255,107,44,0.04)' },
  setRowPending: { opacity: 0.45 },
  setBadge: {
    width: 26, height: 26, borderRadius: 13,
    borderWidth: 1.5, borderColor: Colors.dark.textTertiary,
    alignItems: 'center', justifyContent: 'center',
  },
  setBadgeDone: { backgroundColor: Colors.dark.accent, borderColor: Colors.dark.accent },
  setBadgeCurrent: { borderColor: Colors.dark.accent },
  setBadgeText: { fontSize: 11, fontFamily: 'Rubik_700Bold', color: Colors.dark.textSecondary },
  setRowText: { flex: 1, fontSize: 14, fontFamily: 'Rubik_500Medium', color: Colors.dark.text },
  setAdjust: { flexDirection: 'row', gap: 6 },
  adjustBtn: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center',
  },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  secondaryBtn: {
    height: 56, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  secondaryBtnText: { fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.textSecondary },
  primaryBtn: {
    height: 58, borderRadius: 29, overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  primaryBtnText: { fontSize: 17, fontFamily: 'Rubik_700Bold', color: '#fff' },
});

// ─── Workout Detail Modal ────────────────────────────────────────────────────

function WorkoutDetailModal({
  workout, visible, onClose, onStart, onDelete, getGif,
}: {
  workout: Workout | null;
  visible: boolean;
  onClose: () => void;
  onStart: () => void;
  onDelete: () => void;
  getGif: (name: string) => any;
}) {
  const insets = useSafeAreaInsets();
  if (!workout) return null;

  const totalSets = workout.exercises.reduce((s, e) => s + e.sets.length, 0);
  const minReps = Math.min(...workout.exercises.flatMap(e => e.sets.map(s => s.reps)));
  const maxReps = Math.max(...workout.exercises.flatMap(e => e.sets.map(s => s.reps)));
  const durationEst = Math.round((totalSets * 2.5) / 5) * 5;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={dd.overlay}>
        <View style={[dd.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <LinearGradient
            colors={['rgba(255,107,44,0.08)', 'transparent']}
            style={[StyleSheet.absoluteFill, { borderRadius: 28 }]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.4 }}
          />

          {/* Header */}
          <View style={dd.header}>
            <Pressable onPress={onClose} style={dd.backBtn}>
              <Ionicons name="chevron-back" size={20} color={Colors.dark.text} />
            </Pressable>
            <Text style={dd.headerTitle}>DETALHES DO TREINO</Text>
            <Pressable onPress={onDelete} style={dd.backBtn}>
              <Ionicons name="trash-outline" size={18} color={Colors.dark.danger} />
            </Pressable>
          </View>

          {/* Title */}
          <View style={dd.titleSection}>
            <Text style={dd.workoutName}>{workout.name}</Text>
            <Text style={dd.workoutSub}>
              {new Date(workout.date + 'T00:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })}
            </Text>
          </View>

          {/* Stats bar */}
          <View style={dd.statsBar}>
            <View style={dd.statItem}>
              <Ionicons name="timer-outline" size={18} color={Colors.dark.accent} />
              <Text style={dd.statLabel}>DURAÇÃO</Text>
              <Text style={dd.statValue}>{durationEst} min</Text>
            </View>
            <View style={dd.statDivider} />
            <View style={dd.statItem}>
              <Ionicons name="barbell-outline" size={18} color={Colors.dark.accent} />
              <Text style={dd.statLabel}>EXERCÍCIOS</Text>
              <Text style={dd.statValue}>{workout.exercises.length}</Text>
            </View>
            <View style={dd.statDivider} />
            <View style={dd.statItem}>
              <Ionicons name="layers-outline" size={18} color={Colors.dark.accent} />
              <Text style={dd.statLabel}>SÉRIES</Text>
              <Text style={dd.statValue}>{totalSets}</Text>
            </View>
          </View>

          <Text style={dd.sectionTitle}>Exercícios ({workout.exercises.length})</Text>

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
            {workout.exercises.map((ex, i) => {
              const setCount = ex.sets.length;
              const minR = Math.min(...ex.sets.map(s => s.reps));
              const maxR = Math.max(...ex.sets.map(s => s.reps));
              return (
                <View key={ex.id} style={dd.exerciseRow}>
                  <View style={dd.exIcon}>
                    {getGif(ex.name)
                      ? <Image source={getGif(ex.name)} style={dd.exGif} />
                      : <Ionicons name="barbell-outline" size={22} color={Colors.dark.textSecondary} />
                    }
                  </View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={dd.exName}>{ex.name}</Text>
                    <View style={dd.chipRow}>
                      <View style={dd.chip}>
                        <Ionicons name="repeat-outline" size={11} color={Colors.dark.accent} />
                        <Text style={dd.chipText}>
                          {setCount} séries × {minR === maxR ? minR : `${minR}–${maxR}`} reps
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          {/* Actions */}
          <Pressable
            onPress={onStart}
            style={({ pressed }) => [dd.startBtn, pressed && { opacity: 0.88 }]}
          >
            <LinearGradient
              colors={['#FF6B2C', '#E55A20']}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <Ionicons name="play" size={18} color="#fff" />
            <Text style={dd.startBtnText}>Iniciar Treino</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const dd = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.dark.background, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingTop: 8, paddingHorizontal: 20, overflow: 'hidden',
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 12,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: Colors.dark.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 12, fontFamily: 'Rubik_700Bold', color: Colors.dark.textTertiary,
    letterSpacing: 1.5,
  },
  titleSection: { paddingVertical: 12, gap: 4 },
  workoutName: { fontSize: 26, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  workoutSub: { fontSize: 13, fontFamily: 'Rubik_400Regular', color: Colors.dark.textSecondary },
  statsBar: {
    flexDirection: 'row', backgroundColor: Colors.dark.surface,
    borderRadius: 18, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 4 },
  statDivider: { width: 1, backgroundColor: Colors.dark.surfaceBorder },
  statLabel: {
    fontSize: 9, fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textTertiary, letterSpacing: 1,
  },
  statValue: { fontSize: 16, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  sectionTitle: {
    fontSize: 16, fontFamily: 'Rubik_700Bold', color: Colors.dark.text, marginBottom: 10,
  },
  exerciseRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.dark.surfaceBorder,
  },
  exIcon: {
    width: 52, height: 52, borderRadius: 14,
    backgroundColor: Colors.dark.surface, alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },
  exGif: { width: 52, height: 52 },
  exName: { fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.text },
  chipRow: { flexDirection: 'row', gap: 6 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.dark.accentDim,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20,
  },
  chipText: { fontSize: 11, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.accent },
  startBtn: {
    height: 56, borderRadius: 28, overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 16,
  },
  startBtnText: { fontSize: 17, fontFamily: 'Rubik_600SemiBold', color: '#fff' },
});

// ─── Main WorkoutScreen ──────────────────────────────────────────────────────

export default function WorkoutScreen() {
  const insets = useSafeAreaInsets();
  const { workouts, addWorkout, removeWorkout } = useApp();
  const [showNew, setShowNew] = useState(false);
  const [workoutName, setWorkoutName] = useState('');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const [showExercisePicker, setShowExercisePicker] = useState(false);
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [detailWorkout, setDetailWorkout] = useState<Workout | null>(null);
  const [activeWorkout, setActiveWorkout] = useState<Workout | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [summaryDuration, setSummaryDuration] = useState(0);
  // Modality picker
  const [showModalityPicker, setShowModalityPicker] = useState(false);
  const [pickerStep, setPickerStep] = useState<'modality' | 'days'>('modality');
  const [selectedModality, setSelectedModality] = useState<WorkoutModality | null>(null);

  const todayKey = getDateKey();
  const todayWorkouts = workouts.filter(w => w.date === todayKey);
  const recentWorkouts = workouts
    .filter(w => w.date !== todayKey)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10);

  const getExerciseGif = useCallback((name: string) =>
    ALL_EXERCISES.find(e => e.name === name)?.gif ?? null, []);

  const openModalityPicker = () => {
    setPickerStep('modality');
    setSelectedModality(null);
    setShowModalityPicker(true);
  };

  const selectModality = (modality: WorkoutModality) => {
    if (modality.id === 'free' || modality.days.length === 0) {
      setShowModalityPicker(false);
      setWorkoutName('');
      setExercises([]);
      setShowNew(true);
    } else if (modality.days.length === 1) {
      loadTemplateDay(modality, modality.days[0]);
    } else {
      setSelectedModality(modality);
      setPickerStep('days');
    }
  };

  const loadTemplateDay = (modality: WorkoutModality, day: TemplateDay) => {
    const name = modality.days.length === 1
      ? `${modality.name} — ${day.label}`
      : `Treino ${day.letter} — ${day.label}`;
    setWorkoutName(name);
    setExercises(
      day.exercises.map(ex => ({
        id: generateId(),
        name: ex.name,
        sets: Array.from({ length: ex.sets }, () => ({ reps: ex.reps, weight: 0 })),
      }))
    );
    setShowModalityPicker(false);
    setShowNew(true);
  };

  const addExercise = (name: string) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExercises([...exercises, { id: generateId(), name, sets: [{ reps: 10, weight: 0 }] }]);
    setShowExercisePicker(false);
    setExerciseSearch('');
  };

  const addSet = (exIdx: number) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const updated = [...exercises];
    const lastSet = updated[exIdx].sets[updated[exIdx].sets.length - 1];
    updated[exIdx].sets.push({ ...lastSet });
    setExercises(updated);
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    const updated = [...exercises];
    if (updated[exIdx].sets.length <= 1) return;
    updated[exIdx].sets.splice(setIdx, 1);
    setExercises(updated);
  };

  const updateSet = (exIdx: number, setIdx: number, field: 'reps' | 'weight', value: string) => {
    const updated = [...exercises];
    updated[exIdx].sets[setIdx][field] = parseFloat(value) || 0;
    setExercises(updated);
  };

  const removeExercise = (exIdx: number) => {
    const updated = [...exercises];
    updated.splice(exIdx, 1);
    setExercises(updated);
  };

  const saveWorkout = async () => {
    if (exercises.length === 0) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const workout: Workout = {
      id: generateId(),
      date: getDateKey(),
      name: workoutName || `Treino ${todayWorkouts.length + 1}`,
      exercises,
    };
    await addWorkout(workout);
    setShowNew(false);
    setExercises([]);
    setWorkoutName('');
  };

  const handleFinishActive = async (duration: number) => {
    if (!activeWorkout) return;
    setSummaryDuration(duration);
    setActiveWorkout(null);
    setShowSummary(true);
  };

  const exerciseSections = useMemo(() => {
    const q = exerciseSearch.toLowerCase().trim();
    return EXERCISE_CATEGORIES
      .map(cat => ({
        title: cat.name,
        data: q ? cat.exercises.filter(e => e.name.toLowerCase().includes(q)) : cat.exercises,
      }))
      .filter(s => s.data.length > 0);
  }, [exerciseSearch]);

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={styles.container}>
      {/* Orange glow at top */}
      <LinearGradient
        colors={['rgba(255,107,44,0.08)', 'transparent']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.35 }}
      />

      <ScrollView
        contentContainerStyle={[styles.scroll, {
          paddingTop: insets.top + 16 + webTopInset,
          paddingBottom: 100 + (Platform.OS === 'web' ? 34 : 0),
        }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Treinos</Text>
            <Text style={styles.titleSub}>Seus planos de treino</Text>
          </View>
          <Pressable
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              openModalityPicker();
            }}
            style={styles.newBtn}
          >
            <Ionicons name="add" size={22} color="#fff" />
          </Pressable>
        </View>

        {/* Empty state */}
        {todayWorkouts.length === 0 && recentWorkouts.length === 0 && (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="barbell" size={36} color={Colors.dark.accent} />
            </View>
            <Text style={styles.emptyTitle}>Nenhum treino ainda</Text>
            <Text style={styles.emptyText}>Crie seu primeiro treino e acompanhe seu progresso</Text>
            <Pressable onPress={openModalityPicker} style={styles.emptyBtn}>
              <LinearGradient colors={['#FF6B2C', '#E55A20']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
              <Text style={styles.emptyBtnText}>Criar Treino</Text>
            </Pressable>
          </View>
        )}

        {todayWorkouts.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Hoje</Text>
            {todayWorkouts.map(w => (
              <WorkoutCard
                key={w.id}
                workout={w}
                onPress={() => setDetailWorkout(w)}
                onDelete={() => removeWorkout(w.id)}
                onStart={() => { setActiveWorkout(w); }}
                getGif={getExerciseGif}
              />
            ))}
          </>
        )}

        {recentWorkouts.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Recentes</Text>
            {recentWorkouts.map(w => (
              <WorkoutCard
                key={w.id}
                workout={w}
                onPress={() => setDetailWorkout(w)}
                onDelete={() => removeWorkout(w.id)}
                onStart={() => { setActiveWorkout(w); }}
                getGif={getExerciseGif}
              />
            ))}
          </>
        )}
      </ScrollView>

      {/* Workout Detail Modal */}
      <WorkoutDetailModal
        workout={detailWorkout}
        visible={!!detailWorkout}
        onClose={() => setDetailWorkout(null)}
        onStart={() => { setActiveWorkout(detailWorkout); setDetailWorkout(null); }}
        onDelete={() => {
          if (detailWorkout) { removeWorkout(detailWorkout.id); setDetailWorkout(null); }
        }}
        getGif={getExerciseGif}
      />

      {/* Active Workout Modal */}
      <ActiveWorkoutModal
        workout={activeWorkout}
        visible={!!activeWorkout}
        onFinish={handleFinishActive}
        onClose={() => setActiveWorkout(null)}
      />

      {/* Completion Summary Modal */}
      <Modal visible={showSummary} animationType="fade" transparent>
        <View style={sum.overlay}>
          <View style={sum.sheet}>
            <LinearGradient
              colors={['rgba(255,107,44,0.12)', 'transparent']}
              style={[StyleSheet.absoluteFill, { borderRadius: 28 }]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 0.5 }}
            />
            {/* Close */}
            <View style={sum.topRow}>
              <Pressable onPress={() => setShowSummary(false)} style={sum.closeBtn}>
                <Ionicons name="close" size={18} color={Colors.dark.textSecondary} />
              </Pressable>
              <Text style={sum.headerLabel}>RESUMO</Text>
              <View style={{ width: 36 }} />
            </View>

            {/* Badge */}
            <View style={sum.badgeWrap}>
              <View style={sum.badge}>
                <Ionicons name="checkmark" size={32} color={Colors.dark.accent} />
              </View>
            </View>

            <Text style={sum.title}>Treino concluído</Text>
            <Text style={sum.subtitle}>
              {new Date().toLocaleDateString('pt-BR', { weekday: 'long' })}, {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </Text>

            {/* Stats grid */}
            <View style={sum.grid}>
              <View style={sum.statCard}>
                <Ionicons name="timer-outline" size={20} color={Colors.dark.accent} />
                <Text style={sum.statValue}>
                  {Math.floor(summaryDuration / 3600) > 0
                    ? `${Math.floor(summaryDuration / 3600)}h ${Math.floor((summaryDuration % 3600) / 60)}m`
                    : `${Math.floor(summaryDuration / 60)}m`}
                </Text>
                <Text style={sum.statLabel}>DURAÇÃO</Text>
              </View>
              <View style={sum.statCard}>
                <Ionicons name="flame-outline" size={20} color={Colors.dark.accent} />
                <Text style={sum.statValue}>
                  {Math.round(summaryDuration / 60 * 8)}
                </Text>
                <Text style={sum.statLabel}>CALORIAS</Text>
              </View>
            </View>

            <Pressable
              onPress={() => setShowSummary(false)}
              style={({ pressed }) => [sum.saveBtn, pressed && { opacity: 0.88 }]}
            >
              <LinearGradient colors={['#FF6B2C', '#E55A20']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
              <Ionicons name="checkmark" size={18} color="#fff" />
              <Text style={sum.saveBtnText}>Salvar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ─── Modal: Modalidade de Treino ────────────────────────────────────── */}
      <Modal visible={showModalityPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 16 }]}>

            {/* Header */}
            <View style={styles.modalHeader}>
              {pickerStep === 'days' ? (
                <Pressable onPress={() => setPickerStep('modality')} style={styles.backBtn}>
                  <Ionicons name="chevron-back" size={24} color={Colors.dark.text} />
                </Pressable>
              ) : <View style={{ width: 32 }} />}
              <Text style={styles.modalTitle}>
                {pickerStep === 'modality' ? 'Modalidade de Treino' : selectedModality?.name ?? ''}
              </Text>
              <Pressable onPress={() => setShowModalityPicker(false)}>
                <Ionicons name="close" size={26} color={Colors.dark.text} />
              </Pressable>
            </View>

            {pickerStep === 'modality' ? (
              /* ── Step 1: choose modality ── */
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 32 }}>
                <Text style={styles.modalSubtitle}>Escolha como quer organizar seus treinos</Text>
                {WORKOUT_MODALITIES.map(mod => (
                  <Pressable
                    key={mod.id}
                    onPress={() => selectModality(mod)}
                    style={({ pressed }) => [styles.modalityCard, pressed && { opacity: 0.8 }]}
                  >
                    <View style={styles.modalityIconWrap}>
                      <Ionicons name={mod.icon as any} size={26} color={Colors.dark.accent} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={styles.modalityName}>{mod.name}</Text>
                        <View style={styles.modalityBadge}>
                          <Text style={styles.modalityBadgeText}>{mod.subtitle}</Text>
                        </View>
                      </View>
                      <Text style={styles.modalityDesc}>{mod.description}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Colors.dark.textTertiary} />
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              /* ── Step 2: choose day ── */
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 32 }}>
                <Text style={styles.modalSubtitle}>Selecione o dia para criar</Text>
                {selectedModality?.days.map(day => (
                  <Pressable
                    key={day.letter}
                    onPress={() => loadTemplateDay(selectedModality!, day)}
                    style={({ pressed }) => [styles.dayCard, pressed && { opacity: 0.8 }]}
                  >
                    <View style={styles.dayLetterBadge}>
                      <Text style={styles.dayLetterText}>{day.letter}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dayLabel}>{day.label}</Text>
                      <Text style={styles.dayExCount}>{day.exercises.length} exercícios</Text>
                    </View>
                    <View style={{ gap: 4, alignItems: 'flex-end' }}>
                      {day.exercises.slice(0, 3).map((ex, i) => (
                        <Text key={i} style={styles.dayExPreview} numberOfLines={1}>{ex.name}</Text>
                      ))}
                      {day.exercises.length > 3 && (
                        <Text style={styles.dayExPreview}>+{day.exercises.length - 3} mais</Text>
                      )}
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            )}

          </View>
        </View>
      </Modal>

      {/* ─── Modal: Novo Treino ─────────────────────────────────────────────── */}
      <Modal visible={showNew} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Novo Treino</Text>
              <Pressable onPress={() => { setShowNew(false); setExercises([]); setWorkoutName(''); }}>
                <Ionicons name="close" size={26} color={Colors.dark.text} />
              </Pressable>
            </View>

            <TextInput
              style={styles.workoutNameInput}
              value={workoutName}
              onChangeText={setWorkoutName}
              placeholder="Nome do treino (opcional)"
              placeholderTextColor={Colors.dark.textTertiary}
            />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 120 }}>
              {exercises.map((ex, exIdx) => (
                <View key={ex.id} style={styles.exerciseCard}>
                  <View style={styles.exerciseHeader}>
                    <View style={styles.exerciseHeaderLeft}>
                      {getExerciseGif(ex.name) && (
                        <Image source={getExerciseGif(ex.name)} style={styles.exerciseGif} />
                      )}
                      <Text style={styles.exerciseName}>{ex.name}</Text>
                    </View>
                    <Pressable onPress={() => removeExercise(exIdx)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={Colors.dark.danger} />
                    </Pressable>
                  </View>
                  <View style={styles.setHeader}>
                    <Text style={styles.setHeaderText}>Série</Text>
                    <Text style={styles.setHeaderText}>Reps</Text>
                    <Text style={styles.setHeaderText}>Peso (kg)</Text>
                    <View style={{ width: 24 }} />
                  </View>
                  {ex.sets.map((set, setIdx) => (
                    <View key={setIdx} style={styles.setRow}>
                      <View style={styles.setNumBadge}>
                        <Text style={styles.setNum}>{setIdx + 1}</Text>
                      </View>
                      <TextInput
                        style={styles.setInput}
                        value={set.reps.toString()}
                        onChangeText={v => updateSet(exIdx, setIdx, 'reps', v)}
                        keyboardType="number-pad"
                      />
                      <TextInput
                        style={styles.setInput}
                        value={set.weight.toString()}
                        onChangeText={v => updateSet(exIdx, setIdx, 'weight', v)}
                        keyboardType="decimal-pad"
                      />
                      <Pressable onPress={() => removeSet(exIdx, setIdx)} hitSlop={8}>
                        <Ionicons name="close-circle" size={20} color={Colors.dark.textTertiary} />
                      </Pressable>
                    </View>
                  ))}
                  <Pressable onPress={() => addSet(exIdx)} style={styles.addSetBtn}>
                    <Ionicons name="add" size={16} color={Colors.dark.accent} />
                    <Text style={styles.addSetText}>Adicionar série</Text>
                  </Pressable>
                </View>
              ))}

              <Pressable
                onPress={() => setShowExercisePicker(true)}
                style={({ pressed }) => [styles.addExerciseBtn, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="add-circle" size={22} color={Colors.dark.accent} />
                <Text style={styles.addExerciseText}>Adicionar Exercício</Text>
              </Pressable>
            </ScrollView>

            {exercises.length > 0 && (
              <View style={[styles.saveRow, { paddingBottom: Math.max(insets.bottom, 16) + (Platform.OS === 'web' ? 34 : 0) }]}>
                <Pressable onPress={saveWorkout} style={styles.saveBtn}>
                  <LinearGradient colors={['#FF6B2C', '#E55A20']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
                  <Ionicons name="checkmark" size={20} color="#fff" />
                  <Text style={styles.saveBtnText}>Salvar Treino</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* ─── Modal: Picker de Exercícios ──────────────────────────────────── */}
      <Modal visible={showExercisePicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Escolher Exercício</Text>
              <Pressable onPress={() => { setShowExercisePicker(false); setExerciseSearch(''); }}>
                <Ionicons name="close" size={26} color={Colors.dark.text} />
              </Pressable>
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color={Colors.dark.textTertiary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar exercícios..."
                placeholderTextColor={Colors.dark.textTertiary}
                value={exerciseSearch}
                onChangeText={setExerciseSearch}
              />
              {exerciseSearch.length > 0 && (
                <Pressable onPress={() => setExerciseSearch('')}>
                  <Ionicons name="close-circle" size={18} color={Colors.dark.textTertiary} />
                </Pressable>
              )}
            </View>

            <SectionList
              sections={exerciseSections}
              keyExtractor={item => item.name}
              renderSectionHeader={({ section }) => (
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionHeaderText}>{section.title}</Text>
                </View>
              )}
              renderItem={({ item }) => (
                <Pressable onPress={() => addExercise(item.name)} style={({ pressed }) => [styles.exerciseListItem, pressed && { opacity: 0.7 }]}>
                  {item.gif
                    ? <Image source={item.gif} style={styles.exerciseGifThumb} />
                    : (
                      <View style={styles.exerciseGifPlaceholder}>
                        <Ionicons name="barbell-outline" size={20} color={Colors.dark.textSecondary} />
                      </View>
                    )
                  }
                  <View style={styles.exerciseListInfo}>
                    <Text style={styles.exerciseListName}>{item.name}</Text>
                  </View>
                </Pressable>
              )}
              showsVerticalScrollIndicator={false}
              initialNumToRender={20}
              maxToRenderPerBatch={20}
              windowSize={10}
              stickySectionHeadersEnabled={false}
            />

            {exerciseSearch.trim().length > 0 && exerciseSections.length === 0 && (
              <Pressable onPress={() => addExercise(exerciseSearch.trim())} style={[styles.addExerciseBtn, { marginVertical: 16 }]}>
                <Ionicons name="add-circle" size={22} color={Colors.dark.accent} />
                <Text style={styles.addExerciseText}>Adicionar: "{exerciseSearch.trim()}"</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── WorkoutCard ─────────────────────────────────────────────────────────────

function WorkoutCard({
  workout, onPress, onDelete, onStart, getGif,
}: {
  workout: Workout;
  onPress: () => void;
  onDelete: () => void;
  onStart: () => void;
  getGif: (name: string) => any;
}) {
  const totalSets = workout.exercises.reduce((s, e) => s + e.sets.length, 0);
  const isToday = workout.date === getDateKey();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.workoutCard, pressed && { opacity: 0.88 }]}
    >
      {/* Card Header */}
      <View style={styles.workoutHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.workoutName}>{workout.name}</Text>
          <Text style={styles.workoutMeta}>
            {workout.exercises.length} exercício{workout.exercises.length !== 1 ? 's' : ''} · {totalSets} séries
            {workout.duration ? ` · ${Math.round(workout.duration / 60)}m` : ''}
          </Text>
        </View>
        <View style={styles.workoutActions}>
          <Pressable onPress={onStart} hitSlop={8} style={styles.playBtn}>
            <Ionicons name="play" size={14} color={Colors.dark.accent} />
          </Pressable>
          <Pressable onPress={onDelete} hitSlop={8} style={styles.actionBtn}>
            <Ionicons name="trash-outline" size={16} color={Colors.dark.textTertiary} />
          </Pressable>
        </View>
      </View>

      {/* Exercise chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.exerciseChipsRow}>
        {workout.exercises.slice(0, 4).map((ex) => (
          <View key={ex.id} style={styles.exerciseChip}>
            {getGif(ex.name) && <Image source={getGif(ex.name)} style={styles.chipGif} />}
            <Text style={styles.chipExName} numberOfLines={1}>{ex.name}</Text>
          </View>
        ))}
        {workout.exercises.length > 4 && (
          <View style={[styles.exerciseChip, { paddingHorizontal: 10 }]}>
            <Text style={styles.chipExName}>+{workout.exercises.length - 4}</Text>
          </View>
        )}
      </ScrollView>
    </Pressable>
  );
}

// ─── Summary modal styles ────────────────────────────────────────────────────

const sum = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center' },
  sheet: {
    width: '88%', backgroundColor: Colors.dark.background,
    borderRadius: 28, padding: 24, overflow: 'hidden', gap: 8,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  closeBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.dark.surface, alignItems: 'center', justifyContent: 'center',
  },
  headerLabel: { fontSize: 11, fontFamily: 'Rubik_700Bold', color: Colors.dark.textTertiary, letterSpacing: 2 },
  badgeWrap: { alignItems: 'center', marginVertical: 16 },
  badge: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.dark.accentDim,
    borderWidth: 2, borderColor: Colors.dark.accentGlow,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 24, fontFamily: 'Rubik_700Bold', color: Colors.dark.text, textAlign: 'center' },
  subtitle: { fontSize: 13, fontFamily: 'Rubik_400Regular', color: Colors.dark.textSecondary, textAlign: 'center' },
  grid: { flexDirection: 'row', gap: 12, marginTop: 12 },
  statCard: {
    flex: 1, backgroundColor: Colors.dark.surface, borderRadius: 16, padding: 16,
    alignItems: 'center', gap: 6, borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  statValue: { fontSize: 22, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  statLabel: { fontSize: 9, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.textTertiary, letterSpacing: 1 },
  saveBtn: {
    height: 52, borderRadius: 26, overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 12,
  },
  saveBtnText: { fontSize: 16, fontFamily: 'Rubik_600SemiBold', color: '#fff' },
});

// ─── Main styles ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  scroll: { paddingHorizontal: 20, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  title: { fontSize: 28, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  titleSub: { fontSize: 13, fontFamily: 'Rubik_400Regular', color: Colors.dark.textTertiary, marginTop: 2 },
  newBtn: {
    width: 42, height: 42, borderRadius: 13,
    backgroundColor: Colors.dark.accent, alignItems: 'center', justifyContent: 'center',
  },
  sectionTitle: { fontSize: 13, fontFamily: 'Rubik_700Bold', color: Colors.dark.textTertiary, letterSpacing: 1, marginTop: 4 },
  emptyState: { alignItems: 'center', gap: 12, paddingTop: 80, paddingHorizontal: 20 },
  emptyIcon: {
    width: 80, height: 80, borderRadius: 24, backgroundColor: Colors.dark.accentDim,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  emptyTitle: { fontSize: 20, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  emptyText: { fontSize: 14, fontFamily: 'Rubik_400Regular', color: Colors.dark.textTertiary, textAlign: 'center' },
  emptyBtn: {
    height: 52, width: 160, borderRadius: 26, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', marginTop: 8,
  },
  emptyBtnText: { fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: '#fff' },

  // Workout Card
  workoutCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 20,
    padding: 16, borderWidth: 1, borderColor: Colors.dark.surfaceBorder, gap: 12,
  },
  workoutHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  workoutName: { fontSize: 17, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  workoutMeta: { fontSize: 12, fontFamily: 'Rubik_400Regular', color: Colors.dark.textTertiary, marginTop: 3 },
  workoutActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  playBtn: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: Colors.dark.accentDim, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.dark.accentGlow,
  },
  actionBtn: { padding: 4 },
  exerciseChipsRow: { gap: 8 },
  exerciseChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.dark.card, borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 6,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  chipGif: { width: 20, height: 20, borderRadius: 4 },
  chipExName: { fontSize: 12, fontFamily: 'Rubik_500Medium', color: Colors.dark.textSecondary, maxWidth: 110 },

  // New workout modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  modalContent: {
    flex: 1, backgroundColor: Colors.dark.background,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    marginTop: 40, paddingHorizontal: 20,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 22, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  modalSubtitle: { fontSize: 13, fontFamily: 'Rubik_400Regular', color: Colors.dark.textSecondary, marginBottom: 4 },
  backBtn: { padding: 4 },
  // Modality picker cards
  modalityCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: Colors.dark.surface, borderRadius: 18,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
    padding: 16,
  },
  modalityIconWrap: {
    width: 52, height: 52, borderRadius: 16,
    backgroundColor: Colors.dark.accentDim,
    alignItems: 'center', justifyContent: 'center',
  },
  modalityName: { fontSize: 16, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.text },
  modalityBadge: {
    backgroundColor: Colors.dark.accentDim, borderRadius: 20,
    paddingHorizontal: 8, paddingVertical: 2,
  },
  modalityBadgeText: { fontSize: 10, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.accent },
  modalityDesc: { fontSize: 12, fontFamily: 'Rubik_400Regular', color: Colors.dark.textSecondary, lineHeight: 17 },
  // Day picker cards
  dayCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: Colors.dark.surface, borderRadius: 18,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
    padding: 16,
  },
  dayLetterBadge: {
    width: 48, height: 48, borderRadius: 14,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  dayLetterText: { fontSize: 18, fontFamily: 'Rubik_700Bold', color: '#fff' },
  dayLabel: { fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.text },
  dayExCount: { fontSize: 12, fontFamily: 'Rubik_400Regular', color: Colors.dark.textSecondary },
  dayExPreview: { fontSize: 11, fontFamily: 'Rubik_400Regular', color: Colors.dark.textTertiary, maxWidth: 130 },
  workoutNameInput: {
    backgroundColor: Colors.dark.surface, borderRadius: 14,
    paddingHorizontal: 14, height: 48,
    fontSize: 15, fontFamily: 'Rubik_400Regular', color: Colors.dark.text,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder, marginBottom: 12,
  },
  exerciseCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 18, padding: 14, gap: 8,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  exerciseHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  exerciseHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  exerciseGif: { width: 56, height: 56, borderRadius: 10 },
  exerciseName: { fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.text, flex: 1 },
  setHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  setHeaderText: { flex: 1, fontSize: 10, fontFamily: 'Rubik_500Medium', color: Colors.dark.textTertiary, textAlign: 'center' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  setNumBadge: {
    width: 26, height: 26, borderRadius: 8, backgroundColor: Colors.dark.card,
    alignItems: 'center', justifyContent: 'center',
  },
  setNum: { fontSize: 12, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.textTertiary },
  setInput: {
    flex: 1, height: 40, backgroundColor: Colors.dark.card, borderRadius: 10,
    textAlign: 'center', fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.text,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  addSetBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
    paddingVertical: 8, borderTopWidth: 1, borderTopColor: Colors.dark.surfaceBorder,
  },
  addSetText: { fontSize: 13, fontFamily: 'Rubik_500Medium', color: Colors.dark.accent },
  addExerciseBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 16, backgroundColor: Colors.dark.accentDim,
    borderWidth: 1, borderColor: Colors.dark.accentGlow,
  },
  addExerciseText: { fontSize: 15, fontFamily: 'Rubik_500Medium', color: Colors.dark.accent },
  saveRow: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: 20, paddingTop: 12, backgroundColor: Colors.dark.background,
  },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 56, borderRadius: 28, overflow: 'hidden',
  },
  saveBtnText: { fontSize: 17, fontFamily: 'Rubik_600SemiBold', color: '#fff' },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.dark.surface, borderRadius: 14,
    paddingHorizontal: 12, height: 46, borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: 'Rubik_400Regular', color: Colors.dark.text },
  sectionHeader: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginTop: 4,
    backgroundColor: Colors.dark.background,
  },
  sectionHeaderText: {
    fontSize: 12,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  exerciseListItem: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.dark.surfaceBorder, height: 108,
  },
  exerciseGifThumb: { width: 88, height: 88, borderRadius: 14 },
  exerciseGifPlaceholder: {
    width: 88, height: 88, borderRadius: 14,
    backgroundColor: Colors.dark.surface, alignItems: 'center', justifyContent: 'center',
  },
  exerciseListInfo: { flex: 1, gap: 4 },
  exerciseListName: { fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.text, flexWrap: 'wrap' },
  exerciseListCategory: { fontSize: 12, fontFamily: 'Rubik_400Regular', color: Colors.dark.textTertiary },
});
