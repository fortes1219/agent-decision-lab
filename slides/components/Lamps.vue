<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import data from '../.generated/data.json'
const { questions, seeds, b, grid, main, sd } = data
const props = defineProps<{ active: boolean }>()
const board = ref<HTMLCanvasElement>()
const seed = ref(0),
  index = ref(questions.findIndex((q) => q.id === data.first.id))
const item = computed(() => questions[index.value])
const labels = ['改善', '退化', '維持正確', '維持錯誤']
const colors = ['#ff951e', '#ff637c', '#91dcff', '#62758c']
const kinds = computed(() =>
  questions.map((q) => (q.before ? (q.after[seed.value] ? 2 : 1) : q.after[seed.value] ? 0 : 3)),
)
const totals = computed(() => labels.map((_, k) => kinds.value.filter((v) => v === k).length))
function pick(e: PointerEvent) {
  const { left, top, width, height } = board.value!.getBoundingClientRect()
  index.value = Math.min(
    299,
    Math.floor(((e.clientY - top) / height) * 15) * 20 + Math.floor(((e.clientX - left) / width) * 20),
  )
  board.value?.focus()
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    board.value?.blur()
    return
  }
  const shift: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowUp: -20,
    ArrowDown: 20,
    Home: -299,
    End: 299,
  }
  if (e.key in shift) {
    e.preventDefault()
    e.stopPropagation()
    index.value = Math.min(299, Math.max(0, index.value + shift[e.key]))
  }
}
watch(
  () => props.active,
  () => {
    seed.value = 0
    index.value = questions.findIndex((q) => q.id === data.first.id)
  },
)
watch(
  [board, kinds, index],
  () => {
    const ctx = board.value?.getContext('2d')
    if (!ctx) return
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    ctx.clearRect(0, 0, 540, 405)
    kinds.value.forEach((kind, i) => {
      ctx.save()
      ctx.translate((i % 20) * 27 + 13.5, Math.floor(i / 20) * 27 + 13.5)
      ctx.strokeStyle = '#fff'
      if (index.value === i) {
        ctx.lineWidth = 2
        ctx.strokeRect(-12, -12, 24, 24)
      }
      ctx.beginPath()
      ctx.arc(0, 0, 10, 0, Math.PI * 2)
      ctx.fillStyle = '#03060b'
      ctx.fill()
      ctx.beginPath()
      ctx.lineWidth = 3
      ctx.fillStyle = ctx.strokeStyle = ctx.shadowColor = colors[kind]
      if (kind === 0 || kind === 1) ctx.shadowBlur = 14
      if (kind === 1) {
        ctx.moveTo(-6, -6)
        ctx.lineTo(6, 6)
        ctx.moveTo(-6, 6)
        ctx.lineTo(6, -6)
        ctx.stroke()
      } else if (kind === 2) ctx.fillRect(-5, -5, 10, 10)
      else {
        ctx.arc(0, 0, kind === 0 ? 6.6 : 5, 0, Math.PI * 2)
        if (kind === 0) {
          ctx.fill()
          ctx.shadowBlur = 0
          ctx.fillStyle = '#ffdf8c'
          ctx.beginPath()
          ctx.arc(-1, -1, 3.5, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.lineWidth = 1.6
          ctx.stroke()
        }
      }
      ctx.restore()
    })
  },
  { flush: 'post' },
)
</script>
<template>
  <section class="lamps">
    <div>
      <div class="eyebrow">整題完全命中率</div>
      <h1>
        {{ grid.B }}%<br /><em>→ {{ grid.D }}%</em>
      </h1>
      <p>
        原始 {{ b.exact }} / {{ b.total }} → 三版命中率平均<br /><small
          >甲、乙、丙各答對 {{ seeds.map((s) => s.hits).join('、') }} 題</small
        >
      </p>
      <div class="interval">
        <b>+{{ main.gain }} 個百分點</b><br />
        所有版本共用抽出的題號，重抽 {{ main.draws }} 次<br />
        配對 95% 信賴區間　+{{ main.low }} 至 +{{ main.high }}<br />
        跨版本標準差　{{ sd }} 個百分點
      </div>
    </div>
    <div class="board">
      <div class="controls">
        <button
          v-for="(v, i) of seeds"
          :key="v.run"
          :aria-pressed="seed === i"
          @click.stop="seed = i"
          @keydown.space.stop
        >
          {{ v.name }} · {{ v.seed }}
        </button>
        <b>{{ seeds[seed].hits }} / {{ b.total }}</b>
      </div>
      <canvas
        ref="board"
        tabindex="0"
        width="1080"
        height="810"
        role="application"
        aria-label="逐題比較，方向鍵選題，Esc 離開"
        aria-describedby="case-detail"
        @keydown="key"
        @pointerdown.stop="pick"
        @click.stop
      />
      <div class="legend">
        <span v-for="(label, i) of labels" :key="label"
          ><b :style="{ color: colors[i] }">{{ ['●', '×', '■', '○'][i] }}</b> {{ label }}
          {{ totals[i] }}</span
        >
      </div>
    </div>
    <div class="detail" id="case-detail" aria-live="polite">
      <em>{{ item.id }}　{{ labels[kinds[index]] }}</em>
      <span>{{ item.text }}</span>
      <small>方向鍵選題　Esc 離開</small>
    </div>
  </section>
</template>
