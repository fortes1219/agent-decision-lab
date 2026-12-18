import type { RefSegment } from '@/service/api/data';
import type { Num } from '@/service/schema/common';
import type { Format } from '@/service/schema/findings';
import {
  BYTES_PER_MIB,
  LOCALE,
  MISSING_LABELS,
  PERCENT_DIGITS,
  PERCENT_POINTS,
  PP_DIGITS,
  PP_EXTRA_DIGITS,
  SECONDS_DIGITS
} from './constants';

const numberFormat = (digits: number, options: Intl.NumberFormatOptions = {}) =>
  new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits, ...options });

export const formatPercent = (rate: number) => numberFormat(PERCENT_DIGITS, { style: 'percent' }).format(rate);

/** A difference of two rates, signed, in percentage points; more digits when it would round to zero. */
export function formatPp(diff: number): string {
  const points = diff * PERCENT_POINTS;
  const digits = PP_EXTRA_DIGITS.find(count => Number(points.toFixed(count)) !== 0) ?? PP_DIGITS;
  return `${numberFormat(digits, { signDisplay: 'exceptZero' }).format(points)} pp`;
}

/** The spread of a rate over training seeds, in percentage points. */
export const formatSpread = (std: number) => `± ${numberFormat(PP_DIGITS).format(std * PERCENT_POINTS)} pp`;

export const formatCount = (count: number) => numberFormat(0).format(count);

export const formatMib = (bytes: number) => `${numberFormat(0).format(bytes / BYTES_PER_MIB)} MiB`;

export const formatSeconds = (seconds: number) => `${numberFormat(SECONDS_DIGITS).format(seconds)} 秒`;

/** The smallest and largest of several counts, or the one count when they agree. */
export const formatRange = ([low, high]: readonly [number, number]) =>
  low === high ? formatCount(low) : `${formatCount(low)} 至 ${formatCount(high)}`;

/** How each kind of number is written. */
export const NUMBER_FORMATTERS = {
  percent: formatPercent,
  pp: formatPp,
  spread: formatSpread,
  count: formatCount,
  mib: formatMib,
  seconds: formatSeconds
};
export type NumberStyle = keyof typeof NUMBER_FORMATTERS;

/** A measured number in its style, or the words for why it is missing. */
export const formatNum = (value: Num, style: NumberStyle) =>
  typeof value === 'number' ? NUMBER_FORMATTERS[style](value) : MISSING_LABELS[value.missing];

/** Each format's value, as the findings file gives it. */
type RefValues = { [S in RefSegment as S['format']]: S['value'] };

/** A reference of one format; a reference of any format is one of these. */
type RefOf<F extends Format> = { [P in F]: { ref: string; format: P; value: RefValues[P] } }[F];

const REF_FORMATTERS: { [F in Format]: (value: RefValues[F]) => string } = {
  percent: formatPercent,
  pp: formatPp,
  count: formatCount,
  mib: formatMib,
  seconds: formatSeconds,
  text: text => text,
  range: formatRange
};

/** A finding's referenced value as the page writes it. */
export const formatRef = <F extends Format>(segment: RefOf<F>) => REF_FORMATTERS[segment.format](segment.value);
