<script lang="ts">
  import { onMount } from "svelte";
  import type { Exercise } from "./types";
  import { listExercises } from "./exercise-store";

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

<div class="exercise-list">
  {#if loading && showLoading}
    <div class="loading">Loading exercises…</div>
  {:else}
    {#each filteredExercises as exercise}
      <button
        class="exercise-item"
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

    {#if filteredExercises.length === 0}
      <div class="no-results">
        <span class="material-symbols-outlined no-results-icon">search_off</span>
        <p>No exercises found for "{search}"</p>
      </div>
    {/if}
  {/if}
</div>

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

  .no-results,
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
  .no-results-icon {
    font-size: 32px;
    color: var(--outline, #737872);
  }
</style>
