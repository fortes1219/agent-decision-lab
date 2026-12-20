import { useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import type { ScoreTarget } from './guide';

/**
 * The scoring entry (spec 4.1, item 3): the item's comparison, seed and status go into the address,
 * the scoring opens, and the button is kept for the way back.
 */
export function useScoreEntry() {
  const { show } = useSelection();
  const { leave } = useReturnPoint();
  return (target: ScoreTarget, button: HTMLElement) => {
    leave(button);
    return show('cases', {
      cmp: target.comparison,
      split: target.split,
      seed: target.seed ?? undefined,
      status: target.status,
      item: target.itemId
    });
  };
}
