import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Modal, FlatList, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { useApp } from '@/lib/context';
import { Workout, WorkoutExercise, COMMON_EXERCISES, generateId, getDateKey } from '@/lib/storage';

export default function WorkoutScreen() {
  const insets = useSafeAreaInsets();
  const { workouts, addWorkout, removeWorkout } = useApp();
  const [showNew, setShowNew] = useState(false);
  const [workoutName, setWorkoutName] = useState('');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const [showExercisePicker, setShowExercisePicker] = useState(false);
  const [exerciseSearch, setExerciseSearch] = useState('');

  const todayWorkouts = workouts.filter(w => w.date === getDateKey());
  const recentWorkouts = workouts
    .filter(w => w.date !== getDateKey())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10);

  const addExercise = (name: string) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExercises([...exercises, {
      id: generateId(),
      name,
      sets: [{ reps: 10, weight: 0 }],
    }]);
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
      name: workoutName || `Workout ${todayWorkouts.length + 1}`,
      exercises,
    };
    await addWorkout(workout);
    setShowNew(false);
    setExercises([]);
    setWorkoutName('');
  };

  const duplicateWorkout = (w: Workout) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setWorkoutName(w.name);
    setExercises(w.exercises.map(e => ({
      ...e,
      id: generateId(),
      sets: e.sets.map(s => ({ ...s })),
    })));
    setShowNew(true);
  };

  const filteredExercises = exerciseSearch.length > 0
    ? COMMON_EXERCISES.filter(e => e.toLowerCase().includes(exerciseSearch.toLowerCase()))
    : COMMON_EXERCISES;

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8 + webTopInset, paddingBottom: 100 + (Platform.OS === 'web' ? 34 : 0) }]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.headerRow}>
          <Text style={styles.title}>Workouts</Text>
          <Pressable
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowNew(true);
            }}
            style={styles.newBtn}
          >
            <Ionicons name="add" size={22} color="#000" />
          </Pressable>
        </View>

        {todayWorkouts.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Today</Text>
            {todayWorkouts.map(w => (
              <WorkoutCard key={w.id} workout={w} onDelete={() => removeWorkout(w.id)} onDuplicate={() => duplicateWorkout(w)} />
            ))}
          </>
        )}

        {todayWorkouts.length === 0 && recentWorkouts.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="barbell" size={48} color={Colors.dark.textTertiary} />
            <Text style={styles.emptyTitle}>No workouts yet</Text>
            <Text style={styles.emptyText}>Start your first workout to track your progress</Text>
          </View>
        )}

        {recentWorkouts.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Recent</Text>
            {recentWorkouts.map(w => (
              <WorkoutCard key={w.id} workout={w} onDelete={() => removeWorkout(w.id)} onDuplicate={() => duplicateWorkout(w)} />
            ))}
          </>
        )}
      </ScrollView>

      <Modal visible={showNew} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Workout</Text>
              <Pressable onPress={() => { setShowNew(false); setExercises([]); setWorkoutName(''); }}>
                <Ionicons name="close" size={28} color={Colors.dark.text} />
              </Pressable>
            </View>

            <TextInput
              style={styles.workoutNameInput}
              value={workoutName}
              onChangeText={setWorkoutName}
              placeholder="Workout name (optional)"
              placeholderTextColor={Colors.dark.textTertiary}
            />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 120 }}>
              {exercises.map((ex, exIdx) => (
                <GlassCard key={ex.id} style={styles.exerciseCard}>
                  <View style={styles.exerciseHeader}>
                    <Text style={styles.exerciseName}>{ex.name}</Text>
                    <Pressable onPress={() => removeExercise(exIdx)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={Colors.dark.danger} />
                    </Pressable>
                  </View>
                  <View style={styles.setHeader}>
                    <Text style={styles.setHeaderText}>Set</Text>
                    <Text style={styles.setHeaderText}>Reps</Text>
                    <Text style={styles.setHeaderText}>Weight (kg)</Text>
                    <View style={{ width: 24 }} />
                  </View>
                  {ex.sets.map((set, setIdx) => (
                    <View key={setIdx} style={styles.setRow}>
                      <Text style={styles.setNum}>{setIdx + 1}</Text>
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
                    <Text style={styles.addSetText}>Add set</Text>
                  </Pressable>
                </GlassCard>
              ))}

              <Pressable
                onPress={() => setShowExercisePicker(true)}
                style={({ pressed }) => [styles.addExerciseBtn, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="add-circle" size={22} color={Colors.dark.accent} />
                <Text style={styles.addExerciseText}>Add Exercise</Text>
              </Pressable>
            </ScrollView>

            {exercises.length > 0 && (
              <View style={[styles.saveRow, { paddingBottom: Math.max(insets.bottom, 16) + (Platform.OS === 'web' ? 34 : 0) }]}>
                <Pressable onPress={saveWorkout} style={styles.saveBtn}>
                  <Ionicons name="checkmark" size={22} color="#000" />
                  <Text style={styles.saveBtnText}>Save Workout</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showExercisePicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choose Exercise</Text>
              <Pressable onPress={() => { setShowExercisePicker(false); setExerciseSearch(''); }}>
                <Ionicons name="close" size={28} color={Colors.dark.text} />
              </Pressable>
            </View>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color={Colors.dark.textTertiary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search exercises..."
                placeholderTextColor={Colors.dark.textTertiary}
                value={exerciseSearch}
                onChangeText={setExerciseSearch}
                autoFocus
              />
            </View>
            <FlatList
              data={filteredExercises}
              keyExtractor={item => item}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => addExercise(item)}
                  style={({ pressed }) => [styles.exerciseListItem, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="barbell-outline" size={20} color={Colors.dark.textSecondary} />
                  <Text style={styles.exerciseListName}>{item}</Text>
                </Pressable>
              )}
              showsVerticalScrollIndicator={false}
            />
            <Pressable
              onPress={() => {
                if (exerciseSearch.trim()) {
                  addExercise(exerciseSearch.trim());
                }
              }}
              style={[styles.addExerciseBtn, { marginVertical: 16 }]}
            >
              <Ionicons name="add-circle" size={22} color={Colors.dark.accent} />
              <Text style={styles.addExerciseText}>Add custom: "{exerciseSearch || '...'}"</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function WorkoutCard({ workout, onDelete, onDuplicate }: { workout: Workout; onDelete: () => void; onDuplicate: () => void }) {
  const totalSets = workout.exercises.reduce((s, e) => s + e.sets.length, 0);

  return (
    <GlassCard style={styles.workoutCard}>
      <View style={styles.workoutHeader}>
        <View>
          <Text style={styles.workoutName}>{workout.name}</Text>
          <Text style={styles.workoutMeta}>
            {workout.exercises.length} exercises {'\u00B7'} {totalSets} sets
          </Text>
        </View>
        <View style={styles.workoutActions}>
          <Pressable onPress={onDuplicate} hitSlop={8} style={styles.actionBtn}>
            <Ionicons name="copy-outline" size={18} color={Colors.dark.textSecondary} />
          </Pressable>
          <Pressable onPress={onDelete} hitSlop={8} style={styles.actionBtn}>
            <Ionicons name="trash-outline" size={18} color={Colors.dark.danger} />
          </Pressable>
        </View>
      </View>
      {workout.exercises.map(ex => (
        <View key={ex.id} style={styles.exSummary}>
          <Text style={styles.exSummaryName}>{ex.name}</Text>
          <Text style={styles.exSummarySets}>
            {ex.sets.map((s, i) => `${s.reps}x${s.weight}kg`).join(', ')}
          </Text>
        </View>
      ))}
    </GlassCard>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
  },
  newBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textSecondary,
    marginTop: 4,
  },
  emptyState: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 80,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    textAlign: 'center',
  },
  workoutCard: {
    gap: 8,
  },
  workoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  workoutName: {
    fontSize: 17,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  workoutMeta: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    marginTop: 2,
  },
  workoutActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    padding: 4,
  },
  exSummary: {
    paddingVertical: 4,
  },
  exSummaryName: {
    fontSize: 14,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  exSummarySets: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  modalContent: {
    flex: 1,
    backgroundColor: Colors.dark.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: 40,
    paddingHorizontal: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
  },
  workoutNameInput: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 15,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    marginBottom: 12,
  },
  exerciseCard: {
    gap: 8,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  exerciseName: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  setHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  setHeaderText: {
    flex: 1,
    fontSize: 11,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textTertiary,
    textAlign: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  setNum: {
    width: 24,
    fontSize: 14,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textTertiary,
    textAlign: 'center',
  },
  setInput: {
    flex: 1,
    height: 38,
    backgroundColor: Colors.dark.surface,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.surfaceBorder,
  },
  addSetText: {
    fontSize: 13,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.accent,
  },
  addExerciseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: Colors.dark.accentDim,
    borderWidth: 1,
    borderColor: Colors.dark.accent + '30',
  },
  addExerciseText: {
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.accent,
  },
  saveRow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: Colors.dark.background,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.dark.accent,
  },
  saveBtnText: {
    fontSize: 17,
    fontFamily: 'Rubik_600SemiBold',
    color: '#000',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.text,
  },
  exerciseListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.surfaceBorder,
  },
  exerciseListName: {
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
});
