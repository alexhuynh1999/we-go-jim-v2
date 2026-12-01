import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createSessionPersistence,
  type SessionPersistenceDeps,
} from "./session-persistence";
import type { WorkoutSession } from "./types";

function makeSession(overrides?: Partial<WorkoutSession>): WorkoutSession {
  return {
    id: "session-1",
    startedAt: "2024-01-15T10:00:00Z",
    endedAt: null,
    templateId: null,
    name: "Quick Workout",
    exercises: [],
    ...overrides,
  };
}

function createFakeDeps(): SessionPersistenceDeps & {
  saved: WorkoutSession[];
  deleted: string[];
} {
  return {
    saved: [],
    deleted: [],
    async saveSession(session: WorkoutSession): Promise<void> {
      this.saved.push(session);
    },
    async deleteSession(id: string): Promise<void> {
      this.deleted.push(id);
    },
    async listSessions(): Promise<WorkoutSession[]> {
      return [];
    },
  };
}

describe("session-persistence", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  describe("loadResumable", () => {
    it("returns the first in-progress session", async () => {
      const deps = createFakeDeps();
      deps.listSessions = async () => [
        makeSession({ id: "finished", endedAt: "2024-01-15T11:00:00Z" }),
        makeSession({ id: "resumable" }),
      ];
      const persistence = createSessionPersistence(deps);
      const result = await persistence.loadResumable();
      expect(result?.id).toBe("resumable");
    });

    it("returns null when no in-progress session exists", async () => {
      const deps = createFakeDeps();
      deps.listSessions = async () => [
        makeSession({ id: "finished", endedAt: "2024-01-15T11:00:00Z" }),
      ];
      const persistence = createSessionPersistence(deps);
      const result = await persistence.loadResumable();
      expect(result).toBeNull();
    });
  });

  describe("serialised writes", () => {
    it("serialises auto-saves so finish always lands last", async () => {
      const deps = createFakeDeps();
      const persistence = createSessionPersistence(deps);

      persistence.start(makeSession());
      persistence.enqueue(makeSession({ id: "session-1", exercises: [] }));
      await persistence.finish(
        makeSession({ id: "session-1", endedAt: "2024-01-15T11:00:00Z" }),
      );

      expect(deps.saved).toHaveLength(3);
      expect(deps.saved[2]!.endedAt).toBe("2024-01-15T11:00:00Z");
    });

    it("prevents a delayed auto-save from overwriting the finished session", async () => {
      const deps = createFakeDeps();
      const persistence = createSessionPersistence(deps);

      // Simulate a delayed auto-save that would have fired after finish
      persistence.enqueue(
        makeSession({ id: "session-1", name: "in-progress delayed" }),
      );
      const finishPromise = persistence.finish(
        makeSession({
          id: "session-1",
          name: "finished",
          endedAt: "2024-01-15T11:00:00Z",
        }),
      );

      await finishPromise;

      expect(deps.saved[deps.saved.length - 1]!.endedAt).toBe(
        "2024-01-15T11:00:00Z",
      );
      expect(deps.saved[deps.saved.length - 1]!.name).toBe("finished");
    });

    it("waits for in-flight auto-saves before finishing", async () => {
      const deps = createFakeDeps();
      const persistence = createSessionPersistence(deps);

      persistence.start(makeSession());
      const finishPromise = persistence.finish(
        makeSession({ id: "session-1", endedAt: "2024-01-15T11:00:00Z" }),
      );

      await finishPromise;
      expect(deps.saved).toHaveLength(2);
    });
  });

  describe("abandon", () => {
    it("deletes the session after pending writes", async () => {
      const deps = createFakeDeps();
      const persistence = createSessionPersistence(deps);

      persistence.start(makeSession());
      await persistence.abandon("session-1");

      expect(deps.saved).toHaveLength(1);
      expect(deps.deleted).toEqual(["session-1"]);
    });
  });

  describe("start", () => {
    it("writes the session with endedAt forced to null", async () => {
      const deps = createFakeDeps();
      const persistence = createSessionPersistence(deps);

      persistence.start(
        makeSession({ id: "session-1", endedAt: "2024-01-15T11:00:00Z" }),
      );
      await persistence.finish(makeSession({ id: "session-1" }));

      expect(deps.saved[0]!.endedAt).toBeNull();
    });
  });
});
