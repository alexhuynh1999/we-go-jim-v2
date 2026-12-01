import type { WorkoutSession } from "./types";

export type SessionPersistenceDeps = {
  saveSession(session: WorkoutSession): Promise<void>;
  deleteSession(id: string): Promise<void>;
  listSessions(): Promise<WorkoutSession[]>;
};

export type SessionPersistence = {
  /** Load any in-progress session that can be resumed. */
  loadResumable(): Promise<WorkoutSession | null>;
  /** Start tracking a new in-progress session. */
  start(session: WorkoutSession): void;
  /** Queue a write of the latest session state. */
  enqueue(session: WorkoutSession): void;
  /** Drain the queue, then write the finished session, and return when complete. */
  finish(session: WorkoutSession): Promise<void>;
  /** Delete the persisted session (e.g. when abandoned). */
  abandon(id: string): Promise<void>;
};

/**
 * Coordinates persistence for an active workout session.
 *
 * Auto-saves are fire-and-forget to keep the UI responsive, but they are
 * serialised through an internal promise chain so the final write always
 * lands last. This prevents a late auto-save from overwriting a finished
 * session.
 */
export function createSessionPersistence(
  deps: SessionPersistenceDeps,
): SessionPersistence {
  let saveChain: Promise<void> = Promise.resolve();

  function queueSave(session: WorkoutSession): void {
    saveChain = saveChain.then(() => deps.saveSession(session));
  }

  return {
    async loadResumable(): Promise<WorkoutSession | null> {
      const sessions = await deps.listSessions();
      return sessions.find((s) => s.endedAt === null) ?? null;
    },

    start(session: WorkoutSession): void {
      queueSave({ ...session, endedAt: null });
    },

    enqueue(session: WorkoutSession): void {
      queueSave(session);
    },

    finish(session: WorkoutSession): Promise<void> {
      queueSave(session);
      return saveChain;
    },

    abandon(id: string): Promise<void> {
      saveChain = saveChain.then(() => deps.deleteSession(id));
      return saveChain;
    },
  };
}
