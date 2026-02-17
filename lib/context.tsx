import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import * as Storage from './storage';

interface AppContextValue {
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
  workouts: Storage.Workout[];
  refreshWorkouts: () => Promise<void>;
  addWorkout: (w: Storage.Workout) => Promise<void>;
  removeWorkout: (id: string) => Promise<void>;
  customFoods: Storage.FoodItem[];
  addCustomFood: (f: Storage.FoodItem) => Promise<void>;
  loading: boolean;
  allMeals: Storage.MealEntry[];
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfileState] = useState<Storage.UserProfile | null>(null);
  const [todayMeals, setTodayMeals] = useState<Storage.MealEntry[]>([]);
  const [allMeals, setAllMeals] = useState<Storage.MealEntry[]>([]);
  const [todayCheckin, setTodayCheckin] = useState<Storage.CheckIn | null>(null);
  const [allCheckins, setAllCheckins] = useState<Storage.CheckIn[]>([]);
  const [todayWater, setTodayWaterState] = useState(0);
  const [todaySteps, setTodayStepsState] = useState(0);
  const [streak, setStreak] = useState(0);
  const [workouts, setWorkouts] = useState<Storage.Workout[]>([]);
  const [customFoods, setCustomFoods] = useState<Storage.FoodItem[]>([]);
  const [loading, setLoading] = useState(true);

  const today = Storage.getDateKey();

  const loadAll = useCallback(async () => {
    try {
      const [p, meals, am, checkin, checkins, water, steps, wk, foods] = await Promise.all([
        Storage.getProfile(),
        Storage.getMeals(today),
        Storage.getAllMeals(),
        Storage.getCheckin(today),
        Storage.getAllCheckins(),
        Storage.getWater(today),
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
      setTodayStepsState(steps);
      setStreak(Storage.calculateStreak(checkins));
      setWorkouts(wk);
      setCustomFoods(foods);
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const setProfile = useCallback(async (p: Storage.UserProfile) => {
    await Storage.saveProfile(p);
    setProfileState(p);
  }, []);

  const refreshMeals = useCallback(async () => {
    const [meals, am] = await Promise.all([Storage.getMeals(today), Storage.getAllMeals()]);
    setTodayMeals(meals);
    setAllMeals(am);
  }, [today]);

  const addMeal = useCallback(async (entry: Storage.MealEntry) => {
    await Storage.saveMeal(entry);
    await refreshMeals();
  }, [refreshMeals]);

  const removeMeal = useCallback(async (id: string) => {
    await Storage.deleteMeal(id);
    await refreshMeals();
  }, [refreshMeals]);

  const refreshCheckin = useCallback(async () => {
    const [checkin, checkins] = await Promise.all([Storage.getCheckin(today), Storage.getAllCheckins()]);
    setTodayCheckin(checkin);
    setAllCheckins(checkins);
    setStreak(Storage.calculateStreak(checkins));
  }, [today]);

  const saveCheckinCb = useCallback(async (c: Storage.CheckIn) => {
    await Storage.saveCheckin(c);
    await refreshCheckin();
  }, [refreshCheckin]);

  const setTodayWater = useCallback(async (amount: number) => {
    await Storage.saveWater(today, amount);
    setTodayWaterState(amount);
  }, [today]);

  const setTodaySteps = useCallback(async (steps: number) => {
    await Storage.saveSteps(today, steps);
    setTodayStepsState(steps);
  }, [today]);

  const refreshWorkouts = useCallback(async () => {
    const wk = await Storage.getWorkouts();
    setWorkouts(wk);
  }, []);

  const addWorkout = useCallback(async (w: Storage.Workout) => {
    await Storage.saveWorkout(w);
    await refreshWorkouts();
  }, [refreshWorkouts]);

  const removeWorkout = useCallback(async (id: string) => {
    await Storage.deleteWorkout(id);
    await refreshWorkouts();
  }, [refreshWorkouts]);

  const addCustomFood = useCallback(async (f: Storage.FoodItem) => {
    await Storage.saveCustomFood(f);
    const foods = await Storage.getCustomFoods();
    setCustomFoods(foods);
  }, []);

  const value = useMemo(() => ({
    profile, setProfile, todayMeals, refreshMeals, addMeal, removeMeal,
    todayCheckin, refreshCheckin, saveCheckin: saveCheckinCb, todayWater, setTodayWater,
    todaySteps, setTodaySteps, streak, allCheckins, workouts, refreshWorkouts,
    addWorkout, removeWorkout, customFoods, addCustomFood, loading, allMeals,
  }), [profile, setProfile, todayMeals, refreshMeals, addMeal, removeMeal,
    todayCheckin, refreshCheckin, saveCheckinCb, todayWater, setTodayWater,
    todaySteps, setTodaySteps, streak, allCheckins, workouts, refreshWorkouts,
    addWorkout, removeWorkout, customFoods, addCustomFood, loading, allMeals]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
