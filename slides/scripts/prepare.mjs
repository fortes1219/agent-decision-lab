import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { parse } from 'yaml'
import { script } from './talk.mjs'

const root = '../dashboard/public/data/'
const manifest = JSON.parse(readFileSync(root + 'manifest.json'))
const hashes = new Map(manifest.outputs.map((row) => [row.path, row.sha256]))
function read(path) {
  const bytes = readFileSync(root + path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), hashes.get(path), path)
  return JSON.parse(bytes)
}
const report = read('experiments.json')
const exact = 'tool_call_set_exact_match'
const pct = (value) => (value * 100).toFixed(2)
const experiment = (id) => report.experiments.find((e) => e.id === id)
const cell = (id) => experiment('e1').cells.find((c) => c.id === id)
const mean = (c) => pct(c.metrics[exact].mean)
const b = cell('B').counts[0]
const d = cell('D')
function compare(id, key = exact) {
  const pair = report.comparisons.find((c) => c.id === id)
  const side = (name) => experiment(pair.experiment).cells.find((c) => c.id === name).metrics[key].mean
  const metric = pair.metrics.find((m) => m.metric === key)
  const { observed_diff, low, high } = metric
  assert(Math.abs(observed_diff - (side(pair.candidate) - side(pair.baseline))) < 1e-10)
  return { gain: pct(observed_diff), low: pct(low), high: pct(high), draws: pair.resamples }
}
const { versions, examples } = read('guide.json')
const training = read('training-examples.json')
const config = parse(readFileSync('../configs/lora-0.5b.yaml', 'utf8'))
const tabs = read('training.json').tabs
const runs = tabs.find((t) => t.id === 'e1').runs
const retrained = tabs.find((t) => t.id === 'retrain').runs
const index = read('cases/index.json')
const items = index.items
  .filter((i) => i.split === 'test')
  .sort((a, b) => a.item_id.localeCompare(b.item_id))
const baseline = cell('B').runs[0]
assert.equal(new Set(items.map((i) => i.item_id)).size, 300)
assert.equal(items.filter((i) => i.runs[baseline].exact).length, b.exact)
const questions = items.map((i) => ({
  id: i.item_id,
  text: i.summary,
  before: i.runs[baseline].exact,
  after: versions.map((v) => i.runs[v.run].exact),
}))
const seeds = versions.map(({ seed, run, name }, k) => {
  const count = d.counts.find((c) => c.run === run)
  assert.equal(count.exact, questions.filter((q) => q.after[k]).length)
  return {
    seed,
    run,
    name,
    hits: count.exact,
    step: runs.find((r) => r.seed === seed).best_step,
    retrainedStep: retrained.find((r) => r.seed === seed).best_step,
    improved: questions.filter((q) => !q.before && q.after[k]).length,
    lost: questions.filter((q) => q.before && !q.after[k]).length,
  }
})
function example(id) {
  const row = read(items.find((i) => i.item_id === id).detail)
  const result = (key) => {
    assert(row.runs[key].schema_ok)
    return JSON.parse(row.runs[key].output).tool_calls
  }
  return {
    id,
    prompt: row.prompt,
    gold: row.gold,
    before: result(baseline),
    after: versions.map((v) => result(v.run)),
  }
}
const label = { market_data: '查行情', retrieve: '找文件', clarify: '先追問', out_of_scope: '超出範圍' }
const metrics = Object.entries({
  json_validity: '符合 Schema',
  action_accuracy: '動作正確',
  argument_exact_match: '參數完全命中',
  [exact]: '整題完全命中',
  clarify_recall: '追問召回',
  false_tool_call_rate: '誤選執行工具 ↓',
}).map(([key, title]) => {
  const before = cell('B').metrics[key],
    after = d.metrics[key]
  return {
    title,
    key,
    before: pct(before.mean),
    after: pct(after.mean),
    denominator: [before.runs[0], ...after.runs].map((m) => m.denominator),
  }
})
const subset = index.subsets.find((s) => s.id === 'still-missing')
const follow = experiment('followup')
function followCase(id) {
  const item = index.items.find((i) => i.item_id === id && i.split === 'test_followup')
  const row = read(item.detail)
  function decision(key) {
    const calls = subset.seeds.map((s) => row.runs[s[key]].normalized)
    for (const run of calls) assert.deepEqual(run, calls[0], id + ' no longer unanimous')
    assert.equal(calls[0].length, 1)
    const call = calls[0][0]
    return {
      action: call.action,
      company: call.company,
      field: call.field,
      missing: call.missing,
      correct: item.runs[subset.seeds[0][key]].exact,
    }
  }
  return {
    id,
    text: row.prompt.split('\n'),
    before: decision('baseline_run'),
    after: decision('candidate_run'),
  }
}
const oldNew = (exp, key) =>
  ['old', 'new'].map((id) => pct(exp.cells.find((c) => c.id === id).metrics[key].mean))
const risk = 'false_tool_call_rate'
const e1Risk = metrics.find((m) => m.key === risk)
const followPair = 'followup-old..followup-new'
const batchChange = report.ablations
  .find((a) => a.comparison === followPair)
  .changes.find((c) => c.field === 'config.training.batch_size')
assert(
  follow.cells.every((c) => c.metrics[risk].runs.every((r) => r.denominator === subset.items.length)),
)
const res = read('resources.json')
const speed = res.speed.models.find((m) => m.gguf === 'ft-q4_k_m.gguf')
const action = (call) =>
  [call.company, label[call.action], call.missing?.join('、')].filter(Boolean).join(' ')
function eventText({ type, data, attempt }) {
  switch (type) {
    case 'decision':
      return ['判斷', data.calls.map(action).join(' ＋ ')]
    case 'pause':
      return ['暫停', data.question.split('\n').at(-1)]
    case 'resume':
      return ['補充', data.answer]
    case 'skip':
      return ['略過', action(data.call) + ' 已完成']
    case 'tool_attempt':
      return ['執行', action(data.call) + ' · 第 ' + attempt + ' 次' + (data.ok ? ' 成功' : ' 失敗')]
    case 'node':
      return ['上限', '已追問 ' + data.rounds + ' 次']
    case 'end':
      return ['結束', data.outcome === 'gave_up' ? '資訊不足，停止追問' : '彙整工具回傳結果']
    default:
      throw Error(type)
  }
}
const traces = ['clarify-resume', 'parallel', 'retry', 'gave-up'].map((id) => {
  const { recording, events } = read('traces/' + id + '.json')
  return {
    id,
    title: recording.title.replace('反問', '追問'),
    question: events[0].data.question,
    events: events.map((evt) => {
      const [type, text] = eventText(evt)
      return { type, text, start: Math.round(evt.start_ms), end: Math.round(evt.end_ms) }
    }),
  }
})
const data = {
  version: manifest.exporter_commit.slice(0, 7),
  b,
  seeds,
  questions,
  metrics,
  traces,
  mistaken: [baseline, ...versions.map((v) => v.run)].map(
    (id) => items.filter((i) => i.runs[id].false_call === true).length,
  ),
  grid: Object.fromEntries(experiment('e1').cells.map((c) => [c.id, mean(c)])),
  main: compare('e1-B..e1-D'),
  format: compare('e1-C..e1-D'),
  schema: compare('e1-C..e1-D', 'json_validity'),
  risk: { ...e1Risk, ...compare('e1-B..e1-D', risk) },
  sd: pct(d.metrics[exact].std),
  first: example('te-0121'),
  regression: example('te-0243'),
  training: {
    count: training.count,
    multi: training.multi_action,
    actions: Object.values(training.action_counts).reduce((sum, n) => sum + n, 0),
    examples: examples.map(({ action, item_id }) => {
      const item = training.items.find((i) => i.item_id === item_id)
      assert.equal(item.gold[0].action, action)
      return { id: item_id, name: label[action], prompt: item.prompt }
    }),
    model: config.model.name.split('/').at(-1),
    revision: config.model.revision.slice(0, 7),
    lora: config.lora,
    validation: runs[0].validation_examples,
    epochs: config.training.epochs,
    rate: config.training.learning_rate,
    batch: config.training.batch_size * config.training.grad_accum,
    max: config.inference.max_new_tokens,
  },
  follow: {
    count: follow.count,
    rates: oldNew(follow, exact),
    gain: compare(followPair),
    risk: oldNew(follow, risk),
    harm: compare(followPair, risk),
    original: oldNew(experiment('followup-regression'), exact),
    retest: compare('followup-regression-old..followup-regression-new'),
    cases: [followCase('te-0302'), followCase('te-0362')],
    train: retrained[0].train_examples,
    validation: retrained[0].validation_examples,
    batch: [batchChange.baseline, batchChange.candidate],
    size: subset.items.length,
    before: subset.seeds.map((s) => s.baseline_exact),
    after: subset.seeds.map((s) => s.candidate_exact),
    wrongTool: subset.seeds.map(
      (s) =>
        subset.items.filter(
          (id) => index.items.find((i) => i.item_id === id).runs[s.candidate_run].false_call === true,
        ).length,
    ),
  },
  quantChange: compare('e6a-ft-f16..e6a-ft-q4'),
  quant: ['q-ft-f16', 'q-ft-q4'].map((run) => {
    const row = res.batch.find((item) => item.run === run)
    return {
      name: row.gguf.slice(3, -5).toUpperCase(),
      mib: Math.round(row.gguf_bytes / 2 ** 20),
      count: row.count,
      hits: row.exact,
      threads: row.threads,
    }
  }),
  speed: {
    threads: res.speed.threads,
    count: speed.requests,
    first: speed.first_latency_s,
    median: speed.median_latency_s,
    p95: speed.p95_latency_s,
    cpu: res.speed.cpu,
    mib: Math.round(speed.peak_memory_bytes / 2 ** 20),
  },
}
const pages = script(data)
const time = (secs) => Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')
let elapsed = 0
let deck = `---
theme: default
lang: zh-TW
favicon: /mark.svg
author: Fortes Huang
colorSchema: dark
canvasWidth: 1280
aspectRatio: 16/9
routerMode: hash
presenter: true
download: false
exportFilename: agent-decision-lab
fonts:
  provider: none
drawings:
  enabled: false
defaults:
  layout: none
  preload: false
`
let notes =
  '# Agent Decision Lab · Fortes Huang\n\n資料匯出 ' +
  data.version +
  '。主線 9 分 10 秒，另留 50 秒操作。\n'
for (const [i, [title, secs, takeaway, spoken, cue, source, backup]] of pages.entries()) {
  const timing = secs ? time(elapsed) + '–' + time((elapsed += secs)) : '附錄'
  const note = [
    timing + '　' + takeaway,
    spoken,
    '操作與轉場｜' + cue,
    '證據｜' + source,
    '靜態版｜' + backup,
  ].join('\n\n')
  deck +=
    (i ? '\n---\n' : '') +
    'title: ' +
    JSON.stringify(title) +
    '\n---\n\n<TalkSlide :n="' +
    (i + 1) +
    '" :active="$nav.currentSlideNo === $page && $renderContext === \'slide\'" />\n\n<!--\n' +
    note +
    '\n-->\n'
  const linked = note
    .replace(
      /(?:cases\/test(?:_followup)?\/te-\d+|cases\/index|guide|training-examples|training|traces\/[a-z-]+|experiments|resources)\.json/g,
      (file) => '[' + file + '](../dashboard/public/data/' + file + ')',
    )
    .replace(
      /(?:configs\/lora-0\.5b(?:-followup)?\.yaml|src\/(?:train|metrics|evaluate|report|infer_llama|agent\/graph)\.py|results\/[\w-]+\/(?:report|speed)\.md|datasets\/generation\/test\/REVIEW\.md)/g,
      (file) => '[' + file + '](../' + file + ')',
    )
  notes += '\n## ' + (i + 1) + '　' + title + '\n\n' + linked + '\n'
}
assert.equal(elapsed, 550)
mkdirSync('.generated', { recursive: true })
writeFileSync('.generated/data.json', JSON.stringify(data))
writeFileSync('slides.md', deck)
writeFileSync('speaker.md', notes)
console.log(pages.length, 'pages ·', elapsed, 'seconds · export', data.version)
