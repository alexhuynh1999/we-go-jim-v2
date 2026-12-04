import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/svelte";
import "fake-indexeddb/auto";
import ExerciseSearchList from "./ExerciseSearchList.svelte";
import { saveCustomExercise, listExercises, getCustomExercises, hideBuiltinExercise } from "./exercise-store";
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

  it("renders the Add custom exercise CTA as the last row", async () => {
    const { container } = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    const last = container.querySelector(".exercise-list")!.lastElementChild!;
    expect(last.classList.contains("cta-row")).toBe(true);
    expect(last.textContent).toContain("Can't find what you're looking for?");
    expect(last.textContent).toContain("Add custom exercise");
  });

  it("shows the CTA when nothing matches, with no empty-state block", async () => {
    const { container } = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    await fireEvent.input(searchInput(container), {
      target: { value: "zzz-no-such-exercise" },
    });

    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBe(0),
    );
    expect(container.querySelector(".cta-row")).toBeTruthy();
    expect(container.querySelector(".no-results")).toBeNull();
  });

  it("opens the Create Exercise form with an empty name when the CTA is tapped", async () => {
    const { container } = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    await fireEvent.input(searchInput(container), {
      target: { value: "Bulgarian split squat" },
    });
    await fireEvent.click(container.querySelector(".cta-row")!);

    const nameInput = container.querySelector<HTMLInputElement>("#exercise-name")!;
    expect(nameInput).not.toBeNull();
    expect(nameInput.value).toBe("");
  });

  it("saves a custom exercise, clears the search, and calls onAdd", async () => {
    const onAdd = vi.fn();
    const { container } = render(ExerciseSearchList, { props: { onAdd } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    await fireEvent.input(searchInput(container), {
      target: { value: "zzz-no-such-exercise" },
    });
    await fireEvent.click(container.querySelector(".cta-row")!);

    const nameInput = container.querySelector<HTMLInputElement>("#exercise-name")!;
    await fireEvent.input(nameInput, { target: { value: "Zercher Squat" } });
    await fireEvent.click(container.querySelector(".save-btn")!);

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(onAdd.mock.calls[0]![0]).toMatchObject({
      name: "Zercher Squat",
      source: "user",
    });

    // form closed, search cleared, new row visible
    expect(container.querySelector("#exercise-name")).toBeNull();
    expect(searchInput(container).value).toBe("");
    await waitFor(() => expect(names(container)).toContain("Zercher Squat"));

    // and it is persisted
    const stored = await listExercises();
    expect(stored.some((e) => e.name === "Zercher Squat")).toBe(true);
  });

  it("leaves the picker unchanged when the form is cancelled", async () => {
    const onAdd = vi.fn();
    const { container } = render(ExerciseSearchList, { props: { onAdd } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );
    const before = names(container).slice();

    await fireEvent.click(container.querySelector(".cta-row")!);
    expect(container.querySelector("#exercise-name")).not.toBeNull();

    await fireEvent.click(container.querySelector(".cancel-btn")!);

    expect(container.querySelector("#exercise-name")).toBeNull();
    expect(onAdd).not.toHaveBeenCalled();
    expect(names(container)).toEqual(before);
    expect(await getCustomExercises()).toHaveLength(0);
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

  it("shows the saved exercise on a subsequent open", async () => {
    const first = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(first.container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );
    await fireEvent.click(first.container.querySelector(".cta-row")!);
    await fireEvent.input(first.container.querySelector("#exercise-name")!, {
      target: { value: "Zercher Squat" },
    });
    await fireEvent.click(first.container.querySelector(".save-btn")!);
    await waitFor(() => expect(names(first.container)).toContain("Zercher Squat"));
    first.unmount();

    const second = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(names(second.container)).toContain("Zercher Squat"),
    );
  });

  it("warns when the typed name matches the visible catalog", async () => {
    await saveCustomExercise(custom()); // "Zercher Squat"
    const { container } = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() => expect(names(container)).toContain("Zercher Squat"));

    await fireEvent.click(container.querySelector(".cta-row")!);
    const nameInput = container.querySelector<HTMLInputElement>("#exercise-name")!;

    await fireEvent.input(nameInput, { target: { value: "zercher squat" } });
    expect(container.querySelector(".duplicate-warning")).toBeTruthy();
    expect(container.querySelector(".use-existing-btn")).toBeTruthy();

    await fireEvent.input(nameInput, { target: { value: "Unique Lift" } });
    expect(container.querySelector(".duplicate-warning")).toBeNull();
  });

  it("still allows saving a duplicate name", async () => {
    await saveCustomExercise(custom());
    const onAdd = vi.fn();
    const { container } = render(ExerciseSearchList, { props: { onAdd } });
    await waitFor(() => expect(names(container)).toContain("Zercher Squat"));

    await fireEvent.click(container.querySelector(".cta-row")!);
    await fireEvent.input(container.querySelector("#exercise-name")!, {
      target: { value: "Zercher Squat" },
    });
    expect(container.querySelector(".duplicate-warning")).toBeTruthy();
    await fireEvent.click(container.querySelector(".save-btn")!);

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(container.querySelector(".form-sheet")).toBeNull();
    const stored = await getCustomExercises();
    expect(stored.filter((e) => e.name === "Zercher Squat")).toHaveLength(2);
  });

  it("adds the matched exercise via Use existing without creating a duplicate", async () => {
    const existing = custom();
    await saveCustomExercise(existing);
    const onAdd = vi.fn();
    const { container } = render(ExerciseSearchList, { props: { onAdd } });
    await waitFor(() => expect(names(container)).toContain("Zercher Squat"));

    await fireEvent.input(searchInput(container), { target: { value: "Zercher" } });
    await fireEvent.click(container.querySelector(".cta-row")!);
    await fireEvent.input(container.querySelector("#exercise-name")!, {
      target: { value: "Zercher Squat" },
    });
    await fireEvent.click(container.querySelector(".use-existing-btn")!);

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0]![0]).toMatchObject({
      id: existing.id,
      name: "Zercher Squat",
    });
    expect(container.querySelector(".form-sheet")).toBeNull();
    expect(searchInput(container).value).toBe("");
    expect(await getCustomExercises()).toHaveLength(1);
  });

  it("ignores hidden built-in exercises when checking for duplicates", async () => {
    await hideBuiltinExercise(BENCH_BARBELL_ID); // "Bench Press (Barbell)"
    const { container } = render(ExerciseSearchList, { props: { onAdd: vi.fn() } });
    await waitFor(() =>
      expect(container.querySelectorAll(".exercise-item").length).toBeGreaterThan(0),
    );

    await fireEvent.click(container.querySelector(".cta-row")!);
    await fireEvent.input(container.querySelector("#exercise-name")!, {
      target: { value: "Bench Press (Barbell)" },
    });
    expect(container.querySelector(".duplicate-warning")).toBeNull();
  });
});
