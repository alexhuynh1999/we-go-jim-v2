import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/svelte";
import CustomExerciseForm from "./CustomExerciseForm.svelte";
import type { Exercise } from "./types";

const builtin: Exercise = {
  id: "bench-1",
  name: "Bench Press (Barbell)",
  fields: ["weight", "reps"],
  muscleGroups: ["chest"],
  equipment: ["barbell"],
  source: "builtin",
};

function setup(existingExercises: Exercise[] = []) {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  const onUseExisting = vi.fn();
  const { container } = render(CustomExerciseForm, {
    props: { existingExercises, onSave, onCancel, onUseExisting },
  });
  const input = container.querySelector<HTMLInputElement>("#exercise-name")!;
  return { container, input, onSave, onCancel, onUseExisting };
}

describe("CustomExerciseForm duplicate warning", () => {
  it("warns when the name matches an existing exercise, case-insensitively", async () => {
    const { container, input } = setup([builtin]);
    await fireEvent.input(input, { target: { value: "bench press (barbell)" } });

    const warning = container.querySelector(".duplicate-warning")!;
    expect(warning).toBeTruthy();
    expect(warning.textContent).toContain("bench press (barbell)");
    expect(container.querySelector(".use-existing-btn")).toBeTruthy();
  });

  it("shows no warning for a unique name", async () => {
    const { container, input } = setup([builtin]);
    await fireEvent.input(input, { target: { value: "Unique Lift" } });
    expect(container.querySelector(".duplicate-warning")).toBeNull();
  });

  it("shows no warning when no exercises are supplied", async () => {
    const { container, input } = setup([]);
    await fireEvent.input(input, { target: { value: "Bench Press (Barbell)" } });
    expect(container.querySelector(".duplicate-warning")).toBeNull();
  });

  it("calls onUseExisting with the matched exercise", async () => {
    const { container, input, onUseExisting } = setup([builtin]);
    await fireEvent.input(input, { target: { value: "Bench Press (Barbell)" } });
    await fireEvent.click(container.querySelector(".use-existing-btn")!);
    expect(onUseExisting).toHaveBeenCalledWith(builtin);
  });

  it("still allows saving a duplicate name", async () => {
    const { container, input, onSave } = setup([builtin]);
    await fireEvent.input(input, { target: { value: "Bench Press (Barbell)" } });
    await fireEvent.click(container.querySelector(".save-btn")!);

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]![0]).toMatchObject({
      name: "Bench Press (Barbell)",
      source: "user",
    });
  });
});
