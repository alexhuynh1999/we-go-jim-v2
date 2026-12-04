import type { RestTimerState } from "./types";

/**
 * Whole-second value for the rest timer's `aria-valuenow`. The timer ticks at
 * ~30fps, so raw `remaining` is fractional; screen readers should get a whole
 * second, clamped to `[0, total]`.
 */
export function restTimerAriaValue(timer: Pick<RestTimerState, "remaining" | "total">): number {
  return Math.min(timer.total, Math.max(0, Math.ceil(timer.remaining)));
}

/**
 * Creates a fresh rest timer in the stopped state.
 */
export function createRestTimer(total: number): RestTimerState {
  return { remaining: total, total, running: false };
}

/**
 * Starts or resumes the timer.
 */
export function startTimer(timer: RestTimerState): RestTimerState {
  return { ...timer, running: true };
}

/**
 * Stops the timer without resetting remaining.
 */
export function stopTimer(timer: RestTimerState): RestTimerState {
  return { ...timer, running: false };
}

/**
 * Resets the timer to its full duration and stops it.
 */
export function resetTimer(timer: RestTimerState): RestTimerState {
  return { remaining: timer.total, total: timer.total, running: false };
}

/**
 * Advances the timer by the given delta (in seconds) if running.
 * Defaults to 1 second for backward compatibility.
 * Stops the timer when it reaches 0.
 */
export function tick(timer: RestTimerState, deltaSeconds: number = 1): RestTimerState {
  if (!timer.running) return timer;
  const next = timer.remaining - deltaSeconds;
  if (next <= 0) {
    return { remaining: 0, total: timer.total, running: false };
  }
  return { ...timer, remaining: next };
}

/**
 * Renders a whole-second duration as `m:ss` (e.g. 150 -> "2:30").
 */
export function formatRestDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

/**
 * Parses a user-typed rest duration. Accepts bare seconds ("150") or a
 * colon-separated `m:ss` / `h:mm:ss` value ("2:30", "1:05:00"). Returns null
 * for anything that can't be read as a duration.
 */
export function parseRestInput(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^\d+$/.test(value)) return parseInt(value, 10);

  const parts = value.split(":");
  if (parts.length < 2 || parts.length > 3) return null;
  if (parts.some((part) => part !== "" && !/^\d+$/.test(part))) return null;

  const nums = parts.map((part) => (part === "" ? 0 : parseInt(part, 10)));
  if (parts.length === 2) {
    const minutes = nums[0] ?? 0;
    const seconds = nums[1] ?? 0;
    if (seconds > 59) return null;
    return minutes * 60 + seconds;
  }
  const hours = nums[0] ?? 0;
  const minutes = nums[1] ?? 0;
  const seconds = nums[2] ?? 0;
  if (minutes > 59 || seconds > 59) return null;
  return hours * 3600 + minutes * 60 + seconds;
}