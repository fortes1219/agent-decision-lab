<script setup lang="ts">
import { computed } from 'vue';
import { z } from 'zod';
import { OVERVIEW_TEXT } from '../constants';

/**
 * The item and the seed the first screen shows. The seed only changes the candidate's run: the
 * baseline was run once. Items come grouped: the showcase pair first, then by status at this seed.
 */
const props = defineProps<{
  itemId?: string;
  seed: number | null;
  seeds: (number | null)[];
  groups: { type?: 'label'; label: string; value?: string }[][];
}>();
const emit = defineEmits<{ item: [id: string]; seed: [seed: number] }>();

const seedItems = computed(() =>
  props.seeds.flatMap(seed => (seed === null ? [] : [{ label: `seed ${seed}`, value: seed }]))
);

/** The menus give back an untyped value; only an item id or a seed changes the selection. */
const onItem = (value: unknown) => {
  const parsed = z.string().safeParse(value);
  return parsed.success && emit('item', parsed.data);
};
const onSeed = (value: unknown) => {
  const parsed = z.number().int().safeParse(value);
  return parsed.success && emit('seed', parsed.data);
};
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <USelect
      v-if="seedItems.length > 1"
      :model-value="seed ?? undefined"
      :items="seedItems"
      size="sm"
      class="w-32"
      :aria-label="OVERVIEW_TEXT.seed"
      data-test="seed-select"
      @update:model-value="onSeed"
    />
    <USelectMenu
      :model-value="itemId"
      :items="groups"
      value-key="value"
      size="sm"
      class="w-64"
      :placeholder="OVERVIEW_TEXT.switchItem"
      :aria-label="OVERVIEW_TEXT.switchItem"
      data-test="item-switcher"
      @update:model-value="onItem"
    />
  </div>
</template>
