import { useIsFetching } from '@tanstack/vue-query';
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ShownSectionSchema } from '@/constants';
import { scrollTo } from '@/composables/useSelection';

/**
 * A shared link or a reload whose hash names a section opens at that section, once the data files are
 * read and the sections above it have their height. A hash naming no shown section is left alone.
 */
export function useHashScroll() {
  const route = useRoute();
  const section = ShownSectionSchema.safeParse(route.hash.slice(1));
  if (!section.success) {
    return;
  }
  const fetching = useIsFetching();
  const settled = computed(() => fetching.value === 0);
  const finish = () => {
    stop();
    scrollTo(section.data);
  };
  const stop = watch(settled, done => done && finish());
}
