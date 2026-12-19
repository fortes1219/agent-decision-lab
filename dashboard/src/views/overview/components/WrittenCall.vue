<script setup lang="ts">
import type { WrittenCall } from '../composables/decision';

/** A call written as a function; an argument that differs from the gold answer is marked in red. */
defineProps<{ call: WrittenCall }>();
</script>

<template>
  <p class="font-mono text-sm break-all" data-test="written-call">
    {{ call.action }}(<template v-for="(arg, index) in call.args" :key="arg.name"
      >{{ index ? ', ' : '' }}{{ arg.name }}=<span
        :class="arg.wrong ? 'font-semibold text-error' : 'text-highlighted'"
        :data-test="arg.wrong ? 'wrong-argument' : undefined"
        >{{ arg.value }}</span
      ></template
    >)
  </p>
</template>
