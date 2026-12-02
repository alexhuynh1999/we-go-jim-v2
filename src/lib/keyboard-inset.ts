/**
 * Keyboard-aware layout for bottom sheets.
 *
 * On mobile the on-screen keyboard often overlays the bottom of the layout
 * viewport instead of resizing it (notably iOS Safari). A bottom sheet anchored
 * with `position: fixed; inset: 0; align-items: flex-end` then sits *behind* the
 * keyboard. When the sheet's content is long it fills its max-height and stays
 * visible above the keyboard, but as the content shrinks (e.g. an exercise
 * search narrows to one result) the sheet collapses to the bottom of the
 * viewport — behind the keyboard — so the user has to dismiss the keyboard to
 * reach it.
 *
 * We measure how much of the layout viewport the keyboard covers using the
 * Visual Viewport API and publish it as the `--keyboard-inset` custom property
 * on the document root. Overlays consume it with
 * `padding-bottom: var(--keyboard-inset, 0px)` and clamp their height with
 * `min(<base>, calc(100dvh - var(--keyboard-inset, 0px) - 16px))`.
 *
 * Browsers that honour `interactive-widget=resizes-content` resize the layout
 * viewport instead; the measured inset is then ~0 and the resize alone lifts
 * the sheet, so the two mechanisms never double up.
 */

export interface KeyboardInsetMetrics {
  /** Layout viewport height (`window.innerHeight`). */
  layoutHeight: number;
  /** Visible content height (`visualViewport.height`). */
  visualHeight: number;
  /** Offset of the visual viewport within the layout viewport. */
  visualOffsetTop: number;
  /** Whether a text field is focused (keyboard expected). */
  editableFocused: boolean;
}

/** Pure calculation, separated from the DOM wiring so it can be unit tested. */
export function computeKeyboardInset({
  layoutHeight,
  visualHeight,
  visualOffsetTop,
  editableFocused,
}: KeyboardInsetMetrics): number {
  if (!editableFocused) return 0;
  const covered = layoutHeight - visualHeight - visualOffsetTop;
  return covered > 0 ? Math.round(covered) : 0;
}

const EDITABLE_TAGS = new Set(["input", "textarea", "select"]);

function isEditableFocused(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  if (el instanceof HTMLElement && el.isContentEditable) return true;
  return EDITABLE_TAGS.has(el.tagName.toLowerCase());
}

/**
 * Publishes the keyboard inset as `--keyboard-inset` on `<html>`. Returns a
 * cleanup function. No-ops where the Visual Viewport API is unavailable.
 */
export function startKeyboardInsetTracking(): () => void {
  if (typeof window === "undefined") return () => {};
  const vv = window.visualViewport;
  if (!vv) return () => {};

  const root = document.documentElement;
  let frame = 0;

  const apply = () => {
    frame = 0;
    const inset = computeKeyboardInset({
      layoutHeight: window.innerHeight,
      visualHeight: vv.height,
      visualOffsetTop: vv.offsetTop,
      editableFocused: isEditableFocused(),
    });
    root.style.setProperty("--keyboard-inset", `${inset}px`);
  };

  // Coalesce bursts of resize/scroll/focus events into one measurement per
  // frame; focus events fire before `activeElement` settles.
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(apply);
  };

  vv.addEventListener("resize", schedule);
  vv.addEventListener("scroll", schedule);
  window.addEventListener("focusin", schedule);
  window.addEventListener("focusout", schedule);
  apply();

  return () => {
    if (frame) cancelAnimationFrame(frame);
    vv.removeEventListener("resize", schedule);
    vv.removeEventListener("scroll", schedule);
    window.removeEventListener("focusin", schedule);
    window.removeEventListener("focusout", schedule);
    root.style.removeProperty("--keyboard-inset");
  };
}
