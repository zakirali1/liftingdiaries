"use client";

import { useState, useTransition } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  addExerciseAction,
  addSetAction,
  deleteSetAction,
  removeExerciseAction,
  updateSetAction,
} from "./actions";

type SetDraft = { weight: string; reps: string; isWarmup: boolean };

const emptyDraft: SetDraft = { weight: "", reps: "", isWarmup: false };

type ParsedDraft =
  | { error: string }
  | { reps: number; weightKg: number | null; isWarmup: boolean };

function parseDraft(draft: SetDraft): ParsedDraft {
  const reps = Number(draft.reps);
  const weightKg = draft.weight.trim() === "" ? null : Number(draft.weight);

  if (draft.reps.trim() === "" || !Number.isInteger(reps) || reps < 0 || reps > 1000) {
    return { error: "Reps must be a whole number between 0 and 1000." };
  }
  if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg < 0 || weightKg > 9999.99)) {
    return { error: "Weight must be between 0 and 9999.99 kg." };
  }

  return { reps, weightKg, isWarmup: draft.isWarmup };
}

export function WorkoutExercises({
  workoutId,
  workoutExercises,
  catalog,
}: {
  workoutId: number;
  workoutExercises: {
    id: number;
    exercise: { id: number; name: string };
    sets: {
      id: number;
      reps: number;
      weightKg: number | null;
      isWarmup: boolean;
    }[];
  }[];
  catalog: { id: number; name: string }[];
}) {
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<number, SetDraft>>({});
  const [editingSetId, setEditingSetId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<SetDraft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(task: () => Promise<void>, failureMessage: string) {
    setError(null);
    startTransition(async () => {
      try {
        await task();
      } catch {
        setError(failureMessage);
      }
    });
  }

  function handleAddExercise() {
    if (!selectedExerciseId) return;
    run(async () => {
      await addExerciseAction({
        workoutId,
        exerciseId: Number(selectedExerciseId),
      });
      setSelectedExerciseId(null);
    }, "Could not add the exercise. Please try again.");
  }

  function handleAddSet(workoutExerciseId: number) {
    const parsed = parseDraft(drafts[workoutExerciseId] ?? emptyDraft);
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    run(
      () => addSetAction({ workoutId, workoutExerciseId, ...parsed }).then(() => {}),
      "Could not add the set. Please try again.",
    );
  }

  function handleSaveSet(setId: number) {
    const parsed = parseDraft(editDraft);
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    run(async () => {
      await updateSetAction({ workoutId, setId, ...parsed });
      setEditingSetId(null);
    }, "Could not update the set. Please try again.");
  }

  function updateDraft(workoutExerciseId: number, patch: Partial<SetDraft>) {
    setDrafts((current) => ({
      ...current,
      [workoutExerciseId]: { ...(current[workoutExerciseId] ?? emptyDraft), ...patch },
    }));
  }

  const catalogItems = catalog.map((exercise) => ({
    value: String(exercise.id),
    label: exercise.name,
  }));

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Add exercise</CardTitle>
          <CardDescription>Choose an exercise to log sets for.</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Select
            items={catalogItems}
            value={selectedExerciseId}
            onValueChange={setSelectedExerciseId}
          >
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select an exercise" />
            </SelectTrigger>
            <SelectContent>
              {catalogItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleAddExercise} disabled={isPending || !selectedExerciseId}>
            Add
          </Button>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {workoutExercises.length === 0 && (
        <p className="text-sm text-muted-foreground">No exercises logged yet.</p>
      )}

      {workoutExercises.map((workoutExercise) => {
        const draft = drafts[workoutExercise.id] ?? emptyDraft;

        return (
          <Card key={workoutExercise.id}>
            <CardHeader>
              <CardTitle>{workoutExercise.exercise.name}</CardTitle>
              <CardAction>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() =>
                    run(
                      () =>
                        removeExerciseAction({
                          workoutId,
                          workoutExerciseId: workoutExercise.id,
                        }),
                      "Could not remove the exercise. Please try again.",
                    )
                  }
                >
                  Remove
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {workoutExercise.sets.length === 0 ? (
                <p className="text-sm text-muted-foreground">No sets logged yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Weight (kg)</TableHead>
                      <TableHead>Reps</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {workoutExercise.sets.map((set, index) =>
                      editingSetId === set.id ? (
                        <TableRow key={set.id}>
                          <TableCell>{index + 1}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step="any"
                              aria-label="Weight in kg"
                              className="w-24"
                              value={editDraft.weight}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, weight: e.target.value })
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              step={1}
                              aria-label="Reps"
                              className="w-20"
                              value={editDraft.reps}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, reps: e.target.value })
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Label className="gap-2">
                              <Checkbox
                                checked={editDraft.isWarmup}
                                onCheckedChange={(checked) =>
                                  setEditDraft({ ...editDraft, isWarmup: checked })
                                }
                              />
                              Warm-up
                            </Label>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                disabled={isPending}
                                onClick={() => handleSaveSet(set.id)}
                              >
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setEditingSetId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        <TableRow key={set.id}>
                          <TableCell>{index + 1}</TableCell>
                          <TableCell>{set.weightKg ?? "Bodyweight"}</TableCell>
                          <TableCell>{set.reps}</TableCell>
                          <TableCell>
                            {set.isWarmup ? (
                              <Badge variant="secondary">Warm-up</Badge>
                            ) : (
                              <Badge variant="outline">Working</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() => {
                                  setError(null);
                                  setEditingSetId(set.id);
                                  setEditDraft({
                                    weight: set.weightKg === null ? "" : String(set.weightKg),
                                    reps: String(set.reps),
                                    isWarmup: set.isWarmup,
                                  });
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() =>
                                  run(
                                    () => deleteSetAction({ workoutId, setId: set.id }),
                                    "Could not delete the set. Please try again.",
                                  )
                                }
                              >
                                Delete
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ),
                    )}
                  </TableBody>
                </Table>
              )}

              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`weight-${workoutExercise.id}`}>Weight (kg)</Label>
                  <Input
                    id={`weight-${workoutExercise.id}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    placeholder="Bodyweight"
                    className="w-28"
                    value={draft.weight}
                    onChange={(e) => updateDraft(workoutExercise.id, { weight: e.target.value })}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`reps-${workoutExercise.id}`}>Reps</Label>
                  <Input
                    id={`reps-${workoutExercise.id}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    className="w-20"
                    value={draft.reps}
                    onChange={(e) => updateDraft(workoutExercise.id, { reps: e.target.value })}
                  />
                </div>
                <Label className="h-9 gap-2">
                  <Checkbox
                    checked={draft.isWarmup}
                    onCheckedChange={(checked) =>
                      updateDraft(workoutExercise.id, { isWarmup: checked })
                    }
                  />
                  Warm-up
                </Label>
                <Button disabled={isPending} onClick={() => handleAddSet(workoutExercise.id)}>
                  Add set
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
