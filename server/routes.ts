import type { Express } from "express";
import { createServer, type Server } from "node:http";
import bcrypt from "bcryptjs";
import { eq, and } from "drizzle-orm";
import { db } from "./db";
import { requireAuth, signToken, type AuthRequest } from "./auth";
import * as schema from "../shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // ─── Auth ────────────────────────────────────────────────────────────────

  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ message: "Email and password required" });
      }

      const existing = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, email))
        .limit(1);

      if (existing.length > 0) {
        return res.status(409).json({ message: "Email already registered" });
      }

      const hashed = await bcrypt.hash(password, 10);
      const [user] = await db
        .insert(schema.users)
        .values({ email, password: hashed })
        .returning();

      const token = signToken(user.id);
      return res.status(201).json({ token, userId: user.id });
    } catch {
      return res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ message: "Email and password required" });
      }

      const [user] = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, email))
        .limit(1);

      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const token = signToken(user.id);
      return res.json({ token, userId: user.id });
    } catch {
      return res.status(500).json({ message: "Login failed" });
    }
  });

  // ─── Profile ─────────────────────────────────────────────────────────────

  app.get("/api/profile", requireAuth, async (req: AuthRequest, res) => {
    const [profile] = await db
      .select()
      .from(schema.profiles)
      .where(eq(schema.profiles.userId, req.userId!))
      .limit(1);

    if (!profile) return res.status(404).json({ message: "Profile not found" });
    return res.json(profile);
  });

  app.put("/api/profile", requireAuth, async (req: AuthRequest, res) => {
    const d = req.body;
    const profileData = {
      userId: req.userId!,
      sex: d.sex,
      age: d.age,
      height: d.height,
      weight: String(d.weight),
      activityLevel: d.activityLevel,
      goal: d.goal,
      targetCalories: d.targetCalories,
      targetProtein: d.targetProtein,
      targetCarbs: d.targetCarbs,
      targetFat: d.targetFat,
      targetWater: String(d.targetWater),
      targetSteps: d.targetSteps,
      updatedAt: new Date(),
    };

    const existing = await db
      .select()
      .from(schema.profiles)
      .where(eq(schema.profiles.userId, req.userId!))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(schema.profiles)
        .set(profileData)
        .where(eq(schema.profiles.userId, req.userId!))
        .returning();
      return res.json(updated);
    } else {
      const [created] = await db
        .insert(schema.profiles)
        .values(profileData)
        .returning();
      return res.status(201).json(created);
    }
  });

  // ─── Meals ────────────────────────────────────────────────────────────────

  app.get("/api/meals", requireAuth, async (req: AuthRequest, res) => {
    const meals = await db
      .select()
      .from(schema.mealEntries)
      .where(eq(schema.mealEntries.userId, req.userId!));
    return res.json(meals);
  });

  app.post("/api/meals", requireAuth, async (req: AuthRequest, res) => {
    const entry = req.body;
    const [saved] = await db
      .insert(schema.mealEntries)
      .values({
        id: entry.id,
        userId: req.userId!,
        date: entry.date,
        mealType: entry.mealType,
        foodData: entry.food,
        servings: String(entry.servings),
      })
      .returning();
    return res.status(201).json(saved);
  });

  app.delete("/api/meals/:id", requireAuth, async (req: AuthRequest, res) => {
    await db
      .delete(schema.mealEntries)
      .where(
        and(
          eq(schema.mealEntries.id, req.params.id),
          eq(schema.mealEntries.userId, req.userId!)
        )
      );
    return res.json({ success: true });
  });

  // ─── Check-ins ────────────────────────────────────────────────────────────

  app.get("/api/checkins", requireAuth, async (req: AuthRequest, res) => {
    const all = await db
      .select()
      .from(schema.checkins)
      .where(eq(schema.checkins.userId, req.userId!));
    return res.json(all);
  });

  app.post("/api/checkins", requireAuth, async (req: AuthRequest, res) => {
    const c = req.body;
    const data = {
      userId: req.userId!,
      date: c.date,
      workout: c.workout,
      proteinHit: c.proteinHit,
      caloriesOnTarget: c.caloriesOnTarget,
      waterGoal: c.waterGoal,
      stepsGoal: c.stepsGoal,
      sleep: c.sleep,
      weight: c.weight != null ? String(c.weight) : null,
    };

    const existing = await db
      .select()
      .from(schema.checkins)
      .where(
        and(
          eq(schema.checkins.userId, req.userId!),
          eq(schema.checkins.date, c.date)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(schema.checkins)
        .set(data)
        .where(
          and(
            eq(schema.checkins.userId, req.userId!),
            eq(schema.checkins.date, c.date)
          )
        )
        .returning();
      return res.json(updated);
    } else {
      const [created] = await db
        .insert(schema.checkins)
        .values(data)
        .returning();
      return res.status(201).json(created);
    }
  });

  // ─── Workouts ─────────────────────────────────────────────────────────────

  app.get("/api/workouts", requireAuth, async (req: AuthRequest, res) => {
    const all = await db
      .select()
      .from(schema.workouts)
      .where(eq(schema.workouts.userId, req.userId!));
    return res.json(all);
  });

  app.post("/api/workouts", requireAuth, async (req: AuthRequest, res) => {
    const w = req.body;
    const data = {
      id: w.id,
      userId: req.userId!,
      date: w.date,
      name: w.name,
      exercisesData: w.exercises,
      duration: w.duration ?? null,
    };

    const existing = await db
      .select()
      .from(schema.workouts)
      .where(eq(schema.workouts.id, w.id))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(schema.workouts)
        .set(data)
        .where(eq(schema.workouts.id, w.id))
        .returning();
      return res.json(updated);
    } else {
      const [created] = await db
        .insert(schema.workouts)
        .values(data)
        .returning();
      return res.status(201).json(created);
    }
  });

  app.delete(
    "/api/workouts/:id",
    requireAuth,
    async (req: AuthRequest, res) => {
      await db
        .delete(schema.workouts)
        .where(
          and(
            eq(schema.workouts.id, req.params.id),
            eq(schema.workouts.userId, req.userId!)
          )
        );
      return res.json({ success: true });
    }
  );

  // ─── Water ────────────────────────────────────────────────────────────────

  app.get("/api/water", requireAuth, async (req: AuthRequest, res) => {
    const entries = await db
      .select()
      .from(schema.waterEntries)
      .where(eq(schema.waterEntries.userId, req.userId!));
    return res.json(entries);
  });

  app.post("/api/water", requireAuth, async (req: AuthRequest, res) => {
    const { date, amount } = req.body;

    const existing = await db
      .select()
      .from(schema.waterEntries)
      .where(
        and(
          eq(schema.waterEntries.userId, req.userId!),
          eq(schema.waterEntries.date, date)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(schema.waterEntries)
        .set({ amount: String(amount) })
        .where(
          and(
            eq(schema.waterEntries.userId, req.userId!),
            eq(schema.waterEntries.date, date)
          )
        )
        .returning();
      return res.json(updated);
    } else {
      const [created] = await db
        .insert(schema.waterEntries)
        .values({ userId: req.userId!, date, amount: String(amount) })
        .returning();
      return res.status(201).json(created);
    }
  });

  // ─── Steps ────────────────────────────────────────────────────────────────

  app.get("/api/steps", requireAuth, async (req: AuthRequest, res) => {
    const entries = await db
      .select()
      .from(schema.stepsEntries)
      .where(eq(schema.stepsEntries.userId, req.userId!));
    return res.json(entries);
  });

  app.post("/api/steps", requireAuth, async (req: AuthRequest, res) => {
    const { date, steps } = req.body;

    const existing = await db
      .select()
      .from(schema.stepsEntries)
      .where(
        and(
          eq(schema.stepsEntries.userId, req.userId!),
          eq(schema.stepsEntries.date, date)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(schema.stepsEntries)
        .set({ steps })
        .where(
          and(
            eq(schema.stepsEntries.userId, req.userId!),
            eq(schema.stepsEntries.date, date)
          )
        )
        .returning();
      return res.json(updated);
    } else {
      const [created] = await db
        .insert(schema.stepsEntries)
        .values({ userId: req.userId!, date, steps })
        .returning();
      return res.status(201).json(created);
    }
  });

  // ─── Custom Foods ─────────────────────────────────────────────────────────

  app.get("/api/foods/custom", requireAuth, async (req: AuthRequest, res) => {
    const foods = await db
      .select()
      .from(schema.customFoods)
      .where(eq(schema.customFoods.userId, req.userId!));
    return res.json(foods);
  });

  app.post("/api/foods/custom", requireAuth, async (req: AuthRequest, res) => {
    const f = req.body;
    const [saved] = await db
      .insert(schema.customFoods)
      .values({
        id: f.id,
        userId: req.userId!,
        name: f.name,
        calories: String(f.calories),
        protein: String(f.protein),
        carbs: String(f.carbs),
        fat: String(f.fat),
        servingSize: String(f.servingSize),
        servingUnit: f.servingUnit,
      })
      .returning();
    return res.status(201).json(saved);
  });

  const httpServer = createServer(app);
  return httpServer;
}
