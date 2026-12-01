# We Go Jim

Language for a single-user gym tracking PWA. Data is local-first; the domain is the user's own workout history and reusable templates.

## Language

**WorkoutSession**:
A single logged workout with a start time, optional end time, optional template reference, and an ordered list of session exercises.
_Avoid_: workout, session log

**SessionExercise**:
An exercise as it appears inside a **WorkoutSession**, including a snapshot of the exercise name and schema at the time of logging.

**ExerciseSet**:
One recorded attempt of a **SessionExercise**, holding the values for the exercise's applicable fields (weight, reps, duration, distance, notes) and a completion flag.
_Avoid_: set record, attempt

**WorkoutTemplate**:
A reusable blueprint for a **WorkoutSession**, containing a name and an ordered list of template exercises with target set counts.
_Avoid_: template, routine

**Quick Workout**:
A **WorkoutSession** started without a **WorkoutTemplate**.

**Resumable Session**:
A **WorkoutSession** whose `endedAt` is null and that has been persisted so the user can continue it after leaving the app.

**Exercise Catalog**:
The combined set of built-in and custom exercises available when building templates or starting workouts.
