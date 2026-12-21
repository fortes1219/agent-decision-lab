import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { script } from '../scripts/talk.mjs'

const read = (path) => JSON.parse(readFileSync(path))
const data = read('.generated/data.json')
const { b, grid, main, seeds, questions, first, regression, follow, quant, traces } = data
test('Verify every public export and the referenced config and result files', () => {
  const root = '../dashboard/public/data/'
  const manifest = read(root + 'manifest.json')
  function verify(dir, { path, sha256 }) {
    assert.equal(
      createHash('sha256')
        .update(readFileSync(dir + path))
        .digest('hex'),
      sha256,
      path,
    )
  }
  for (const file of manifest.outputs) verify(root, file)
  for (const file of manifest.sources) if (/^(configs|results)\//.test(file.path)) verify('../', file)
})
test('The rehearsed story fits 550 seconds before technical questions', () => {
  const story = script(data)
  assert.equal(story.length, 15)
  assert.equal(story.filter((p) => p[1] > 0).length, 12)
  assert.equal(
    story.reduce((secs, p) => secs + p[1], 0),
    550,
  )
  for (const page of story) assert(page.length === 7 && page.every((v) => v === 0 || v))
})
test('E1 headline uses observed, paired differences and unrounded run means', () => {
  assert.deepEqual(grid, { A: '0.67', B: '18.33', C: '81.56', D: '81.89' })
  assert.deepEqual(main, { gain: '63.56', low: '59.00', high: '68.78', draws: 1000 })
  assert.equal(data.format.low, '0.00')
  assert.equal(data.sd, '2.12')
  assert.deepEqual([b.valid, b.exact, b.valid_not_exact], [287, 55, 232])
  assert.deepEqual(
    seeds.map((v) => v.hits),
    [242, 253, 242],
  )
  assert.deepEqual(data.metrics.at(-1).denominator, [102, 102, 102, 102])
  assert.deepEqual(data.mistaken, [99, 12, 7, 7])
})
test('All 300 lamps match the case index in a single stable order', () => {
  const rows = read('../dashboard/public/data/cases/index.json').items.filter((q) => q.split === 'test')
  assert.equal(questions.length, 300)
  for (const [i, q] of questions.entries()) {
    assert.equal(q.id, 'te-' + String(i + 1).padStart(4, '0'))
    const ref = rows.find((row) => row.item_id === q.id)
    assert.equal(q.before, ref.runs['e1-b'].exact)
    assert.deepEqual(
      q.after,
      seeds.map((s) => ref.runs[s.run].exact),
    )
  }
  assert.deepEqual([seeds[0].improved, seeds[0].lost], [189, 2])
})
test('The decision and regression examples are still valid', () => {
  assert.equal(first.before[0].company, '它')
  assert(first.after.every((v) => v[0].action === 'clarify' && v[0].missing[0] === 'company'))
  assert.equal(regression.after[0][1].missing[0], 'time_range')
  assert.deepEqual(regression.after.slice(1), [regression.before, regression.before])
  assert.deepEqual([data.training.count, data.training.actions, data.training.multi], [500, 595, 90])
})
test('Separate follow-up, quantized model and recorded agent evidence', () => {
  assert.deepEqual(follow.rates, ['16.67', '83.33'])
  assert.deepEqual(follow.after, [4, 4, 5])
  assert.deepEqual(
    quant.map((v) => [v.mib, v.hits]),
    [
      [948, 236],
      [379, 235],
    ],
  )
  assert.equal(traces.length, 4)
  assert(traces[0].question.includes('財報'))
  assert.match(traces[0].events.at(-2).text, /聯發科 查行情/)
  assert.equal(traces[0].events.at(-3).type, '略過')
  assert(traces[1].events[2].start < traces[1].events[1].end)
  assert.match(traces[2].events[1].text, /失敗/)
  assert.equal(traces[3].events.at(-2).type, '上限')
})
test('The follow-up improvement and the cost of acting too soon use different denominators', () => {
  assert.deepEqual(
    follow.cases.map((c) => [c.id, c.before.correct, c.after.correct, c.after.company]),
    [
      ['te-0302', false, true, '健鼎'],
      ['te-0362', true, false, '它'],
    ],
  )
  assert.equal(follow.cases[1].text[1], '補充：我也忘了')
  assert.deepEqual(follow.wrongTool, [4, 4, 3])
  assert.deepEqual(follow.risk, ['0.00', '40.74'])
  assert.deepEqual(follow.original, ['81.89', '81.56'])
  assert.deepEqual([follow.train, follow.validation, ...follow.batch], [620, 124, 4, 2])
  assert.deepEqual([follow.gain.gain, follow.harm.gain, follow.retest.gain], ['66.67', '40.74', '-0.33'])
  assert.deepEqual([data.schema.gain, data.schema.low, data.schema.high], ['1.00', '0.33', '1.78'])
  assert.deepEqual([data.quantChange.low, data.quantChange.high], ['-2.33', '1.67'])
})
