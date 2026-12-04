import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/svelte";
import RestModal from "./RestModal.svelte";

function setup(value = 150) {
  const onStart = vi.fn();
  const onCancel = vi.fn();
  const utils = render(RestModal, { props: { value, onStart, onCancel } });
  return { onStart, onCancel, ...utils };
}

const inputOf = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>(".rest-input")!;

describe("RestModal", () => {
  it("prefills the field with the current session value", () => {
    const { container } = setup(150);
    expect(inputOf(container).value).toBe("2:30");
  });

  it("shows the value on the ruler band", () => {
    const { container } = setup(150);
    const band = container.querySelector(".band-viewport")!;
    expect(band.getAttribute("aria-valuenow")).toBe("150");
    expect(band.getAttribute("aria-valuetext")).toBe("2:30");
  });

  it("starts a rest at a value chosen on the ruler", async () => {
    const { container, onStart } = setup(150);
    const band = container.querySelector(".band-viewport")!;
    await fireEvent.keyDown(band, { key: "ArrowLeft" });
    await fireEvent.keyDown(band, { key: "ArrowLeft" });
    expect(band.getAttribute("aria-valuenow")).toBe("120");
    await fireEvent.click(container.querySelector(".modal-primary")!);
    expect(onStart).toHaveBeenCalledWith(120);
  });

  it("starts a rest from a typed mm:ss value", async () => {
    const { container, onStart } = setup(150);
    await fireEvent.input(inputOf(container), { target: { value: "3:15" } });
    await fireEvent.click(container.querySelector(".modal-primary")!);
    expect(onStart).toHaveBeenCalledWith(195);
  });

  it("starts a rest from a typed seconds value", async () => {
    const { container, onStart } = setup(150);
    await fireEvent.input(inputOf(container), { target: { value: "90" } });
    await fireEvent.click(container.querySelector(".modal-primary")!);
    expect(onStart).toHaveBeenCalledWith(90);
  });

  it("falls back to the current value when the input is empty", async () => {
    const { container, onStart } = setup(150);
    await fireEvent.input(inputOf(container), { target: { value: "" } });
    await fireEvent.click(container.querySelector(".modal-primary")!);
    expect(onStart).toHaveBeenCalledWith(150);
  });

  it("does not start on unreadable input and shows a hint", async () => {
    const { container, onStart } = setup(150);
    await fireEvent.input(inputOf(container), { target: { value: "nonsense" } });
    await fireEvent.click(container.querySelector(".modal-primary")!);
    expect(onStart).not.toHaveBeenCalled();
    expect(container.querySelector(".modal-hint")).toBeTruthy();
  });

  it("preserves a non-15s typed value even after it is committed", async () => {
    const { container, onStart } = setup(150);
    const input = inputOf(container);
    await fireEvent.input(input, { target: { value: "137" } });
    await fireEvent.blur(input);
    expect(input.value).toBe("2:17");
    await fireEvent.click(container.querySelector(".modal-primary")!);
    expect(onStart).toHaveBeenCalledWith(137);
  });

  it("cancels via the Cancel button", async () => {
    const { container, onCancel } = setup(150);
    await fireEvent.click(container.querySelector(".modal-secondary")!);
    expect(onCancel).toHaveBeenCalled();
  });
});
