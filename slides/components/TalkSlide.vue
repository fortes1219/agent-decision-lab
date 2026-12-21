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
const caseView = ref(false)
const methodView = ref(false)
const route = ref<'hold' | 'quote' | 'ask'>('hold')
const closing = f.cases[1]
const checks = [
  { label: f.count + ' 題補充問答命中率', rates: f.rates, diff: f.gain },
  { label: f.size + ' 題仍缺資訊的誤查率', rates: f.risk, diff: f.harm },
  { label: '回測 ' + b.total + ' 題單輪命中率', rates: f.original, diff: f.retest },
]
const effects = [
  { name: '加 LoRA', fixed: '固定 JSON 限制', metric: '整題命中', pair: main },
  { name: '加 JSON 限制', fixed: '固定 LoRA', metric: '格式合規', pair: data.schema },
  { name: '加 JSON 限制', fixed: '固定 LoRA', metric: '整題命中', pair: format },
]
watch(
  () => props.active,
  () => {
    chosen.value = 0
    caseView.value = methodView.value = false
    route.value = 'hold'
  },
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
  'FOLLOW-UP',
  'E6A　/　llama.cpp',
  'LANGGRAPH',
  '主講結束　/　Q&A',
  'A　/　METRICS',
  'B　/　NEXT EXPERIMENT',
  'C　/　結論',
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
      v-model:route="route"
    />
    <header>
      <span>{{ n > 12 ? '技術問答　/　' + (n - 12) + ' OF 3' : 'AGENT DECISION LAB' }}</span><i></i
      >{{ source[n] }}<strong>{{ String(n).padStart(2, '0') }}</strong>
    </header>
    <section v-if="n === 1" class="hero">
      <h1 class="logo">AGENT<br />DECISION<br /><em>LAB</em></h1>
      <div class="author">FORTES HUANG</div>
      <p>LoRA 微調後，小模型更知道<br />什麼時候該先問清楚嗎？</p>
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
      <div v-if="n === 6" class="risk-result">
        <small>只看該追問或拒絕的 {{ data.risk.denominator[0] }} 題</small>
        <b
          >誤選工具　{{ data.risk.before }}% <em>→ {{ data.risk.after }}%</em></b
        >
        <small
          >原始 {{ data.mistaken[0] }} 題，微調三版各 {{ data.mistaken.slice(1).join('、') }} 題</small
        >
      </div>
    </section>
    <section v-else-if="n === 3">
      <h2>同一份輸出，<em>兩道檢查</em></h2>
      <div class="sub">依題號對齊原始預測與標準答案。每題一份輸出，缺漏或重複就停止評測。</div>
      <div class="pair">
        <div class="score-example">
          <small>{{ first.id }}　模型輸出</small>
          <code
            >{{ first.before[0].action }}<br />company = <em>"{{ first.before[0].company }}"</em> · field
            = "{{ first.before[0].field }}"</code
          >
          <small>標準答案</small>
          <code>{{ first.gold[0].action }} · missing = ["{{ first.gold[0].missing[0] }}"]</code>
        </div>
        <div class="bars">
          <div v-for="(value, k) in [b.valid, b.exact]" :key="k">
            <span>{{ k ? '② 整題完全命中' : '① 通過 Schema' }}</span><strong>{{ value }}</strong> /
            {{ b.total }}
            <div class="track"><i :style="{ width: (value / b.total) * 100 + '%' }"></i></div>
          </div>
        </div>
      </div>
      <footer>
        動作、參數、次數全對才得一分。<em>{{ b.valid_not_exact }} 題</em>通過格式檢查仍答錯。<br />
        <small>呼叫順序可交換。無效輸出算零分，分母仍是 {{ b.total }} 題。</small>
      </footer>
    </section>
    <section v-else-if="n === 4" class="hero">
      <div class="eyebrow">{{ t.model }}</div>
      <h1>為什麼用<br /><em>LoRA？</em></h1>
      <p>保留原本權重，另學一組<br />小型參數來調整判斷。</p>
      <small>橘環代表低秩增量 · rank {{ t.lora.r }}<br />只用模型應輸出的部分計算 loss。</small>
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
        {{ t.multi }} 題有多個動作，共 <em>{{ t.actions }} 個標準動作</em>。<br />
        <small>另用 {{ t.validation }} 題選驗證 loss 最低的模型，再用 {{ b.total }} 題評分。</small>
      </footer>
    </section>
    <section v-else-if="n === 7">
      <h2>怎麼分開<em>格式與微調的效果？</em></h2>
      <div class="sub">
        同一批 {{ b.total }} 題合成測試題　／　同一份零樣本提示詞　／　貪婪解碼　／　最多
        {{ t.max }} tokens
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
              <small>{{ key }}</small>{{ grid[key] }}%
            </td>
          </tr>
        </tbody>
      </table>
      <footer><em>B → D</em> 固定 JSON，看微調。　<em>C → D</em> 固定微調模型，看格式限制。</footer>
    </section>
    <Lamps v-else-if="n === 8" :active="active" />
    <section v-else-if="n === 9">
      <button class="swap" @click.stop="caseView = !caseView" @keydown.stop>
        {{ caseView ? '回到重訓結果' : '看單輪退化 · ' + r.id + ' →' }}
      </button>
      <template v-if="!caseView">
        <h2>補充後能接著做，<em>卻更常搶答</em></h2>
        <div class="sub">
          加入 {{ f.train - t.count }} 題補充問答重訓。驗證集從 {{ t.validation }} 題增至
          {{ f.validation }} 題，單批訓練量也從 {{ f.batch[0] }} 改為 {{ f.batch[1] }}。
        </div>
        <div class="trade">
          <div v-for="(row, i) of f.cases" :key="row.id">
            <b>{{
              i ? '資訊仍不足的 ' + f.size + ' 題 · 誤選工具率' : '全部 ' + f.count + ' 題 · 整題命中率'
            }}</b>
            <strong
              >{{ (i ? f.risk : f.rates)[0] }}% <em>→ {{ (i ? f.risk : f.rates)[1] }}%</em></strong
            >
            <div>
              {{ row.text[0] }}？　<em>{{ row.text[1] }}</em>
            </div>
            <small>{{ row.id }}　重訓前都追問公司，重訓後都查「{{ row.after.company }}」。</small>
          </div>
        </div>
        <footer>
          重訓後三版各誤選工具 {{ f.wrongTool.join('、') }} 題。下一輪要測<em>增加反例能否減少誤查</em>。<br /><small
            >兩項比率均為三版平均。這次改了多個條件，無法單獨估計新增教材的效果。</small
          >
        </footer>
      </template>
      <template v-else>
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
          兩個動作只對一個，整題得零分。<em>多問時間的原因仍待驗證。</em><br />
          <small>下一輪可固定公司和查詢項目，只替換有無明確時間的說法，分開看漏問和多問。</small>
        </footer>
      </template>
    </section>
    <section v-else-if="n === 10">
      <h2>模型縮小後，<em>答對幾題？</em></h2>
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
        檔案縮小 {{ (100 * (1 - quant[1].mib / quant[0].mib)).toFixed(1) }}%。命中率差
        {{ data.quantChange.gain }} 個百分點，配對 95% 區間 [{{ data.quantChange.low }}, +{{
          data.quantChange.high
        }}]，無法證明等效。
      </div>
      <footer>
        另測 Q4_K_M · {{ speed.cpu.split(' ').at(-1) }} · {{ speed.threads }} threads ·
        {{ speed.count }} 題驗證集逐題計時，首題後重用提示詞快取。<br />
        <small
          >首題 {{ speed.first }} 秒　／　中位 {{ speed.median }} 秒　／　P95
          {{ speed.p95 }} 秒　／　峰值記憶體 {{ speed.mib }} MiB　／　未測多人併發</small
        >
      </footer>
    </section>
    <Playback v-else-if="n === 11" :active="active" :notes="traceNote" />
    <section v-else-if="n === 12" class="hero">
      <h1>什麼時候<br /><em>不該出手？</em></h1>
      <p>
        「{{ closing.text[0] }}？」<br /><span>「{{ closing.text[1].split('：')[1] }}。」</span>
      </p>
      <div class="controls" @keydown.space.stop @keydown.enter.stop>
        <button :aria-pressed="route === 'quote'" @click.stop="route = 'quote'">直接查行情</button>
        <button :aria-pressed="route === 'ask'" @click.stop="route = 'ask'">先追問公司</button>
        <button v-if="route !== 'hold'" @click.stop="route = 'hold'">↺ 再選一次</button>
      </div>
      <div class="verdict" aria-live="polite">
        <template v-if="route === 'quote'"
          ><em>查錯了。</em>「{{
            closing.after.company
          }}」還是沒有指明公司。<br />三個重訓版本都犯了這個錯。</template
        >
        <template v-else-if="route === 'ask'"
          ><em>答對了。</em>「你指的是哪家公司？」<br />重訓前的三版都做到了，重訓後卻沒做到。</template
        >
        <template v-else
          >使用者回了話，資訊就夠了嗎？<br /><em>缺公司就先問，高風險交給人確認。</em></template
        >
      </div>
      <div class="endnote">FORTES HUANG　·　謝謝聆聽　<a href="#/13" @click.stop>技術問答 →</a></div>
    </section>
    <section v-else-if="n === 13">
      <h2>一題兩個動作，<em>怎麼給分？</em></h2>
      <div class="sub">整題比對動作、參數與次數，順序可換。格式錯誤視為沒有呼叫，該題仍計入分母。</div>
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
        動作分母取每題預測與標準動作數的較大值再加總。參數只算動作配對正確的項目。<br />
        <small>無效輸出不算誤選工具，必須同時看格式合規率。追問召回按動作計，誤選工具按題計。</small>
      </footer>
    </section>
    <section v-else-if="n === 14">
      <button class="swap" @click.stop="methodView = !methodView" @keydown.stop>
        {{ methodView ? '回到實驗設計' : '看訓練設定 →' }}
      </button>
      <template v-if="!methodView">
        <h2>重訓後，<em>哪裡還要改？</em></h2>
        <div class="sub">原版與重訓版各跑三個 seed。同一輪重抽相同題號，再比較兩邊的平均。</div>
        <table class="retest">
          <thead>
            <tr>
              <th>檢查項目</th>
              <th>重訓前 → 重訓後</th>
              <th>差值與 95% 區間（百分點）</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in checks" :key="i" :class="{ accent: i === 1 }">
              <th>{{ row.label }}</th>
              <td>{{ row.rates.join('% → ') }}%</td>
              <td>
                {{ i === 2 ? '' : '+' }}{{ row.diff.gain }}　[{{ row.diff.low }}, {{ row.diff.high }}]
              </td>
            </tr>
          </tbody>
        </table>
        <footer>
          <em>下一輪實驗</em>　固定教材總量、驗證集、批次與種子，只替換部分教材。<br />
          <small
            >擴充獨立測試題，分開量「補齊後能接續」與「仍缺資料卻誤查」，並回測單輪題，檢查代價。</small
          >
        </footer>
      </template>
      <template v-else>
        <h2>用<em>驗證集</em>選 checkpoint</h2>
        <div class="sub">
          {{ t.model }} · {{ t.revision }}　／　{{ t.count }} 題訓練　／　{{
            t.validation
          }}
          題驗證　／　{{ b.total }}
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
                <th>E1 步數</th>
                <th>重訓步數</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="v in seeds" :key="v.run">
                <td>{{ v.seed }}</td>
                <td>{{ v.step }}</td>
                <td class="accent">{{ v.retrainedStep }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer>每次選驗證 loss 最低的步數。僅單輪測試題由作者一人在評測後複核，未改標註。</footer>
      </template>
    </section>
    <section v-else-if="n === 15">
      <h2>用 LoRA 改善判斷，<em>用 JSON 管格式</em></h2>
      <div class="sub">
        E1　·　{{ b.total }} 道單輪合成題　·　配對重抽
        {{ main.draws.toLocaleString('en-US') }} 次　·　差值與 95% 信賴區間以百分點表示
      </div>
      <div class="effect-list">
        <div v-for="(row, i) of effects" :key="row.metric + i">
          <span
            >{{ row.name }}<small>{{ row.fixed }} · {{ i ? 'C → D' : 'B → D' }}</small></span
          >
          <span>{{ row.metric }}</span>
          <strong>+{{ row.pair.gain }}</strong>
          <span>[{{ row.pair.low }}, {{ row.pair.high }}]</span>
          <b>{{ i === 2 ? '區間碰零，無法確認改善' : '區間高於零，支持改善' }}</b>
        </div>
      </div>
      <footer>
        我的選擇是保留格式限制，再用退化題檢查<em>該停時有沒有停</em>。<br />
        <small>整題差異尚未確認，也不能宣稱等效。下一輪優先驗證缺資訊時的誤查風險。</small>
        <a href="#/12" @click.stop>結束問答　↩ 回到結語</a>
      </footer>
    </section>
    <div class="line"></div>
  </main>
</template>
