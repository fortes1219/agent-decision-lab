import type { NavigationMenuItem } from '@nuxt/ui';
import { SECTION_LABELS } from '@/constants';
import { SectionSchema, type Section } from '@/service/schema/findings';

/** The side menu's items: every section in order, each scrolling its section into view. */
export function useSectionMenu(): { sections: readonly Section[]; items: NavigationMenuItem[] } {
  const sections = SectionSchema.options;
  const items = sections.map(section => ({
    label: SECTION_LABELS[section],
    value: section,
    onSelect: () => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' })
  }));
  return { sections, items };
}
