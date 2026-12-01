import Link from "next/link";
import { format, isValid, parse } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getWorkoutsForDate } from "@/data/workouts";
import { DatePicker } from "./date-picker";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date: dateParam } = await searchParams;
  const parsed = dateParam
    ? parse(dateParam, "yyyy-MM-dd", new Date())
    : new Date();
  const date = isValid(parsed) ? parsed : new Date();

  const workouts = await getWorkoutsForDate(date);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>

      <div className="flex flex-col items-start gap-6 md:flex-row">
        <Card className="w-fit shrink-0">
          <CardContent>
            <DatePicker date={date} />
          </CardContent>
        </Card>

        <Card className="w-full min-w-0 flex-1">
          <CardHeader>
            <CardTitle>Workouts</CardTitle>
            <CardDescription>
              Logged on {format(date, "do MMM yyyy")}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {workouts.length === 0 ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-sm text-muted-foreground">
                  No workouts logged for this date.
                </p>
                <Button
                  nativeButton={false}
                  render={
                    <Link
                      href={`/dashboard/workout/new?date=${format(date, "yyyy-MM-dd")}`}
                    />
                  }
                >
                  Add a new log
                </Button>
              </div>
            ) : (
              workouts.map((workout) => (
                <Card key={workout.id} size="sm">
                  <CardHeader>
                    <CardTitle>{workout.name ?? "Untitled workout"}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {workout.exercises.length > 0 && (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Exercise</TableHead>
                            <TableHead>Sets</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {workout.exercises.map((exercise) => (
                            <TableRow key={exercise.id}>
                              <TableCell className="font-medium">
                                {exercise.name}
                              </TableCell>
                              <TableCell>
                                {exercise.sets.length === 0 ? (
                                  <span className="text-muted-foreground">
                                    No sets
                                  </span>
                                ) : (
                                  <div className="flex flex-wrap gap-1">
                                    {exercise.sets.map((set) => (
                                      <Badge
                                        key={set.id}
                                        variant={
                                          set.isWarmup ? "outline" : "secondary"
                                        }
                                      >
                                        {set.weightKg === null
                                          ? "BW"
                                          : `${set.weightKg} kg`}{" "}
                                        × {set.reps}
                                        {set.isWarmup && " (warm-up)"}
                                      </Badge>
                                    ))}
                                  </div>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                    <div className="flex gap-2">
                      <Badge variant="secondary">
                        {workout.exerciseCount} exercises
                      </Badge>
                      <Badge variant="secondary">{workout.setCount} sets</Badge>
                      <Button
                        className="ml-auto"
                        variant="outline"
                        size="sm"
                        nativeButton={false}
                        render={
                          <Link href={`/dashboard/workout/${workout.id}`} />
                        }
                      >
                        Edit
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
