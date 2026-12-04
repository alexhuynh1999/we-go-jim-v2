<script lang="ts">
  import { formatRestDuration, parseRestInput } from "./rest-timer.js";

  const MIN = 15;
  const MAX = 600;
  const STEP = 15;
  const SPACING = 16;
  const HALF = SPACING / 2;
  const TICKS = Array.from({ length: (MAX - MIN) / STEP + 1 }, (_, i) => MIN + i * STEP);
  const LAST = TICKS.length - 1;

  type Props = {
    value?: number;
    onStart?: (seconds: number) => void;
    onCancel?: () => void;
  };

  let {
    value = 150,
    onStart = (_seconds: number) => {},
    onCancel = () => {},
  }: Props = $props();

  const clampValue = (v: number) => Math.min(MAX, Math.max(MIN, Math.round(v)));
  const clampIndex = (i: number) => Math.min(LAST, Math.max(0, i));
  const indexToPosition = (i: number) => i * SPACING + HALF;
  const positionToIndex = (p: number) => clampIndex(Math.round((p - HALF) / SPACING));
  // Continuous mapping so an off-grid value (e.g. a typed 137s) still lines up
  // proportionally under the marker.
  const valueToPosition = (v: number) => ((clampValue(v) - MIN) / STEP) * SPACING + HALF;
  const clampPosition = (p: number) =>
    Math.min(indexToPosition(LAST), Math.max(indexToPosition(0), p));

  // `seconds` is the source of truth and may be any whole number of seconds.
  // The ruler snaps to 15s steps, but typed values are preserved exactly.
  // svelte-ignore state_referenced_locally
  let seconds = $state(clampValue(value));
  // svelte-ignore state_referenced_locally
  let input = $state(formatRestDuration(clampValue(value)));
  // svelte-ignore state_referenced_locally
  let position = $state(valueToPosition(clampValue(value)));
  const index = $derived(positionToIndex(position));

  let invalid = $state(false);
  let dragging = $state(false);
  let moved = false;
  let startX = 0;
  let startPosition = 0;

  function selectIndex(next: number) {
    const i = clampIndex(next);
    position = indexToPosition(i);
    seconds = MIN + i * STEP;
    input = formatRestDuration(seconds);
    invalid = false;
  }

  function selectValue(v: number) {
    // Typed values are kept exactly; the ruler just moves to line up with them.
    seconds = clampValue(v);
    position = clampPosition(valueToPosition(seconds));
    input = formatRestDuration(seconds);
    invalid = false;
  }

  function handlePointerDown(event: PointerEvent) {
    dragging = true;
    moved = false;
    startX = event.clientX;
    startPosition = position;
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort (unavailable for synthetic events).
    }
  }

  function handlePointerMove(event: PointerEvent) {
    if (!dragging) return;
    const dx = event.clientX - startX;
    if (Math.abs(dx) > 3) moved = true;
    position = clampPosition(startPosition - dx);
    seconds = MIN + positionToIndex(position) * STEP;
    input = formatRestDuration(seconds);
    invalid = false;
  }

  function handlePointerUp(event: PointerEvent) {
    if (!dragging) return;
    dragging = false;
    if (!moved) {
      // A tap centres the tick under the finger.
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const tapped = position + (event.clientX - rect.left - rect.width / 2);
      selectIndex(positionToIndex(tapped));
    } else {
      selectIndex(positionToIndex(position));
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    let delta = 0;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") delta = -1;
    else if (event.key === "ArrowRight" || event.key === "ArrowUp") delta = 1;
    else if (event.key === "PageDown") delta = -4;
    else if (event.key === "PageUp") delta = 4;
    else return;
    event.preventDefault();
    selectIndex(index + delta);
  }

  function commitInput() {
    const parsed = parseRestInput(input);
    if (parsed === null) {
      invalid = true;
      return;
    }
    selectValue(parsed);
  }

  function handleStart() {
    // Use whatever is in the field, even if it hasn't been committed by blur yet.
    const parsed = parseRestInput(input);
    if (parsed === null) {
      if (input.trim() === "") {
        onStart(clampValue(seconds));
        return;
      }
      invalid = true;
      return;
    }
    onStart(clampValue(parsed));
  }
</script>

<div
  class="rest-scrim"
  role="presentation"
  onclick={(e) => e.target === e.currentTarget && onCancel()}
>
  <div class="rest-modal" role="dialog" aria-modal="true" aria-label="Rest timer">
    <h2 class="modal-title">Rest timer</h2>

    <div class="rest-value" aria-live="polite">{formatRestDuration(seconds)}</div>

    <div class="band-wrap">
      <div class="band-marker"></div>
      <div
        class="band-viewport"
        role="slider"
        aria-label="Rest duration"
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        aria-valuenow={seconds}
        aria-valuetext={formatRestDuration(seconds)}
        tabindex="0"
        onpointerdown={handlePointerDown}
        onpointermove={handlePointerMove}
        onpointerup={handlePointerUp}
        onpointercancel={handlePointerUp}
        onkeydown={handleKeydown}
      >
        <div class="band-track" class:dragging style="transform: translateX({-position}px)">
          {#each TICKS as tick, i (tick)}
            <div
              class="tick"
              class:major={tick % 60 === 0}
              class:selected={i === index}
            >
              <span class="tick-line"></span>
              {#if tick % 60 === 0}
                <span class="tick-label">{formatRestDuration(tick)}</span>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    </div>

    <input
      class="rest-input"
      class:invalid
      type="text"
      inputmode="numeric"
      autocomplete="off"
      bind:value={input}
      onblur={commitInput}
      onkeydown={(e: KeyboardEvent) => e.key === "Enter" && commitInput()}
      placeholder={formatRestDuration(value)}
      aria-label="Rest duration, seconds or mm:ss"
    />
    {#if invalid}
      <p class="modal-hint">Couldn't read that — try 150 or 2:30.</p>
    {/if}

    <button class="modal-primary" onclick={handleStart}>Start rest</button>
    <button class="modal-secondary" onclick={onCancel}>Cancel</button>
  </div>
</div>

<style>
  .rest-scrim {
    position: fixed;
    inset: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: rgba(0, 0, 0, 0.45);
  }

  .rest-modal {
    width: 100%;
    max-width: 360px;
    padding: 20px 20px 16px;
    background: var(--surface-container-low, #f6f3f2);
    border-radius: var(--radius-2xl, 1.5rem);
    box-shadow: var(--shadow-lg, 0 8px 24px rgba(0, 0, 0, 0.05));
    font-family: var(--font-body, Inter, sans-serif);
    animation: rest-modal-pop 0.16s ease-out;
  }

  @keyframes rest-modal-pop {
    from {
      transform: scale(0.96);
      opacity: 0.6;
    }
    to {
      transform: scale(1);
      opacity: 1;
    }
  }

  .modal-title {
    margin: 0;
    text-align: center;
    font-family: var(--font-display, "Source Serif 4", serif);
    font-size: 20px;
    font-weight: 500;
    color: var(--on-surface, #1b1c1c);
  }

  .rest-value {
    margin: 6px 0 2px;
    text-align: center;
    font-size: 44px;
    font-weight: 700;
    line-height: 1.1;
    color: var(--primary, #334537);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.01em;
  }

  /* ── draggable ruler band ── */
  .band-wrap {
    position: relative;
    margin: 4px 0 12px;
    height: 72px;
  }

  .band-marker {
    position: absolute;
    left: 50%;
    top: 26px;
    width: 2px;
    height: 30px;
    transform: translateX(-1px);
    border-radius: 1px;
    background: var(--primary, #334537);
    z-index: 2;
    pointer-events: none;
  }

  .band-viewport {
    position: relative;
    height: 100%;
    overflow: hidden;
    touch-action: none;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
  }
  .band-viewport:active {
    cursor: grabbing;
  }
  .band-viewport:focus-visible {
    outline: 2px solid var(--primary, #334537);
    outline-offset: -2px;
    border-radius: var(--radius-md, 0.5rem);
  }

  .band-track {
    position: absolute;
    left: 50%;
    top: 0;
    display: flex;
    align-items: flex-end;
    height: 100%;
    transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
    will-change: transform;
  }
  .band-track.dragging {
    transition: none;
  }

  .tick {
    position: relative;
    flex: 0 0 16px;
    width: 16px;
    min-width: 0;
    height: 100%;
  }

  .tick-line {
    position: absolute;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    width: 2px;
    height: 16px;
    border-radius: 1px;
    background: var(--outline-variant, #c3c8c1);
    transition: background 0.12s, height 0.12s, bottom 0.12s;
  }
  .tick.major .tick-line {
    bottom: 16px;
    height: 30px;
    background: var(--outline, #737872);
  }
  .tick.selected .tick-line {
    background: var(--primary, #334537);
  }

  .tick-label {
    position: absolute;
    bottom: 0;
    left: 50%;
    transform: translateX(-50%);
    font-size: 10px;
    font-weight: 600;
    color: var(--on-surface-variant, #434843);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .rest-input {
    width: 100%;
    padding: 11px 12px;
    border: 1px solid var(--outline-variant, #c3c8c1);
    border-radius: var(--radius-md, 0.5rem);
    background: var(--surface, #fcf9f8);
    color: var(--on-surface, #1b1c1c);
    font-size: 16px;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .rest-input:focus {
    outline: 2px solid var(--primary, #334537);
    border-color: var(--primary, #334537);
  }
  .rest-input.invalid {
    border-color: var(--error, #ba1a1a);
  }

  .modal-hint {
    margin: 6px 0 0;
    font-size: 11px;
    color: var(--error, #ba1a1a);
    text-align: center;
  }

  .modal-primary {
    width: 100%;
    margin-top: 14px;
    padding: 12px 16px;
    border: none;
    border-radius: var(--radius-lg, 0.75rem);
    background: var(--primary, #334537);
    color: var(--on-primary, #fff);
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    transition: opacity 0.15s;
  }
  .modal-primary:hover {
    opacity: 0.9;
  }

  .modal-secondary {
    width: 100%;
    margin-top: 4px;
    padding: 8px;
    border: none;
    background: transparent;
    color: var(--on-surface-variant, #434843);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  .modal-secondary:hover {
    color: var(--on-surface, #1b1c1c);
  }
</style>
