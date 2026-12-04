import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/svelte";
import "fake-indexeddb/auto";
import ExerciseSearchList from "./ExerciseSearchList.svelte";
import { saveCustomExercise } from "./exercise-store";
import type { Exercise } from "./types";

const BENCH_BARBELL_ID = "a1b2c3d4-0001-4000-8000-000000000001";

const searchInput = (c: HTMLElement) =>
  c.querySelector<HTMLInputElement>(".search-input")!;
const names = (c: HTMLElement) =>
  [...c.querySelectorAll(".exercise-item-name")].map((n) =>
    n.textContent?.trim() ?? "",
  );

const custom = (overrides: Partial<Exercise> = {}): Exercise => ({
  id: "custom-zercher",
  name: "Zercher Squat",
  fields: ["weight", "reps"],
  muscleGroups: ["legs"],
  equipment: ["barbell"],
  source: "user",
  ...overrides,
});

describe("ExerciseSearchList", () => {
  beforeEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
  });

  afterEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
  });

  it("renders the full catalog once loaded", async () => {
    const { container } = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(70),
    );
  });

  it("filters by name, case-insensitively", async () => {
    const { container } = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );
    const before = container.querySelectorAll(".exercise-item").length;

    await fireEvent.input(searchInput(container), { target: { value: "bEnCh" } });

    await waitFor(() => {
      const filtered = names(container);
      expect(filtered.length).toBeGreaterThan(0);
      expect(filtered.length).toBeLessThan(before);
      expect(filtered.every((n) => n.toLowerCase().includes("bench"))).toBe(true);
    });
  });

  it("shows a no-results message when nothing matches", async () => {
    const { container } = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    await fireEvent.input(searchInput(container), {
      target: { value: "zzz-no-such-exercise" },
    });

    await waitFor(() => expect(container.querySelector(".no-results")).toBeTruthy());
  });

  it("calls onAdd with the tapped exercise", async () => {
    const onAdd = vi.fn();
    const { container } = render(ExerciseSearchList, { props: { onAdd } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    await fireEvent.click(container.querySelector(".exercise-item")!);

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0]![0]).toMatchObject({ name: expect.any(String) });
  });

  it("marks exercises listed in addedIds as added", async () => {
    const { container } = render(ExerciseSearchList, {
      props: { onAdd: vi.fn(), addedIds: new Set([BENCH_BARBELL_ID]) },
    });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    const added = container.querySelectorAll(".exercise-item.added");
    expect(added.length).toBe(1);
    expect(added[0]!.querySelector(".added-check")).toBeTruthy();
  });

  it("shows a Custom badge for Custom Exercises by default", async () => {
    await saveCustomExercise(custom());
    const { container } = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(names(container)).toContain("Zercher Squat"),
    );

    const row = [...container.querySelectorAll(".exercise-item")].find((r) =>
      r.textContent?.includes("Zercher Squat"),
    )!;
    expect(row.querySelector(".custom-badge")).toBeTruthy();
  });

  it("hides the Custom badge when showCustomBadge is false", async () => {
    await saveCustomExercise(custom());
    const { container } = render(ExerciseSearchList, {
      props: { onAdd: vi.fn(), showCustomBadge: false },
    });
    await waitFor(() =>
      expect(names(container)).toContain("Zercher Squat"),
    );

    const row = [...container.querySelectorAll(".exercise-item")].find((r) =>
      r.textContent?.includes("Zercher Squat"),
    )!;
    expect(row.querySelector(".custom-badge")).toBeNull();
  });
});
