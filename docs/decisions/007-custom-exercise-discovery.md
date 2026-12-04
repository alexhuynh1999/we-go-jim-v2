# 007 — Custom exercise discovery

**Status**: Closed
**Type**: wayfinder:grilling + wayfinder:prototype
**Blocked by**: _(none)_
**Closes**: _(none)_

## Question

Decision 001 gave **Custom Exercises** a schema and a creation form, but the only
way to reach that form is Settings → Exercise Management → `+`. Nothing in the
places where a user actually looks for exercises (the in-workout overlay picker
and the inline picker used by the template builder / start-of-workout flow) hints
that custom exercises exist. How do we make creation discoverable at the moment
of intent, without turning the pickers into a form funnel?

### Sub-questions

1. **Placement**: Show the prompt only when the search yields no results, always
   as a row at the bottom of the list, or both? What does "no results" mean when
   the search box is empty?

2. **Surfaces**: There are two picker components with copy-pasted markup
   (`ExercisePicker` overlay, `ExercisePickerInline`). Which get the prompt, and
   do we de-duplicate first?

3. **Destination**: What does tapping the prompt open, and where does the user
   land afterwards?

4. **Post-save behaviour**: After a custom exercise is saved from inside a
   picker, is it auto-added to the current selection, left for the user to tap,
   or does the picker close?

5. **Name pre-fill**: Should the form's name field be seeded from the search
   query that found nothing?

6. **Name collision**: What happens when the typed name matches an exercise that
   already exists?

7. **Copy and icon**: Exact wording and affordance for the prompt.

8. **Terminology**: Canonical domain term for user-authored exercises, and where
   the decision is recorded.

## Resolution

### 1. Placement — bottom-only

The prompt is a **single full-width row rendered as the last item in the exercise
list**. It is always present, whether or not the search matched anything.

There is **no separate empty-state message**: when a search matches nothing, the
CTA row is the only content beneath the search box. The former `search_off` +
`No exercises found for "{search}"` block is removed. One element, one code
path. The row carries the high-intent message itself ("Can't find what you're
looking for?"), so a failed search still reads as an answered question rather
than a dead end.

### 2. Surfaces — both pickers, via a shared child

Both the overlay picker (`ExercisePicker.svelte`) and the inline picker
(`ExercisePickerInline.svelte`) get the prompt. Because the two currently
duplicate their search + list + empty-state markup, that block is extracted into
one shared child component (working name `ExerciseSearchList.svelte`) that both
pickers wrap. Each keeps its own chrome (header / Done vs. footer).

The Exercises management page is **unchanged** — it already has its own `+`
entry point.

### 3. Destination — stack the existing form, return to the picker

Tapping the prompt opens the existing `CustomExerciseForm` **stacked as a modal
over the picker** (`ExercisePicker` overlay is z-index 300, the form 400, so no
z-index surgery is required). The picker stays mounted behind it. On save *or*
cancel, the form closes and the user returns to the picker they came from, with
their in-progress selection intact.

### 4. Post-save — auto-add, then return

A saved exercise is **automatically added to the current selection** (the
session, template, or pending start-workout list the picker is feeding) and the
user is returned to the picker with the new row shown in its "added" (✓) state.

Rationale: hitting the prompt mid-picker almost always means "I want this one".
Auto-add saves a redundant tap while still showing the user where they landed.
The picker's search query is cleared on return so the new exercise is visible
with its ✓ (otherwise the failed query would hide the row we just added).
Closing the picker outright is rejected — it would yank the user out of a
multi-select flow, and in the start-of-workout picker "closing" means *starting
the workout*.

### 5. Name pre-fill — none

The form opens with an **empty name field**, regardless of any search query. The
user retypes the name if they want it; we do not carry the query across. (The
collision check in §6 still runs against whatever they type.)

### 6. Name collision — warn, don't block

If the typed name matches an exercise **in the visible catalog** (case-insensitive),
the form shows a gentle inline warning:

> "{name}" already exists — **[Use existing]**

- The catalog has no `name` uniqueness constraint and is local-first/single-user,
  so **saving is still allowed** (users may want a variant with different fields
  or equipment). Blocking is rejected as hostile.
- **`[Use existing]`** closes the form, adds the matched catalog exercise to the
  current selection, and returns to the picker (the same end state as tapping
  that exercise in the list). The search query is cleared on return so the added
  exercise is visible with its ✓ (`[Use existing]` can add something the current
  query does not match).
- The check compares against the **visible catalog only** — hidden built-ins are
  excluded. The warning lives inside the picker, so it only points at things the
  user can see and pick there; warning about a hidden built-in would be confusing
  and "Use existing" would add something the user deliberately hid.

### 7. Copy and icon

A single bottom row: `add` icon, primary line **"Can't find what you're
looking for?"**, and an **"Add custom exercise"** action (button). There is no
separate "No exercises found" empty state.

### 8. Terminology and record

`GLOSSARY.md` gains **Custom Exercise** and **Built-in Exercise** as the
canonical terms; the `Exercise.source` wire values `user` / `builtin` are noted
as the code representation. This decision is recorded here as **007**.

## Prototype

A throwaway flow walkthrough lives at
[`prototypes/custom-exercise-discovery.html`](../../prototypes/custom-exercise-discovery.html)
(open directly in a browser, in-memory state). It exercises the empty-search →
prompt → form → collision → save → auto-add → return path and defaults to the
**bottom-only** placement from §1 (the `both` / `empty` variants remain in the
file's floating bar for reference).

## Deferred / out of scope

- Editing an existing custom exercise from within a picker.
- De-duplicating custom exercises (merge / rename-in-place).
- Surfacing "last used" or recency-ordering for custom exercises.
