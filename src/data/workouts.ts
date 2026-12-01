import { auth } from '@clerk/nextjs/server';
import { addDays, startOfDay } from 'date-fns';
import { and, eq, inArray, max } from 'drizzle-orm';
import { db } from '@/db';
import { sets, workoutExercises, workouts } from '@/db/schema';

export async function getWorkoutsForDate(date: Date) {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const start = startOfDay(date);
  const end = addDays(start, 1);

  const rows = await db.query.workouts.findMany({
    where: { userId, startedAt: { gte: start, lt: end } },
    orderBy: { startedAt: 'asc' },
    with: {
      workoutExercises: {
        columns: { id: true },
        orderBy: { order: 'asc' },
        with: {
          exercise: { columns: { name: true } },
          sets: {
            columns: { id: true, reps: true, weightKg: true, isWarmup: true },
            orderBy: { setNumber: 'asc' },
          },
        },
      },
    },
  });

  return rows.map((workout) => ({
    id: workout.id,
    name: workout.name,
    startedAt: workout.startedAt,
    exerciseCount: workout.workoutExercises.length,
    setCount: workout.workoutExercises.reduce((total, we) => total + we.sets.length, 0),
    exercises: workout.workoutExercises.map((we) => ({
      id: we.id,
      name: we.exercise.name,
      sets: we.sets.map((set) => ({
        id: set.id,
        reps: set.reps,
        // numeric columns come back as strings
        weightKg: set.weightKg === null ? null : Number(set.weightKg),
        isWarmup: set.isWarmup,
      })),
    })),
  }));
}

export async function createWorkout(data: { name: string | null; startedAt: Date }) {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const [workout] = await db
    .insert(workouts)
    .values({ ...data, userId })
    .returning();

  return workout;
}

export async function getWorkout(workoutId: number) {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const workout = await db.query.workouts.findFirst({
    where: { id: workoutId, userId },
    with: {
      workoutExercises: {
        orderBy: { order: 'asc' },
        with: {
          exercise: { columns: { id: true, name: true } },
          sets: { orderBy: { setNumber: 'asc' } },
        },
      },
    },
  });
  if (!workout) return undefined;

  return {
    ...workout,
    workoutExercises: workout.workoutExercises.map((we) => ({
      id: we.id,
      exercise: we.exercise,
      sets: we.sets.map((set) => ({
        id: set.id,
        reps: set.reps,
        // numeric columns come back as strings
        weightKg: set.weightKg === null ? null : Number(set.weightKg),
        isWarmup: set.isWarmup,
      })),
    })),
  };
}

export async function updateWorkout(
  workoutId: number,
  data: { name: string | null; startedAt: Date },
) {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const [workout] = await db
    .update(workouts)
    .set(data)
    .where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId)))
    .returning();

  return workout;
}

// Resolves the current user's IDs of workout_exercises (via their workouts) as a subquery,
// so nested writes are constrained to rows reachable from a workout the user owns.
function ownedWorkoutExerciseIds(userId: string) {
  return db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(eq(workouts.userId, userId));
}

export async function addExerciseToWorkout(data: { workoutId: number; exerciseId: number }) {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const workout = await db.query.workouts.findFirst({
    columns: { id: true },
    where: { id: data.workoutId, userId },
  });
  if (!workout) throw new Error('Workout not found');

  // Only shared catalog exercises can be added.
  const exercise = await db.query.exercises.findFirst({
    columns: { id: true },
    where: { id: data.exerciseId, userId: { isNull: true } },
  });
  if (!exercise) throw new Error('Exercise not found');

  const [{ maxOrder }] = await db
    .select({ maxOrder: max(workoutExercises.order) })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workout.id));

  const [workoutExercise] = await db
    .insert(workoutExercises)
    .values({ workoutId: workout.id, exerciseId: exercise.id, order: (maxOrder ?? 0) + 1 })
    .returning();

  return workoutExercise;
}

export async function removeWorkoutExercise(workoutExerciseId: number) {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  // Sets are removed by the foreign key cascade.
  const deleted = await db
    .delete(workoutExercises)
    .where(
      and(
        eq(workoutExercises.id, workoutExerciseId),
        inArray(workoutExercises.id, ownedWorkoutExerciseIds(userId)),
      ),
    )
    .returning({ id: workoutExercises.id });

  return deleted.length > 0;
}

export async function addSet(data: {
  workoutExerciseId: number;
  reps: number;
  weightKg: number | null;
  isWarmup: boolean;
}) {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const [owned] = await db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .where(
      and(
        eq(workoutExercises.id, data.workoutExerciseId),
        inArray(workoutExercises.id, ownedWorkoutExerciseIds(userId)),
      ),
    );
  if (!owned) throw new Error('Exercise not found');

  const [{ maxSetNumber }] = await db
    .select({ maxSetNumber: max(sets.setNumber) })
    .from(sets)
    .where(eq(sets.workoutExerciseId, owned.id));

  const [set] = await db
    .insert(sets)
    .values({
      workoutExerciseId: owned.id,
      setNumber: (maxSetNumber ?? 0) + 1,
      reps: data.reps,
      weightKg: data.weightKg === null ? null : data.weightKg.toFixed(2),
      isWarmup: data.isWarmup,
    })
    .returning();

  return set;
}

export async function updateSet(
  setId: number,
  data: { reps: number; weightKg: number | null; isWarmup: boolean },
) {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const [set] = await db
    .update(sets)
    .set({
      reps: data.reps,
      weightKg: data.weightKg === null ? null : data.weightKg.toFixed(2),
      isWarmup: data.isWarmup,
    })
    .where(
      and(eq(sets.id, setId), inArray(sets.workoutExerciseId, ownedWorkoutExerciseIds(userId))),
    )
    .returning();

  return set;
}

export async function deleteSet(setId: number) {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const deleted = await db
    .delete(sets)
    .where(
      and(eq(sets.id, setId), inArray(sets.workoutExerciseId, ownedWorkoutExerciseIds(userId))),
    )
    .returning({ id: sets.id });

  return deleted.length > 0;
}
