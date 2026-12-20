import { z } from 'zod';
import { formatCount, formatNum, formatRange, NUMBER_FORMATTERS } from '@/format';
import { MISSING_LABELS } from '@/format/constants';
import { NumSchema } from '@/service/schema/common';

/**
 * Reads a `data-ref` back from the exported files, the way the exporter resolves the summary's
 * references (src/dashboard/findings.py): `file:path`, `/` between steps, `name[key=value]` picks
 * the one matching item, `name[*]` maps the rest of the path over a list.
 */
const STEP = /^([^[\]]+)(?:\[(\*|[^=\]]+=[^\]]+)\])?$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fieldOf = (value: unknown, name: string) => (isRecord(value) ? value[name] : undefined);

function matching(list: unknown, selector: string): unknown {
  const [key = '', wanted] = selector.split('=');
  const found = Array.isArray(list) ? list.filter(item => String(fieldOf(item, key)) === wanted) : [];
  return found.length === 1 ? found[0] : undefined;
}

/** A selector of `*` or none keeps the field; `key=value` picks one item. */
const step = (value: unknown, token: string) => {
  const [, name = '', selector = '*'] = STEP.exec(token) ?? [];
  const field = fieldOf(value, name);
  return selector === '*' ? field : matching(field, selector);
};

function walk(value: unknown, tokens: string[]): unknown {
  const [token, ...rest] = tokens;
  if (token === undefined) {
    return value;
  }
  const picked = step(value, token);
  return token.endsWith('[*]') && Array.isArray(picked) ? picked.map(item => walk(item, rest)) : walk(picked, rest);
}

export function resolveRef(documents: Record<string, unknown>, ref: string): unknown {
  const [file = '', path = ''] = ref.split(/:(.*)/s);
  return walk(documents[file], path.split('/'));
}

const numbers = z.number().array();

/** The text a value of each format must show; a list counted as a count is its length. */
const EXPECTED: Record<string, (raw: unknown) => string> = {
  ...Object.fromEntries(
    Object.entries(NUMBER_FORMATTERS).map(([style, formatter]) => [
      style,
      (raw: unknown) => {
        const value = NumSchema.parse(raw);
        return typeof value === 'number' ? formatter(value) : MISSING_LABELS[value.missing];
      }
    ])
  ),
  count: raw => (Array.isArray(raw) ? formatCount(raw.length) : formatNum(NumSchema.parse(raw), 'count')),
  range: raw => formatRange([Math.min(...numbers.parse(raw)), Math.max(...numbers.parse(raw))]),
  /** A record of counts shown as their total, such as every action's calls added up. */
  sum: raw =>
    formatNum(
      Object.values(z.record(z.string(), z.number()).parse(raw)).reduce((total, value) => total + value, 0),
      'count'
    ),
  text: raw => String(raw),
  scalar: raw => (raw === undefined ? MISSING_LABELS.not_recorded : String(raw))
};

/**
 * Every `data-ref` under the root, with what it shows and what its file holds; returns the ones that
 * disagree as `ref: shown ≠ expected`, so a passing check is an empty list.
 */
export function wrongRefs(root: ParentNode, documents: Record<string, unknown>): string[] {
  const expectedOf = (ref: string, format: string) => EXPECTED[format]?.(resolveRef(documents, ref));
  return [...root.querySelectorAll<HTMLElement>('[data-ref]')]
    .map(element => ({
      ref: String(element.getAttribute('data-ref')),
      format: String(element.getAttribute('data-format')),
      shown: String(element.textContent).trim()
    }))
    .map(({ ref, format, shown }) => {
      const expected = expectedOf(ref, format);
      return shown === expected ? '' : `${ref}: ${shown} ≠ ${expected}`;
    })
    .filter(Boolean);
}

/** How many values carry a `data-ref` under the root. */
export const refCount = (root: ParentNode) => root.querySelectorAll('[data-ref]').length;
