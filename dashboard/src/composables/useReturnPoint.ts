import { shallowRef } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

interface ReturnPoint {
  /** The address the reader left, with its screen, item and seed. */
  location: RouteLocationRaw;
  /** The button that left, to get the focus back. Screens are kept alive, so it is still there. */
  button: HTMLElement;
  /** How far the page was scrolled. */
  top: number;
}

/** One place to come back to at a time: the last button that left for another screen. */
const saved = shallowRef<ReturnPoint>();

/**
 * Where the reader left one screen for another, so the way back restores the screen, the item, the
 * scroll position and the focus (spec section 3).
 */
export function useReturnPoint() {
  return {
    leave: (location: RouteLocationRaw, button: HTMLElement) => {
      saved.value = { location, button, top: window.scrollY };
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
  window.scrollTo({ top: point.top });
  point.button.focus({ preventScroll: true });
}
