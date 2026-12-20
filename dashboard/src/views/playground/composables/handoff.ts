import { nextTick, ref, shallowRef } from 'vue';
import { useRouter, type RouteLocationRaw } from 'vue-router';
import { restore, useReturnPoint } from '@/composables/useReturnPoint';

/**
 * A question brought from another screen (spec 4.7, 帶入即時判斷): the box it fills, the focus it
 * asks for, and the item it came from, so the reader can go back to it.
 */

/** The live comparison's question box, shared so another screen can fill it before showing this one. */
export const question = ref('');

/** Set when another screen filled the box: the box takes the focus once it is on the page. */
const landing = ref(false);

/** The item the question came from, until the reader goes back to it. */
const origin = shallowRef<{ itemId: string; location: RouteLocationRaw }>();

/** Puts a question in the box and remembers its item; the reader still sends it. */
export const prefillQuestion = (text: string, from: { itemId: string; location: RouteLocationRaw }) => {
  question.value = text;
  landing.value = true;
  origin.value = from;
};

/**
 * Focuses a filled box once it is on the page. The browser then keeps the focused box in place while
 * the sections above it finish loading and grow (CSS scroll anchoring), so the question stays in view.
 */
export const landOn = (box: HTMLTextAreaElement | null | undefined) => {
  if (landing.value && box?.isConnected) {
    box.focus();
    landing.value = false;
  }
};
export const isLanding = () => landing.value;

/** The way back to the item the question came from: its scoring, scroll position and button. */
export function useOrigin() {
  const router = useRouter();
  const { take } = useReturnPoint();
  return {
    origin,
    back: async (from: { location: RouteLocationRaw }) => {
      const point = take();
      origin.value = undefined;
      await router.push(from.location);
      await nextTick();
      return point && restore(point);
    }
  };
}
