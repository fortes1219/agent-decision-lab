import { onActivated, shallowRef } from 'vue';
import { useRouter, type Router } from 'vue-router';
import { SCREEN_OF } from '@/constants';
import { goBack, useReturnPoint, type ReturnPoint } from '@/composables/useReturnPoint';

/** Where the reader came from: the address, and the button to give the focus back to when it was remembered. */
interface Origin {
  location: string;
  point?: ReturnPoint;
}

/** The screen part of an address the browser's history keeps, such as "#results". */
const hashOf = (address: string) => new URL(address, window.location.origin).hash;

/** The address before this one in the history, as the router records it in the entry's state. */
const previousAddress = (router: Router): string | undefined => {
  const back: unknown = router.options.history.state.back;
  return typeof back === 'string' ? back : undefined;
};

const LIST = `#${SCREEN_OF.caselist}`;
const CASES = `#${SCREEN_OF.cases}`;

/** An origin, with the return point only when it was left at that very address. */
const originOf = (location: string, point: ReturnPoint | undefined): Origin => ({
  location,
  point: point && point.location === location ? point : undefined
});

/**
 * The way back from the test library to the screen that opened it (spec section 3, 追溯路徑). It is
 * read when the screen comes into view: an address on another screen is the origin, with its return
 * point when that screen left one. Coming back from an item's scoring, by its button or the browser's,
 * keeps the origin it had.
 */
export function useCameFrom() {
  const router = useRouter();
  const { take } = useReturnPoint();
  const origin = shallowRef<Origin>();

  /** Back from the scoring, or back here with the browser's button: the same origin, no new button. */
  const keeps = (address: string, point: ReturnPoint | undefined) =>
    hashOf(address) === CASES || (!point && address === origin.value?.location);
  /** An address on another screen is the origin; none, or this screen's, leaves no way back. */
  const originAt = (address: string, point: ReturnPoint | undefined) =>
    hashOf(address) === LIST ? undefined : originOf(address, point);

  const arrive = (address: string | undefined) => {
    const point = take();
    if (address && keeps(address, point)) {
      return;
    }
    origin.value = address ? originAt(address, point) : undefined;
  };
  onActivated(() => arrive(previousAddress(router)));

  return {
    origin,
    /** One step back in history: the router restores the scroll position, the button gets the focus. */
    back: (from: Origin) => {
      origin.value = undefined;
      return goBack(router, from.point);
    }
  };
}
