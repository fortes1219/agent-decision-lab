import { describe, expect, it } from 'vitest';
import { DOC_TYPE_LABELS } from '@/constants';
import type { Call, PairDetail, RunDetail } from '@/service/api/data';
import { whyOf } from '@/views/cases/composables/answers';
import { WHY_TEXT } from '@/views/cases/constants';

/** A call with only the arguments given. */
const call = (fields: Partial<Call> & Pick<Call, 'action'>): Call => ({
  company: null,
  field: null,
  doc_type: null,
  missing: null,
  ...fields
});

const price = call({ action: 'market_data', company: '甲公司', field: 'price' });
const news = call({ action: 'retrieve', company: '甲公司', doc_type: 'news' });
const ask = call({ action: 'clarify', missing: ['company'] });

/** A run that passed the format, with these pairs. */
const runOf = (...pairs: PairDetail[]): RunDetail => ({
  output: '',
  json_syntax_ok: true,
  schema_ok: true,
  normalized: pairs.flatMap(pair => (pair.prediction ? [pair.prediction] : [])),
  pairs
});

const pair = (
  rule: PairDetail['rule'],
  gold: Call | null,
  prediction: Call | null,
  different_fields: string[] = []
) => ({
  rule,
  gold,
  prediction,
  different_fields
});

describe('why a run scored what it did', () => {
  it('says everything matched when every pair matched', () => {
    expect(whyOf(runOf(pair('action_and_company', price, price)))).toBe(WHY_TEXT.match);
  });

  it('says a step was missed, naming the gold step', () => {
    const why = whyOf(runOf(pair('action_and_company', price, price), pair('missed', news, null)));
    expect(why).toContain('少做一步');
    expect(why).toContain(DOC_TYPE_LABELS.news);
  });

  it('says a step was extra, naming the predicted step', () => {
    const why = whyOf(runOf(pair('action_and_company', price, price), pair('extra', null, ask)));
    expect(why).toContain('多做一步');
    expect(why).not.toContain(WHY_TEXT.match);
  });

  it('says the action was wrong before naming any argument', () => {
    const why = whyOf(runOf(pair('position', price, ask, ['action', 'company', 'field', 'missing'])));
    expect(why).toContain('動作不對');
    expect(why).not.toContain('參數不對');
  });

  it('names each wrong argument with the gold value and the model value, an empty one named', () => {
    const wrong = call({ action: 'retrieve', company: '乙公司', doc_type: null });
    const why = whyOf(runOf(pair('action', news, wrong, ['company', 'doc_type'])));
    expect(why).toBe(
      `參數不對：${WHY_TEXT.field('公司', '甲公司', '乙公司')}；${WHY_TEXT.field('文件類型', DOC_TYPE_LABELS.news, WHY_TEXT.empty)}`
    );
  });

  it('says a pair failed the format', () => {
    expect(whyOf(runOf(pair('format_error', price, null)))).toBe(WHY_TEXT.format);
  });

  it.each([
    ['a syntax failure', { json_syntax_ok: false, schema_ok: false }],
    ['an output that fails the schema', { json_syntax_ok: true, schema_ok: false }]
  ])('counts %s as no calls, whatever the pairs say', (_, flags) => {
    const why = whyOf({ ...runOf(pair('missed', price, null)), ...flags, normalized: [] });
    expect(why).toContain('輸出不合格式');
    expect(why).not.toContain('少做一步');
  });
});
