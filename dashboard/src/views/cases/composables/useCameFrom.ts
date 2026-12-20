import { nextTick, onActivated, shallowRef } from 'vue';
import { useRouter } from 'vue-router';
import { SCREEN_OF } from '@/constants';
import { restore, useReturnPoint } from '@/composables/useReturnPoint';

type ReturnPoint = NonNullable<ReturnType<ReturnType<typeof useReturnPoint>['take']>>;

/** Where the reader came from: the address, and the place and button to give back when it was remembered. */
interface Origin {
  location: string;
  point?: ReturnPoint;
}

/** The screen part of an address the browser's history keeps, such as "#results". */
const hashOf = (address: string) => new URL(address, window.location.origin).hash;

/** The address before this one in the browser's history, as the router records it. */
const previousAddress = (): string | undefined => {
  const back: unknown = window.history.state?.back;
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
 * point when that screen left one. Coming back from an item's scoring keeps the origin it had, and so
 * does a change of filters, which stays on this screen.
 */
export function useCameFrom() {
  const router = useRouter();
  const { take } = useReturnPoint();
  const origin = shallowRef<Origin>();

  const arrive = (address: string | undefined) => {
    const hash = address && hashOf(address);
    if (hash === CASES) {
      return;
    }
    origin.value = address && hash !== LIST ? originOf(address, take()) : undefined;
  };
  onActivated(() => arrive(previousAddress()));

  return {
    origin,
    /** Back to the origin, its scroll position and the button that opened this screen. */
    back: async (from: Origin) => {
      origin.value = undefined;
      await router.push(from.location);
      await nextTick();
      return from.point && restore(from.point);
    }
  };
}
