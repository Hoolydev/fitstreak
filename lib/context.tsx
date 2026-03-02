import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import * as Storage from './storage';
import { api, syncFromServer } from './api';

interface AppContextValue {
  authToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  profile: Storage.UserProfile | null;
  setProfile: (p: Storage.UserProfile) => Promise<void>;
  todayMeals: Storage.MealEntry[];
  refreshMeals: () => Promise<void>;
  addMeal: (entry: Storage.MealEntry) => Promise<void>;
  removeMeal: (id: string) => Promise<void>;
  todayCheckin: Storage.CheckIn | null;
  refreshCheckin: () => Promise<void>;
  saveCheckin: (c: Storage.CheckIn) => Promise<void>;
  todayWater: number;
  setTodayWater: (amount: number) => Promise<void>;
  todaySteps: number;
  setTodaySteps: (steps: number) => Promise<void>;
  streak: number;
  allCheckins: Storage.CheckIn[];
  allWater: Storage.WaterEntry[];
  workouts: Storage.Workout[];
  refreshWorkouts: () => Promise<void>;
  addWorkout: (w: Storage.Workout) => Promise<void>;
  removeWorkout: (id: string) => Promise<void>;
  customFoods: Storage.FoodItem[];
  addCustomFood: (f: Storage.FoodItem) => Promise<void>;
  loading: boolean;
  allMeals: Storage.MealEntry[];
  resetAllData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function sync(fn: () => Promise<unknown>) {
  fn().catch(err => console.warn('[sync]', err));
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [profile, setProfileState] = useState<Storage.UserProfile | null>(null);
  const [todayMeals, setTodayMeals] = useState<Storage.MealEntry[]>([]);
  const [allMeals, setAllMeals] = useState<Storage.MealEntry[]>([]);
  const [todayCheckin, setTodayCheckin] = useState<Storage.CheckIn | null>(null);
  const [allCheckins, setAllCheckins] = useState<Storage.CheckIn[]>([]);
  const [todayWater, setTodayWaterState] = useState(0);
  const [allWater, setAllWater] = useState<Storage.WaterEntry[]>([]);
  const [todaySteps, setTodayStepsState] = useState(0);
  const [streak, setStreak] = useState(0);
  const [workouts, setWorkouts] = useState<Storage.Workout[]>([]);
  const [customFoods, setCustomFoods] = useState<Storage.FoodItem[]>([]);
  const [loading, setLoading] = useState(true);

  const today = Storage.getDateKey();

  const applyServerData = useCallback(async (token: string) => {
    try {
      const data = await syncFromServer();
      const serverProfile = data.profile;

      await Promise.all([
        Storage.saveProfile(serverProfile ? { ...serverProfile, onboardingComplete: true } : (await Storage.getProfile())!),
        Storage.getAllMeals().then(() => {}), // no-op, we overwrite below
      ]);

      // Overwrite local data with server data
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      await Promise.all([
        AsyncStorage.setItem('fitstreak_meals', JSON.stringify(data.meals)),
        AsyncStorage.setItem('fitstreak_checkins', JSON.stringify(data.checkins)),
        AsyncStorage.setItem('fitstreak_workouts', JSON.stringify(data.workouts)),
        AsyncStorage.setItem('fitstreak_water', JSON.stringify(data.water)),
        AsyncStorage.setItem('fitstreak_steps', JSON.stringify(data.steps)),
        AsyncStorage.setItem('fitstreak_custom_foods', JSON.stringify(data.customFoods)),
        serverProfile ? Storage.saveProfile({ ...serverProfile, onboardingComplete: true }) : Promise.resolve(),
      ]);
    } catch (err) {
      console.warn('[syncFromServer]', err);
    }
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const token = await Storage.getAuthToken();
      setAuthToken(token);

      if (token) {
        // Background sync from server — don't await to keep startup fast
        applyServerData(token).then(() => loadLocalData());
      }

      await loadLocalData();
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLocalData = useCallback(async () => {
    const [p, meals, am, checkin, checkins, water, aw, steps, wk, foods] = await Promise.all([
      Storage.getProfile(),
      Storage.getMeals(today),
      Storage.getAllMeals(),
      Storage.getCheckin(today),
      Storage.getAllCheckins(),
      Storage.getWater(today),
      Storage.getAllWater(),
      Storage.getSteps(today),
      Storage.getWorkouts(),
      Storage.getCustomFoods(),
    ]);
    setProfileState(p);
    setTodayMeals(meals);
    setAllMeals(am);
    setTodayCheckin(checkin);
    setAllCheckins(checkins);
    setTodayWaterState(water);
    setAllWater(aw);
    setTodayStepsState(steps);
    setStreak(Storage.calculateStreak(checkins));
    setWorkouts(wk);
    setCustomFoods(foods);
  }, [today]);

  useEffect(() => { loadAll(); }, [loadAll]);

  // ─── Auth ──────────────────────────────────────────────────────────────────

  const login = useCallback(async (email: string, password: string) => {
    const { token, userId } = await api.auth.login(email, password);
    await Storage.saveAuthToken(token, userId);
    setAuthToken(token);
    // Fetch server data and load
    await applyServerData(token);
    await loadLocalData();
  }, [applyServerData, loadLocalData]);

  const register = useCallback(async (email: string, password: string) => {
    const { token, userId } = await api.auth.register(email, password);
    await Storage.saveAuthToken(token, userId);
    setAuthToken(token);
  }, []);

  // ─── Profile ───────────────────────────────────────────────────────────────

  const setProfile = useCallback(async (p: Storage.UserProfile) => {
    await Storage.saveProfile(p);
    setProfileState(p);
    if (authToken) sync(() => api.profile.update(p));
  }, [authToken]);

  // ─── Meals ─────────────────────────────────────────────────────────────────

  const refreshMeals = useCallback(async () => {
    const [meals, am] = await Promise.all([Storage.getMeals(today), Storage.getAllMeals()]);
    setTodayMeals(meals);
    setAllMeals(am);
  }, [today]);

  const addMeal = useCallback(async (entry: Storage.MealEntry) => {
    await Storage.saveMeal(entry);
    await refreshMeals();
    if (authToken) sync(() => api.meals.add(entry));
  }, [refreshMeals, authToken]);

  const removeMeal = useCallback(async (id: string) => {
    await Storage.deleteMeal(id);
    await refreshMeals();
    if (authToken) sync(() => api.meals.delete(id));
  }, [refreshMeals, authToken]);

  // ─── Check-ins ─────────────────────────────────────────────────────────────

  const refreshCheckin = useCallback(async () => {
    const [checkin, checkins] = await Promise.all([Storage.getCheckin(today), Storage.getAllCheckins()]);
    setTodayCheckin(checkin);
    setAllCheckins(checkins);
    setStreak(Storage.calculateStreak(checkins));
  }, [today]);

  const saveCheckinCb = useCallback(async (c: Storage.CheckIn) => {
    await Storage.saveCheckin(c);
    await refreshCheckin();
    if (authToken) sync(() => api.checkins.save(c));
  }, [refreshCheckin, authToken]);

  // ─── Water ─────────────────────────────────────────────────────────────────

  const setTodayWater = useCallback(async (amount: number) => {
    await Storage.saveWater(today, amount);
    setTodayWaterState(amount);
    const aw = await Storage.getAllWater();
    setAllWater(aw);
    if (authToken) sync(() => api.water.save(today, amount));
  }, [today, authToken]);

  // ─── Steps ─────────────────────────────────────────────────────────────────

  const setTodaySteps = useCallback(async (steps: number) => {
    await Storage.saveSteps(today, steps);
    setTodayStepsState(steps);
    if (authToken) sync(() => api.steps.save(today, steps));
  }, [today, authToken]);

  // ─── Workouts ──────────────────────────────────────────────────────────────

  const refreshWorkouts = useCallback(async () => {
    const wk = await Storage.getWorkouts();
    setWorkouts(wk);
  }, []);

  const addWorkout = useCallback(async (w: Storage.Workout) => {
    await Storage.saveWorkout(w);
    await refreshWorkouts();
    if (authToken) sync(() => api.workouts.save(w));
  }, [refreshWorkouts, authToken]);

  const removeWorkout = useCallback(async (id: string) => {
    await Storage.deleteWorkout(id);
    await refreshWorkouts();
    if (authToken) sync(() => api.workouts.delete(id));
  }, [refreshWorkouts, authToken]);

  // ─── Custom Foods ──────────────────────────────────────────────────────────

  const addCustomFood = useCallback(async (f: Storage.FoodItem) => {
    await Storage.saveCustomFood(f);
    const foods = await Storage.getCustomFoods();
    setCustomFoods(foods);
    if (authToken) sync(() => api.foods.addCustom(f));
  }, [authToken]);

  // ─── Reset ─────────────────────────────────────────────────────────────────

  const resetAllData = useCallback(async () => {
    await Storage.clearAllData();
    setAuthToken(null);
    setProfileState(null);
    setTodayMeals([]);
    setAllMeals([]);
    setTodayCheckin(null);
    setAllCheckins([]);
    setTodayWaterState(0);
    setAllWater([]);
    setTodayStepsState(0);
    setStreak(0);
    setWorkouts([]);
    setCustomFoods([]);
  }, []);

  const value = useMemo(() => ({
    authToken, login, register,
    profile, setProfile, todayMeals, refreshMeals, addMeal, removeMeal,
    todayCheckin, refreshCheckin, saveCheckin: saveCheckinCb, todayWater, setTodayWater,
    todaySteps, setTodaySteps, streak, allCheckins, allWater, workouts, refreshWorkouts,
    addWorkout, removeWorkout, customFoods, addCustomFood, loading, allMeals, resetAllData,
  }), [authToken, login, register, profile, setProfile, todayMeals, refreshMeals, addMeal, removeMeal,
    todayCheckin, refreshCheckin, saveCheckinCb, todayWater, setTodayWater,
    todaySteps, setTodaySteps, streak, allCheckins, allWater, workouts, refreshWorkouts,
    addWorkout, removeWorkout, customFoods, addCustomFood, loading, allMeals, resetAllData]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
