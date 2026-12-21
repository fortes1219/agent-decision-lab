<script setup lang="ts">
import { ref, watch } from 'vue'
import '@fontsource/archivo/latin-900.css'
import data from '../.generated/data.json'
import Machine from './Machine.vue'
import Lamps from './Lamps.vue'
import Playback from './Playback.vue'
import './deck.css'

const props = defineProps<{ n: number; active: boolean }>()
const {
  b,
  training: t,
  grid,
  first,
  regression: r,
  follow: f,
  quant,
  speed,
  seeds,
  metrics,
  format,
  main,
} = data
const finished = ref(true)
const chosen = ref(0)
watch(
  () => props.active,
  () => (chosen.value = 0),
)
const source = [
  '',
  '',
  first.id + '　/　B',
  'E1　/　B',
  'Qwen　/　LoRA',
  'TRAIN',
  first.id + '　/　D',
  'E1　/　A – D',
  'E1　/　B → D',
  r.id,
  'E6A　/　llama.cpp',
  'LANGGRAPH',
  '',
  'A　/　METRICS',
  'B　/　TRAINING',
  'C　/　BOOTSTRAP',
]
const matrix = [
  ['A', 'B'],
  ['C', 'D'],
] as const
const traceNote = [
  '補了公司，卻查了股價。原本要的是財報。',
  '兩個工具的執行時間重疊。',
  '第一次暫時失敗，第二次成功。',
  '資訊仍不足，達到追問上限就停止。',
]
</script>
<template>
  <main class="talk" :class="'p' + n" :data-page="n" lang="zh-TW">
    <Machine
      v-if="[1, 2, 4, 5, 6, 12].includes(n)"
      :n="n"
      :active="active"
      v-model:finished="finished"
    />
    <header>
      <span>{{ n > 12 ? 'APPENDIX' : 'AGENT DECISION LAB' }}</span
      ><i></i>{{ source[n] }}<strong>{{ String(n).padStart(2, '0') }}</strong>
    </header>
    <section v-if="n === 1" class="hero">
      <h1 class="logo">AGENT<br />DECISION<br /><em>LAB</em></h1>
      <div class="author">FORTES HUANG</div>
      <p>用 LoRA 教小模型判斷<br />什麼時候該先問清楚</p>
    </section>
    <section v-else-if="n === 2 || n === 6" class="hero">
      <div class="eyebrow">{{ n === 2 ? '原始模型 ＋ JSON' : 'LoRA ＋ JSON' }}</div>
      <h1 v-if="n === 2">
        {{ first.prompt.slice(0, 3) }}<br /><em>{{ first.prompt.slice(3) }}？</em>
      </h1>
      <h1 v-else>同一題，<br /><em>先追問。</em></h1>
      <div class="reveal" :class="{ waiting: !finished }">
        <template v-if="n === 2"
          ><p>「它」是哪家公司？</p>
          <code
            >company = <em>"{{ first.before[0].company }}"</em></code
          ></template
        >
        <template v-else
          ><p>三個版本都先問公司。</p>
          <code
            >{{ first.after[0][0].action }} · missing = <em>{{ first.after[0][0].missing[0] }}</em></code
          ></template
        >
      </div>
    </section>
    <section v-else-if="n === 3">
      <h2>格式正確，<em>為什麼還會錯？</em></h2>
      <div class="pair">
        <div>
          <div class="eyebrow">{{ first.id }}　原始輸出的第一個動作</div>
          <pre>{
  "action": "{{ first.before[0].action }}",
  "company": <em>"{{ first.before[0].company }}"</em>,
  "field": "{{ first.before[0].field }}"
}</pre>
        </div>
        <div class="bars">
          <div v-for="(value, k) in [b.valid, b.exact]" :key="k">
            <span>{{ k ? '整題完全命中' : '符合 Schema' }}</span><strong>{{ value }}</strong> /
            {{ b.total }}
            <div class="track"><i :style="{ width: (value / b.total) * 100 + '%' }"></i></div>
          </div>
        </div>
      </div>
      <footer>
        還有 <em>{{ b.valid_not_exact }} 題</em>通過格式檢查，動作或參數卻有錯。
      </footer>
    </section>
    <section v-else-if="n === 4" class="hero">
      <div class="eyebrow">{{ t.model }}</div>
      <h1>為什麼用<br /><em>LoRA？</em></h1>
      <p>保留原本權重，另學一組<br />小型參數來調整判斷。</p>
      <small>橘環代表可訓練的低秩增量。</small>
    </section>
    <section v-else-if="n === 5">
      <h2>
        <em>{{ t.count }} 道教材</em>教了什麼？
      </h2>
      <div class="examples">
        <div v-for="(item, i) of t.examples" :key="item.id" :class="{ accent: i === 2 }">
          <small>{{ item.id }}</small><span>{{ item.prompt }}</span
          ><b>{{ item.name }}</b>
        </div>
      </div>
      <footer>
        {{ t.multi }} 題有多個動作，共 <em>{{ t.actions }} 個標準動作</em>。
      </footer>
    </section>
    <section v-else-if="n === 7">
      <h2>固定格式，<em>看微調的效果</em></h2>
      <div class="sub">
        同一批 {{ b.total }} 題　／　零樣本提示詞　／　貪婪解碼　／　最多 {{ t.max }} tokens
      </div>
      <table class="matrix">
        <thead>
          <tr>
            <th>整題完全命中率</th>
            <th>不限格式</th>
            <th>限制 JSON</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in matrix" :key="i">
            <th>{{ i ? 'LoRA' : '原始模型' }}<small v-if="i">三次訓練平均</small></th>
            <td v-for="key of row" :key="key">
              <small>{{ key }}</small
              >{{ grid[key] }}%
            </td>
          </tr>
        </tbody>
      </table>
      <footer>動作、參數、次數都要吻合。順序可換，無效輸出算錯。</footer>
    </section>
    <Lamps v-else-if="n === 8" :active="active" />
    <section v-else-if="n === 9">
      <h2>年報找對了，<em>股價呢？</em></h2>
      <div class="quote">「{{ r.prompt }}」</div>
      <div class="controls">
        <button
          v-for="(v, i) in seeds"
          :key="v.run"
          :aria-pressed="chosen === i"
          @keydown.space.stop
          @click.stop="chosen = i"
        >
          {{ v.name }} · {{ v.seed }}
        </button>
        <span>甲追問時間，乙、丙兩步都對。</span>
      </div>
      <table class="comparison">
        <thead>
          <tr>
            <th></th>
            <th>01　中保科年報</th>
            <th>02　新保現在的股價</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(calls, i) in [r.before, r.after[chosen]]" :key="i">
            <th>{{ i ? 'LoRA ' + seeds[chosen].name : '原始模型' }}</th>
            <td>{{ calls[0].company }} · {{ calls[0].action }}</td>
            <td :class="{ accent: calls[1].action === 'clarify' }">
              {{
                'missing' in calls[1]
                  ? '追問時間 · ' + calls[1].missing?.[0]
                  : calls[1].company + ' · ' + calls[1].action
              }}
            </td>
          </tr>
        </tbody>
      </table>
      <footer>
        另測 {{ f.count }} 題補充問答，重訓後 {{ f.rates.join('% → ') }}%。<br />其中
        {{ f.size }} 題仍需追問，答對題數從每版 {{ f.before[0] }} 題降到
        <em>{{ Math.min(...f.after) }}–{{ Math.max(...f.after) }} 題</em>。
      </footer>
    </section>
    <section v-else-if="n === 10">
      <h2>換成<em>重訓模型</em>，在 CPU 上跑</h2>
      <div class="sub">
        補充問答重訓 · seed {{ seeds[0].seed }}　／　llama.cpp ·
        {{ quant[0].threads }} threads　／　單輪測試
      </div>
      <div class="quant">
        <div v-for="q in quant" :key="q.name">
          <b>{{ q.name }}</b>
          <div>
            <strong>{{ q.mib }}</strong> MiB
            <div class="track"><i :style="{ width: (q.mib / quant[0].mib) * 100 + '%' }"></i></div>
          </div>
          <div>
            答對 <b>{{ q.hits }}</b> / {{ q.count }} 題
          </div>
        </div>
      </div>
      <div class="sub">
        另測 Q4_K_M　·　{{ speed.cpu.split(' ').at(-1) }}　·　{{ speed.threads }} threads　·　循序
        {{ speed.count }} 次　·　中位 {{ speed.median }} s　·　P95 {{ speed.p95 }} s
      </div>
      <footer>Rust Gateway 管理邀請、額度與排隊。線上試玩比較兩個 Q4_K_M 版本。</footer>
    </section>
    <Playback v-else-if="n === 11" :active="active" :notes="traceNote" />
    <section v-else-if="n === 12" class="hero">
      <h1>什麼時候<br /><em>不該出手？</em></h1>
      <p>缺資訊就問，超出範圍就停。<br />高風險的決定，交給人確認。</p>
      <div class="author">FORTES HUANG</div>
    </section>
    <section v-else-if="n === 13">
      <h2>先看<em>分母</em>，再看百分比</h2>
      <table class="metrics">
        <thead>
          <tr>
            <th>E1 · 限制 JSON</th>
            <th>原始模型</th>
            <th>LoRA 平均</th>
            <th>分母 · B ／ 甲 ／ 乙 ／ 丙</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in metrics" :key="row.key">
            <th>{{ row.title }}</th>
            <td>{{ row.before }}%</td>
            <td class="accent">{{ row.after }}%</td>
            <td>{{ row.denominator.join('　/　') }}</td>
          </tr>
        </tbody>
      </table>
      <footer>
        應追問或超出範圍的 {{ metrics.at(-1)?.denominator[0] }} 題中，原始模型誤選工具
        {{ data.mistaken[0] }} 題，三版各 {{ data.mistaken.slice(1).join('、') }} 題。
      </footer>
    </section>
    <section v-else-if="n === 14">
      <h2>用<em>驗證集</em>選 checkpoint</h2>
      <div class="sub">
        {{ t.model }} · {{ t.revision }}　／　{{ t.count }} 題訓練　／　{{ t.validation }} 題驗證　／　{{
          b.total
        }}
        題測試
      </div>
      <div class="pair train">
        <div>
          <div class="eyebrow">LoRA · 注意力層與前饋網路</div>
          <p>rank {{ t.lora.r }}　α {{ t.lora.alpha }}　dropout {{ t.lora.dropout }}</p>
          <p>{{ t.epochs }} epochs　等效批次 {{ t.batch }}<br />學習率 {{ t.rate }}</p>
          <small>只有模型輸出參與 loss。</small>
        </div>
        <table>
          <thead>
            <tr>
              <th>seed</th>
              <th>驗證 loss 最低步數</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="v in seeds" :key="v.run">
              <td>{{ v.seed }}</td>
              <td class="accent">{{ v.step }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer>僅單輪測試題由作者一人在評測後逐題複核，未修改標註。</footer>
    </section>
    <section v-else-if="n === 15">
      <h2>微調後再限制 JSON，<em>有差嗎？</em></h2>
      <div class="sub">
        整題完全命中率變化 · 百分點　／　點為觀測差值，線為配對 bootstrap 95% 信賴區間
      </div>
      <div class="forest">
        <div v-for="(pair, i) in [main, format]" :key="i">
          <b>{{ i ? 'C → D' : 'B → D' }}</b>
          <div class="axis">
            <i
              :style="{
                left: (+pair.low / 75) * 100 + '%',
                width: ((+pair.high - +pair.low) / 75) * 100 + '%',
              }"
            ></i
            ><strong :style="{ left: (+pair.gain / 75) * 100 + '%' }"></strong>
          </div>
          <span>+{{ pair.gain }}　[{{ pair.low }}, {{ pair.high }}]</span>
        </div>
        <div>
          <b></b>
          <div class="ticks">
            <span v-for="v of [0, 25, 50, 75]" :key="v">{{ v }}</span>
          </div>
        </div>
      </div>
      <footer>C → D 的區間碰到零，<em>目前資料無法確認差異</em>，也無法證明等效。</footer>
    </section>
    <div class="line"></div>
  </main>
</template>
