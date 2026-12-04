<script lang="ts">
  import type { Exercise } from "./types";
  import ExerciseSearchList from "./ExerciseSearchList.svelte";

  let {
    onAdd = (_exercise: Exercise) => {},
    addedIds = new Set<string>(),
  }: {
    addedIds?: Set<string>;
    onAdd?: (exercise: Exercise) => void;
  } = $props();
</script>

<ExerciseSearchList
  {addedIds}
  {onAdd}
  showCustomBadge={false}
  showLoading={false}
/>
