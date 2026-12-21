import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { glass, metal } from './materials'

const tau = Math.PI * 2
const point = (x: number, z: number) => new Vector3(x, 0, z)
const add = (parent: Object3D, geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0) => {
  const mesh = new Mesh(geo, mat)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
// Batch rigid assemblies separately so only moving parts need their own draw.
function batch(group: Group) {
  const sets = new Map<Material, BufferGeometry[]>()
  group.children.slice().forEach((child) => {
    if (!(child instanceof Mesh)) return
    child.updateMatrix()
    const geo: BufferGeometry = child.geometry.index
      ? child.geometry.toNonIndexed()
      : child.geometry.clone()
    geo.applyMatrix4(child.matrix)
    geo.deleteAttribute('uv')
    if (!sets.has(child.material)) sets.set(child.material, [])
    sets.get(child.material)!.push(geo)
    child.geometry.dispose()
    group.remove(child)
  })
  sets.forEach((parts, mat) => {
    add(group, mergeGeometries(parts), mat)
    parts.forEach((p) => p.dispose())
  })
}
function strip(curve: CatmullRomCurve3, l: number, r: number, h: number, k: number) {
  const vertices: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= 64; i++) {
    const p = curve.getPointAt(i / 64),
      dir = curve.getTangentAt(i / 64)
    vertices.push(p.x - dir.z * l, h, p.z + dir.x * l, p.x - dir.z * r, k, p.z + dir.x * r)
    const j = 2 * i
    if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
export function machine() {
  const root = new Group(),
    base = new Group(),
    lid = new Group(),
    ring = new Group()
  const steel = metal(0xb8bfcb),
    silver = metal(0xece8e2, 1.6),
    graphite = metal(0x494d56, 0.7)
  const dark = metal(0x161c26, 0.45),
    black = metal(0x080c11, 0.08),
    orange = metal(0xff7109, 1.6)
  const turned = metal(0xd7dae1, 1, true)
  const cylinder = (
    g: Group,
    m: Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    n = 80,
  ) => add(g, new CylinderGeometry(r, r, h, n), m, x, y, z)
  function rim(g: Group, m: Material, x: number, y: number, z: number, r: number, t: number) {
    add(g, new TorusGeometry(r, t, 8, 88), m, x, y, z).rotation.x = -Math.PI / 2
  }
  function bolt(g: Group, x: number, y: number, z: number, r = 0.105) {
    cylinder(g, black, x, y + 0.003, z, r * 1.31, 0.012, 32)
    rim(g, silver, x, y + 0.016, z, r, 0.017)
    cylinder(g, steel, x, y + 0.02, z, r * 0.91, 0.036, 32)
    cylinder(g, black, x, y + 0.04, z, r * 0.59, 0.01, 6)
  }
  function arc(
    g: Group,
    m: Material,
    inner: number,
    outer: number,
    start: number,
    end: number,
    y: number,
    height: number,
  ) {
    const shape = new Shape()
    shape.absarc(0, 0, outer, start, end, false)
    shape.absarc(0, 0, inner, end, start, true)
    shape.closePath()
    const geo = new ExtrudeGeometry(shape, {
      depth: height,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 2,
      curveSegments: 56,
    })
    add(g, geo, m, 0, y).rotation.x = -Math.PI / 2
  }
  root.add(base, lid, ring)
  add(base, new RoundedBoxGeometry(4.65, 0.78, 3.98, 3, 0.23), dark, 0, -0.91)
  add(base, new RoundedBoxGeometry(4.68, 0.1, 3.99, 3, 0.05), steel, 0, -0.54)
  add(base, new RoundedBoxGeometry(4.69, 0.19, 4, 4, 0.085), graphite, 0, -0.42)
  for (const x of [-1.98, 1.98]) for (const z of [-1.65, 1.65]) bolt(base, x, -0.322, z, 0.155)
  cylinder(base, dark, 0, -0.17, 0, 1.52, 0.3)
  rim(base, silver, 0, -0.08, 0, 1.51, 0.021)
  cylinder(base, graphite, 0, -0.017, 0, 1.44, 0.03)
  cylinder(base, black, 0, 0.005, 0, 1.22, 0.018)
  for (const r of [0.68, 0.95, 1.32]) rim(base, steel, 0, 0.02, 0, r, 0.018)
  for (const side of [-1, 1]) {
    const theta = side < 0 ? Math.PI : 0
    arc(base, graphite, 1.09, 1.42, theta - 0.98, theta + 0.72, 0.02, 0.72)
    arc(base, silver, 1.08, 1.43, theta - 0.98, theta + 0.72, 0.735, 0.044)
  }
  const axle = new Group()
  root.add(axle)
  cylinder(axle, graphite, 0, 0.14, 0, 0.53, 0.27)
  cylinder(axle, steel, 0, 0.43, 0, 0.25, 0.54)
  cylinder(lid, black, 0, 0.76, 0, 1.06, 0.13)
  cylinder(lid, steel, 0, 0.913, 0, 0.96, 0.27)
  cylinder(lid, turned, 0, 1.056, 0, 0.945, 0.026)
  rim(lid, silver, 0, 1.058, 0, 0.944, 0.017)
  rim(lid, dark, 0, 1.072, 0, 0.84, 0.006)
  arc(lid, steel, 1.02, 1.41, -1.22, 1.22, 0.812, 0.18)
  arc(ring, orange, 1.02, 1.41, Math.PI - 1.39, Math.PI + 1.39, 0.812, 0.22)
  for (const sign of [-1, 1]) {
    bolt(ring, -0.82, 1.049, sign * 0.9, 0.12)
    bolt(lid, 0.86, 1.01, sign * 0.86, 0.097)
  }
  const entrance = new CatmullRomCurve3([point(0, 9), point(0, 4), point(0, 0)])
  const exits = [-1, 1].map(
    (s) =>
      new CatmullRomCurve3([
        point(0, 0),
        point(s * 0.49, -1.49),
        point(s * 1.63, -3.2),
        point(s * 1.95, -4.92),
      ]),
  )
  const lights = exits.map(() => new MeshBasicMaterial({ color: 0xffa228 }))
  for (const [i, path] of [entrance, ...exits].entries()) {
    add(base, strip(path, -0.43, 0.43, 0, 0), steel)
    for (const sign of [-1, 1]) {
      const face = (l: number, r: number, h: number, k: number, m: Material) =>
        add(base, strip(path, sign * l, sign * r, h, k), m)
      face(0.42, 0.42, 0, 0.134, graphite)
      face(0.42, 0.45, 0.134, 0.167, silver)
      face(0.45, 0.54, 0.167, 0.167, steel)
      face(0.54, 0.57, 0.167, 0.13, silver)
      face(0.57, 0.57, 0.13, -0.27, graphite)
      face(0.57, 0.54, -0.27, -0.3, steel)
      face(0.54, 0.54, -0.3, -0.36, dark)
      face(0.28, 0.302, 0.003, 0.003, dark)
    }
    if (!i) continue
    add(base, strip(path, -0.097, 0.097, 0.005, 0.005), lights[i - 1])
    const { x, z } = path.getPoint(1)
    cylinder(base, dark, x, -0.57, z, 0.97, 1.45)
    cylinder(base, steel, x, 0.14, z, 0.97, 0.28)
    cylinder(base, black, x, 0.284, z, 0.897, 0.018)
    cylinder(base, steel, x, 0.301, z, 0.836, 0.026)
    rim(base, silver, x, 0.277, z, 0.935, 0.031)
    rim(base, lights[i - 1], x, 0.307, z, 0.864, 0.018)
    if (i === 1) {
      for (let j = 0; j < 4; j++) {
        const length = 0.18 + 0.12 * j
        add(
          base,
          new RoundedBoxGeometry(0.14, 0.03, length, 1, 0.01),
          black,
          x - 0.35 + 0.23 * j,
          0.329,
          z + 0.39 - length / 2,
        )
      }
      add(
        base,
        new RoundedBoxGeometry(1.12, 0.03, 0.092, 1, 0.01),
        black,
        x - 0.04,
        0.331,
        z - 0.27,
      ).rotation.y = 0.49
      cylinder(base, black, x + 0.42, 0.335, z - 0.5, 0.16, 0.03, 3).rotation.y = -0.28
    } else {
      rim(base, black, x, 0.333, z, 0.516, 0.05)
      for (const dx of [-0.23, 0, 0.23]) cylinder(base, black, x + dx, 0.33, z, 0.078, 0.03, 22)
      cylinder(base, black, x - 0.29, 0.329, z + 0.45, 0.158, 0.03, 3).rotation.y = 0.78
    }
  }
  batch(base)
  batch(lid)
  batch(ring)
  const crystal = glass()
  const radius = 0.335
  const ball = add(root, new SphereGeometry(radius, 48, 32), crystal)
  const shadow = add(
    root,
    new PlaneGeometry(0.44, 0.22),
    new MeshBasicMaterial({ color: 0x100b07, transparent: true, opacity: 0.62 }),
  )
  shadow.rotation.x = -Math.PI / 2
  function move(distance: number, branch: number, opening: number, signal?: number) {
    // Retract the display spindle below the track when the gate closes.
    axle.position.y = -0.76 * (1 - Math.min(1, opening))
    const path = distance < 0 ? entrance : exits[branch]
    const length = path.getLength()
    const p = path.getPointAt(distance < 0 ? 1 + distance / length : distance / length)
    ball.position.set(p.x, radius + 0.005, p.z)
    shadow.position.set(p.x, 0.012, p.z)
    ball.visible = shadow.visible = Math.abs(distance) < 6
    const tangent = path.getTangentAt(distance < 0 ? 1 + distance / length : distance / length)
    const roll = (crystal.uniforms.roll.value = distance / radius)
    ball.setRotationFromAxisAngle(new Vector3(tangent.z, 0, -tangent.x), roll)
    lights.forEach((m, i) =>
      m.color
        .set(0x54555a)
        .lerp(
          new Color(signal !== undefined && i === 0 ? 0xff4130 : 0xff941a),
          i === branch ? (signal ?? Number(distance > 0.9)) : 0,
        ),
    )
  }
  const outlets = exits.map((path) => path.getPoint(1).setY(0.31))
  return { root, lid, ring, move, outlets }
}
