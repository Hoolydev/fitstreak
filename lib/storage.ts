import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  PROFILE: 'fitstreak_profile',
  MEALS: 'fitstreak_meals',
  CHECKINS: 'fitstreak_checkins',
  WORKOUTS: 'fitstreak_workouts',
  WEIGHTS: 'fitstreak_weights',
  WATER: 'fitstreak_water',
  STEPS: 'fitstreak_steps',
  CUSTOM_FOODS: 'fitstreak_custom_foods',
  AUTH_TOKEN: 'fitstreak_auth_token',
  USER_ID: 'fitstreak_user_id',
  NOTIFICATION_PREFS: 'fitstreak_notification_prefs',
} as const;

export async function getAuthToken(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.AUTH_TOKEN);
}

export async function saveAuthToken(token: string, userId: string): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(KEYS.AUTH_TOKEN, token),
    AsyncStorage.setItem(KEYS.USER_ID, userId),
  ]);
}

export async function getNotificationPrefs(): Promise<import('./notifications').NotificationPrefs | null> {
  const data = await AsyncStorage.getItem(KEYS.NOTIFICATION_PREFS);
  return data ? JSON.parse(data) : null;
}

export async function saveNotificationPrefs(prefs: import('./notifications').NotificationPrefs): Promise<void> {
  await AsyncStorage.setItem(KEYS.NOTIFICATION_PREFS, JSON.stringify(prefs));
}

export async function clearAuthToken(): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(KEYS.AUTH_TOKEN),
    AsyncStorage.removeItem(KEYS.USER_ID),
  ]);
}

export interface UserProfile {
  sex: 'male' | 'female';
  age: number;
  height: number;
  weight: number;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  goal: 'cutting' | 'maintenance' | 'bulking';
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  targetWater: number;
  targetSteps: number;
  onboardingComplete: boolean;
}

export interface FoodItem {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSize: number;
  servingUnit: string;
  isCustom?: boolean;
}

export interface MealEntry {
  id: string;
  date: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  food: FoodItem;
  servings: number;
}

export interface CheckIn {
  date: string;
  workout: boolean;
  proteinHit: boolean;
  caloriesOnTarget: boolean;
  waterGoal: boolean;
  stepsGoal: boolean;
  sleep: boolean;
  weight?: number;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: { reps: number; weight: number }[];
}

export interface Workout {
  id: string;
  date: string;
  name: string;
  exercises: WorkoutExercise[];
  duration?: number;
}

export interface WaterEntry {
  date: string;
  amount: number;
}

export interface StepsEntry {
  date: string;
  steps: number;
}

export function getDateKey(date?: Date): string {
  const d = date || new Date();
  return d.toISOString().split('T')[0];
}

export function calculateTargets(profile: Partial<UserProfile>): Partial<UserProfile> {
  const { sex, age, weight, height, activityLevel, goal } = profile;
  if (!sex || !age || !weight || !height || !activityLevel || !goal) return {};

  let bmr: number;
  if (sex === 'male') {
    bmr = 10 * weight + 6.25 * height - 5 * age + 5;
  } else {
    bmr = 10 * weight + 6.25 * height - 5 * age - 161;
  }

  const activityMultipliers: Record<string, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };

  const tdee = bmr * activityMultipliers[activityLevel];

  let targetCalories: number;
  let proteinPerKg: number;

  switch (goal) {
    case 'cutting':
      targetCalories = Math.round(tdee * 0.85);
      proteinPerKg = 1.8;
      break;
    case 'bulking':
      targetCalories = Math.round(tdee * 1.10);
      proteinPerKg = 1.6;
      break;
    default:
      targetCalories = Math.round(tdee);
      proteinPerKg = 1.6;
  }

  const targetProtein = Math.round(proteinPerKg * weight);
  const targetFat = Math.round(0.8 * weight);
  const proteinCals = targetProtein * 4;
  const fatCals = targetFat * 9;
  const targetCarbs = Math.round((targetCalories - proteinCals - fatCals) / 4);
  const targetWater = Math.round(35 * weight / 1000 * 10) / 10;
  const targetSteps = 8000;

  return { targetCalories, targetProtein, targetCarbs, targetFat, targetWater, targetSteps };
}

export async function getProfile(): Promise<UserProfile | null> {
  const data = await AsyncStorage.getItem(KEYS.PROFILE);
  return data ? JSON.parse(data) : null;
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await AsyncStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
}

export async function getMeals(date: string): Promise<MealEntry[]> {
  const data = await AsyncStorage.getItem(KEYS.MEALS);
  const all: MealEntry[] = data ? JSON.parse(data) : [];
  return all.filter((m) => m.date === date);
}

export async function getAllMeals(): Promise<MealEntry[]> {
  const data = await AsyncStorage.getItem(KEYS.MEALS);
  return data ? JSON.parse(data) : [];
}

export async function saveMeal(entry: MealEntry): Promise<void> {
  const all = await getAllMeals();
  all.push(entry);
  await AsyncStorage.setItem(KEYS.MEALS, JSON.stringify(all));
}

export async function deleteMeal(id: string): Promise<void> {
  const all = await getAllMeals();
  const filtered = all.filter((m) => m.id !== id);
  await AsyncStorage.setItem(KEYS.MEALS, JSON.stringify(filtered));
}

export async function getCheckin(date: string): Promise<CheckIn | null> {
  const data = await AsyncStorage.getItem(KEYS.CHECKINS);
  const all: CheckIn[] = data ? JSON.parse(data) : [];
  return all.find((c) => c.date === date) || null;
}

export async function getAllCheckins(): Promise<CheckIn[]> {
  const data = await AsyncStorage.getItem(KEYS.CHECKINS);
  return data ? JSON.parse(data) : [];
}

export async function saveCheckin(checkin: CheckIn): Promise<void> {
  const all = await getAllCheckins();
  const idx = all.findIndex((c) => c.date === checkin.date);
  if (idx >= 0) {
    all[idx] = checkin;
  } else {
    all.push(checkin);
  }
  await AsyncStorage.setItem(KEYS.CHECKINS, JSON.stringify(all));
}

export async function getWorkouts(date?: string): Promise<Workout[]> {
  const data = await AsyncStorage.getItem(KEYS.WORKOUTS);
  const all: Workout[] = data ? JSON.parse(data) : [];
  if (date) return all.filter((w) => w.date === date);
  return all;
}

export async function saveWorkout(workout: Workout): Promise<void> {
  const all = await getWorkouts();
  const idx = all.findIndex((w) => w.id === workout.id);
  if (idx >= 0) {
    all[idx] = workout;
  } else {
    all.push(workout);
  }
  await AsyncStorage.setItem(KEYS.WORKOUTS, JSON.stringify(all));
}

export async function deleteWorkout(id: string): Promise<void> {
  const all = await getWorkouts();
  const filtered = all.filter((w) => w.id !== id);
  await AsyncStorage.setItem(KEYS.WORKOUTS, JSON.stringify(filtered));
}

export async function getAllWater(): Promise<WaterEntry[]> {
  const data = await AsyncStorage.getItem(KEYS.WATER);
  return data ? JSON.parse(data) : [];
}

export async function getWater(date: string): Promise<number> {
  const all = await getAllWater();
  const entry = all.find((w) => w.date === date);
  return entry ? entry.amount : 0;
}

export async function clearAllData(): Promise<void> {
  await AsyncStorage.multiRemove(Object.values(KEYS) as string[]);
}

export async function saveWater(date: string, amount: number): Promise<void> {
  const data = await AsyncStorage.getItem(KEYS.WATER);
  const all: WaterEntry[] = data ? JSON.parse(data) : [];
  const idx = all.findIndex((w) => w.date === date);
  if (idx >= 0) {
    all[idx].amount = amount;
  } else {
    all.push({ date, amount });
  }
  await AsyncStorage.setItem(KEYS.WATER, JSON.stringify(all));
}

export async function getSteps(date: string): Promise<number> {
  const data = await AsyncStorage.getItem(KEYS.STEPS);
  const all: StepsEntry[] = data ? JSON.parse(data) : [];
  const entry = all.find((s) => s.date === date);
  return entry ? entry.steps : 0;
}

export async function saveSteps(date: string, steps: number): Promise<void> {
  const data = await AsyncStorage.getItem(KEYS.STEPS);
  const all: StepsEntry[] = data ? JSON.parse(data) : [];
  const idx = all.findIndex((s) => s.date === date);
  if (idx >= 0) {
    all[idx].steps = steps;
  } else {
    all.push({ date, steps });
  }
  await AsyncStorage.setItem(KEYS.STEPS, JSON.stringify(all));
}

export async function getCustomFoods(): Promise<FoodItem[]> {
  const data = await AsyncStorage.getItem(KEYS.CUSTOM_FOODS);
  return data ? JSON.parse(data) : [];
}

export async function saveCustomFood(food: FoodItem): Promise<void> {
  const all = await getCustomFoods();
  all.push({ ...food, isCustom: true });
  await AsyncStorage.setItem(KEYS.CUSTOM_FOODS, JSON.stringify(all));
}

export async function getWeightHistory(): Promise<{ date: string; weight: number }[]> {
  const checkins = await getAllCheckins();
  return checkins
    .filter((c) => c.weight !== undefined)
    .map((c) => ({ date: c.date, weight: c.weight! }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

export function calculateStreak(checkins: CheckIn[]): number {
  const sorted = [...checkins].sort((a, b) => b.date.localeCompare(a.date));
  let streak = 0;
  const today = new Date();

  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = getDateKey(d);
    const checkin = sorted.find((c) => c.date === key);
    if (!checkin) {
      if (i === 0) continue;
      break;
    }
    const completed = [checkin.workout, checkin.proteinHit, checkin.caloriesOnTarget, checkin.waterGoal, checkin.stepsGoal, checkin.sleep];
    const score = completed.filter(Boolean).length;
    if (score >= 4) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }
  return streak;
}

export const COMMON_FOODS: FoodItem[] = [
  { id: 'cf1', name: 'Chicken Breast (grilled)', calories: 165, protein: 31, carbs: 0, fat: 3.6, servingSize: 100, servingUnit: 'g' },
  { id: 'cf2', name: 'Brown Rice (cooked)', calories: 123, protein: 2.7, carbs: 25.6, fat: 1, servingSize: 100, servingUnit: 'g' },
  { id: 'cf3', name: 'Egg (whole)', calories: 155, protein: 13, carbs: 1.1, fat: 11, servingSize: 100, servingUnit: 'g' },
  { id: 'cf4', name: 'Banana', calories: 89, protein: 1.1, carbs: 23, fat: 0.3, servingSize: 100, servingUnit: 'g' },
  { id: 'cf5', name: 'Oats (dry)', calories: 389, protein: 16.9, carbs: 66, fat: 6.9, servingSize: 100, servingUnit: 'g' },
  { id: 'cf6', name: 'Greek Yogurt (plain)', calories: 59, protein: 10, carbs: 3.6, fat: 0.7, servingSize: 100, servingUnit: 'g' },
  { id: 'cf7', name: 'Salmon (baked)', calories: 208, protein: 20, carbs: 0, fat: 13, servingSize: 100, servingUnit: 'g' },
  { id: 'cf8', name: 'Sweet Potato (baked)', calories: 90, protein: 2, carbs: 21, fat: 0.1, servingSize: 100, servingUnit: 'g' },
  { id: 'cf9', name: 'Broccoli (steamed)', calories: 35, protein: 2.4, carbs: 7.2, fat: 0.4, servingSize: 100, servingUnit: 'g' },
  { id: 'cf10', name: 'Almonds', calories: 579, protein: 21, carbs: 22, fat: 49, servingSize: 100, servingUnit: 'g' },
  { id: 'cf11', name: 'Whey Protein (scoop)', calories: 120, protein: 24, carbs: 3, fat: 1.5, servingSize: 30, servingUnit: 'g' },
  { id: 'cf12', name: 'Avocado', calories: 160, protein: 2, carbs: 9, fat: 15, servingSize: 100, servingUnit: 'g' },
  { id: 'cf13', name: 'White Rice (cooked)', calories: 130, protein: 2.7, carbs: 28, fat: 0.3, servingSize: 100, servingUnit: 'g' },
  { id: 'cf14', name: 'Pasta (cooked)', calories: 131, protein: 5, carbs: 25, fat: 1.1, servingSize: 100, servingUnit: 'g' },
  { id: 'cf15', name: 'Tuna (canned, drained)', calories: 116, protein: 26, carbs: 0, fat: 0.8, servingSize: 100, servingUnit: 'g' },
  { id: 'cf16', name: 'Bread (whole wheat, 1 slice)', calories: 81, protein: 4, carbs: 14, fat: 1.1, servingSize: 30, servingUnit: 'g' },
  { id: 'cf17', name: 'Milk (whole)', calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3, servingSize: 100, servingUnit: 'ml' },
  { id: 'cf18', name: 'Olive Oil', calories: 884, protein: 0, carbs: 0, fat: 100, servingSize: 15, servingUnit: 'ml' },
  { id: 'cf19', name: 'Peanut Butter', calories: 588, protein: 25, carbs: 20, fat: 50, servingSize: 32, servingUnit: 'g' },
  { id: 'cf20', name: 'Cottage Cheese (low-fat)', calories: 72, protein: 12, carbs: 2.7, fat: 1, servingSize: 100, servingUnit: 'g' },
];

export const COMMON_EXERCISES = [
  'Bench Press', 'Squat', 'Deadlift', 'Overhead Press', 'Barbell Row',
  'Pull-ups', 'Push-ups', 'Dips', 'Lunges', 'Leg Press',
  'Lat Pulldown', 'Cable Row', 'Bicep Curl', 'Tricep Extension',
  'Leg Curl', 'Leg Extension', 'Calf Raise', 'Plank',
  'Romanian Deadlift', 'Hip Thrust', 'Face Pull', 'Lateral Raise',
];

// ─── AI API Keys ───────────────────────────────────────────────────────────

const AI_KEYS_KEY = 'fitstreak_ai_keys';

export interface AIKeys {
  geminiKey: string;
  openaiKey: string;
}

export async function getAIKeys(): Promise<AIKeys | null> {
  try {
    const raw = await AsyncStorage.getItem(AI_KEYS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveAIKeys(keys: AIKeys): Promise<void> {
  await AsyncStorage.setItem(AI_KEYS_KEY, JSON.stringify(keys));
}
