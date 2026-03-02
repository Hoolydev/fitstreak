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
  const [repsInput, setRepsInput] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [rpeInput, setRpeInput] = useState('');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!visible || !workout) return;
    // Initialize
    setElapsed(0);
    setPaused(false);
    setExIdx(0);
    setSetIdx(0);
    const init: ActiveExercise[] = workout.exercises.map(ex => ({
      exercise: ex,
      completedSets: ex.sets.map(s => ({ reps: s.reps, weight: s.weight, done: false })),
    }));
    setActiveExercises(init);
    if (init[0]?.completedSets[0]) {
      setRepsInput(init[0].completedSets[0].reps.toString());
      setWeightInput(init[0].completedSets[0].weight.toString());
      setRpeInput('');
    }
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
  const nextExercise = activeExercises[exIdx + 1];
  const totalSets = currentExercise?.completedSets.length ?? 0;
  const doneSets = currentExercise?.completedSets.filter(s => s.done).length ?? 0;
  const remainingExercises = activeExercises.length - exIdx - 1;

  const completeSet = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const updated = activeExercises.map((ae, i) => {
      if (i !== exIdx) return ae;
      return {
        ...ae,
        completedSets: ae.completedSets.map((cs, si) =>
          si === setIdx
            ? { reps: parseInt(repsInput) || cs.reps, weight: parseFloat(weightInput) || cs.weight, done: true }
            : cs
        ),
      };
    });
    setActiveExercises(updated);

    const nextSetIdx = setIdx + 1;
    if (nextSetIdx < totalSets) {
      setSetIdx(nextSetIdx);
      const nextSet = updated[exIdx].completedSets[nextSetIdx];
      setRepsInput(nextSet.reps.toString());
      setWeightInput(nextSet.weight.toString());
      setRpeInput('');
    }
  };

  const nextExerciseAction = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const nextIdx = exIdx + 1;
    if (nextIdx >= activeExercises.length) {
      onFinish(elapsed);
      return;
    }
    setExIdx(nextIdx);
    setSetIdx(0);
    const nextEx = activeExercises[nextIdx];
    if (nextEx?.completedSets[0]) {
      setRepsInput(nextEx.completedSets[0].reps.toString());
      setWeightInput(nextEx.completedSets[0].weight.toString());
      setRpeInput('');
    }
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
          colors={['rgba(255,107,44,0.10)', 'transparent']}
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.35 }}
        />

        {/* Timer Bar */}
        <View style={aw.timerBar}>
          <Pressable onPress={onClose} style={aw.timerBtn}>
            <Ionicons name="chevron-down" size={20} color={Colors.dark.textSecondary} />
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={aw.timerLabel}>TEMPO DECORRIDO</Text>
            <Text style={aw.timerText}>{formatTimer(elapsed)}</Text>
          </View>
          <Pressable onPress={() => setPaused(p => !p)} style={[aw.timerBtn, { backgroundColor: Colors.dark.accentDim }]}>
            <Ionicons name={paused ? 'play' : 'pause'} size={18} color={Colors.dark.accent} />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={aw.scroll}>
          {/* Current Exercise Card */}
          {currentExercise && (
            <View style={aw.exerciseCard}>
              <View style={aw.exCardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={aw.exName}>{currentExercise.exercise.name}</Text>
                  <View style={aw.exBadge}>
                    <Ionicons name="barbell" size={12} color={Colors.dark.accent} />
                    <Text style={aw.exBadgeText}>
                      Série {setIdx + 1} de {totalSets}
                    </Text>
                    {doneSets > 0 && (
                      <Text style={aw.exBadgeGray}>  ·  Última: {currentExercise.completedSets[setIdx > 0 ? setIdx - 1 : 0].weight}kg × {currentExercise.completedSets[setIdx > 0 ? setIdx - 1 : 0].reps}</Text>
                    )}
                  </View>
                </View>
                <Pressable style={aw.infoBtn}>
                  <Ionicons name="information-circle" size={22} color={Colors.dark.textTertiary} />
                </Pressable>
              </View>

              {/* Input Grid */}
              <View style={aw.inputGrid}>
                <View style={aw.inputCol}>
                  <Text style={aw.inputLabel}>CARGA (KG)</Text>
                  <TextInput
                    style={aw.inputBox}
                    value={weightInput}
                    onChangeText={setWeightInput}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                  />
                </View>
                <View style={aw.inputCol}>
                  <Text style={aw.inputLabel}>REPS</Text>
                  <TextInput
                    style={aw.inputBox}
                    value={repsInput}
                    onChangeText={setRepsInput}
                    keyboardType="number-pad"
                    selectTextOnFocus
                  />
                </View>
                <View style={aw.inputCol}>
                  <Text style={aw.inputLabel}>RPE</Text>
                  <TextInput
                    style={aw.inputBox}
                    value={rpeInput}
                    onChangeText={setRpeInput}
                    keyboardType="number-pad"
                    placeholder="—"
                    placeholderTextColor={Colors.dark.textTertiary}
                    selectTextOnFocus
                  />
                </View>
              </View>

              {/* Action Buttons */}
              <View style={aw.actionRow}>
                <Pressable
                  onPress={() => nextExerciseAction()}
                  style={({ pressed }) => [aw.skipBtn, pressed && { opacity: 0.8 }]}
                >
                  <Text style={aw.skipBtnText}>Pular</Text>
                </Pressable>
                <Pressable
                  onPress={completeSet}
                  style={({ pressed }) => [aw.completeBtn, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name="checkmark" size={18} color="#1A1A1A" />
                  <Text style={aw.completeBtnText}>Concluir série</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Próximo exercício */}
          {nextExercise && (
            <View style={aw.nextSection}>
              <View style={aw.nextHeader}>
                <Text style={aw.nextLabel}>PRÓXIMO</Text>
                <Text style={aw.nextCount}>{remainingExercises} exercício{remainingExercises !== 1 ? 's' : ''} restante{remainingExercises !== 1 ? 's' : ''}</Text>
              </View>
              <Pressable onPress={nextExerciseAction} style={aw.nextCard}>
                <View style={aw.nextIcon}>
                  <Ionicons name="barbell-outline" size={20} color={Colors.dark.textSecondary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={aw.nextExName}>{nextExercise.exercise.name}</Text>
                  <Text style={aw.nextExSets}>
                    {nextExercise.completedSets.length} Séries · {nextExercise.completedSets[0]?.reps}–{nextExercise.completedSets[nextExercise.completedSets.length - 1]?.reps} Reps
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.dark.textTertiary} />
              </Pressable>
            </View>
          )}
        </ScrollView>

        {/* Finish Button */}
        <View style={[aw.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Pressable
            onPress={handleFinish}
            style={({ pressed }) => [aw.finishBtn, pressed && { opacity: 0.88 }]}
          >
            <LinearGradient
              colors={['#FF6B2C', '#E55A20']}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <Ionicons name="flag" size={18} color="#fff" />
            <Text style={aw.finishBtnText}>Finalizar treino</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const aw = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  timerBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
  },
  timerBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.dark.surface, alignItems: 'center', justifyContent: 'center',
  },
  timerLabel: {
    fontSize: 10, fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.accent, letterSpacing: 1.5,
  },
  timerText: {
    fontSize: 28, fontFamily: 'Rubik_700Bold', color: Colors.dark.text, marginTop: 2,
  },
  scroll: { paddingHorizontal: 20, paddingBottom: 24, gap: 20 },
  exerciseCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 24, padding: 20,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
    gap: 16,
  },
  exCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  exName: { fontSize: 22, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  exBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    marginTop: 6,
    backgroundColor: Colors.dark.accentDim,
    alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
  },
  exBadgeText: { fontSize: 12, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.accent },
  exBadgeGray: { fontSize: 12, fontFamily: 'Rubik_400Regular', color: Colors.dark.textSecondary },
  infoBtn: { padding: 4 },
  inputGrid: { flexDirection: 'row', gap: 10 },
  inputCol: { flex: 1, gap: 6 },
  inputLabel: {
    fontSize: 10, fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textTertiary, textAlign: 'center', letterSpacing: 1,
  },
  inputBox: {
    backgroundColor: Colors.dark.card, borderRadius: 14,
    paddingVertical: 14, textAlign: 'center',
    fontSize: 22, fontFamily: 'Rubik_700Bold', color: Colors.dark.text,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  actionRow: { flexDirection: 'row', gap: 10 },
  skipBtn: {
    flex: 1, height: 52, borderRadius: 14,
    backgroundColor: Colors.dark.card, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  skipBtnText: { fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.textSecondary },
  completeBtn: {
    flex: 2, height: 52, borderRadius: 14,
    backgroundColor: '#FFFFFF', flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  completeBtnText: { fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: '#1A1A1A' },
  nextSection: { gap: 10 },
  nextHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nextLabel: {
    fontSize: 10, fontFamily: 'Rubik_700Bold',
    color: Colors.dark.textTertiary, letterSpacing: 1.5,
  },
  nextCount: { fontSize: 12, fontFamily: 'Rubik_400Regular', color: Colors.dark.textTertiary },
  nextCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.dark.surface, borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  nextIcon: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: Colors.dark.card, alignItems: 'center', justifyContent: 'center',
  },
  nextExName: { fontSize: 15, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.text },
  nextExSets: { fontSize: 12, fontFamily: 'Rubik_400Regular', color: Colors.dark.textTertiary, marginTop: 2 },
  footer: { paddingHorizontal: 20, paddingTop: 12 },
  finishBtn: {
    height: 56, borderRadius: 28, overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  finishBtnText: { fontSize: 17, fontFamily: 'Rubik_600SemiBold', color: '#fff' },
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
    setSelectedCategory(null);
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
              keyExtractor={item => item.category + '/' + item.name}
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
