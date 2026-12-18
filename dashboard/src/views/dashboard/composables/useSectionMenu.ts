import type { NavigationMenuItem } from '@nuxt/ui';
import { SECTION_LABELS } from '@/constants';
import { useSelection } from '@/composables/useSelection';
import { SectionSchema, type Section } from '@/service/schema/findings';

/** The side menu's items: every section in order, each scrolling its section into view. */
export function useSectionMenu(): { sections: readonly Section[]; items: NavigationMenuItem[] } {
  const { show } = useSelection();
  const sections = SectionSchema.options;
  const items = sections.map(section => ({
    label: SECTION_LABELS[section],
    value: section,
    onSelect: () => show(section)
  }));
  return { sections, items };
}
