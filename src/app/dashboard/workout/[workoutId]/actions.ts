'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  addExerciseToWorkout,
  addSet,
  deleteSet,
  removeWorkoutExercise,
  updateSet,
  updateWorkout,
} from '@/data/workouts';

const updateWorkoutSchema = z.object({
  workoutId: z.number().int().positive(),
  name: z.string().trim().max(100).nullable(),
  startedAt: z.coerce.date(),
});

type UpdateWorkoutParams = z.infer<typeof updateWorkoutSchema>;

export async function updateWorkoutAction(params: UpdateWorkoutParams) {
  const { workoutId, ...data } = updateWorkoutSchema.parse(params);

  const workout = await updateWorkout(workoutId, { ...data, name: data.name || null });
  if (!workout) throw new Error('Workout not found');

  revalidatePath('/dashboard');
  return workout;
}

const addExerciseSchema = z.object({
  workoutId: z.number().int().positive(),
  exerciseId: z.number().int().positive(),
});

type AddExerciseParams = z.infer<typeof addExerciseSchema>;

export async function addExerciseAction(params: AddExerciseParams) {
  const data = addExerciseSchema.parse(params);

  const workoutExercise = await addExerciseToWorkout(data);

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/workout/${data.workoutId}`);
  return workoutExercise;
}

const removeExerciseSchema = z.object({
  workoutId: z.number().int().positive(),
  workoutExerciseId: z.number().int().positive(),
});

type RemoveExerciseParams = z.infer<typeof removeExerciseSchema>;

export async function removeExerciseAction(params: RemoveExerciseParams) {
  const { workoutId, workoutExerciseId } = removeExerciseSchema.parse(params);

  const removed = await removeWorkoutExercise(workoutExerciseId);
  if (!removed) throw new Error('Exercise not found');

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/workout/${workoutId}`);
}

const setFieldsSchema = z.object({
  reps: z.number().int().min(0).max(1000),
  weightKg: z.number().min(0).max(9999.99).nullable(),
  isWarmup: z.boolean(),
});

const addSetSchema = setFieldsSchema.extend({
  workoutId: z.number().int().positive(),
  workoutExerciseId: z.number().int().positive(),
});

type AddSetParams = z.infer<typeof addSetSchema>;

export async function addSetAction(params: AddSetParams) {
  const { workoutId, ...data } = addSetSchema.parse(params);

  const set = await addSet(data);

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/workout/${workoutId}`);
  return set;
}

const updateSetSchema = setFieldsSchema.extend({
  workoutId: z.number().int().positive(),
  setId: z.number().int().positive(),
});

type UpdateSetParams = z.infer<typeof updateSetSchema>;

export async function updateSetAction(params: UpdateSetParams) {
  const { workoutId, setId, ...data } = updateSetSchema.parse(params);

  const set = await updateSet(setId, data);
  if (!set) throw new Error('Set not found');

  revalidatePath(`/dashboard/workout/${workoutId}`);
  return set;
}

const deleteSetSchema = z.object({
  workoutId: z.number().int().positive(),
  setId: z.number().int().positive(),
});

type DeleteSetParams = z.infer<typeof deleteSetSchema>;

export async function deleteSetAction(params: DeleteSetParams) {
  const { workoutId, setId } = deleteSetSchema.parse(params);

  const deleted = await deleteSet(setId);
  if (!deleted) throw new Error('Set not found');

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/workout/${workoutId}`);
}
