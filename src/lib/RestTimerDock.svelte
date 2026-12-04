<script lang="ts">
  import { formatRestDuration } from "./rest-timer.js";

  type Props = {
    remaining?: number;
    total?: number;
    onStop?: () => void;
  };

  let {
    remaining = 0,
    total = 0,
    onStop = () => {},
  }: Props = $props();

  const progress = $derived(total > 0 ? remaining / total : 0);
  // Ceil so the last whole second is shown until it fully elapses.
  const displayTime = $derived(formatRestDuration(Math.ceil(remaining)));
  const totalTime = $derived(formatRestDuration(total));
</script>

<div class="rest-dock" role="timer" aria-label="Rest timer">
  <div class="dock-cap">
    <span class="dock-time">{displayTime}</span>
    <span class="dock-of">of {totalTime}</span>
  </div>
  <div class="dock-track">
    <div class="dock-fill" style="transform: scaleX({progress})"></div>
  </div>
  <button class="dock-stop" onclick={onStop}>Stop</button>
</div>

<style>
  .rest-dock {
    position: fixed;
    left: 50%;
    transform: translateX(-50%);
    bottom: 0;
    width: 100%;
    max-width: 480px;
    padding: 14px 16px calc(16px + env(safe-area-inset-bottom));
    background: var(--surface-container, #f0eded);
    border-top: 1px solid var(--outline-variant, #c3c8c1);
    border-radius: var(--radius-2xl, 1.5rem) var(--radius-2xl, 1.5rem) 0 0;
    box-shadow: var(--shadow-lg, 0 8px 24px rgba(0, 0, 0, 0.05));
    z-index: 20;
    animation: rest-dock-up 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
    font-family: var(--font-body, Inter, sans-serif);
  }

  @keyframes rest-dock-up {
    from {
      transform: translate(-50%, 110%);
    }
    to {
      transform: translate(-50%, 0);
    }
  }

  .dock-cap {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .dock-time {
    font-size: 36px;
    font-weight: 700;
    line-height: 1;
    color: var(--primary, #334537);
    font-variant-numeric: tabular-nums;
  }

  .dock-of {
    font-size: 13px;
    color: var(--on-surface-variant, #434843);
    font-variant-numeric: tabular-nums;
  }

  .dock-track {
    height: 6px;
    border-radius: 3px;
    overflow: hidden;
    background: color-mix(in srgb, var(--primary, #334537) 22%, transparent);
  }

  .dock-fill {
    height: 100%;
    background: var(--primary, #334537);
    border-radius: 3px;
    transform-origin: left center;
  }

  .dock-stop {
    width: 100%;
    margin-top: 12px;
    padding: 12px;
    border: 1px solid var(--outline-variant, #c3c8c1);
    border-radius: var(--radius-lg, 0.75rem);
    background: transparent;
    color: var(--on-surface-variant, #434843);
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s;
  }
  .dock-stop:hover {
    background: var(--surface-container-high, #eae7e7);
  }
</style>
