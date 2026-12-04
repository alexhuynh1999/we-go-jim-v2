import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, waitFor } from "@testing-library/svelte";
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
