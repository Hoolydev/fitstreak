import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Modal, FlatList, Platform, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import Colors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { useApp } from '@/lib/context';
import { FoodItem, MealEntry, generateId, getDateKey, getAIKeys } from '@/lib/storage';
import { TACO_FOODS } from '@/constants/taco-foods';
import { analyzeFoodPhoto, FoodAnalysisResult } from '@/lib/ai';

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

const MEAL_ICONS: Record<MealType, string> = {
  breakfast: 'sunny',
  lunch: 'restaurant',
  dinner: 'moon',
  snack: 'nutrition',
};

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Café da Manhã',
  lunch: 'Almoço',
  dinner: 'Jantar',
  snack: 'Lanche',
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
  const [analyzing, setAnalyzing] = useState(false);
  const [photoResults, setPhotoResults] = useState<FoodAnalysisResult[]>([]);
  const [photoGrams, setPhotoGrams] = useState<Record<number, number>>({});
  const [photoSelected, setPhotoSelected] = useState<Record<number, boolean>>({});
  const [showPhotoModal, setShowPhotoModal] = useState(false);

  if (!profile) return null;

  const mealTypes: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

  const getMealItems = (type: MealType) => todayMeals.filter(m => m.mealType === type);
  const getMealCals = (type: MealType) => getMealItems(type).reduce((s, m) => s + m.food.calories * m.servings, 0);

  const totalCals = todayMeals.reduce((s, m) => s + m.food.calories * m.servings, 0);

  const allFoods = [...TACO_FOODS, ...customFoods];
  const filteredFoods = searchQuery.length > 0
    ? allFoods.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : allFoods;

  const handleCameraAnalysis = async () => {
    const keys = await getAIKeys();
    if (!keys?.geminiKey) {
      Alert.alert('Chave não configurada', 'Configure sua Gemini API Key nas Configurações antes de usar a análise de foto.');
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permissão necessária', 'Permita o acesso à câmera/galeria para analisar fotos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0].base64) return;

    const asset = result.assets[0];
    const base64 = asset.base64!;
    const mimeType = asset.mimeType ?? 'image/jpeg';

    setAnalyzing(true);
    setShowAddModal(false);
    try {
      const items = await analyzeFoodPhoto(base64, mimeType, TACO_FOODS, keys.geminiKey);
      if (items.length === 0) {
        Alert.alert('Nenhum alimento identificado', 'Tente uma foto mais clara com boa iluminação.');
        setShowAddModal(true);
        return;
      }
      const gramsMap: Record<number, number> = {};
      const selectedMap: Record<number, boolean> = {};
      items.forEach((item, i) => {
        gramsMap[i] = item.estimatedGrams;
        selectedMap[i] = true;
      });
      setPhotoResults(items);
      setPhotoGrams(gramsMap);
      setPhotoSelected(selectedMap);
      setShowPhotoModal(true);
    } catch (e: any) {
      Alert.alert('Erro na análise', e.message ?? 'Não foi possível analisar a foto.');
      setShowAddModal(true);
    } finally {
      setAnalyzing(false);
    }
  };

  const confirmPhotoResults = async () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const selected = photoResults.filter((_, i) => photoSelected[i]);
    for (const item of selected) {
      const idx = photoResults.indexOf(item);
      const grams = photoGrams[idx] ?? item.estimatedGrams;
      const factor = grams / (item.estimatedGrams || 100);
      const food: FoodItem = {
        id: item.tacoMatch?.id ?? generateId(),
        name: item.name,
        calories: Math.round(item.calories * factor),
        protein: Math.round(item.protein * factor * 10) / 10,
        carbs: Math.round(item.carbs * factor * 10) / 10,
        fat: Math.round(item.fat * factor * 10) / 10,
        servingSize: grams,
        servingUnit: 'g',
      };
      const entry: MealEntry = {
        id: generateId(),
        date: getDateKey(),
        mealType: selectedMealType,
        food,
        servings: 1,
      };
      await addMeal(entry);
    }
    setShowPhotoModal(false);
  };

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
        <Text style={styles.title}>Diário Alimentar</Text>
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
              <Text style={styles.addFoodText}>Adicionar alimento</Text>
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
                    Por {selectedFood.servingSize}{selectedFood.servingUnit}:
                    {' '}{selectedFood.calories} kcal
                    {' \u00B7 P: '}{selectedFood.protein}g
                    {' \u00B7 C: '}{selectedFood.carbs}g
                    {' \u00B7 F: '}{selectedFood.fat}g
                  </Text>
                </GlassCard>
                <View style={styles.servingRow}>
                  <Text style={styles.servingLabel}>Porções</Text>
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
                  <Text style={styles.totalLabel}>Total (kcal)</Text>
                  <Text style={styles.totalValue}>
                    {Math.round(selectedFood.calories * (parseFloat(servings) || 1))} kcal
                  </Text>
                </View>
                <View style={styles.confirmBtns}>
                  <Pressable onPress={() => setSelectedFood(null)} style={styles.cancelBtn}>
                    <Text style={styles.cancelBtnText}>Voltar</Text>
                  </Pressable>
                  <Pressable onPress={confirmAdd} style={styles.confirmBtn}>
                    <Ionicons name="checkmark" size={20} color="#000" />
                    <Text style={styles.confirmBtnText}>Adicionar</Text>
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
                      placeholder="Buscar alimentos..."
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
                    onPress={handleCameraAnalysis}
                    style={[styles.customBtn, { backgroundColor: Colors.dark.surface }]}
                  >
                    {analyzing
                      ? <ActivityIndicator size="small" color={Colors.dark.accent} />
                      : <Ionicons name="camera" size={20} color={Colors.dark.accent} />
                    }
                  </Pressable>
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
                          {item.isCustom ? ' \u00B7 Personalizado' : ''}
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
                      <Text style={styles.emptyText}>Nenhum alimento encontrado</Text>
                    </View>
                  }
                />
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showPhotoModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Alimentos Identificados</Text>
              <Pressable onPress={() => setShowPhotoModal(false)}>
                <Ionicons name="close" size={28} color={Colors.dark.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 40 }}>
              {photoResults.map((item, i) => {
                const grams = photoGrams[i] ?? item.estimatedGrams;
                const factor = grams / (item.estimatedGrams || 100);
                const selected = photoSelected[i] ?? true;
                return (
                  <Pressable
                    key={i}
                    onPress={() => setPhotoSelected(prev => ({ ...prev, [i]: !selected }))}
                    style={[styles.photoItem, !selected && styles.photoItemDisabled]}
                  >
                    <View style={styles.photoItemHeader}>
                      <View style={[styles.photoCheckbox, selected && styles.photoCheckboxDone]}>
                        {selected && <Ionicons name="checkmark" size={14} color="#000" />}
                      </View>
                      <Text style={styles.photoItemName} numberOfLines={2}>{item.name}</Text>
                      {item.tacoMatch && (
                        <View style={styles.tacoBadge}>
                          <Text style={styles.tacoBadgeText}>TACO</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.photoGramsRow}>
                      <Pressable
                        onPress={() => setPhotoGrams(prev => ({ ...prev, [i]: Math.max(10, (prev[i] ?? item.estimatedGrams) - 10) }))}
                        hitSlop={8}
                      >
                        <Ionicons name="remove-circle" size={28} color={Colors.dark.accent} />
                      </Pressable>
                      <Text style={styles.photoGrams}>{grams}g</Text>
                      <Pressable
                        onPress={() => setPhotoGrams(prev => ({ ...prev, [i]: (prev[i] ?? item.estimatedGrams) + 10 }))}
                        hitSlop={8}
                      >
                        <Ionicons name="add-circle" size={28} color={Colors.dark.accent} />
                      </Pressable>
                    </View>
                    <Text style={styles.photoMacros}>
                      {Math.round(item.calories * factor)} kcal · P:{Math.round(item.protein * factor)}g · C:{Math.round(item.carbs * factor)}g · G:{Math.round(item.fat * factor)}g
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              onPress={confirmPhotoResults}
              style={[styles.confirmBtn, { marginBottom: 16 }]}
            >
              <Ionicons name="checkmark" size={20} color="#000" />
              <Text style={styles.confirmBtnText}>
                Adicionar Selecionados ({Object.values(photoSelected).filter(Boolean).length})
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={showCustomModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Alimento Personalizado</Text>
              <Pressable onPress={() => { setShowCustomModal(false); setShowAddModal(true); }}>
                <Ionicons name="close" size={28} color={Colors.dark.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
              <CustomInput label="Nome do alimento" value={customName} onChangeText={setCustomName} />
              <CustomInput label="Calorias (kcal)" value={customCals} onChangeText={setCustomCals} keyboardType="decimal-pad" />
              <CustomInput label="Proteína (g)" value={customProtein} onChangeText={setCustomProtein} keyboardType="decimal-pad" />
              <CustomInput label="Carboidratos (g)" value={customCarbs} onChangeText={setCustomCarbs} keyboardType="decimal-pad" />
              <CustomInput label="Gordura (g)" value={customFat} onChangeText={setCustomFat} keyboardType="decimal-pad" />
              <View style={styles.servingRowCustom}>
                <View style={{ flex: 1 }}>
                  <CustomInput label="Tamanho da porção" value={customServing} onChangeText={setCustomServing} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput label="Unidade" value={customUnit} onChangeText={setCustomUnit} />
                </View>
              </View>
              <Pressable onPress={saveCustom} style={[styles.confirmBtn, { marginTop: 8 }]}>
                <Ionicons name="checkmark" size={20} color="#000" />
                <Text style={styles.confirmBtnText}>Salvar Alimento</Text>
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
  photoItem: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    padding: 14,
    gap: 8,
  },
  photoItemDisabled: {
    opacity: 0.4,
  },
  photoItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  photoCheckbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Colors.dark.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoCheckboxDone: {
    backgroundColor: Colors.dark.accent,
    borderColor: Colors.dark.accent,
  },
  photoItemName: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
  tacoBadge: {
    backgroundColor: Colors.dark.accentDim,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tacoBadgeText: {
    fontSize: 10,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.accent,
  },
  photoGramsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  photoGrams: {
    fontSize: 18,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
    minWidth: 60,
    textAlign: 'center',
  },
  photoMacros: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
  },
});
