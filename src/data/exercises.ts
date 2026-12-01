import { auth } from '@clerk/nextjs/server';
import { db } from '@/db';

// The shared exercise catalog (user_id null). Users cannot create their own exercises.
export async function getExercises() {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  return db.query.exercises.findMany({
    columns: { id: true, name: true },
    where: { userId: { isNull: true } },
    orderBy: { name: 'asc' },
  });
}
