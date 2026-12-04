# UI Traversal Test Notes

Date: 2026-12-01
Method: Chrome DevTools (chrome-devtools-axi), headless Chromium, dev server at
`http://localhost:5173/we-go-jim-v2/`.
Scope: exhaustive click-through of every reachable screen, overlay, dialog and
sub-page ("menu to menu"), including multi-step flows (change setting → run a
workout → observe the effect).

Related: [Reasonable user workflows](../workflows.md).

> **Status:** findings 1–8 were filed as issues #45–#49 and fixed in commit
> `b928009`. Finding 9 (History editing) is tracked separately as #50. The
> findings below are kept as the original reproduction record.

---

## Coverage — the graph that was walked

```
Home (#home)
├── Start Workout            → Picker overlay → Session
├── Start from Template      → Templates tab
├── Resume banner  ─────────→ Abandon dialog → Resume | Abandon → Picker
└── Workout pill (fixed)     → resumes directly

History (#history)
└── card long-press / right-click → ActionSheet → Save as Template → Template Builder

Templates (#templates)
├── Create                   → Template Builder → inline Exercise picker
├── card tap                 → Template Preview → Start Workout
└── card long-press          → ActionSheet → Start | Edit | Duplicate | Delete(+Undo Toast)

Settings (#settings)
├── Rest Timer (number input)
├── Weight Units (kg | lb)
├── Dark Mode (Light | Dark | System)
├── Exercise Management      → Exercises sub-page
│   ├── All | Built-in | Custom | Hidden filters
│   ├── Hide / Unhide built-in
│   ├── Delete custom
│   └── + Create             → Custom Exercise Form (chips + Advanced → muscle groups + notes)
└── Data Management          → Data Management sub-page
    ├── Export Data          → "Backup downloaded successfully"
    ├── Import Data          → Import preview → typed REPLACE → replace
    └── Clear All Data       → typed RESET confirm

Session view
├── Add Set / Delete set / Complete set (starts Rest timer)
├── Exercise move up/down, remove (trash)
├── + Exercise               → in-session Exercise picker overlay (Done)
└── Finish Workout           → Summary modal → (Save as Template → Template Builder) | Done → History
```

Everything above was exercised. The rest timer was verified to use the value
configured in Settings (set 45s → completed a set → bar showed `Rest 0:45`
counting down, `aria-valuemax=45`). Last-session placeholders and set autofill
were verified to work.

---

## Findings

Severity: **High** = data loss / broken feature, **Medium** = wrong or misleading
behaviour, **Low** = cosmetic / a11y.

### 1. HIGH — "Undo" on a deleted template does nothing ✅ fixed (#45)
`src/routes/Templates.svelte:87-105`

`handleDelete()` calls `deleteTemplate(id)` (a hard delete from IndexedDB), then
the toast's Undo handler tries to restore with `loadTemplate(deletedTemplateId)`.
The record is already gone, so `loadTemplate` returns `null` and nothing is
restored. The toast disappears as if the undo succeeded.

Repro:
1. Templates → long-press a card → Delete.
2. Tap **UNDO** on the toast.
3. The template is not restored.

Evidence: template list `["Squat Day (Copy)", "Squat Day"]` → delete → `["Squat Day"]`
→ undo → still `["Squat Day"]`.

Fix shape: capture the template object before deleting and re-`saveTemplate()` it
on undo (the data is already in `selectedTemplate`).

### 2. HIGH — Imported settings do not take effect until reload ✅ fixed (#46)
`src/lib/data-management.ts:203-207`

`importAllData()` writes settings with the persistence helper
`saveSettings(...)`, bypassing the reactive `settings` store. The running UI keeps
the old values (dark mode, weight unit, rest timer) until the app is reloaded.

Repro:
1. Import a backup whose `settings.darkMode = "dark"` while the app is in System/light.
2. `localStorage` shows `"darkMode":"dark"`, but the page stays light, Settings
   still shows "System", and the rest-timer row shows the old value.
3. Reload → dark mode/rest timer now correct.

Evidence: before reload Settings showed `0:45` / `System` / no `dark` class;
`localStorage` already had `{restTimerSeconds:60,weightUnit:"kg",darkMode:"dark"}`;
after reload: `1:00` / `Dark` / `dark` class true.

Fix shape: route the merged settings through `settings.set(...)` / `settings.patch(...)`
(import the store, not just the persistence helpers).

### 3. MEDIUM — Stray `}` rendered at the top of Data Management ✅ fixed (#47)
`src/App.svelte:419`

```svelte
{:else if subPage === "data-management"}}
```

The extra closing brace is rendered as a literal `}` text node directly inside
`<main class="main-content">`, visible in the top-left of the Data Management page
(16px, on-surface colour). The branch itself still works, so this is cosmetic —
but it is a real one-character typo.

Evidence: DOM text node `"} "`, tag `MAIN`, plus screenshot (stray glyph at top-left).

Fix: delete the extra `}`.

### 4. MEDIUM — "Clear All Data" claims to delete settings but doesn't ✅ fixed (#47)
`src/routes/DataManagement.svelte:219`, `src/lib/session-store.ts:87`

The row says *"Permanently delete all workouts, templates, and settings"*, but
`clearAllData()` only clears IndexedDB stores. `localStorage` settings survive.

Evidence: after confirming RESET, history/templates were empty but
`we-go-jim-settings` still held `{restTimerSeconds:60,weightUnit:"kg",darkMode:"dark"}`.

Fix shape: either clear/reset settings in `clearAllData()`, or correct the copy to
say only workouts/templates/exercises are removed.

### 5. MEDIUM — Resume banner and workout pill behave differently ✅ fixed (#48)
`src/App.svelte`

Tapping the **Resume Workout** banner calls `startWorkout()`, which opens the
*"Workout in Progress — Continue / Abandon"* dialog. Tapping the floating
**Workout in progress** pill calls `handlePillClick()`, which resumes the session
immediately with no dialog. Two entry points with the same label imply the same
action but differ.

### 6. LOW — Duplicated "Import failed:" prefix ✅ fixed (#47)
`src/routes/DataManagement.svelte:109` + `src/lib/data-management.ts:195`

`importAllData()` throws `Import failed: ...`; the page wraps it again as
`Import failed: ${err.message}`, producing
`Import failed: Import failed: 1 item(s) ...`.

### 7. LOW — `aria-valuenow` on the rest timer is a float ✅ fixed (#49)
`src/lib/RestTimerBar.svelte:18`

`aria-valuenow={remaining}` exposes fractional seconds (e.g. `38.271`). Whole
seconds (or milliseconds with the right `aria-valuetext`) would be cleaner for AT.

### 8. LOW — 46 form fields lack `id`/`name` ✅ fixed (#49)
Chrome DevTools reports: *"A form field element should have an id or name
attribute (count: 46)"*. Affects set inputs, search boxes, etc.

### 9. Spec gap — History is read-only (tracked as #50)
`src/routes/History.svelte`

Decision 005 describes inline per-set editing (✓/✗), drag-handles for reorder,
add-set, delete-last-set-removes-exercise and delete-workout. The shipped History
screen only shows month-grouped cards; the sole action is long-press →
**Save as Template**. No editing, reordering, or workout deletion exists. Worth
confirming whether 005 was intentionally descoped.

---

## Things that worked well

- Settings → workout round trip: rest timer default is honoured exactly.
- Set autofill: completing an empty set copies weight+reps from the nearest
  preceding completed set.
- Last-session placeholders render from the heaviest previous set.
- Resumable session persistence across reload (banner + pill + Continue/Abandon).
- Template builder validation (`Save` disabled until name + ≥1 exercise), set
  stepper clamped 1–20, equipment select, inline picker "added" state.
- Duplicate (uses `crypto.randomUUID`, avoids the Proxy regression), search filter,
  and the "Can't find what you're looking for?" custom-exercise CTA.
- Import validation: invalid JSON, major-version mismatch, and missing/empty `id`
  all fail safely without clearing existing data.
- Exercise management: hide/unhide built-ins, delete custom, All/Built-in/Custom/Hidden.
- Dark mode (Light/Dark/System) and weight-unit toggles persist and apply live.
- Export writes a `we-go-jim-backup-YYYY-MM-DD.json` and reports success.
- Empty states on Home/History/Templates are correct and have working CTAs.
