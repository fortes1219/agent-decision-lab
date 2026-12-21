<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { traces } from '../.generated/data.json'
const props = defineProps<{ active: boolean; notes: string[] }>()
const current = ref(0)
const trace = computed(() => traces[current.value])
const step = ref(trace.value.events.length)
const playing = ref(false)
let timer: number | undefined
function stop() {
  clearInterval(timer)
  playing.value = false
}
function select(i: number) {
  stop()
  current.value = i
  step.value = trace.value.events.length
}
function play() {
  if (playing.value) return stop()
  if (step.value === trace.value.events.length) step.value = 1
  playing.value = true
  timer = window.setInterval(() => {
    if (++step.value === trace.value.events.length) stop()
  }, 1350)
}
watch(
  () => props.active,
  () => select(0),
)
onBeforeUnmount(stop)
</script>
<template>
  <section class="playback">
    <h2>Agent 怎麼<em>接續工作？</em></h2>
    <div class="controls">
      <button
        v-for="(t, i) of traces"
        :key="t.id"
        @click.stop="select(i)"
        @keydown.space.stop
        :aria-pressed="current === i"
      >
        {{ t.title }}
      </button>
      <button @click.stop="play" @keydown.space.stop>{{ playing ? 'Ⅱ　暫停' : '▶　播放' }}</button>
    </div>
    <div class="story">
      <div>
        <p>「{{ trace.question }}」</p>
        <div class="outcome" :class="{ waiting: step < trace.events.length }">{{ notes[current] }}</div>
        <small>原始時間為毫秒，回放逐步顯示。</small>
      </div>
      <div class="events" aria-live="polite">
        <div
          v-for="(event, i) in trace.events"
          :key="i"
          :class="{ pending: i >= step, accent: i === step - 1 && playing }"
        >
          <small>{{ event.start }}–{{ event.end }}</small
          ><b>{{ event.type }}</b
          ><span>{{ event.text }}</span>
        </div>
      </div>
    </div>
    <footer>挑選的預錄片段 · 工具為測試替身 · 含模擬延遲與錯誤 · 無法據此估計成功率</footer>
  </section>
</template>
