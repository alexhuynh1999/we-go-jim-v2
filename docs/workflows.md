# Reasonable User Workflows

Date: 2026-12-01
These are the flows a real single-user would most plausibly run, ordered from
most to least frequent. Each has a trigger, the steps, and what "done" looks
like. `[#n]` points to a finding in
[`docs/testing/ui-traversal-notes.md`](./testing/ui-traversal-notes.md).

---

## A. Daily / in-the-gym workflows (highest frequency)

### A1. Quick workout — log a couple of lifts and finish
The default path when the user just walked into the gym and has no plan.
1. Home → **Start Workout**.
2. In the picker, search/select one or more exercises → **Start**.
3. For each exercise tap **Add Set** (quick workouts start with zero sets).
4. Type weight × reps per set (or accept the greyed-out last-session values) and
   tap the ✓ to complete the set.
5. Tapping a set's ✓ auto-starts a rest; the countdown dock appears at the
   bottom (see C1).
6. **Finish Workout** → optionally rename → **Done**.

Done: session saved, History shows the new card, Home stats/last-workout update.

### A2. Template-based workout (the planned day)
1. Home → **Start from Template** (or Templates tab).
2. Tap a template card → preview (exercises, total sets, times used) → **Start Workout**.
3. Sets are pre-created from the template's per-exercise set counts.
4. Fill and complete sets; finish.

Done: template's `useCount`/`lastUsedAt` bump and the preview shows "Times Used".
Note: template-started sessions intentionally hide **Save as Template** in the summary
(they already came from one).

### A3. Resume an interrupted workout
Closing the tab/app mid-session.
1. Reopen the app.
2. Home shows the **Resume Workout** banner and the floating pill.
3. Continue.

Done: all exercises/sets entered so far are restored.
Caveat: the banner opens a Continue/Abandon chooser, while the pill resumes
directly `[#5]`.

### A4. Correct a mistake mid-set
1. Delete a bad set with the row's **−** button.
2. Re-add with **Add Set** and re-enter.
3. Remove an exercise entirely with the card's trash icon.

Done: session reflects the correction; deleting every set in the **session view**
leaves an empty exercise card rather than removing it. The History view's
"delete last set removes exercise" behaviour from decision 005 is not implemented
and is tracked in #50.

---

## B. Template lifecycle

### B1. Create a template from scratch
1. Templates → **Create**.
2. Enter a name, **Add Exercise** (inline picker), set equipment and set count
   (stepper 1–20) per exercise, reorder with the arrows.
3. **Save Template** (disabled until name + ≥1 exercise).

Done: card appears in Templates with exercise/set counts.

### B2. Save an ad-hoc workout as a reusable template
Two entry points, same builder:
- After finishing a quick workout: Summary → **Save as Template**.
- From History: long-press a workout → **Save as Template**.

Done: the session's exercise order/equipment/set counts become a template
(set values are stripped). Only quick workouts offer this in the summary.

### B3. Edit / duplicate a template
1. Long-press a card → **Edit** (pre-filled builder) or **Duplicate**.
2. Saving an edit preserves the id/createdAt/useCount; a duplicate becomes
   "<name> (Copy)" with `useCount: 0`.

### B4. Delete a template (and recover it)
1. Long-press → **Delete** → toast with **UNDO**.

Done: template removed; UNDO restores it. **Fixed in #45.**

### B5. Start a template and preview it first
Tap card → preview → Start. Preview is read-only and also reachable from the
Home "Start from Template" CTA.

---

## C. Settings

### C1. Rest between sets
1. Settings → **Rest Timer** field → type seconds → blur/Enter. This is the
   standing default.
2. Start a workout. The session's rest value is seeded from Settings — there is
   no prompt when the workout opens.
3. Complete (tick) a set. A rest auto-starts at the session value.
4. To rest manually, tap the floating **timer** button, pick a preset
   (`1:00`–`3:00`) or type seconds / `mm:ss` (`150`, `2:30`), then **Start rest**.

Done: the value entered in the modal becomes the session's rest value and the
next completed set auto-rests at it, so the modal and the auto-rest always
agree. Mid-workout changes are **session-only** — only the Settings field
persists across reloads. While a rest runs, a dock shows the countdown with
**Stop** (the floating button is hidden); completing another set replaces a
running rest.

### C2. Switch weight units
Settings → **kg** / **lb**. Values convert live in the set rows; stored values
stay in kg.

### C3. Dark mode
Settings → **Light / Dark / System**. Applies immediately and persists.

### C4. Manage the exercise catalog
Settings → **Exercise Management**:
- Filter **All / Built-in / Custom / Hidden**.
- Hide or unhide built-ins (hidden ones stay greyed in "All").
- Delete custom exercises.
- **+** opens the custom exercise form (fields chips, equipment chips,
  Advanced → muscle groups + notes).

Done: a custom exercise shows a "Custom" badge and appears in the workout pickers.

---

## D. History & data

### D1. Review past workouts
History → month-grouped cards with date, name, exercise/set counts, duration.
The only action is long-press → **Save as Template**; editing/deleting workouts
is not implemented `[#9]`.

### D2. Back up data
Data Management → **Export Data** → downloads
`we-go-jim-backup-YYYY-MM-DD.json` and reports "Backup downloaded successfully".

### D3. Restore / migrate data
Data Management → **Import Data** → choose a JSON backup → review the preview
(version, export date, workout/template counts) → type `REPLACE` → **Replace Data**.
Replaces all sessions, templates, custom exercises and settings atomically
(validates before clearing). **Fixed in #46:** imported settings now apply to
the running UI immediately, with invalid values coerced so a reload can't drift.

### D4. Wipe everything
Data Management → **Clear All Data** → type `RESET` → **Delete Everything**.
Clears IndexedDB (workouts, templates, custom exercises, exercise metadata) and
resets settings to defaults. **Fixed in #47.**

---

## E. Edge / rare

- **Finish a zero-exercise workout** — allowed; summary shows 0 exercises/0 sets.
- **Start with nothing selected** in the picker — allowed; an empty session with
  the "+ Exercise" hint is shown.
- **Import a bad file** — invalid JSON, major-version mismatch, or items missing
  `id` all produce an error and leave existing data untouched (message has a
  duplicated "Import failed:" prefix `[#6]`).
- **One exercise only** — up/down reorder buttons are correctly hidden.
- **Abandon a workout** — Start while a session is live → **Abandon Workout**
  discards the resumable session and drops into the picker.
- **Cancel a workout** — Session view → swipe up on the bottom bar → **Cancel
  Workout** → confirm **Cancel Workout** discards the in-progress session without
  saving anything and returns to Home.

---

## Suggested smoke-test order

If only one pass is run before release, do: **A1 → C1 (verify timer) → A2 → B1 →
B2 → D2 → D3 → D4**, then reload and re-check C1/C3 to catch the import-settings
staleness `[#2]`. Add **B4** to catch the undo regression `[#1]`.
