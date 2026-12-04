<script lang="ts">
  import type { WorkoutSession, ExerciseSet, SessionExercise, Exercise, ExerciseSource } from "./types";
  import type { Field, Equipment, MuscleGroup } from "./types";
  import type { RestTimerState } from "./types";
  import ExerciseCard from "./ExerciseCard.svelte";
  import ExercisePicker from "./ExercisePicker.svelte";
  import { getHeaviestSetForExercise } from "./session-store";
  import { createRestTimer, startTimer, formatRestDuration } from "./rest-timer";
  import { settings } from "./settings";
  import RestTimerDock from "./RestTimerDock.svelte";
  import RestModal from "./RestModal.svelte";

  let {
    session = null as WorkoutSession | null,
    onUpdateSession = (_s: WorkoutSession) => {},
    onFinish = (_e: MouseEvent) => {},
  } = $props();

  // ─── Rest timer state ───
  // The session's rest value is seeded from Settings when the workout opens;
  // mid-workout changes are session-only and never written back to Settings.
  let sessionRest = $state($settings.restTimerSeconds);
  let restTimer = $state<RestTimerState>(createRestTimer(0));
  let restTimerStartedAt = $state<number | null>(null);
  let showRestModal = $state(false);
  let timerInterval: ReturnType<typeof setInterval> | undefined;

  // Tick at ~30fps for smooth bar animation; compute remaining from wall clock
  // so the timer correctly accounts for time while the app was backgrounded.
  const TICK_INTERVAL_MS = 33;

  // Set up interval when timer is running, tear down when stopped
  $effect(() => {
    if (restTimer.running) {
      const startedAt = restTimerStartedAt!;
      timerInterval = setInterval(() => {
        const elapsedSeconds = (Date.now() - startedAt) / 1000;
        const remaining = Math.max(0, restTimer.total - elapsedSeconds);
        if (remaining <= 0) {
          restTimer = { remaining: 0, total: restTimer.total, running: false };
          restTimerStartedAt = null;
        } else {
          restTimer = { ...restTimer, remaining };
        }
      }, TICK_INTERVAL_MS);
    } else {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = undefined;
      }
    }
    return () => {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = undefined;
      }
    };
  });

  function startRest(seconds: number) {
    restTimer = startTimer(createRestTimer(seconds));
    restTimerStartedAt = Date.now();
  }

  function handleCompleteSet(_exIdx: number) {
    // Auto-rest at the session value; replaces any rest already running.
    startRest(sessionRest);
  }

  function handleModalStart(seconds: number) {
    // Session-only: this becomes the auto-rest value for the rest of the workout.
    sessionRest = seconds;
    showRestModal = false;
    startRest(seconds);
  }

  function handleStopRest() {
    restTimer = { ...restTimer, running: false };
    restTimerStartedAt = null;
  }

  let showPicker = $state(false);
  let lastSessionSets = $state(new Map<string, ExerciseSet | null>());

  // Fetch last-session heaviest sets for each exercise
  $effect(() => {
    if (!session) return;
    const ids = session.exercises.map((e) => e.exerciseId);
    Promise.all(
      ids.map(async (id) => [id, await getHeaviestSetForExercise(id)] as const),
    ).then((entries) => {
      lastSessionSets = new Map(entries);
    });
  });

  // Duration timer
  let elapsed = $state(0);
  let sessionTimerInterval: ReturnType<typeof setInterval> | undefined;

  $effect(() => {
    if (session && !session.endedAt) {
      const start = new Date(session.startedAt).getTime();
      sessionTimerInterval = setInterval(() => {
        elapsed = Math.floor((Date.now() - start) / 1000);
      }, 1000);
    }
    return () => {
      if (sessionTimerInterval) clearInterval(sessionTimerInterval);
    };
  });

  function formatDuration(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  function handleAddExercise(exercise: Exercise) {
    if (!session) return;
    const newExercise: SessionExercise = {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      fields: exercise.fields as Field[],
      muscleGroups: exercise.muscleGroups as MuscleGroup[],
      equipment: exercise.equipment[0] ?? ("bodyweight" as Equipment),
      sets: [],
    };
    onUpdateSession({
      ...session,
      exercises: [...session.exercises, newExercise],
    });
  }

  function handleUpdateSets(exIdx: number, sets: ExerciseSet[]) {
    if (!session) return;
    const exercises = session.exercises.map((ex, i) =>
      i === exIdx ? { ...ex, sets } : ex,
    );
    onUpdateSession({ ...session, exercises });
  }

  function handleAddSet(exIdx: number) {
    if (!session) return;
    const exercises = session.exercises.map((ex, i) =>
      i === exIdx ? { ...ex, sets: [...ex.sets, {} as ExerciseSet] } : ex,
    );
    onUpdateSession({ ...session, exercises });
  }

  function handleDeleteExercise(exIdx: number) {
    if (!session) return;
    const exercises = session.exercises.filter((_, i) => i !== exIdx);
    onUpdateSession({ ...session, exercises });
  }

  function handleMoveExercise(fromIdx: number, toIdx: number) {
    if (!session) return;
    const exercises = [...session.exercises];
    const [moved] = exercises.splice(fromIdx, 1);
    if (!moved) return;
    exercises.splice(toIdx, 0, moved);
    onUpdateSession({ ...session, exercises });
  }
</script>

<div class="session-view">
  <!-- Header -->
  <div class="session-header">
    <div class="session-header-top">
      <h2 class="session-title">
        {session?.name ?? "Quick Workout"}
      </h2>
      <span class="session-duration">{formatDuration(elapsed)}</span>
    </div>

  </div>

  <!-- Exercise cards -->
  <div class="exercises-list">
    {#if session && session.exercises.length === 0}
      <div class="empty-exercises">
        <span class="material-symbols-outlined empty-icon">fitness_center</span>
        <p>Tap "+ Exercise" to start adding exercises</p>
      </div>
    {/if}

    {#each session?.exercises ?? [] as exercise, exIdx}
      <ExerciseCard
        exercise={exercise}
        lastSessionSet={lastSessionSets.get(exercise.exerciseId) ?? null}
        totalExercises={session?.exercises.length ?? 0}
        index={exIdx}
        onUpdateSets={(sets: ExerciseSet[]) => handleUpdateSets(exIdx, sets)}
        onAddSet={(e: MouseEvent) => handleAddSet(exIdx)}
        onDeleteExercise={(e: MouseEvent) => handleDeleteExercise(exIdx)}
        onMoveUp={() => handleMoveExercise(exIdx, exIdx - 1)}
        onMoveDown={() => handleMoveExercise(exIdx, exIdx + 1)}
        onCompleteSet={(_setIdx: number) => handleCompleteSet(exIdx)}
      />
    {/each}

    <!-- Add exercise button at bottom of list -->
    <button class="add-exercise-btn" onclick={() => (showPicker = true)}>
      <span class="material-symbols-outlined">add</span>
      <span>Exercise</span>
    </button>
  </div>

  <!-- Finish button -->
  <div class="finish-bar">
    <button class="finish-btn" onclick={(e: MouseEvent) => onFinish(e)}>
      <span class="material-symbols-outlined">check_circle</span>
      <span>Finish Workout</span>
    </button>
  </div>
</div>

{#if showPicker}
  <ExercisePicker
    onAdd={handleAddExercise}
    onDone={() => (showPicker = false)}
  />
{/if}

<!-- Rest controls: idle manual trigger, running countdown, and start modal -->
{#if session && !session.endedAt}
  {#if restTimer.running}
    <RestTimerDock
      remaining={restTimer.remaining}
      total={restTimer.total}
      onStop={handleStopRest}
    />
  {:else}
    <button
      class="rest-fab"
      onclick={() => (showRestModal = true)}
      aria-label={`Start a rest (${formatRestDuration(sessionRest)})`}
    >
      <span class="material-symbols-outlined rest-fab-icon">timer</span>
      <span class="rest-fab-value">{formatRestDuration(sessionRest)}</span>
    </button>
  {/if}
{/if}

{#if showRestModal}
  <RestModal
    value={sessionRest}
    onStart={handleModalStart}
    onCancel={() => (showRestModal = false)}
  />
{/if}

<style>
  .session-view {
    display: flex;
    flex-direction: column;
    min-height: calc(100dvh - 64px);
    padding: 0 0 16px;
    max-width: 480px;
    margin: 0 auto;
  }

  .session-header {
    padding: 16px var(--space-gutter, 16px);
    background: var(--surface, #fcf9f8);
    border-bottom: 1px solid var(--outline-variant, #c3c8c1);
    position: sticky;
    top: 0;
    z-index: 10;
  }

  .session-header-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .session-title {
    font-family: var(--font-display, 'Source Serif 4', serif);
    font-size: var(--text-headline-md, 24px);
    font-weight: 500;
    color: var(--on-surface, #1b1c1c);
    margin: 0;
  }

  .session-duration {
    font-size: 14px;
    font-weight: 500;
    color: var(--on-surface-variant, #434843);
    font-family: var(--font-body, Inter, sans-serif);
    font-variant-numeric: tabular-nums;
  }

  .add-exercise-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 100%;
    padding: 14px;
    border: 2px dashed var(--outline-variant, #c3c8c1);
    border-radius: var(--radius-lg, 0.75rem);
    background: transparent;
    color: var(--on-surface-variant, #434843);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;
    font-family: var(--font-body, Inter, sans-serif);
    margin-top: 12px;
  }
  .add-exercise-btn:hover {
    background: var(--surface-container-low, #f6f3f2);
    border-color: var(--outline, #737872);
  }
  .add-exercise-btn .material-symbols-outlined {
    font-size: 20px;
  }

  .exercises-list {
    flex: 1;
    padding: 12px var(--space-gutter, 16px);
  }

  .empty-exercises {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 48px 24px;
    color: var(--on-surface-variant, #434843);
    font-size: 14px;
    text-align: center;
    font-family: var(--font-body, Inter, sans-serif);
  }
  .empty-icon {
    font-size: 40px;
    color: var(--outline, #737872);
  }

  .finish-bar {
    padding: 12px var(--space-gutter, 16px);
    border-top: 1px solid var(--outline-variant, #c3c8c1);
    background: var(--surface, #fcf9f8);
    position: sticky;
    bottom: 0;
  }

  .finish-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    padding: 14px;
    border: none;
    border-radius: var(--radius-lg, 0.75rem);
    background: var(--primary, #334537);
    color: var(--on-primary, #fff);
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;
    font-family: var(--font-body, Inter, sans-serif);
  }
  .finish-btn:hover {
    opacity: 0.9;
  }

  .rest-fab {
    position: fixed;
    right: max(16px, calc(50% - 240px + 16px));
    bottom: calc(88px + env(safe-area-inset-bottom, 0px));
    z-index: 15;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    width: 68px;
    height: 68px;
    border: none;
    border-radius: var(--radius-full, 9999px);
    background: var(--primary, #334537);
    color: var(--on-primary, #fff);
    box-shadow: var(--shadow-lg, 0 8px 24px rgba(0, 0, 0, 0.05));
    cursor: pointer;
    transition: opacity 0.15s;
  }
  .rest-fab:hover {
    opacity: 0.92;
  }
  .rest-fab-icon {
    font-size: 22px;
    line-height: 1;
  }
  .rest-fab-value {
    font-size: 11px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
    font-family: var(--font-body, Inter, sans-serif);
  }
</style>