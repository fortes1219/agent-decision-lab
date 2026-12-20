import type { NavigationMenuItem } from '@nuxt/ui';
import { computed, type ComputedRef } from 'vue';
import { useRouter } from 'vue-router';
import { SCREEN_LABELS, ShownScreenSchema } from '@/constants';
import { useSelection } from '@/composables/useSelection';

/** The top menu: every shown screen in order, the current one marked; choosing one keeps the selection. */
export function useScreenMenu(): ComputedRef<NavigationMenuItem[]> {
  const router = useRouter();
  const { screen } = useSelection();
  return computed(() =>
    ShownScreenSchema.options.map(option => ({
      label: SCREEN_LABELS[option],
      value: option,
      active: option === screen.value,
      onSelect: () => router.push({ query: router.currentRoute.value.query, hash: `#${option}` })
    }))
  );
}
