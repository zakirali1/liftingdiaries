import 'dotenv/config';

const exerciseNames = [
  'Barbell Bench Press',
  'Incline Barbell Bench Press',
  'Incline Dumbbell Press',
  'Dumbbell Bench Press',
  'Push-Up',
  'Dip',
  'Overhead Press',
  'Dumbbell Shoulder Press',
  'Lateral Raise',
  'Face Pull',
  'Barbell Back Squat',
  'Front Squat',
  'Leg Press',
  'Bulgarian Split Squat',
  'Leg Extension',
  'Conventional Deadlift',
  'Romanian Deadlift',
  'Leg Curl',
  'Hip Thrust',
  'Calf Raise',
  'Pull-Up',
  'Chin-Up',
  'Lat Pulldown',
  'Barbell Row',
  'Seated Cable Row',
  'Dumbbell Row',
  'Barbell Curl',
  'Dumbbell Curl',
  'Hammer Curl',
  'Triceps Pushdown',
  'Skull Crusher',
  'Plank',
];

async function main() {
  // Dynamic import so `dotenv/config` populates DATABASE_URL before `@/db` reads it.
  const { db } = await import('./index');
  const { exercises } = await import('./schema');

  // Shared catalog rows have a null user_id. The (user_id, name) unique constraint is
  // nullsNotDistinct, so re-running the seed is a no-op for existing names.
  const inserted = await db
    .insert(exercises)
    .values(exerciseNames.map((name) => ({ name, userId: null })))
    .onConflictDoNothing()
    .returning({ id: exercises.id });

  console.log(`Seeded ${inserted.length} new exercises (${exerciseNames.length} in catalog).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
