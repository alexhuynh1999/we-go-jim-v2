<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { Exercise } from "./types";
  import { listExercises, saveCustomExercise } from "./exercise-store";
  import CustomExerciseForm from "./CustomExerciseForm.svelte";

  let {
    addedIds = new Set<string>(),
    onAdd = (_exercise: Exercise) => {},
    showCustomBadge = true,
    showLoading = true,
  }: {
    addedIds?: Set<string>;
    onAdd?: (exercise: Exercise) => void;
    showCustomBadge?: boolean;
    showLoading?: boolean;
  } = $props();

  let exercises = $state<Exercise[]>([]);
  let search = $state("");
  let loading = $state(true);
  let showCreateForm = $state(false);
  let listEl = $state<HTMLDivElement | null>(null);

  onMount(async () => {
    exercises = await listExercises();
    loading = false;
  });

  const filteredExercises = $derived(
    search.trim() === ""
      ? exercises
      : exercises.filter((e) =>
          e.name.toLowerCase().includes(search.toLowerCase()),
        ),
  );

  async function handleCreate(exercise: Exercise) {
    try {
      // The repository serialises writes through its shared storage
      // serializer, so no proxy stripping is needed here.
      await saveCustomExercise(exercise);
    } catch (e) {
      console.error("Failed to save custom exercise:", e);
      return;
    }
    exercises = [...exercises, exercise];
    await finishAdd(exercise);
  }

  async function handleUseExisting(exercise: Exercise) {
    await finishAdd(exercise);
  }

  // Shared tail for both paths: mark the row added, clear the search, and land
  // on it so its ✓ is actually visible (the catalog appends custom exercises
  // after the built-ins, and "Use existing" can point at any row).
  async function finishAdd(exercise: Exercise) {
    onAdd(exercise);
    search = "";
    showCreateForm = false;
    await tick();
    listEl
      ?.querySelector(`[data-exercise-id="${exercise.id}"]`)
      ?.scrollIntoView?.({ block: "nearest" });
  }
</script>

<div class="search-wrap">
  <span class="material-symbols-outlined search-icon">search</span>
  <input
    type="text"
    class="search-input"
    name="exercise-search"
    aria-label="Search exercises"
    placeholder="Search exercises…"
    bind:value={search}
  />
</div>

<div class="exercise-list" bind:this={listEl}>
  {#if loading && showLoading}
    <div class="loading">Loading exercises…</div>
  {:else}
    {#each filteredExercises as exercise}
      <button
        class="exercise-item"
        data-exercise-id={exercise.id}
        class:added={addedIds.has(exercise.id)}
        onclick={() => onAdd(exercise)}
      >
        <div class="exercise-item-info">
          <span class="exercise-item-name">{exercise.name}</span>
          <span class="exercise-item-meta">
            {exercise.muscleGroups.join(", ")} · {exercise.equipment.join(", ")}
            {#if showCustomBadge && exercise.source === "user"}
              <span class="custom-badge">Custom</span>
            {/if}
          </span>
        </div>
        {#if addedIds.has(exercise.id)}
          <span class="added-check material-symbols-outlined">check_circle</span>
        {:else}
          <span class="add-icon material-symbols-outlined">add_circle</span>
        {/if}
      </button>
    {/each}
  {/if}

  <button class="cta-row" onclick={() => (showCreateForm = true)}>
    <span class="cta-icon material-symbols-outlined">add</span>
    <span class="cta-text">
      <span class="cta-primary">Can't find what you're looking for?</span>
      <span class="cta-action">Add custom exercise</span>
    </span>
  </button>
</div>

{#if showCreateForm}
  <CustomExerciseForm
    onSave={handleCreate}
    onCancel={() => (showCreateForm = false)}
    existingExercises={exercises}
    onUseExisting={handleUseExisting}
  />
{/if}

<style>
  .search-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    border-bottom: 1px solid var(--outline-variant, #c3c8c1);
  }

  .search-icon {
    font-size: 20px;
    color: var(--outline, #737872);
  }

  .search-input {
    flex: 1;
    border: none;
    background: transparent;
    padding: 8px 0;
    font-size: 15px;
    color: var(--on-surface, #1b1c1c);
    outline: none;
    font-family: var(--font-body, Inter, sans-serif);
  }
  .search-input::placeholder {
    color: var(--outline, #737872);
  }

  .exercise-list {
    flex: 1;
    overflow-y: auto;
    padding: 8px 0;
  }

  .exercise-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 12px 20px;
    border: none;
    background: transparent;
    cursor: pointer;
    text-align: left;
    transition: background 0.1s;
    font-family: var(--font-body, Inter, sans-serif);
  }
  .exercise-item:hover {
    background: var(--surface-container-low, #f6f3f2);
  }
  .exercise-item:active {
    background: var(--surface-container, #f0eded);
  }

  .exercise-item-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .exercise-item-name {
    font-size: 15px;
    font-weight: 500;
    color: var(--on-surface, #1b1c1c);
  }

  .exercise-item-meta {
    font-size: 12px;
    color: var(--on-surface-variant, #434843);
  }

  .custom-badge {
    display: inline-block;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.03em;
    color: var(--primary, #334537);
    background: var(--primary-fixed, #d3e8d5);
    padding: 1px 6px;
    border-radius: var(--radius-sm, 0.25rem);
    margin-left: 4px;
    vertical-align: middle;
  }

  .add-icon,
  .added-check {
    font-size: 22px;
    font-variation-settings: 'FILL' 1;
  }
  .add-icon {
    color: var(--outline, #737872);
  }
  .added-check {
    color: var(--primary, #334537);
  }

  .loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 32px 20px;
    color: var(--on-surface-variant, #434843);
    font-size: 14px;
    font-family: var(--font-body, Inter, sans-serif);
  }

  .cta-row {
    display: flex;
    align-items: center;
    gap: 10px;
    width: calc(100% - 24px);
    margin: 8px 12px;
    padding: 12px 14px;
    border: 1px dashed var(--outline-variant, #c3c8c1);
    border-radius: var(--radius-lg, 0.75rem);
    background: var(--surface-container-low, #f6f3f2);
    text-align: left;
    cursor: pointer;
    transition: background 0.15s;
    font-family: var(--font-body, Inter, sans-serif);
  }
  .cta-row:hover {
    background: var(--surface-container, #f0eded);
  }
  .cta-icon {
    color: var(--primary, #334537);
    font-size: 20px;
  }
  .cta-text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .cta-primary {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--on-surface, #1b1c1c);
  }
  .cta-action {
    font-size: 12px;
    font-weight: 600;
    color: var(--primary, #334537);
  }
</style>
