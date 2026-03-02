import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  UserProfile,
  MealEntry,
  CheckIn,
  Workout,
  WaterEntry,
  StepsEntry,
  FoodItem,
} from './storage';

const domain = process.env.EXPO_PUBLIC_DOMAIN;
const BASE_URL = domain
  ? domain.includes('localhost')
    ? `http://${domain}`
    : `https://${domain}`
  : 'http://localhost:5000';

async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem('fitstreak_auth_token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || `HTTP ${res.status}`);
  }
  return res.json();
}

// ─── Server response → frontend type mappers ─────────────────────────────────

function mapMealEntry(row: any): MealEntry {
  return {
    id: row.id,
    date: row.date,
    mealType: row.mealType,
    food: row.foodData as FoodItem,
    servings: parseFloat(row.servings),
  };
}

function mapCheckin(row: any): CheckIn {
  return {
    date: row.date,
    workout: row.workout,
    proteinHit: row.proteinHit,
    caloriesOnTarget: row.caloriesOnTarget,
    waterGoal: row.waterGoal,
    stepsGoal: row.stepsGoal,
    sleep: row.sleep,
    weight: row.weight != null ? parseFloat(row.weight) : undefined,
  };
}

function mapWorkout(row: any): Workout {
  return {
    id: row.id,
    date: row.date,
    name: row.name,
    exercises: row.exercisesData,
    duration: row.duration ?? undefined,
  };
}

function mapWaterEntry(row: any): WaterEntry {
  return { date: row.date, amount: parseFloat(row.amount) };
}

function mapStepsEntry(row: any): StepsEntry {
  return { date: row.date, steps: row.steps };
}

function mapCustomFood(row: any): FoodItem {
  return {
    id: row.id,
    name: row.name,
    calories: parseFloat(row.calories),
    protein: parseFloat(row.protein),
    carbs: parseFloat(row.carbs),
    fat: parseFloat(row.fat),
    servingSize: parseFloat(row.servingSize),
    servingUnit: row.servingUnit,
    isCustom: true,
  };
}

export function mapProfile(row: any): UserProfile {
  return {
    sex: row.sex,
    age: row.age,
    height: row.height,
    weight: parseFloat(row.weight),
    activityLevel: row.activityLevel,
    goal: row.goal,
    targetCalories: row.targetCalories,
    targetProtein: row.targetProtein,
    targetCarbs: row.targetCarbs,
    targetFat: row.targetFat,
    targetWater: parseFloat(row.targetWater),
    targetSteps: row.targetSteps,
    onboardingComplete: true,
  };
}

// ─── Sync all data from server to local storage ───────────────────────────────

export async function syncFromServer(): Promise<{
  meals: MealEntry[];
  checkins: CheckIn[];
  workouts: Workout[];
  water: WaterEntry[];
  steps: StepsEntry[];
  customFoods: FoodItem[];
  profile: UserProfile | null;
}> {
  const [meals, checkins, workouts, water, steps, foods, profileRow] =
    await Promise.all([
      request<any[]>('/api/meals'),
      request<any[]>('/api/checkins'),
      request<any[]>('/api/workouts'),
      request<any[]>('/api/water'),
      request<any[]>('/api/steps'),
      request<any[]>('/api/foods/custom'),
      request<any>('/api/profile').catch(() => null),
    ]);

  return {
    meals: meals.map(mapMealEntry),
    checkins: checkins.map(mapCheckin),
    workouts: workouts.map(mapWorkout),
    water: water.map(mapWaterEntry),
    steps: steps.map(mapStepsEntry),
    customFoods: foods.map(mapCustomFood),
    profile: profileRow ? mapProfile(profileRow) : null,
  };
}

// ─── API endpoints ────────────────────────────────────────────────────────────

export const api = {
  auth: {
    register: (email: string, password: string) =>
      request<{ token: string; userId: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    login: (email: string, password: string) =>
      request<{ token: string; userId: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
  },
  profile: {
    update: (data: UserProfile) =>
      request('/api/profile', { method: 'PUT', body: JSON.stringify(data) }),
  },
  meals: {
    add: (entry: MealEntry) =>
      request('/api/meals', { method: 'POST', body: JSON.stringify(entry) }),
    delete: (id: string) =>
      request(`/api/meals/${id}`, { method: 'DELETE' }),
  },
  checkins: {
    save: (checkin: CheckIn) =>
      request('/api/checkins', { method: 'POST', body: JSON.stringify(checkin) }),
  },
  workouts: {
    save: (workout: Workout) =>
      request('/api/workouts', { method: 'POST', body: JSON.stringify(workout) }),
    delete: (id: string) =>
      request(`/api/workouts/${id}`, { method: 'DELETE' }),
  },
  water: {
    save: (date: string, amount: number) =>
      request('/api/water', { method: 'POST', body: JSON.stringify({ date, amount }) }),
  },
  steps: {
    save: (date: string, steps: number) =>
      request('/api/steps', { method: 'POST', body: JSON.stringify({ date, steps }) }),
  },
  foods: {
    addCustom: (food: FoodItem) =>
      request('/api/foods/custom', { method: 'POST', body: JSON.stringify(food) }),
  },
};
