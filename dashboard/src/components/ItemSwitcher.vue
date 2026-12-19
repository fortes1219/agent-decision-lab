<script setup lang="ts">
import { computed } from 'vue';
import { z } from 'zod';
import { SWITCHER_TEXT } from '@/constants';

/**
 * The item and the seed an item view shows. The seed only changes the candidate's run: the baseline
 * was run once. Items come grouped, each group headed by a label.
 */
const props = defineProps<{
  itemId?: string;
  seed: number | null;
  seeds: (number | null)[];
  groups: { type?: 'label'; label: string; value?: string }[][];
}>();
const emit = defineEmits<{ item: [id: string]; seed: [seed: number] }>();

const seedItems = computed(() =>
  props.seeds.flatMap(seed => (seed === null ? [] : [{ label: SWITCHER_TEXT.seedOption(seed), value: seed }]))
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
      :aria-label="SWITCHER_TEXT.seed"
      data-test="seed-select"
      @update:model-value="onSeed"
    />
    <USelectMenu
      :model-value="itemId"
      :items="groups"
      value-key="value"
      size="sm"
      class="w-64"
      :placeholder="SWITCHER_TEXT.item"
      :search-input="{ placeholder: SWITCHER_TEXT.search }"
      :aria-label="SWITCHER_TEXT.item"
      data-test="item-switcher"
      @update:model-value="onItem"
    />
  </div>
</template>
