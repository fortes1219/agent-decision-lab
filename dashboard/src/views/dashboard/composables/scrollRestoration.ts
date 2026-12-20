import {
  SCROLL_RESTORATION_CAPTURE_DEFAULT,
  SCROLL_RESTORATION_RESTORE_DEFAULT,
  type ScrollRestorationContext,
  type ScrollRestorationSessionEntry
} from 'vue-router/experimental';

/**
 * The router's scroll restoration (https://router.vuejs.org/experimental/scroll-restoration.html):
 * each history entry keeps its own position, Back and Forward return to it, a new screen opens at the
 * top. The hash names a screen, not a place on it, so the page is not scrolled to the element it names:
 * on a fresh load that would hide what sits above the screen, such as the warning about the address.
 */
export const SCROLL_RESTORATION_OPTIONS = {
  capture: SCROLL_RESTORATION_CAPTURE_DEFAULT,
  restore: (saved: ScrollRestorationSessionEntry | null | undefined, context: ScrollRestorationContext) =>
    SCROLL_RESTORATION_RESTORE_DEFAULT(saved, { ...context, to: { ...context.to, hash: '' } })
};
