import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/svelte";
import "fake-indexeddb/auto";
import Templates from "./Templates.svelte";
import { saveTemplate, listTemplates } from "../lib/session-store";
import type { WorkoutTemplate } from "../lib/types";

function makeTemplate(): WorkoutTemplate {
  return {
    id: "undo-template-1",
    name: "Undo Day",
    exercises: [
      { exerciseId: "ex-bench", equipment: "barbell", setCount: 3 },
    ],
    createdAt: "2024-01-01T08:00:00Z",
    lastUsedAt: "2024-01-15T10:00:00Z",
    useCount: 4,
  };
}

describe("Templates view — delete undo", () => {
  beforeEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
  });

  afterEach(() => {
    indexedDB.deleteDatabase("we-go-jim");
  });

  it("restores the template when UNDO is tapped", async () => {
    await saveTemplate(makeTemplate());
    const { container } = render(Templates, {
      props: {
        onStartTemplate: () => {},
        onCreateTemplate: () => {},
        onEditTemplate: () => {},
        templateRefreshVersion: 0,
      },
    });

    // Card appears once the store loads.
    await waitFor(() =>
      expect(container.querySelector(".tc-name")?.textContent).toBe("Undo Day"),
    );

    // Long-press → Delete.
    const cardInner = container.querySelector(".template-card-inner");
    expect(cardInner).not.toBeNull();
    await fireEvent.contextMenu(cardInner as Element);

    await waitFor(() =>
      expect(container.querySelector(".action-sheet")).not.toBeNull(),
    );
    const deleteButton = [...container.querySelectorAll(".action-item")].find(
      (b) => b.textContent?.includes("Delete"),
    );
    expect(deleteButton).toBeTruthy();
    await fireEvent.click(deleteButton as Element);

    await waitFor(() =>
      expect(container.querySelector(".tc-name")).toBeNull(),
    );
    expect(await listTemplates()).toHaveLength(0);

    // Undo restores it.
    const undoButton = container.querySelector(".toast-action");
    expect(undoButton).not.toBeNull();
    await fireEvent.click(undoButton as Element);

    await waitFor(() =>
      expect(container.querySelector(".tc-name")?.textContent).toBe("Undo Day"),
    );
    const restored = await listTemplates();
    expect(restored).toHaveLength(1);
    expect(restored[0]?.id).toBe("undo-template-1");
    expect(restored[0]?.useCount).toBe(4);
  });
});
