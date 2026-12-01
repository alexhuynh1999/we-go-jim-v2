import type { WorkoutSession } from "./types";

export type HomeStats = {
  workoutCount: number;
  activeMinutes: number;
  lastWorkout: WorkoutSession | null;
};

/**
 * Compute the home dashboard stats from a list of sessions.
 *
 * Only finished sessions count toward workouts and active minutes.
 * The most recent finished session is surfaced as the last workout.
 */
export function computeHomeStats(sessions: WorkoutSession[]): HomeStats {
  const completed = sessions.filter((s) => s.endedAt !== null);
  const workoutCount = completed.length;
  const activeMinutes = completed.reduce((total, s) => {
    const durationMs =
      new Date(s.endedAt!).getTime() - new Date(s.startedAt).getTime();
    return total + Math.round(durationMs / 60000);
  }, 0);
  const lastWorkout = completed.length > 0 ? completed[0]! : null;
  return { workoutCount, activeMinutes, lastWorkout };
}
