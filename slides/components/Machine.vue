<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
const props = defineProps<{ n: number; active: boolean }>()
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
    let release: (() => void) | undefined
    cleanup(() => {
      stopped = true
      release?.()
    })
    import('../scene/stage')
      .then(({ mount }) => {
        if (stopped) return
        release = mount(el, props.n, (value) => {
          finished.value = value
        })
        mayPlay.value = !!release
      })
      .catch(() => {
        finished.value = true
      })
  },
  { flush: 'post' },
)
</script>

<template>
  <div ref="host" class="machine" aria-hidden="true">
    <img :src="'/frame-' + (n === 12 ? 1 : n) + '.webp'" alt="" />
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
