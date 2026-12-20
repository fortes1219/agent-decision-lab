import { watch } from 'vue';
import { SCREEN_TITLE_ID } from '@/constants';
import { useSelection } from '@/composables/useSelection';

/**
 * When the screen changes, the page goes to its top and the focus to the new screen's heading. A way
 * back that restores a place runs after this, so it wins. Opening a link needs nothing: the screen
 * starts at the top, with its heading first.
 */
export function useScreenFocus() {
  const { screen } = useSelection();
  watch(
    screen,
    () => {
      window.scrollTo({ top: 0 });
      document.getElementById(SCREEN_TITLE_ID)?.focus({ preventScroll: true });
    },
    { flush: 'post' }
  );
}
