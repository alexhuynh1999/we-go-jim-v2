import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/svelte";
import "fake-indexeddb/auto";
import ExercisePicker from "./ExercisePicker.svelte";

describe("ExercisePicker", () => {
  beforeEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
  });

  afterEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
  });

  it("shows a custom exercise created from the CTA as added", async () => {
    const onAdd = vi.fn();
    const { container } = render(ExercisePicker, {
      props: { onAdd, onDone: vi.fn() },
    });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    await fireEvent.click(container.querySelector(".cta-row")!);
    await fireEvent.input(container.querySelector("#exercise-name")!, {
      target: { value: "Zercher Squat" },
    });
    await fireEvent.click(container.querySelector(".save-btn")!);

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    await waitFor(() => {
      const row = [...container.querySelectorAll(".exercise-item")].find((r) =>
        r.textContent?.includes("Zercher Squat"),
      );
      expect(row).toBeTruthy();
      expect(row!.classList.contains("added")).toBe(true);
    });
  });

  it("calls onDone when Done is tapped", async () => {
    const onDone = vi.fn();
    const { container } = render(ExercisePicker, {
      props: { onAdd: vi.fn(), onDone },
    });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    await fireEvent.click(container.querySelector(".done-btn")!);
    expect(onDone).toHaveBeenCalled();
  });
});
