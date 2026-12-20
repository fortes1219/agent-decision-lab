import { watch } from 'vue';
import { SCREEN_TITLE_ID } from '@/constants';
import { useSelection } from '@/composables/useSelection';

/**
 * When the screen changes, the focus goes to the new screen's heading. The scroll position is the
 * router's (`ScrollRestoration` in `main.ts`); a way back that gives the focus to its button runs after
 * this, so it wins.
 */
export function useScreenFocus() {
  const { screen } = useSelection();
  watch(
    screen,
    () => {
      document.getElementById(SCREEN_TITLE_ID)?.focus({ preventScroll: true });
    },
    { flush: 'post' }
  );
}
