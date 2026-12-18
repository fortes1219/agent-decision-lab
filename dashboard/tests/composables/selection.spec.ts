import { describe, expect, it } from 'vitest';
import { selectionOf } from '@/composables/useSelection';

const evidence = {
  section: 'cases',
  comparison: 'followup-regression-old..followup-regression-new',
  metric: null,
  split: 'test',
  status: 'regressed',
  subset: null,
  all_seeds_regressed: true
} as const;

describe("a finding's evidence as a selection", () => {
  it('keeps the fields it names and leaves the empty ones out', () => {
    expect(selectionOf({ ...evidence, all_seeds_regressed: false })).toEqual({
      cmp: evidence.comparison,
      split: 'test',
      status: 'regressed'
    });
  });

  it('asks for the items every seed regressed on with seed=all', () => {
    expect(selectionOf(evidence)).toEqual({
      cmp: evidence.comparison,
      split: 'test',
      status: 'regressed',
      seed: 'all'
    });
  });
});
