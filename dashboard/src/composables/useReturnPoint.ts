import { shallowRef } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

interface ReturnPoint {
  /** The address the reader left, with its item and seed. */
  location: RouteLocationRaw;
  /** The button that left, to get the focus back. */
  button: HTMLElement;
  /** The scrolling element and how far it was scrolled; absent when nothing around the button scrolls. */
  scroll?: { element: HTMLElement; top: number };
}

/** One place to come back to at a time: the last button that left for the scoring. */
const saved = shallowRef<ReturnPoint>();

const scrolls = (element: HTMLElement) => ['auto', 'scroll'].includes(getComputedStyle(element).overflowY);

const ancestorsOf = (element: HTMLElement): HTMLElement[] =>
  element.parentElement ? [element.parentElement, ...ancestorsOf(element.parentElement)] : [];

/**
 * Where the reader left the first screen for the scoring, so the way back restores the item, the
 * scroll position and the focus (spec section 3).
 */
export function useReturnPoint() {
  return {
    leave: (location: RouteLocationRaw, button: HTMLElement) => {
      const element = ancestorsOf(button).find(scrolls);
      saved.value = { location, button, scroll: element && { element, top: element.scrollTop } };
    },
    /** The remembered place, once: coming back uses it up. */
    take: () => {
      const point = saved.value;
      saved.value = undefined;
      return point;
    }
  };
}

/** Puts the page back where it was and the focus on the button that left. */
export function restore(point: ReturnPoint) {
  point.scroll?.element.scrollTo({ top: point.scroll.top });
  point.button.focus({ preventScroll: true });
}
