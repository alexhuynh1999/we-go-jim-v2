import type { Exercise } from "./types";
import builtinExercises from "../data/exercises.json";
import { createIndexedDBRepository } from "./indexeddb-repository";
import {
  openDB,
  getStore,
  STORE_CUSTOM_EXERCISES,
  STORE_EXERCISE_META,
} from "./db";

const HIDDEN_BUILTINS_KEY = "hiddenBuiltins";

const customExerciseRepo = createIndexedDBRepository<Exercise>(
  STORE_CUSTOM_EXERCISES,
);

// ─── Hidden built-in exercises ───

/**
 * Get the list of hidden built-in exercise IDs.
 */
export async function getHiddenExerciseIds(): Promise<string[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    try {
      const store = getStore(db, STORE_EXERCISE_META);
      const request = store.get(HIDDEN_BUILTINS_KEY);
      request.onsuccess = () => {
        db.close();
        resolve((request.result as string[]) ?? []);
      };
      request.onerror = () => {
        db.close();
        reject(request.error);
      };
    } catch (e) {
      db.close();
      reject(e);
    }
  });
}

/**
 * Mark a built-in exercise as hidden. Custom exercises should be hard-deleted instead.
 */
export async function hideBuiltinExercise(id: string): Promise<void> {
  const hidden = await getHiddenExerciseIds();
  if (hidden.includes(id)) return; // already hidden
  hidden.push(id);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const store = getStore(db, STORE_EXERCISE_META, "readwrite");
    const request = store.put(hidden, HIDDEN_BUILTINS_KEY);
    request.onsuccess = () => {
      db.close();
      resolve();
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

/**
 * Unhide a previously hidden built-in exercise.
 */
export async function unhideBuiltinExercise(id: string): Promise<void> {
  const hidden = await getHiddenExerciseIds();
  const filtered = hidden.filter((h) => h !== id);
  if (filtered.length === hidden.length) return; // wasn't hidden
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const store = getStore(db, STORE_EXERCISE_META, "readwrite");
    const request = store.put(filtered, HIDDEN_BUILTINS_KEY);
    request.onsuccess = () => {
      db.close();
      resolve();
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

// ─── Custom exercises ───

/**
 * Get all custom exercises from IndexedDB.
 */
export async function getCustomExercises(): Promise<Exercise[]> {
  return customExerciseRepo.getAll();
}

/**
 * Save (insert or update) a custom exercise.
 */
export async function saveCustomExercise(exercise: Exercise): Promise<void> {
  return customExerciseRepo.put(exercise);
}

/**
 * Hard-delete a custom exercise. Built-in exercises should use hideBuiltinExercise instead.
 */
export async function deleteCustomExercise(id: string): Promise<void> {
  return customExerciseRepo.delete(id);
}

// ─── Combined catalog ───

/**
 * Get the full exercise catalog: built-in exercises (minus hidden ones)
 * plus custom exercises.
 */
export async function listExercises(): Promise<Exercise[]> {
  const [hiddenIds, customExercises] = await Promise.all([
    getHiddenExerciseIds(),
    getCustomExercises(),
  ]);

  const builtins = (builtinExercises as Exercise[]).filter(
    (ex) => !hiddenIds.includes(ex.id),
  );

  return [...builtins, ...customExercises];
}

/**
 * Get a single exercise by id, checking built-ins and custom exercises.
 */
export async function getExercise(id: string): Promise<Exercise | null> {
  // Check built-ins first
  const builtin = (builtinExercises as Exercise[]).find((e) => e.id === id);
  if (builtin) {
    const hiddenIds = await getHiddenExerciseIds();
    if (hiddenIds.includes(id)) return null;
    return builtin;
  }

  // Check custom exercises
  return customExerciseRepo.get(id);
}

/**
 * Generate a runtime v4-style UUID for custom exercises.
 */
export function generateExerciseId(): string {
  return crypto.randomUUID();
}
