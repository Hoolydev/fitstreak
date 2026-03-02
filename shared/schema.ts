import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  integer,
  numeric,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const profiles = pgTable("profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  sex: text("sex").notNull(),
  age: integer("age").notNull(),
  height: integer("height").notNull(),
  weight: numeric("weight").notNull(),
  activityLevel: text("activity_level").notNull(),
  goal: text("goal").notNull(),
  targetCalories: integer("target_calories").notNull(),
  targetProtein: integer("target_protein").notNull(),
  targetCarbs: integer("target_carbs").notNull(),
  targetFat: integer("target_fat").notNull(),
  targetWater: numeric("target_water").notNull(),
  targetSteps: integer("target_steps").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const mealEntries = pgTable("meal_entries", {
  id: text("id").primaryKey(), // client-generated
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  date: text("date").notNull(), // YYYY-MM-DD
  mealType: text("meal_type").notNull(),
  foodData: jsonb("food_data").notNull(), // FoodItem JSON
  servings: numeric("servings").notNull(),
});

export const checkins = pgTable("checkins", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  date: text("date").notNull(), // YYYY-MM-DD (unique per user)
  workout: boolean("workout").notNull().default(false),
  proteinHit: boolean("protein_hit").notNull().default(false),
  caloriesOnTarget: boolean("calories_on_target").notNull().default(false),
  waterGoal: boolean("water_goal").notNull().default(false),
  stepsGoal: boolean("steps_goal").notNull().default(false),
  sleep: boolean("sleep").notNull().default(false),
  weight: numeric("weight"),
});

export const workouts = pgTable("workouts", {
  id: text("id").primaryKey(), // client-generated
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  name: text("name").notNull(),
  exercisesData: jsonb("exercises_data").notNull(), // WorkoutExercise[]
  duration: integer("duration"),
});

export const waterEntries = pgTable("water_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  amount: numeric("amount").notNull(),
});

export const stepsEntries = pgTable("steps_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  steps: integer("steps").notNull(),
});

export const customFoods = pgTable("custom_foods", {
  id: text("id").primaryKey(), // client-generated
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  calories: numeric("calories").notNull(),
  protein: numeric("protein").notNull(),
  carbs: numeric("carbs").notNull(),
  fat: numeric("fat").notNull(),
  servingSize: numeric("serving_size").notNull(),
  servingUnit: text("serving_unit").notNull(),
});

// Auth insert schema
export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
