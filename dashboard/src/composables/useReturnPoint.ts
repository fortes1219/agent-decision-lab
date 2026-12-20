import { nextTick, shallowRef } from 'vue';
import { useRouter, type Router } from 'vue-router';

export interface ReturnPoint {
  /** The address the reader left, as the router writes it. */
  location: string;
  /** The button that left, to get the focus back. Screens are kept alive, so it is still there. */
  button: HTMLElement;
}

/** One place to come back to at a time: the last button that left for another screen. */
const saved = shallowRef<ReturnPoint>();

/** Where the reader left one screen for another, so the way back gives the focus to that button (spec section 3). */
export function useReturnPoint() {
  const router = useRouter();
  return {
    leave: (button: HTMLElement) => {
      saved.value = { location: router.currentRoute.value.fullPath, button };
    },
    /** The remembered place, once: coming back uses it up. */
    take: () => {
      const point = saved.value;
      saved.value = undefined;
      return point;
    }
  };
}

/** Resolves once the router has shown the next address. */
const navigated = (router: Router) =>
  new Promise<void>(resolve => {
    const stop = router.afterEach(() => {
      stop();
      resolve();
    });
  });

/**
 * One step back in the browser's history, like the browser's own button: the router's scroll
 * restoration puts the page where it was, and the button that left takes the focus back.
 */
export async function goBack(router: Router, point: ReturnPoint | undefined) {
  const shown = navigated(router);
  router.back();
  await shown;
  await nextTick();
  return point?.location === router.currentRoute.value.fullPath && point.button.focus({ preventScroll: true });
}
