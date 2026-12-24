// The four crystals with an app frozen in each, the glass pictures that shatter, the inside of a crystal, and the stars that fly past.
// Everything is drawn in code; only the pictures are screenshots of the apps.
import * as THREE from "three";
import { noise } from "./ice.js";

let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wild = (n) => (rnd() - 0.5) * 2 * n;
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
// The last step of the picture (see "film colors" in earth.js) changes every color. This is that step backwards, so a screenshot comes out in its own colors.
const UNFILM = `vec3 unfilm(vec3 y) { y = min(y, 0.80); vec3 a = 2.51 - 2.43 * y, b = 0.59 * y - 0.03; return (b + sqrt(b * b + 0.56 * a * y)) / (1.84 * a); }`;
const SPIN = `float rnd(float k) { return fract(sin(dot(center, vec3(12.98, 78.23, 37.71)) + k * 7.7) * 43758.5453); } vec3 spin(vec3 p, vec3 a, float t) { return p * cos(t) + cross(a, p) * sin(t) + a * dot(a, p) * (1.0 - cos(t)); }`;

// ---- a picture on a sheet of glass, already cut into splinters around the point where the sword will hit ---------------------------------------
export function makePane(picture, wide, tall, color) {
  const at = [], uv = [], center = [], rim = [], X = wide / 2, Y = tall / 2, hx = wild(0.15) * X, hy = wild(0.15) * Y, corners = [[X, Y], [-X, Y], [-X, -Y], [X, -Y]].map(([x, y]) => Math.atan2(y - hy, x - hx)), spokes = [...corners];
  for (let i = 0; i < 13; i++) spokes.push(-Math.PI + (i + 0.5 + wild(0.35)) / 13 * 2 * Math.PI); spokes.sort((a, b) => a - b);
  const border = (a) => { const c = Math.cos(a), s = Math.sin(a); return Math.min(Math.abs(((c > 0 ? X : -X) - hx) / (c || 1e-6)), Math.abs(((s > 0 ? Y : -Y) - hy) / (s || 1e-6))); }, RINGS = 6;
  const grid = spokes.map((a) => Array.from({ length: RINGS + 1 }, (_, r) => { const f = r === 0 ? 0 : r === RINGS ? 1 : ((r + wild(0.3)) / RINGS) ** 1.25, d = border(a) * f; return [hx + Math.cos(a) * d, hy + Math.sin(a) * d]; }));
  spokes.forEach((_, j) => { const a = grid[j], b = grid[(j + 1) % spokes.length]; for (let r = 0; r < RINGS; r++) { const p = r ? [a[r], a[r + 1], b[r + 1], b[r]] : [a[0], a[1], b[1]], mid = [0, 1].map((d) => p.reduce((s, q) => s + q[d], 0) / p.length);
    p.forEach((q, i) => { for (const [v, e] of [[mid, 0], [q, 1], [p[(i + 1) % p.length], 1]]) { at.push(v[0], v[1], 0); uv.push(v[0] / wide + 0.5, v[1] / tall + 0.5); center.push(mid[0], mid[1], 0); rim.push(e); } }); } });
  const g = new THREE.BufferGeometry(); for (const [name, list, n] of [["position", at, 3], ["uv", uv, 2], ["center", center, 3], ["rim", rim, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  const own = { picture: { value: picture }, tint: { value: new THREE.Color(color) }, size: { value: new THREE.Vector2(wide, tall) }, smash: { value: 0 }, on: { value: 1 }, frost: { value: 0 }, halo: { value: 1 }, time: { value: 0 }, noise };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: own,
    vertexShader: `attribute vec3 center; attribute float rim; uniform float smash; uniform vec2 size; varying vec2 vUv; varying float vRim, vGo; ${SPIN}
      void main() { float k = max(0.0, smash - 0.10 - 0.22 * length(center.xy) / length(size) - 0.05 * rnd(1.0)), go = 1.0 - exp(-k * 2.4); vec3 axis = normalize(vec3(rnd(2.0), rnd(3.0), rnd(4.0)) - 0.5);
        vec3 p = center + spin(position - center, axis, go * (2.0 + 8.0 * rnd(5.0))) * (1.0 - smoothstep(0.55, 0.88, k)); p += vec3(center.xy * (0.7 + 2.2 * rnd(6.0)) + (vec2(rnd(7.0), rnd(8.0)) - 0.5) * 1.3, (0.4 + 4.5 * rnd(9.0) * rnd(9.0)) * size.y * 0.5) * go;
        vUv = uv; vRim = rim; vGo = go; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform sampler2D picture; uniform vec3 tint; uniform vec2 size; uniform float smash, on, frost, halo, time; varying vec2 vUv; varying float vRim, vGo; ${UNFILM}
      void main() { vec2 far = min(vUv, 1.0 - vUv) * size; float side = min(far.x, far.y), rough = texture(noise, vec3(vUv * size * 0.45, 0.3)).r, ice = frost * smoothstep(0.16, 0.0, side + (rough - 0.5) * 0.22);
        vec3 c = unfilm(texture(picture, vUv).rgb); c = mix(c, mix(tint, vec3(0.85, 0.92, 1.0), 0.45) * (0.35 + rough), ice * 0.85);
        float line = smoothstep(1.0 - 0.05, 1.0, vRim) * smoothstep(0.0, 0.05, smash); c += mix(tint, vec3(1.0), 0.6) * line * 0.9; c += tint * exp(-side * 14.0) * 0.6 * halo;
        float sheen = smoothstep(0.10, 0.0, abs(fract(vUv.x * 0.45 + vUv.y * 0.25 - time * 0.06) - 0.5)); c += vec3(0.05) * sheen + vGo * tint * 0.25; c = mix(mix(tint, vec3(1.0), 0.15) * (0.35 + 0.5 * rough), c, on); gl_FragColor = vec4(c, 1.0); }` })); m.frustumCulled = false; m.userData = own; return m;
}

// ---- solid ice, cut from space by flat planes -------------------------------------------------------------------------------------------------------
export function cut(planes) {
  const flat = planes.map(([n, d]) => [new THREE.Vector3(...n).normalize(), d]), faces = [];
  flat.forEach(([n, d], i) => {
    const s = (Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).cross(n).normalize(), t = n.clone().cross(s); let p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => n.clone().multiplyScalar(d).addScaledVector(s, x * 90).addScaledVector(t, y * 90));
    flat.forEach(([m, e], j) => { if (i === j) return; const next = []; p.forEach((a, k) => { const b = p[(k + 1) % p.length], x = m.dot(a) - e, y = m.dot(b) - e; if (x <= 0) next.push(a); if (x * y < 0) next.push(a.clone().lerp(b, x / (x - y))); }); p = next; });
    if (p.length > 2) faces.push([p, n]);
  });
  return faces;
}
export function solid(list, inset) {                                                   // list: [faces, matrix, has a picture]. Every face gets a thin border, where the frost sits
  const at = [], normal = [], rim = [], main = [];
  for (const [faces, matrix, own, border = inset] of list) { const turn = new THREE.Matrix3().setFromMatrix4(matrix); for (const [p, n] of faces) {
    const q = p.map((v) => v.clone().applyMatrix4(matrix)), N = n.clone().applyMatrix3(turn).normalize(), mid = q.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(q.length), inner = q.map((v) => v.clone().lerp(mid, Math.min(0.7, border / v.distanceTo(mid))));
    const put = (v, e) => { at.push(v.x, v.y, v.z); normal.push(N.x, N.y, N.z); rim.push(e); main.push(own); };
    q.forEach((v, i) => { const j = (i + 1) % q.length; put(v, 1); put(q[j], 1); put(inner[j], 0); put(v, 1); put(inner[j], 0); put(inner[i], 0); put(mid, 0); put(inner[i], 0); put(inner[j], 0); }); } }
  const g = new THREE.BufferGeometry(); for (const [name, data, n] of [["position", at, 3], ["normal", normal, 3], ["rim", rim, 1], ["kind", main, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n)); return g;
}
export function prism(r, up, down, sides = 6) {                                         // a natural crystal: six sides and a point
  const p = [[[0, -1, 0], down]], a = rnd() * 6; for (let i = 0; i < sides; i++) { const b = a + (i + wild(0.12)) / sides * 6.283; p.push([[Math.cos(b), wild(0.03), Math.sin(b)], r * (0.85 + 0.3 * rnd())]); if (i % 2 === 0 || rnd() < 0.6) p.push([[Math.cos(b), 0.62 + wild(0.1), Math.sin(b)], up * 0.53 + wild(0.06) * up]); }
  return cut(p);
}
const ICE_LOOK = `
  precision highp sampler3D; uniform sampler3D noise; uniform sampler2D picture; uniform vec2 size; uniform vec3 tint, deep, eyeIn; uniform mat3 turn; uniform float time, see, dim, grain, pale, web, own; varying vec3 vAt, vN; varying float vRim, vMain; ${UNFILM}
  vec3 room(vec3 r) { float a = (atan(r.x, r.z) + r.y * 0.55) * 6.0 + time * 0.15, one = pow(max(sin(a), 0.0), 18.0) * smoothstep(0.95, 0.30, abs(r.y)), kind = fract(floor(a / 6.2832 + 0.25) * 0.381);      // the thin slanted lights that ice reflects
    return mix(vec3(1.0, 1.02, 1.08), tint * 1.8, step(0.45, kind)) * one * 2.4 + vec3(0.05, 0.07, 0.11) * smoothstep(-0.7, 0.9, r.y); }
  void main() {
    vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), way = normalize(vAt - eyeIn), q = vAt * grain + normalize(vN) * own; float soft = texture(noise, q * 0.33).r;
    vec3 wave = vec3(soft, texture(noise, q * 0.33 + 0.33).r, texture(noise, q * 0.33 + 0.66).r) - 0.5, m = normalize(n + wave * 0.16), r = refract(way, m, 0.80);
    float away = abs(r.z) > 0.001 ? -vAt.z / r.z : -1.0, frozen = see * vMain * step(0.0, away) * float(gl_FrontFacing); vec2 p = (vAt + r * away).xy / size;                       // where this line of sight meets the picture inside
    frozen *= smoothstep(1.0, 0.985, abs(p.x)) * smoothstep(1.0, 0.985, abs(p.y)); vec3 shot = unfilm(texture(picture, clamp(p, -1.0, 1.0) * 0.5 + 0.5).rgb);
    vec3 c = vec3(0.0); float through = 1.0; bool passed = frozen <= 0.0;                                      // look into the ice, step by step: cracks at different depths slide past each other
    for (int i = 0; i < 5; i++) { float d = 0.02 + 0.075 * float(i * (i + 2)), k = float(i);
      if (!passed && d > away * grain) { c += through * frozen * shot; through *= 1.0 - frozen; passed = true; }
      vec4 x = texture(noise, (q + r * d) * (0.58 - 0.03 * k) + 0.19 * k); float crack = 0.80 * exp(-pow(x.g / (0.020 + 0.034 * x.a + 0.008 * k), 2.0)) * smoothstep(0.46, 0.62, x.r), thin = (1.0 - smoothstep(0.0, 0.055, x.b)) * 0.30 * smoothstep(0.52, 0.66, x.r), veil = smoothstep(0.42, 0.72, x.r) * (1.0 - 0.72 * frozen);
      c += through * (mix(deep, tint, veil) * veil * 0.22 + mix(tint, vec3(0.92, 0.97, 1.0), 0.5) * (crack * (1.0 - 0.55 * frozen) + thin * (1.0 - 0.8 * frozen)) * 0.62 * web) * exp(-d * 0.9); through *= 1.0 - 0.16 * veil - 0.45 * crack * (1.0 - 0.6 * frozen); }
    if (!passed) { c += through * frozen * shot; through *= 1.0 - frozen; } c += through * deep * 0.35;
    vec3 back = normalize(turn * reflect(way, normalize(n + wave * 0.045))), out_ = normalize(turn * m); float mirror = 0.05 + 0.95 * pow(1.0 - max(dot(-way, m), 0.0), 5.0), lamp = max(dot(out_, normalize(vec3(-0.55, 0.65, 0.52))), 0.0);
    float edge = smoothstep(0.35, 1.0, vRim + (soft - 0.5) * 0.9 + (texture(noise, q * 2.1).r - 0.5) * 0.5) * pale; c = mix(c, mix(tint, vec3(0.86, 0.94, 1.0), 0.55) * (0.22 + 0.95 * lamp), edge * 0.72);
    c += room(back) * mirror * (1.0 - 0.5 * edge) * (1.0 - 0.82 * frozen) * (1.0 - 0.45 * vMain) + room(back) * 0.045 * (1.0 - vMain) + mix(tint, vec3(1.0), 0.6) * pow(max(dot(back, normalize(vec3(-0.45, 0.60, 0.66))), 0.0), 150.0) * 0.6 * (1.0 - 0.85 * frozen) * (1.0 - 0.6 * vMain);
    gl_FragColor = vec4(c * dim, 1.0); }`;
function ice(geometry, picture, color) {
  const tint = new THREE.Color(color), own = { noise, picture: { value: picture }, size: { value: new THREE.Vector2(1, 1) }, tint: { value: tint }, deep: { value: tint.clone().multiplyScalar(0.10) }, eyeIn: { value: new THREE.Vector3() }, turn: { value: new THREE.Matrix3() }, time: { value: 0 }, see: { value: 1 }, dim: { value: 1 }, grain: { value: 1 }, pale: { value: 1 }, web: { value: 1 }, own: { value: 0 } };
  const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: own, fragmentShader: ICE_LOOK,
    vertexShader: `attribute float rim, kind; varying vec3 vAt, vN; varying float vRim, vMain; void main() { vAt = position; vN = normal; vRim = rim; vMain = kind; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }` })); m.frustumCulled = false; m.userData = own;
  const inverse = new THREE.Matrix4(); m.userData.look = (camera, time) => { m.updateWorldMatrix(true, false); own.eyeIn.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(m.matrixWorld).invert()); own.turn.value.getNormalMatrix(inverse.multiplyMatrices(camera.matrixWorldInverse, m.matrixWorld)); own.time.value = time; }; return m;
}
// wide, tall: the picture frozen inside. The front is flat, so it can be read; the slanted sides break it up.
export const FRONT = 0.42;
export function makeCrystal(picture, wide, tall, color) {
  const X = wide / 2 * 1.16 + 0.20, Y = Math.max(tall / 2 * 1.08, 0.78), Z = FRONT, top = Y + 0.72 + 0.32 * wide + wild(0.15), low = Y + 1.45 + wild(0.2), body = [[[0, 0.012, 1], Z], [[0.03, 0, -1], 0.52]];
  for (const s of [-1, 1]) { body.push([[s, wild(0.03), wild(0.05)], X + 0.10 + wild(0.05)], [[s * 0.78, wild(0.03), 0.62], (X - 0.03) * 0.78 + Z * 0.62], [[s * 0.75, wild(0.04), -0.66], X * 0.75 + 0.18]); }
  for (const [a, lean] of [[90, 0.95], [32, 0.70], [148, 0.70], [205, 0.75], [275, 0.8], [338, 0.72]]) { const b = (a + wild(9)) * Math.PI / 180, l = lean + wild(0.06); body.push([[Math.cos(b) * l, 0.60, Math.sin(b) * l], 0.60 / Math.hypot(l, 0.60) * (top + wild(0.12))]); }
  for (const [a, lean] of [[82, 1.15], [30, 0.62], [146, 0.55], [210, 0.6], [270, 0.8], [325, 0.6]]) { const b = (a + wild(9)) * Math.PI / 180, l = lean * 0.72 + wild(0.05); body.push([[Math.cos(b) * l, -0.50, Math.sin(b) * l], 0.50 / Math.hypot(l, 0.50) * (low + wild(0.15))]); }
  const list = [[cut(body), new THREE.Matrix4(), 1]], q = new THREE.Quaternion(), Y1 = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, high = rnd(), l = 0.45 + 1.0 * rnd() * (1 - high * 0.5), way = new THREE.Vector3(s * (0.45 + 0.6 * rnd()), 0.75 - 1.5 * (1 - high) * rnd(), wild(0.55)).normalize();
    list.push([prism(0.10 + 0.13 * rnd(), l, 0.35), new THREE.Matrix4().compose(new THREE.Vector3(s * (X * (0.86 + 0.12 * rnd())), -Y * 1.05 + high * 1.5 * Y, wild(0.22)), q.setFromUnitVectors(Y1, way), new THREE.Vector3(1, 1, 1)), 0]); }
  const m = ice(solid(list, 0.055), picture, color); m.userData.size.value.set(wide / 2, tall / 2); return m;
}
// The inside of a crystal: a dark hall with slanted walls, and crystals growing on them.
export function makeChamber(picture) {
  const planes = [], N = 26, turn = Math.PI * (3 - Math.sqrt(5)), wide = new THREE.Vector3(1.35, 0.92, 1.15); for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * turn; planes.push([[Math.cos(a) * r + wild(0.16), y + wild(0.16), Math.sin(a) * r + wild(0.16)], 14.5 + wild(2.6)]); }
  const list = [[cut(planes), new THREE.Matrix4().makeScale(...wide), 0]], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), way = new THREE.Vector3();
  for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + 0.5) / 46, r = Math.sqrt(1 - y * y), a = i * turn + 0.7; at.set(Math.cos(a) * r, y, Math.sin(a) * r).multiply(wide).multiplyScalar(14.2);      // groups of crystals, each group around one big one
    for (let k = 0; k < 4; k++) { const big = k ? 0.35 + 0.4 * rnd() : 1; way.copy(at).normalize().negate().add(new THREE.Vector3(wild(0.55), wild(0.55), wild(0.55))).normalize(); list.push([prism((0.55 + 0.55 * rnd()) * (0.4 + 0.6 * big), (2.6 + 3.6 * rnd()) * big, 1.5), new THREE.Matrix4().compose(at.clone().add(new THREE.Vector3(wild(1.7), wild(1.7), wild(1.7)).multiplyScalar(k ? 1 : 0)), q.setFromUnitVectors(up, way), new THREE.Vector3(1, 1, 1)), 0, 0.05]); } }
  const m = ice(solid(list, 0.12), picture, "#ffffff"), u = m.userData; u.see.value = 0; u.grain.value = 0.17; u.pale.value = 0.6; u.web.value = 0.30; u.own.value = 5.3; return m;
}

// ---- stars that fly past ----------------------------------------------------------------------------------------------------------------------------------
export function makeStreaks() {
  const N = 900, one = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), own = { travel: { value: 0 }, speed: { value: 0 }, tint: { value: new THREE.Color("#ffffff") } }; g.index = one.index; g.setAttribute("position", one.attributes.position); g.instanceCount = N; g.setAttribute("own", new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, rnd), 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...additive, side: THREE.DoubleSide, uniforms: own,
    vertexShader: `attribute vec4 own; uniform float travel, speed; uniform vec3 tint; varying vec3 vC; varying float vAlong, vSide; void main() { float a = own.x * 6.2832, r = 1.3 + 30.0 * own.y * own.y, z = -mod(own.z * 150.0 - travel * (0.75 + 0.5 * own.w), 150.0), long_ = 0.10 + speed * (7.0 + 20.0 * own.w);
      vAlong = position.y + 0.5; vSide = position.x * 2.0; float deep = min(-0.4, z - vAlong * long_); vec3 p = vec3(cos(a) * r, sin(a) * r, deep) + vec3(-sin(a), cos(a), 0.0) * position.x * (0.020 + 0.05 * own.w * own.w + 0.0011 * -deep);
      vC = mix(mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.95, 0.9), own.w), tint * 1.5, 0.55 * step(0.5, fract(own.w * 7.3))) * speed * smoothstep(-150.0, -90.0, z) * (0.5 + 1.7 * own.w); gl_Position = projectionMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec3 vC; varying float vAlong, vSide; void main() { gl_FragColor = vec4(vC * (1.0 - vAlong) * (1.0 - vAlong) * smoothstep(0.0, 0.03, vAlong) * (1.0 - vSide * vSide) * 1.5, 1.0); }` })); m.frustumCulled = false; m.renderOrder = 7; m.userData = own; return m;
}
// ---- a burst of light with rays, always facing us ------------------------------------------------------------------------------------------------------------
export function makeBurst() {
  const own = { power: { value: 0 }, time: { value: 0 }, tint: { value: new THREE.Color("#ff9ad0") }, noise }, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...additive, depthTest: false, uniforms: own, vertexShader: `varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform float power, time; uniform vec3 tint; varying vec2 vAt; void main() { float d = length(vAt); vec2 w = vAt / max(d, 0.001); float ray = texture(noise, vec3(w * 0.9, time * 0.03)).r * 0.6 + texture(noise, vec3(w * 2.3, 0.4 - time * 0.05)).r * 0.4; ray = smoothstep(0.42, 0.75, ray);
      float light = exp(-d * 9.0) * 5.0 + exp(-d * 3.2) * (0.35 + 1.4 * ray); gl_FragColor = vec4(mix(tint, vec3(1.0), exp(-d * 7.0)) * light * power * smoothstep(1.0, 0.55, d), 1.0); }` })); m.frustumCulled = false; m.renderOrder = 8; m.userData = own; return m;
}
