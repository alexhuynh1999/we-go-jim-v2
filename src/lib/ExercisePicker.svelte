<script lang="ts">
  import type { Exercise } from "./types";
  import ExerciseSearchList from "./ExerciseSearchList.svelte";

  let {
    onAdd = (_e: Exercise) => {},
    onDone = (_e: MouseEvent) => {},
  } = $props();

  let addedIds = $state(new Set<string>());

  function handleAdd(exercise: Exercise) {
    addedIds.add(exercise.id);
    onAdd(exercise);
  }
</script>

<div class="picker-overlay" onclick={(e) => e.target === e.currentTarget && onDone(e)} role="dialog" aria-label="Exercise picker" tabindex="-1" onkeydown={(e) => e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && onDone(e)}>
  <div class="picker-sheet">
    <div class="picker-header">
      <h2 class="picker-title">Add Exercises</h2>
      <button class="done-btn" onclick={(e: MouseEvent) => onDone(e)}>Done</button>
    </div>

    <ExerciseSearchList {addedIds} onAdd={handleAdd} />
  </div>
</div>

<style>
  .picker-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 300;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    /* Lift the sheet above the on-screen keyboard (see keyboard-inset.ts). */
    padding-bottom: var(--keyboard-inset, 0px);
  }

  .picker-sheet {
    background: var(--surface, #fcf9f8);
    border-radius: var(--radius-2xl, 1.5rem) var(--radius-2xl, 1.5rem) 0 0;
    width: 100%;
    max-width: 480px;
    max-height: 85vh;
    max-height: min(85vh, calc(100dvh - var(--keyboard-inset, 0px) - 16px));
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.08);
  }

  .picker-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px 20px 12px;
    border-bottom: 1px solid var(--outline-variant, #c3c8c1);
  }

  .picker-title {
    font-family: var(--font-display, 'Source Serif 4', serif);
    font-size: var(--text-headline-md, 24px);
    font-weight: 500;
    color: var(--on-surface, #1b1c1c);
    margin: 0;
  }

  .done-btn {
    padding: 8px 20px;
    border: none;
    border-radius: var(--radius-md, 0.5rem);
    background: var(--primary, #334537);
    color: var(--on-primary, #fff);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;
    font-family: var(--font-body, Inter, sans-serif);
  }
  .done-btn:hover {
    opacity: 0.9;
  }
</style>
