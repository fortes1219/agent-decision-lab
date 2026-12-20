import type { MissingReason } from '@/service/schema/common';

/** The page's locale for numbers. */
export const LOCALE = 'zh-TW';

/** Digits after the point for a rate and for a difference in percentage points. */
export const PERCENT_DIGITS = 2;
export const PP_DIGITS = 2;

/**
 * Digits tried, in order, when a difference that is not zero rounds to zero: the interval's ends are
 * read at full precision, so one that only looks like zero gets more digits (spec section 2).
 */
export const PP_EXTRA_DIGITS = [2, 3, 4, 5, 6];

/** Digits after the point for a duration in seconds. */
export const SECONDS_DIGITS = 2;

/** A rate of 1 is 100 percentage points. */
export const PERCENT_POINTS = 100;

/** Bytes in one MiB. */
export const BYTES_PER_MIB = 1024 * 1024;

/** Why a value is missing, in the words the page uses; never zero in its place (spec section 2). */
export const MISSING_LABELS: Record<MissingReason, string> = {
  not_measured: '未量測',
  not_recorded: '未記錄',
  not_applicable: '不適用'
};
