import { describe, it, expect } from "vitest";
import {
  createRestTimer,
  tick,
  startTimer,
  stopTimer,
  resetTimer,
  restTimerAriaValue,
  formatRestDuration,
  parseRestInput,
} from "./rest-timer";

describe("rest-timer", () => {
  it("creates a timer with the given total and remaining = total", () => {
    const timer = createRestTimer(150);
    expect(timer.total).toBe(150);
    expect(timer.remaining).toBe(150);
    expect(timer.running).toBe(false);
  });

  it("startTimer sets running to true", () => {
    const timer = createRestTimer(90);
    const next = startTimer(timer);
    expect(next.running).toBe(true);
    expect(next.remaining).toBe(90);
  });

  it("stopTimer sets running to false", () => {
    const timer = { ...createRestTimer(60), running: true };
    const next = stopTimer(timer);
    expect(next.running).toBe(false);
    expect(next.remaining).toBe(60);
  });

  it("resetTimer returns a fresh timer with same total", () => {
    const timer = { remaining: 10, total: 150, running: true };
    const next = resetTimer(timer);
    expect(next.remaining).toBe(150);
    expect(next.total).toBe(150);
    expect(next.running).toBe(false);
  });

  it("tick decrements remaining by 1 when running", () => {
    const timer = { remaining: 10, total: 150, running: true };
    const next = tick(timer);
    expect(next.remaining).toBe(9);
    expect(next.running).toBe(true);
  });

  it("tick does not go below 0", () => {
    const timer = { remaining: 0, total: 150, running: true };
    const next = tick(timer);
    expect(next.remaining).toBe(0);
    expect(next.running).toBe(false);
  });

  it("tick stops the timer when it reaches 0", () => {
    const timer = { remaining: 1, total: 150, running: true };
    const next = tick(timer);
    expect(next.remaining).toBe(0);
    expect(next.running).toBe(false);
  });

  describe("restTimerAriaValue", () => {
    it("rounds fractional seconds up to a whole second", () => {
      expect(restTimerAriaValue({ remaining: 38.271, total: 45 })).toBe(39);
    });

    it("clamps at zero", () => {
      expect(restTimerAriaValue({ remaining: 0, total: 45 })).toBe(0);
      expect(restTimerAriaValue({ remaining: -1, total: 45 })).toBe(0);
    });

    it("clamps at the total", () => {
      expect(restTimerAriaValue({ remaining: 50, total: 45 })).toBe(45);
    });
  });

  it("tick does nothing when not running", () => {
    const timer = { remaining: 10, total: 150, running: false };
    const next = tick(timer);
    expect(next).toEqual(timer);
  });

  it("startTimer does not change remaining", () => {
    const timer = { remaining: 45, total: 150, running: false };
    const next = startTimer(timer);
    expect(next.remaining).toBe(45);
  });

  describe("formatRestDuration", () => {
    it("renders whole minutes and seconds as m:ss", () => {
      expect(formatRestDuration(150)).toBe("2:30");
      expect(formatRestDuration(90)).toBe("1:30");
      expect(formatRestDuration(60)).toBe("1:00");
    });

    it("pads seconds to two digits", () => {
      expect(formatRestDuration(65)).toBe("1:05");
    });

    it("rounds fractional seconds and clamps negatives to zero", () => {
      expect(formatRestDuration(38.6)).toBe("0:39");
      expect(formatRestDuration(-5)).toBe("0:00");
    });
  });

  describe("parseRestInput", () => {
    it("reads bare seconds", () => {
      expect(parseRestInput("150")).toBe(150);
      expect(parseRestInput("  90 ")).toBe(90);
    });

    it("reads m:ss", () => {
      expect(parseRestInput("2:30")).toBe(150);
      expect(parseRestInput("1:05")).toBe(65);
    });

    it("reads h:mm:ss", () => {
      expect(parseRestInput("1:05:00")).toBe(3900);
    });

    it("treats an omitted side of the colon as zero", () => {
      expect(parseRestInput("2:")).toBe(120);
      expect(parseRestInput(":30")).toBe(30);
    });

    it("returns null for empty or unreadable input", () => {
      expect(parseRestInput("")).toBeNull();
      expect(parseRestInput("  ")).toBeNull();
      expect(parseRestInput("abc")).toBeNull();
      expect(parseRestInput("2:3:4:5")).toBeNull();
      expect(parseRestInput("1:99")).toBeNull();
    });
  });

  it("chain of operations works correctly", () => {
    let timer = createRestTimer(150);
    expect(timer.running).toBe(false);

    timer = startTimer(timer);
    expect(timer.running).toBe(true);

    timer = tick(timer);
    expect(timer.remaining).toBe(149);

    timer = stopTimer(timer);
    expect(timer.running).toBe(false);

    timer = resetTimer(timer);
    expect(timer.remaining).toBe(150);
    expect(timer.running).toBe(false);
  });
});