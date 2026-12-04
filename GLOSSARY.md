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

**Exercise**:
A movement or activity that can be logged, defined by the input fields it uses and the equipment and muscle groups it targets. An exercise is either a **Built-in Exercise** or a **Custom Exercise**.

**Exercise Catalog**:
The combined set of **Built-in Exercises** and **Custom Exercises** available when building templates or starting workouts.

**Built-in Exercise**:
An **Exercise** that ships with the app as seed data. A built-in can be hidden but never deleted.
_Avoid_: default exercise, stock exercise (code value: `builtin`)

**Custom Exercise**:
An **Exercise** authored by the user, stored alongside the built-ins in the **Exercise Catalog**. A custom exercise is hard-deletable.
_Avoid_: user exercise (code value: `user`), personal exercise
