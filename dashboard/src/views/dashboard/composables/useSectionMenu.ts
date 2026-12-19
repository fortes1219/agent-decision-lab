import type { NavigationMenuItem } from '@nuxt/ui';
import { SECTION_LABELS, ShownSectionSchema, type ShownSection } from '@/constants';
import { useSelection } from '@/composables/useSelection';

/** The side menu's items: every shown section in order, each scrolling its section into view. */
export function useSectionMenu(): { sections: readonly ShownSection[]; items: NavigationMenuItem[] } {
  const { show } = useSelection();
  const sections = ShownSectionSchema.options;
  const items = sections.map(section => ({
    label: SECTION_LABELS[section],
    value: section,
    onSelect: () => show(section)
  }));
  return { sections, items };
}
