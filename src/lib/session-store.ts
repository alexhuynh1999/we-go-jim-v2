import type { WorkoutSession, WorkoutTemplate, ExerciseSet } from "./types";
import { getHeaviestSet } from "./heaviest-set";
import { createIndexedDBRepository } from "./indexeddb-repository";
import {
  openDB,
  STORE_SESSIONS,
  STORE_TEMPLATES,
  STORE_CUSTOM_EXERCISES,
  STORE_EXERCISE_META,
} from "./db";

const sessionRepo = createIndexedDBRepository<WorkoutSession>(STORE_SESSIONS);
const templateRepo = createIndexedDBRepository<WorkoutTemplate>(STORE_TEMPLATES);

// ─── Session operations ───

export async function saveSession(session: WorkoutSession): Promise<void> {
  return sessionRepo.put(session);
}

export async function loadSession(
  id: string,
): Promise<WorkoutSession | null> {
  return sessionRepo.get(id);
}

export async function listSessions(): Promise<WorkoutSession[]> {
  return sessionRepo.getAllFromIndex("startedAt", "desc");
}

export async function deleteSession(id: string): Promise<void> {
  return sessionRepo.delete(id);
}

// ─── Template operations ───

export async function saveTemplate(
  template: WorkoutTemplate,
): Promise<void> {
  return templateRepo.put(template);
}

export async function loadTemplate(
  id: string,
): Promise<WorkoutTemplate | null> {
  return templateRepo.get(id);
}

export async function listTemplates(): Promise<WorkoutTemplate[]> {
  return templateRepo.getAllFromIndex("lastUsedAt", "desc");
}

export async function deleteTemplate(id: string): Promise<WorkoutTemplate | null> {
  // Read first so callers (e.g. the Templates undo toast) can offer a restore.
  const existing = await templateRepo.get(id);
  await templateRepo.delete(id);
  return existing;
}

// ─── Heaviest set lookup ───

/**
 * Finds the heaviest set for a given exercise across all completed sessions.
 * Scans all sessions (excluding in-progress sessions where endedAt is null).
 */
export async function getHeaviestSetForExercise(
  exerciseId: string,
): Promise<ExerciseSet | null> {
  const sessions = await listSessions();
  const completedSessions = sessions.filter((s) => s.endedAt !== null);

  // Collect all non-warmup sets for this exercise, chronologically ordered
  const allSets: ExerciseSet[] = [];
  for (const session of completedSessions) {
    for (const exercise of session.exercises) {
      if (exercise.exerciseId === exerciseId) {
        // We want the latest session's sets first for context,
        // but heaviest-set logic is pure so order doesn't matter
        allSets.push(...exercise.sets);
      }
    }
  }

  return getHeaviestSet(allSets);
}

/**
 * Clears all user data from the IndexedDB stores. Used by import/replace and
 * by Clear All Data (see `clearAllDataAndSettings`, which also resets settings).
 */
export async function clearAllData(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [STORE_SESSIONS, STORE_TEMPLATES, STORE_CUSTOM_EXERCISES, STORE_EXERCISE_META],
      "readwrite",
    );
    tx.objectStore(STORE_SESSIONS).clear();
    tx.objectStore(STORE_TEMPLATES).clear();
    tx.objectStore(STORE_CUSTOM_EXERCISES).clear();
    tx.objectStore(STORE_EXERCISE_META).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
