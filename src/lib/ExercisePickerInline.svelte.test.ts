import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/svelte";
import "fake-indexeddb/auto";
import ExercisePickerInline from "./ExercisePickerInline.svelte";
import { saveCustomExercise } from "./exercise-store";
import type { Exercise } from "./types";

const custom: Exercise = {
  id: "custom-inline",
  name: "Inline Custom Move",
  fields: ["weight", "reps"],
  muscleGroups: ["legs"],
  equipment: ["barbell"],
  source: "user",
};

describe("ExercisePickerInline", () => {
  beforeEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
  });

  afterEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
  });

  it("renders the catalog", async () => {
    const { container } = render(ExercisePickerInline, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(70),
    );
  });

  it("shows the Add custom exercise CTA (bottom-only)", async () => {
    const { container } = render(ExercisePickerInline, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );
    expect(container.querySelector(".cta-row")).toBeTruthy();
    expect(container.querySelector(".no-results")).toBeNull();
  });

  it("calls onAdd with the custom exercise created from the CTA", async () => {
    const onAdd = vi.fn();
    const { container } = render(ExercisePickerInline, { props: { onAdd } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    await fireEvent.click(container.querySelector(".cta-row")!);
    await fireEvent.input(container.querySelector("#exercise-name")!, {
      target: { value: "Zercher Squat" },
    });
    await fireEvent.click(container.querySelector(".save-btn")!);

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(onAdd.mock.calls[0]![0]).toMatchObject({
      name: "Zercher Squat",
      source: "user",
    });
  });

  it("does not show a Custom badge (inline rendering is preserved)", async () => {
    await saveCustomExercise(custom);
    const { container } = render(ExercisePickerInline, { props: { onAdd: vi.fn() } });

    await waitFor(() =>
      expect(
        [...container.querySelectorAll(".exercise-item-name")].some((n) =>
          n.textContent?.includes("Inline Custom Move"),
        ),
      ).toBe(true),
    );

    expect(container.querySelector(".custom-badge")).toBeNull();
  });
});
