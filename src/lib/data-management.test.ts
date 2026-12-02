import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { get } from "svelte/store";
import "fake-indexeddb/auto";
import {
  exportAllData,
  importAllData,
  validateImportItems,
  type BackupData,
  validateBackup,
  getBackupFilename,
  formatImportError,
  clearAllDataAndSettings,
  CURRENT_VERSION,
} from "./data-management";
import { saveSettings, getDefaultWeightUnit } from "./settings-store";
import { settings } from "./settings";
import { saveCustomExercise, getCustomExercises, } from "./exercise-store";
import { deepProxy } from "./deep-proxy";
import type { AppSettings, WorkoutSession, WorkoutTemplate, Exercise } from "./types";
import {
  saveSession,
  listSessions,
  saveTemplate,
  listTemplates,
  clearAllData,
} from "./session-store";

function makeSession(
  overrides?: Partial<WorkoutSession>,
): WorkoutSession {
  return {
    id: "session-1",
    startedAt: "2024-01-15T10:00:00Z",
    endedAt: "2024-01-15T11:00:00Z",
    templateId: null,
    name: "Quick Workout",
    exercises: [
      {
        exerciseId: "ex-bench",
        exerciseName: "Bench Press",
        fields: ["weight", "reps"],
        muscleGroups: ["chest"],
        equipment: "barbell",
        sets: [{ weight: 80, reps: 5 }],
      },
    ],
    ...overrides,
  };
}

function makeTemplate(
  overrides?: Partial<WorkoutTemplate>,
): WorkoutTemplate {
  return {
    id: "template-1",
    name: "Push Day",
    exercises: [
      { exerciseId: "ex-bench", equipment: "barbell", setCount: 3 },
    ],
    createdAt: "2024-01-01T08:00:00Z",
    lastUsedAt: "2024-01-15T10:00:00Z",
    useCount: 5,
    ...overrides,
  };
}

describe("data-management", () => {
  beforeEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
    localStorage.clear();
  });

  afterEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
  });

  describe("getBackupFilename", () => {
    it("generates a filename with today's date", () => {
      const filename = getBackupFilename();
      const today = new Date().toISOString().slice(0, 10);
      expect(filename).toBe(`we-go-jim-backup-${today}.json`);
    });
  });

  describe("exportAllData", () => {
    it("exports an empty backup when no data exists", async () => {
      const backup = await exportAllData();
      expect(backup.version).toBe(CURRENT_VERSION);
      expect(backup.exportedAt).toBeTruthy();
      expect(backup.workouts).toEqual([]);
      expect(backup.templates).toEqual([]);
      expect(backup.customExercises).toEqual([]);
      expect(backup.settings).toEqual({
        restTimerSeconds: 150,
        weightUnit: "lb",
        darkMode: "system",
      });
    });

    it("includes all saved sessions and templates", async () => {
      await saveSession(makeSession({ id: "s1" }));
      await saveTemplate(makeTemplate({ id: "t1" }));
      saveSettings({
        restTimerSeconds: 90,
        weightUnit: "kg",
        darkMode: "dark",
      });

      const backup = await exportAllData();
      expect(backup.workouts).toHaveLength(1);
      expect(backup.workouts[0]?.id).toBe("s1");
      expect(backup.templates).toHaveLength(1);
      expect(backup.templates[0]?.id).toBe("t1");
      expect(backup.settings.restTimerSeconds).toBe(90);
    });

    it("includes custom exercises in export", async () => {
      const custom: Exercise = {
        id: "custom-export-1",
        name: "Custom Export Test",
        fields: ["time"],
        muscleGroups: ["core"],
        equipment: ["bodyweight"],
        source: "user",
      };
      await saveCustomExercise(custom);
      const backup = await exportAllData();
      expect(backup.customExercises).toHaveLength(1);
      expect(backup.customExercises[0]?.name).toBe("Custom Export Test");
    });
  });

  describe("validateBackup", () => {
    it("accepts a valid backup", () => {
      const backup: BackupData = {
        version: CURRENT_VERSION,
        exportedAt: "2024-01-15T10:00:00Z",
        workouts: [],
        templates: [],
        customExercises: [],
        settings: {},
      };
      const result = validateBackup(backup);
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it("rejects missing version", () => {
      const result = validateBackup({} as BackupData);
      expect(result.valid).toBe(false);
      expect(result.error).toContain("version");
    });

    it("rejects wrong major version", () => {
      const [major] = CURRENT_VERSION.split(".");
      const wrongMajor = `${Number(major) + 1}.0`;
      const result = validateBackup({
        version: wrongMajor,
        exportedAt: "",
        workouts: [],
        templates: [],
        customExercises: [],
        settings: {},
      });
      expect(result.valid).toBe(false);
      expect(result.error).toContain("Major version mismatch");
    });

    it("accepts same-major version differences", () => {
      const [major] = CURRENT_VERSION.split(".");
      const patchBump = `${major}.${Number(major ?? "0") + 1}.99`;
      const result = validateBackup({
        version: patchBump,
        exportedAt: "",
        workouts: [],
        templates: [],
        customExercises: [],
        settings: {},
      });
      expect(result.valid).toBe(true);
    });

    it("rejects missing workouts field", () => {
      const result = validateBackup({
        version: CURRENT_VERSION,
        exportedAt: "",
        templates: [],
        customExercises: [],
        settings: {},
      } as unknown as BackupData);
      expect(result.valid).toBe(false);
      expect(result.error).toContain("workouts");
    });

    it("rejects non-array workouts", () => {
      const result = validateBackup({
        version: CURRENT_VERSION,
        exportedAt: "",
        workouts: "not-array",
        templates: [],
        customExercises: [],
        settings: {},
      } as unknown as BackupData);
      expect(result.valid).toBe(false);
    });
  });

  describe("validateImportItems", () => {
    it("returns no errors for valid backup", () => {
      const backup: BackupData = {
        version: CURRENT_VERSION,
        exportedAt: "2024-06-01T12:00:00Z",
        workouts: [{ id: "s1", startedAt: "", endedAt: null, templateId: null, name: "", exercises: [] }],
        templates: [{ id: "t1", name: "", exercises: [], createdAt: "", lastUsedAt: "", useCount: 0 }],
        customExercises: [{ id: "e1", name: "", fields: [], muscleGroups: [], equipment: [], source: "user" }],
        settings: {},
      };
      expect(validateImportItems(backup)).toEqual([]);
    });

    it("reports workout missing id", () => {
      const errors = validateImportItems({
        version: CURRENT_VERSION,
        exportedAt: "",
        workouts: [{} as any],
        templates: [],
        customExercises: [],
        settings: {},
      });
      expect(errors).toHaveLength(1);
      expect(errors[0]?.type).toBe("workout");
    });

    it("reports workout with null id", () => {
      const errors = validateImportItems({
        version: CURRENT_VERSION,
        exportedAt: "",
        workouts: [{ id: null } as any],
        templates: [],
        customExercises: [],
        settings: {},
      });
      expect(errors).toHaveLength(1);
      expect(errors[0]?.id).toBeNull();
    });

    it("reports workout with empty string id", () => {
      const errors = validateImportItems({
        version: CURRENT_VERSION,
        exportedAt: "",
        workouts: [{ id: "" } as any],
        templates: [],
        customExercises: [],
        settings: {},
      });
      expect(errors).toHaveLength(1);
      expect(errors[0]?.type).toBe("workout");
    });

    it("reports template missing id", () => {
      const errors = validateImportItems({
        version: CURRENT_VERSION,
        exportedAt: "",
        workouts: [],
        templates: [{} as any],
        customExercises: [],
        settings: {},
      });
      expect(errors).toHaveLength(1);
      expect(errors[0]?.type).toBe("template");
    });

    it("reports custom exercise missing id", () => {
      const errors = validateImportItems({
        version: CURRENT_VERSION,
        exportedAt: "",
        workouts: [],
        templates: [],
        customExercises: [{} as any],
        settings: {},
      });
      expect(errors).toHaveLength(1);
      expect(errors[0]?.type).toBe("customExercise");
    });

    it("reports multiple errors across all types", () => {
      const errors = validateImportItems({
        version: CURRENT_VERSION,
        exportedAt: "",
        workouts: [{ id: "ok" } as any, {} as any],
        templates: [{ id: null } as any],
        customExercises: [{ id: "" } as any, {} as any],
        settings: {},
      });
      expect(errors).toHaveLength(4);
    });
  });

  describe("importAllData", () => {
    it("replaces all existing data with backup data", async () => {
      // Seed some data
      await saveSession(makeSession({ id: "old-session" }));
      await saveTemplate(makeTemplate({ id: "old-template" }));
      saveSettings({
        restTimerSeconds: 300,
        weightUnit: "lb",
        darkMode: "light",
      });

      // Import new data
      const backup: BackupData = {
        version: CURRENT_VERSION,
        exportedAt: "2024-06-01T12:00:00Z",
        workouts: [makeSession({ id: "new-session" })],
        templates: [makeTemplate({ id: "new-template" })],
        customExercises: [],
        settings: { restTimerSeconds: 60, weightUnit: "kg", darkMode: "dark" },
      };

      await importAllData(backup);

      // Old data should be gone
      const sessions = await listSessions();
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.id).toBe("new-session");

      const templates = await listTemplates();
      expect(templates).toHaveLength(1);
      expect(templates[0]?.id).toBe("new-template");
    });

    it("restores custom exercises on import", async () => {
      const custom: Exercise = {
        id: "custom-backup-1",
        name: "Custom Backup Exercise",
        fields: ["weight", "reps"],
        muscleGroups: ["chest"],
        equipment: ["dumbbell"],
        source: "user",
        notes: "Test notes",
      };
      await saveCustomExercise(custom);

      // Export
      const backup = await exportAllData();
      expect(backup.customExercises).toHaveLength(1);
      expect(backup.customExercises[0]?.name).toBe("Custom Backup Exercise");

      // Clear and import back
      await clearAllData();
      await importAllData(backup);

      const restored = await getCustomExercises();
      expect(restored).toHaveLength(1);
      expect(restored[0]?.name).toBe("Custom Backup Exercise");
      expect(restored[0]?.source).toBe("user");
    });

    it("handles empty backup data", async () => {
      await saveSession(makeSession({ id: "s1" }));
      const backup: BackupData = {
        version: CURRENT_VERSION,
        exportedAt: "2024-01-01T00:00:00Z",
        workouts: [],
        templates: [],
        customExercises: [],
        settings: {},
      };
      await importAllData(backup);
      expect(await listSessions()).toEqual([]);
      expect(await listTemplates()).toEqual([]);
    });

    it("rejects import with invalid items BEFORE clearing existing data", async () => {
      // Seed data first
      await saveSession(makeSession({ id: "keep-me" }));

      const bad: BackupData = {
        version: CURRENT_VERSION,
        exportedAt: "2024-06-01T12:00:00Z",
        workouts: [{} as any],
        templates: [],
        customExercises: [],
        settings: {},
      };

      await expect(importAllData(bad)).rejects.toThrow(/invalid or missing/);

      // Existing data should still be intact
      const sessions = await listSessions();
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.id).toBe("keep-me");
    });

    it("error message lists all broken items", async () => {
      const backup: BackupData = {
        version: CURRENT_VERSION,
        exportedAt: "2024-06-01T12:00:00Z",
        workouts: [{} as any],
        templates: [{ id: null } as any],
        customExercises: [{ id: "" } as any],
        settings: {},
      };

      let error: Error | null = null;
      try {
        await importAllData(backup);
      } catch (e) {
        error = e as Error;
      }

      expect(error).not.toBeNull();
      expect(error!.message).toContain("3 item(s)");
      expect(error!.message).toContain("workout[0]");
      expect(error!.message).toContain("template[0]");
      expect(error!.message).toContain("customExercise[0]");
    });

    it("strips Svelte 5 Proxy wrappers before storing in IndexedDB", async () => {
      // Simulate a Svelte 5 $state()-wrapped backup object.
      // Svelte 5 wraps assigned objects in deep Proxies. IndexedDB's
      // structured clone algorithm throws "Proxy object could not be cloned"
      // on Proxy-wrapped objects, so importAllData must strip them first.

      // Build a plain object graph, then wrap every nested object in a Proxy
      const plainExercise = { id: "e1", name: "Curls", fields: ["reps"], muscleGroups: ["arms"], equipment: ["dumbbell"], source: "user" as const };
      const plainWorkout = { id: "w1", startedAt: "2024-01-01T00:00:00Z", endedAt: null, templateId: null, name: "Arms Day", exercises: [] };
      const plainTemplate = { id: "t1", name: "Push", exercises: [], createdAt: "2024-01-01T00:00:00Z", lastUsedAt: "2024-01-01T00:00:00Z", useCount: 0 };

      const proxyBackup = deepProxy({
        version: CURRENT_VERSION,
        exportedAt: "2024-06-01T00:00:00Z",
        workouts: [plainWorkout],
        templates: [plainTemplate],
        customExercises: [plainExercise],
        settings: {},
      }) as unknown as BackupData;

      // This would throw "Proxy object could not be cloned" without the fix
      await importAllData(proxyBackup);

      const sessions = await listSessions();
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.id).toBe("w1");

      const templates = await listTemplates();
      expect(templates).toHaveLength(1);
      expect(templates[0]?.id).toBe("t1");

      const exercises = await getCustomExercises();
      expect(exercises).toHaveLength(1);
      expect(exercises[0]?.name).toBe("Curls");
    });

    it("applies imported settings to the reactive settings store immediately", async () => {
      saveSettings({
        restTimerSeconds: 300,
        weightUnit: "lb",
        darkMode: "light",
      });

      const backup: BackupData = {
        version: CURRENT_VERSION,
        exportedAt: "2024-06-01T12:00:00Z",
        workouts: [],
        templates: [],
        customExercises: [],
        settings: { restTimerSeconds: 60, weightUnit: "kg", darkMode: "dark" },
      };

      await importAllData(backup);

      // The running UI must observe the imported settings without a reload.
      expect(get(settings)).toEqual({
        restTimerSeconds: 60,
        weightUnit: "kg",
        darkMode: "dark",
      });
      expect(
        JSON.parse(localStorage.getItem("we-go-jim-settings") ?? "{}"),
      ).toEqual({ restTimerSeconds: 60, weightUnit: "kg", darkMode: "dark" });
    });

    it("coerces invalid imported settings so a reload cannot drift", async () => {
      const backup: BackupData = {
        version: CURRENT_VERSION,
        exportedAt: "2024-06-01T12:00:00Z",
        workouts: [],
        templates: [],
        customExercises: [],
        // Untrusted values: fractional seconds and an unknown dark mode.
        settings: { restTimerSeconds: 90.7, darkMode: "neon" } as never,
      };

      await importAllData(backup);

      // Store and storage must agree with what loadSettings would produce on
      // the next reload (150 default only if omitted; 90.7 floors to 90).
      const expected = {
        restTimerSeconds: 90,
        weightUnit: getDefaultWeightUnit(navigator.language),
        darkMode: "system",
      };
      expect(get(settings)).toEqual(expected);
      expect(
        JSON.parse(localStorage.getItem("we-go-jim-settings") ?? "{}"),
      ).toEqual(expected);
    });
  });

  describe("clearAllDataAndSettings", () => {
    it("clears user data and resets settings to defaults", async () => {
      await saveSession(makeSession({ id: "s1" }));
      await saveTemplate(makeTemplate({ id: "t1" }));
      saveSettings({
        restTimerSeconds: 300,
        weightUnit: "lb",
        darkMode: "light",
      });

      await clearAllDataAndSettings();

      expect(await listSessions()).toEqual([]);
      expect(await listTemplates()).toEqual([]);
      expect(get(settings)).toEqual({
        restTimerSeconds: 150,
        weightUnit: getDefaultWeightUnit(navigator.language),
        darkMode: "system",
      });
    });
  });

  describe("formatImportError", () => {
    it("does not double-prefix an already-formatted import error", () => {
      const err = new Error(
        "Import failed: 1 item(s) have invalid or missing 'id' fields.",
      );
      expect(formatImportError(err)).toBe(
        "Import failed: 1 item(s) have invalid or missing 'id' fields.",
      );
    });

    it("prefixes an arbitrary error", () => {
      expect(formatImportError(new Error("boom"))).toBe("Import failed: boom");
    });

    it("handles non-Error values", () => {
      expect(formatImportError("nope")).toBe("Import failed: Unknown error");
    });
  });
});