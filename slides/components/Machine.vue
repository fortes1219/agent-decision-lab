<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import type { Route, mount } from '../scene/stage'
const props = defineProps<{ n: number; active: boolean }>()
const base = import.meta.env.BASE_URL
const route = defineModel<Route>('route', { default: 'hold' })
let stage: ReturnType<typeof mount>
watch(route, (value) => {
  if (props.n === 12) stage?.choose(value)
})
const finished = defineModel<boolean>('finished', { default: true })
const host = ref<HTMLElement>()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const replay = ref(0)
const motion = ref(!reduced.matches)
const mayPlay = ref(false)
function change() {
  motion.value = !reduced.matches
}
onMounted(() => reduced.addEventListener('change', change))
onBeforeUnmount(() => reduced.removeEventListener('change', change))
watch(
  [host, () => props.active, motion, replay],
  ([el, active, allowed], _, cleanup) => {
    finished.value = true
    mayPlay.value = false
    if (!el || !active || !allowed) return
    let stopped = false
    cleanup(() => {
      stopped = true
      stage?.()
      stage = undefined
    })
    import('../scene/stage')
      .then(({ mount }) => {
        if (stopped) return
        stage = mount(
          el,
          props.n,
          (value) => {
            finished.value = value
          },
          route.value,
        )
        mayPlay.value = !!stage
      })
      .catch(() => {
        finished.value = true
      })
  },
  { flush: 'post' },
)
</script>

<template>
  <div ref="host" class="machine" :aria-hidden="n !== 12">
    <img :src="base + 'frame-' + (n === 12 ? '12-' + route : n) + '.webp'" alt="" />
    <template v-if="n === 12">
      <button
        class="outlet left-exit"
        tabindex="-1"
        aria-label="選擇行情出口"
        @click.stop="route = 'quote'"
      ></button>
      <button
        class="outlet right-exit"
        tabindex="-1"
        aria-label="選擇追問出口"
        @click.stop="route = 'ask'"
      ></button>
    </template>
  </div>
  <button
    v-if="mayPlay && n !== 1 && n !== 12"
    class="replay"
    @click.stop="replay++"
    @keydown.space.stop
  >
    ↻　重播
  </button>
</template>
