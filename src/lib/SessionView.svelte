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
    onCancel = (_e: MouseEvent) => {},
  } = $props();

  // ─── Rest timer state ───
  // The session's rest value is seeded from Settings when the workout opens;
  // mid-workout changes are session-only and never written back to Settings.
  let sessionRest = $state($settings.restTimerSeconds);
  let restTimer = $state<RestTimerState>(createRestTimer(0));
  let restTimerStartedAt = $state<number | null>(null);
  let showRestModal = $state(false);
  let timerInterval: ReturnType<typeof setInterval> | undefined;

  // Footer drawer: collapsed shows Finish + rest; swipe up reveals Cancel Workout.
  let sheetOpen = $state(false);
  let sheetDragStartY = 0;
  let sheetDragging = false;

  function handleSheetPointerDown(event: PointerEvent) {
    sheetDragging = true;
    sheetDragStartY = event.clientY;
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort (unavailable for synthetic events).
    }
  }

  function handleSheetPointerUp(event: PointerEvent) {
    if (!sheetDragging) return;
    sheetDragging = false;
    const dy = event.clientY - sheetDragStartY;
    if (dy < -24) sheetOpen = true;
    else if (dy > 24) sheetOpen = false;
  }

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

  <!-- Footer drawer: swipe up on the handle to reveal Cancel Workout -->
  <div class="bottom-sheet" class:open={sheetOpen}>
    {#if session && !session.endedAt}
      <button
        class="sheet-handle"
        onclick={() => (sheetOpen = !sheetOpen)}
        onpointerdown={handleSheetPointerDown}
        onpointerup={handleSheetPointerUp}
        onpointercancel={handleSheetPointerUp}
        aria-label={sheetOpen ? "Hide workout actions" : "Show workout actions"}
        aria-expanded={sheetOpen}
      >
        <span class="sheet-grabber"></span>
      </button>
    {/if}
    <div class="finish-bar">
      <button class="finish-btn" onclick={(e: MouseEvent) => onFinish(e)}>
        <span class="material-symbols-outlined">check_circle</span>
        <span>Finish Workout</span>
      </button>
      {#if session && !session.endedAt}
        <button
          class="rest-trigger"
          onclick={() => (showRestModal = true)}
          aria-label={`Start a rest (${formatRestDuration(sessionRest)})`}
        >
          <span class="material-symbols-outlined rest-trigger-icon">timer</span>
          <span class="rest-trigger-value">{formatRestDuration(sessionRest)}</span>
        </button>
      {/if}
    </div>
    {#if session && !session.endedAt}
      <div class="sheet-extra">
        <button
          class="cancel-workout-btn"
          onclick={(e: MouseEvent) => {
            sheetOpen = false;
            onCancel(e);
          }}
        >
          <span class="material-symbols-outlined">delete</span>
          <span>Cancel Workout</span>
        </button>
      </div>
    {/if}
  </div>
</div>

{#if showPicker}
  <ExercisePicker
    onAdd={handleAddExercise}
    onDone={() => (showPicker = false)}
  />
{/if}

<!-- Running rest countdown -->
{#if session && !session.endedAt && restTimer.running}
  <RestTimerDock
    remaining={restTimer.remaining}
    total={restTimer.total}
    onStop={handleStopRest}
  />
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
    min-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
    padding: 0;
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

  .bottom-sheet {
    position: sticky;
    bottom: 0;
    z-index: 15;
    background: var(--surface, #fcf9f8);
    border-top: 1px solid var(--outline-variant, #c3c8c1);
  }

  .sheet-handle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 18px;
    padding: 0;
    border: none;
    background: transparent;
    cursor: grab;
    touch-action: none;
  }
  .sheet-handle:active {
    cursor: grabbing;
  }
  .sheet-grabber {
    width: 40px;
    height: 4px;
    border-radius: 2px;
    background: var(--outline-variant, #c3c8c1);
    transition: background 0.15s;
  }
  .bottom-sheet.open .sheet-grabber {
    background: var(--outline, #737872);
  }

  .sheet-extra {
    max-height: 0;
    overflow: hidden;
    transition: max-height 0.25s ease;
  }
  .bottom-sheet.open .sheet-extra {
    max-height: 84px;
  }

  .cancel-workout-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: calc(100% - 32px);
    box-sizing: border-box;
    margin: 0 16px 14px;
    padding: 12px;
    border: 1px solid var(--error, #ba1a1a);
    border-radius: var(--radius-lg, 0.75rem);
    background: transparent;
    color: var(--error, #ba1a1a);
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s;
    font-family: var(--font-body, Inter, sans-serif);
  }
  .cancel-workout-btn .material-symbols-outlined {
    font-size: 20px;
  }
  .cancel-workout-btn:hover {
    background: var(--error-container, #ffdad6);
  }

  .finish-bar {
    display: flex;
    align-items: stretch;
    gap: 8px;
    padding: 0 var(--space-gutter, 16px) 8px;
  }

  .rest-trigger {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    min-width: 64px;
    padding: 8px 12px;
    border: 1px solid var(--outline-variant, #c3c8c1);
    border-radius: var(--radius-lg, 0.75rem);
    background: var(--surface-container-low, #f6f3f2);
    color: var(--primary, #334537);
    cursor: pointer;
    transition: background 0.15s;
    font-family: var(--font-body, Inter, sans-serif);
  }
  .rest-trigger:hover {
    background: var(--surface-container-high, #eae7e7);
  }
  .rest-trigger-icon {
    font-size: 22px;
    line-height: 1;
  }
  .rest-trigger-value {
    font-size: 11px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
  }

  .finish-btn {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 14px 12px;
    border: none;
    border-radius: var(--radius-lg, 0.75rem);
    background: var(--primary, #334537);
    color: var(--on-primary, #fff);
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: opacity 0.15s;
    font-family: var(--font-body, Inter, sans-serif);
  }
  .finish-btn:hover {
    opacity: 0.9;
  }
</style>