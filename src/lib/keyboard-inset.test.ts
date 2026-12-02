import { describe, it, expect, afterEach } from "vitest";
import {
  computeKeyboardInset,
  startKeyboardInsetTracking,
} from "./keyboard-inset";

type Listener = () => void;

function makeFakeViewport(height: number, offsetTop = 0) {
  const listeners = new Map<string, Set<Listener>>();
  return {
    height,
    offsetTop,
    addEventListener(type: string, cb: Listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(cb);
    },
    removeEventListener(type: string, cb: Listener) {
      listeners.get(type)?.delete(cb);
    },
  };
}

describe("computeKeyboardInset", () => {
  it("returns 0 when no text field is focused", () => {
    expect(
      computeKeyboardInset({
        layoutHeight: 800,
        visualHeight: 500,
        visualOffsetTop: 0,
        editableFocused: false,
      }),
    ).toBe(0);
  });

  it("returns 0 when the keyboard does not cover the layout viewport", () => {
    expect(
      computeKeyboardInset({
        layoutHeight: 800,
        visualHeight: 800,
        visualOffsetTop: 0,
        editableFocused: true,
      }),
    ).toBe(0);
  });

  it("measures the covered height when the keyboard overlays the viewport", () => {
    expect(
      computeKeyboardInset({
        layoutHeight: 800,
        visualHeight: 500,
        visualOffsetTop: 0,
        editableFocused: true,
      }),
    ).toBe(300);
  });

  it("accounts for the visual viewport being scrolled down", () => {
    expect(
      computeKeyboardInset({
        layoutHeight: 800,
        visualHeight: 500,
        visualOffsetTop: 120,
        editableFocused: true,
      }),
    ).toBe(180);
  });

  it("never returns a negative inset", () => {
    expect(
      computeKeyboardInset({
        layoutHeight: 800,
        visualHeight: 780,
        visualOffsetTop: 40,
        editableFocused: true,
      }),
    ).toBe(0);
  });

  it("rounds fractional measurements", () => {
    expect(
      computeKeyboardInset({
        layoutHeight: 800.6,
        visualHeight: 500.2,
        visualOffsetTop: 0,
        editableFocused: true,
      }),
    ).toBe(300);
  });
});

describe("startKeyboardInsetTracking", () => {
  afterEach(() => {
    document.documentElement.style.removeProperty("--keyboard-inset");
    delete (window as { visualViewport?: unknown }).visualViewport;
  });

  it("publishes the measured inset on start and clears it on cleanup", () => {
    const vv = makeFakeViewport(500);
    Object.defineProperty(window, "visualViewport", {
      value: vv,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });

    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();

    const stop = startKeyboardInsetTracking();
    expect(
      document.documentElement.style.getPropertyValue("--keyboard-inset"),
    ).toBe("300px");

    stop();
    input.remove();
    expect(
      document.documentElement.style.getPropertyValue("--keyboard-inset"),
    ).toBe("");
  });

  it("no-ops when the Visual Viewport API is unavailable", () => {
    const stop = startKeyboardInsetTracking();
    expect(typeof stop).toBe("function");
    stop();
  });
});
