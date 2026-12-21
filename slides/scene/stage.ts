import { Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { gsap } from 'gsap'
import { machine } from './machine'

const home = { x: 5.5, y: 10, z: 11.8, tx: -0.33, ty: 0, tz: -0.83, fov: 29, shift: 0 }
const close = { x: 4.1, y: 6.9, z: 6.5, tx: -0.38, ty: 1.08, tz: -0.55, fov: 34, shift: 0 }
const views: Record<number, typeof home> = {
  1: home,
  2: { x: 1.4, y: 6.4, z: 5.8, tx: -0.82, ty: 0.24, tz: -2.9, fov: 34, shift: 0 },
  4: close,
  5: { ...close, ty: 0.65, fov: 31, shift: 118 },
  6: { x: 1.25, y: 11, z: 6.2, tx: 0.2, ty: 0.16, tz: -2, fov: 35, shift: 0 },
  12: home,
}
const still = (page: number) => ({
  ...views[page],
  distance: page === 2 || page === 6 ? 3.9 : -2.86,
  cap: page === 4 ? 1.03 : 0,
  lift: page === 4 ? 2.36 : 0,
  angle: 0,
})
type View = ReturnType<typeof still>
type Finish = (ready: boolean) => void
let singleton: ReturnType<typeof createStage> | undefined
let slow = false
const capture = new URLSearchParams(location.search).has('frames')
const measure = new URLSearchParams(location.search).has('measure')
export function mount(host: HTMLElement, page: number, finish: Finish) {
  if (slow) return
  singleton ??= createStage()
  return singleton.play(host, page, finish)
}
function createStage() {
  const scene = new Scene(),
    camera = new PerspectiveCamera(32, 880 / 720, 0.1, 80)
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: capture })
  const canvas = renderer.domElement
  const { root, move, lid, ring } = machine()
  scene.add(root)
  let owner: HTMLElement | undefined,
    page = 0,
    pose: View = still(1),
    done: Finish = () => {}
  let timeline: gsap.core.Timeline | undefined
  let offset = 0,
    raf = 0,
    frames = 0,
    started = 0,
    disposed = false
  function draw() {
    if (!owner || document.hidden || disposed) return
    const { x, y, z, tx, ty, tz, fov, cap, lift, angle, distance } = pose
    camera.position.set(x + offset, y, z)
    camera.fov = fov
    camera.lookAt(new Vector3(tx, ty, tz))
    camera.setViewOffset(880, 720, -pose.shift, 0, 880, 720)
    lid.position.y = cap
    ring.position.y = lift
    lid.rotation.y = ring.rotation.y = angle
    ring.visible = page !== 2
    move(distance, page === 2 ? 0 : 1, cap)
    renderer.render(scene, camera)
    canvas.dataset.calls = String(renderer.info.render.calls)
    if (measure) performance.mark('draw-' + page)
    // A software renderer can make navigation unusable. Keep the final still.
    if (!capture && timeline?.isActive() && ++frames >= 7 && performance.now() - started > 550) {
      const fps = (frames * 1000) / (performance.now() - started)
      if (fps < 25) {
        slow = true
        dispose()
      } else {
        frames = 0
        started = performance.now()
      }
    }
  }
  function resize() {
    const scale = capture ? 1.8 : Math.min(1.5, (innerWidth / 1280) * devicePixelRatio)
    renderer.setSize(Math.round(880 * scale), Math.round(720 * scale), false)
    draw()
  }
  function pause() {
    if (document.hidden) timeline?.pause()
    else {
      started = performance.now()
      frames = 0
      timeline?.resume()
      draw()
    }
  }
  function pointer(e: PointerEvent) {
    if (!owner || ![1, 12].includes(page) || e.pointerType !== 'mouse') return
    offset = (e.clientX / innerWidth - 0.5) * 0.55
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0
        draw()
      })
  }
  function release() {
    timeline?.kill()
    timeline = undefined
    cancelAnimationFrame(raf)
    raf = 0
    owner?.removeAttribute('data-ready')
    owner = undefined
    canvas.remove()
    done(true)
    done = () => {}
  }
  function dispose() {
    if (disposed) return
    disposed = true
    release()
    window.removeEventListener('pointermove', pointer)
    window.removeEventListener('resize', resize)
    document.removeEventListener('visibilitychange', pause)
    window.removeEventListener('pagehide', hide)
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    renderer.dispose()
    singleton = undefined
  }
  function hide(e: PageTransitionEvent) {
    if (!e.persisted) dispose()
  }
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      slow = true
      dispose()
    },
    { once: true },
  )
  window.addEventListener('pointermove', pointer, { passive: true })
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', pause)
  window.addEventListener('pagehide', hide)
  function play(host: HTMLElement, n: number, finish: Finish) {
    release()
    owner = host
    page = n
    done = finish
    offset = frames = 0
    const roll = n === 2 || n === 6
    const animate = !capture && (roll || n === 4 || n === 5)
    pose = still(animate ? (n === 5 ? 4 : 1) : n)
    if (n === 4 || n === 5) pose.distance = -7.5
    if (n === 4 && animate) {
      pose.lift = 3.65
      pose.angle = -0.44
    }
    host.append(canvas)
    resize()
    host.dataset.ready = 'true'
    performance.mark('machine-frame-' + n)
    done(!animate)
    started = performance.now()
    if (animate) {
      const end = views[n]
      timeline = gsap.timeline({ onUpdate: draw, onComplete: () => done(true) })
      timeline.to(pose, { ...end, duration: roll ? 2.35 : 1.65, ease: 'power2.inOut' }, 0)
      if (roll) {
        timeline
          .to(pose, { distance: 3.9, duration: 2.45, ease: 'sine.inOut' }, 0)
          .to(pose, { angle: n === 2 ? -0.3 : 0.3, duration: 0.44, yoyo: true, repeat: 1 }, 0.67)
      } else {
        timeline
          .to(pose, { cap: n === 4 ? 1.03 : 0, duration: 1, ease: 'power2.inOut' }, 0.05)
          .to(pose, { lift: n === 4 ? 2.36 : 0, angle: 0, duration: 1.23, ease: 'power2.inOut' }, 0.58)
      }
    }
    return () => {
      if (owner === host) release()
    }
  }
  return { play }
}
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
