import { describe, expect, it } from 'vitest';
import {
  formatCount,
  formatMib,
  formatNum,
  formatPercent,
  formatPp,
  formatRange,
  formatRef,
  formatSpread
} from '@/format';

describe('writing numbers', () => {
  it('writes rates as percentages and differences as signed percentage points', () => {
    expect(formatPercent(0.18333)).toBe('18.33%');
    expect(formatPp(0.6356)).toBe('+63.56 pp');
    expect(formatPp(-0.5)).toBe('-50.00 pp');
    expect(formatPp(0)).toBe('0.00 pp');
    expect(formatSpread(0.0212)).toBe('± 2.12 pp');
  });

  it('adds digits when a difference that is not zero would round to zero', () => {
    expect(formatPp(0.00004)).toBe('+0.004 pp');
    expect(formatPp(-0.0000012)).toBe('-0.0001 pp');
  });

  it('writes counts, sizes and ranges over seeds', () => {
    expect(formatCount(1234)).toBe('1,234');
    expect(formatMib(948 * 1024 * 1024)).toBe('948 MiB');
    expect(formatRange([5, 6])).toBe('5 至 6');
    expect(formatRange([9, 9])).toBe('9');
  });

  it('writes why a value is missing instead of a number', () => {
    expect(formatNum({ missing: 'not_measured' }, 'percent')).toBe('未量測');
    expect(formatNum({ missing: 'not_recorded' }, 'pp')).toBe('未記錄');
    expect(formatNum({ missing: 'not_applicable' }, 'count')).toBe('不適用');
  });

  it('writes a finding reference by its format', () => {
    expect(formatRef({ ref: 'x.json:a', format: 'percent', value: 0.8189 })).toBe('81.89%');
    expect(formatRef({ ref: 'x.json:a', format: 'text', value: 'Qwen' })).toBe('Qwen');
    expect(formatRef({ ref: 'x.json:a', format: 'range', value: [4, 5] })).toBe('4 至 5');
  });
});
