import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Modal, FlatList, Platform, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { useApp } from '@/lib/context';
import { FoodItem, MealEntry, COMMON_FOODS, generateId, getDateKey } from '@/lib/storage';

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

const MEAL_ICONS: Record<MealType, string> = {
  breakfast: 'sunny',
  lunch: 'restaurant',
  dinner: 'moon',
  snack: 'nutrition',
};

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

export default function DiaryScreen() {
  const insets = useSafeAreaInsets();
  const { profile, todayMeals, addMeal, removeMeal, customFoods, addCustomFood } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [selectedMealType, setSelectedMealType] = useState<MealType>('breakfast');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [servings, setServings] = useState('1');
  const [customName, setCustomName] = useState('');
  const [customCals, setCustomCals] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customServing, setCustomServing] = useState('100');
  const [customUnit, setCustomUnit] = useState('g');

  if (!profile) return null;

  const mealTypes: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

  const getMealItems = (type: MealType) => todayMeals.filter(m => m.mealType === type);
  const getMealCals = (type: MealType) => getMealItems(type).reduce((s, m) => s + m.food.calories * m.servings, 0);

  const totalCals = todayMeals.reduce((s, m) => s + m.food.calories * m.servings, 0);

  const allFoods = [...COMMON_FOODS, ...customFoods];
  const filteredFoods = searchQuery.length > 0
    ? allFoods.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : allFoods;

  const openAdd = (type: MealType) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedMealType(type);
    setSearchQuery('');
    setSelectedFood(null);
    setServings('1');
    setShowAddModal(true);
  };

  const selectFood = (food: FoodItem) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedFood(food);
    setServings('1');
  };

  const confirmAdd = async () => {
    if (!selectedFood) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const entry: MealEntry = {
      id: generateId(),
      date: getDateKey(),
      mealType: selectedMealType,
      food: selectedFood,
      servings: parseFloat(servings) || 1,
    };
    await addMeal(entry);
    setShowAddModal(false);
    setSelectedFood(null);
  };

  const handleDelete = (id: string) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    removeMeal(id);
  };

  const saveCustom = async () => {
    if (!customName || !customCals) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const food: FoodItem = {
      id: generateId(),
      name: customName,
      calories: parseFloat(customCals) || 0,
      protein: parseFloat(customProtein) || 0,
      carbs: parseFloat(customCarbs) || 0,
      fat: parseFloat(customFat) || 0,
      servingSize: parseFloat(customServing) || 100,
      servingUnit: customUnit || 'g',
      isCustom: true,
    };
    await addCustomFood(food);
    setCustomName('');
    setCustomCals('');
    setCustomProtein('');
    setCustomCarbs('');
    setCustomFat('');
    setShowCustomModal(false);
    setShowAddModal(true);
  };

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8 + webTopInset, paddingBottom: 100 + (Platform.OS === 'web' ? 34 : 0) }]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Text style={styles.title}>Food Diary</Text>
        <Text style={styles.subtitle}>
          {Math.round(totalCals)} / {profile.targetCalories} kcal today
        </Text>

        {mealTypes.map(type => (
          <GlassCard key={type} style={styles.mealCard}>
            <View style={styles.mealHeader}>
              <View style={styles.mealTitleRow}>
                <Ionicons name={MEAL_ICONS[type] as any} size={20} color={Colors.dark.accent} />
                <Text style={styles.mealTitle}>{MEAL_LABELS[type]}</Text>
              </View>
              <Text style={styles.mealCals}>{Math.round(getMealCals(type))} kcal</Text>
            </View>
            {getMealItems(type).map(item => (
              <View key={item.id} style={styles.foodItem}>
                <View style={styles.foodInfo}>
                  <Text style={styles.foodName} numberOfLines={1}>{item.food.name}</Text>
                  <Text style={styles.foodMacros}>
                    {Math.round(item.food.calories * item.servings)} kcal
                    {' \u00B7 '}P: {Math.round(item.food.protein * item.servings)}g
                    {' \u00B7 '}C: {Math.round(item.food.carbs * item.servings)}g
                    {' \u00B7 '}F: {Math.round(item.food.fat * item.servings)}g
                  </Text>
                </View>
                <Pressable onPress={() => handleDelete(item.id)} hitSlop={8}>
                  <Ionicons name="close-circle" size={22} color={Colors.dark.textTertiary} />
                </Pressable>
              </View>
            ))}
            <Pressable
              onPress={() => openAdd(type)}
              style={({ pressed }) => [styles.addFoodBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="add" size={18} color={Colors.dark.accent} />
              <Text style={styles.addFoodText}>Add food</Text>
            </Pressable>
          </GlassCard>
        ))}
      </ScrollView>

      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Add to {MEAL_LABELS[selectedMealType]}
              </Text>
              <Pressable onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={28} color={Colors.dark.text} />
              </Pressable>
            </View>

            {selectedFood ? (
              <View style={styles.confirmSection}>
                <GlassCard>
                  <Text style={styles.selectedFoodName}>{selectedFood.name}</Text>
                  <Text style={styles.selectedFoodInfo}>
                    Per {selectedFood.servingSize}{selectedFood.servingUnit}:
                    {' '}{selectedFood.calories} kcal
                    {' \u00B7 P: '}{selectedFood.protein}g
                    {' \u00B7 C: '}{selectedFood.carbs}g
                    {' \u00B7 F: '}{selectedFood.fat}g
                  </Text>
                </GlassCard>
                <View style={styles.servingRow}>
                  <Text style={styles.servingLabel}>Servings</Text>
                  <View style={styles.servingInput}>
                    <Pressable onPress={() => {
                      const v = Math.max(0.5, (parseFloat(servings) || 1) - 0.5);
                      setServings(v.toString());
                    }}>
                      <Ionicons name="remove-circle" size={32} color={Colors.dark.accent} />
                    </Pressable>
                    <TextInput
                      style={styles.servingValue}
                      value={servings}
                      onChangeText={setServings}
                      keyboardType="decimal-pad"
                    />
                    <Pressable onPress={() => {
                      const v = (parseFloat(servings) || 1) + 0.5;
                      setServings(v.toString());
                    }}>
                      <Ionicons name="add-circle" size={32} color={Colors.dark.accent} />
                    </Pressable>
                  </View>
                </View>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalValue}>
                    {Math.round(selectedFood.calories * (parseFloat(servings) || 1))} kcal
                  </Text>
                </View>
                <View style={styles.confirmBtns}>
                  <Pressable onPress={() => setSelectedFood(null)} style={styles.cancelBtn}>
                    <Text style={styles.cancelBtnText}>Back</Text>
                  </Pressable>
                  <Pressable onPress={confirmAdd} style={styles.confirmBtn}>
                    <Ionicons name="checkmark" size={20} color="#000" />
                    <Text style={styles.confirmBtnText}>Add</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.searchRow}>
                  <View style={styles.searchBox}>
                    <Ionicons name="search" size={18} color={Colors.dark.textTertiary} />
                    <TextInput
                      style={styles.searchInput}
                      placeholder="Search foods..."
                      placeholderTextColor={Colors.dark.textTertiary}
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      autoFocus
                    />
                    {searchQuery.length > 0 && (
                      <Pressable onPress={() => setSearchQuery('')}>
                        <Ionicons name="close-circle" size={18} color={Colors.dark.textTertiary} />
                      </Pressable>
                    )}
                  </View>
                  <Pressable
                    onPress={() => { setShowAddModal(false); setShowCustomModal(true); }}
                    style={styles.customBtn}
                  >
                    <Ionicons name="create" size={20} color={Colors.dark.accent} />
                  </Pressable>
                </View>
                <FlatList
                  data={filteredFoods}
                  keyExtractor={item => item.id}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => selectFood(item)}
                      style={({ pressed }) => [styles.foodListItem, pressed && { opacity: 0.7 }]}
                    >
                      <View style={styles.foodListInfo}>
                        <Text style={styles.foodListName} numberOfLines={1}>{item.name}</Text>
                        <Text style={styles.foodListMeta}>
                          {item.calories} kcal / {item.servingSize}{item.servingUnit}
                          {item.isCustom ? ' \u00B7 Custom' : ''}
                        </Text>
                      </View>
                      <Text style={styles.foodListCals}>{item.calories}</Text>
                    </Pressable>
                  )}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 40 }}
                  ListEmptyComponent={
                    <View style={styles.emptyList}>
                      <Ionicons name="search" size={40} color={Colors.dark.textTertiary} />
                      <Text style={styles.emptyText}>No foods found</Text>
                    </View>
                  }
                />
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showCustomModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Custom Food</Text>
              <Pressable onPress={() => { setShowCustomModal(false); setShowAddModal(true); }}>
                <Ionicons name="close" size={28} color={Colors.dark.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
              <CustomInput label="Food name" value={customName} onChangeText={setCustomName} />
              <CustomInput label="Calories (kcal)" value={customCals} onChangeText={setCustomCals} keyboardType="decimal-pad" />
              <CustomInput label="Protein (g)" value={customProtein} onChangeText={setCustomProtein} keyboardType="decimal-pad" />
              <CustomInput label="Carbs (g)" value={customCarbs} onChangeText={setCustomCarbs} keyboardType="decimal-pad" />
              <CustomInput label="Fat (g)" value={customFat} onChangeText={setCustomFat} keyboardType="decimal-pad" />
              <View style={styles.servingRowCustom}>
                <View style={{ flex: 1 }}>
                  <CustomInput label="Serving size" value={customServing} onChangeText={setCustomServing} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput label="Unit" value={customUnit} onChangeText={setCustomUnit} />
                </View>
              </View>
              <Pressable onPress={saveCustom} style={[styles.confirmBtn, { marginTop: 8 }]}>
                <Ionicons name="checkmark" size={20} color="#000" />
                <Text style={styles.confirmBtnText}>Save Food</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function CustomInput({ label, value, onChangeText, keyboardType }: {
  label: string; value: string; onChangeText: (t: string) => void; keyboardType?: 'default' | 'decimal-pad';
}) {
  return (
    <View style={styles.customInputGroup}>
      <Text style={styles.customInputLabel}>{label}</Text>
      <TextInput
        style={styles.customInput}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType || 'default'}
        placeholderTextColor={Colors.dark.textTertiary}
      />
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
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textSecondary,
    marginBottom: 4,
  },
  mealCard: {
    gap: 0,
  },
  mealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  mealTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mealTitle: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  mealCals: {
    fontSize: 14,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  foodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.surfaceBorder,
  },
  foodInfo: {
    flex: 1,
    marginRight: 8,
  },
  foodName: {
    fontSize: 14,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
  foodMacros: {
    fontSize: 11,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    marginTop: 2,
  },
  addFoodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.surfaceBorder,
  },
  addFoodText: {
    fontSize: 14,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.accent,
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
    marginTop: 60,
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
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.text,
  },
  customBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.dark.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foodListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.surfaceBorder,
  },
  foodListInfo: {
    flex: 1,
  },
  foodListName: {
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
  foodListMeta: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    marginTop: 2,
  },
  foodListCals: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.accent,
  },
  emptyList: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 60,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
  },
  confirmSection: {
    gap: 16,
    flex: 1,
  },
  selectedFoodName: {
    fontSize: 18,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  selectedFoodInfo: {
    fontSize: 13,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textSecondary,
    marginTop: 4,
  },
  servingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  servingLabel: {
    fontSize: 16,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
  servingInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  servingValue: {
    fontSize: 24,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
    textAlign: 'center',
    minWidth: 50,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.surfaceBorder,
  },
  totalLabel: {
    fontSize: 16,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  totalValue: {
    fontSize: 20,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.accent,
  },
  confirmBtns: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  cancelBtnText: {
    fontSize: 16,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  confirmBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: Colors.dark.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  confirmBtnText: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: '#000',
  },
  customInputGroup: {
    gap: 6,
  },
  customInputLabel: {
    fontSize: 13,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  customInput: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 15,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  servingRowCustom: {
    flexDirection: 'row',
    gap: 12,
  },
});
