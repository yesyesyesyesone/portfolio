// Four swords, one for every app. First the name, then the swords drop through it and into the ice, then all four apps race around them, and then the screen is cut open to the page of every app.
// It all follows the scrolling, see "the way down": nothing plays on its own.
import * as THREE from "three";
import { noise } from "./ice.js";
import { makeName, nameSize, shades } from "./name.js";
import { makeSwords, makeChips, makeCracks, loadParts, TIP, HEAD } from "./blade.js";
import { PROJECTS } from "./projects.js";
import { smash, hit, whoosh } from "./sound.js";
import { pages, labels, menu } from "./pages.js";
import { makeApps, RISEN } from "./apps.js";
import { keepFluent } from "./sharpness.js";

const NAME = "yesyesyesyesone";                                               // the name on the home screen: change it here (and in index.html)

const { clamp, lerp, smoothstep, degToRad: rad } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), part = (x, a, b) => clamp((x - a) / (b - a), 0, 1), hill = (x) => Math.sin(Math.PI * clamp(x, 0, 1)), calm = matchMedia("(prefers-reduced-motion: reduce)"), $ = (q) => document.querySelector(q);
const isPlain = () => document.body.classList.contains("plain"); let goPlain = () => document.body.classList.add("plain"), lost = 0; const plain = (e) => { goPlain(); throw e; };      // when 3D doesn't work or something can't be loaded, there are still the four pages
const canvas = $("canvas"); let W = canvas.clientWidth, H = canvas.clientHeight, renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true }); } catch (e) { plain(e); }
// After a long sleep, or when it is too busy, the graphics chip can forget everything. A browser draws white there, so it is hidden, and the page starts again. If that doesn't help, there are the four pages without 3D
const again = () => { try { const last = +sessionStorage.getItem("lost"); sessionStorage.setItem("lost", Date.now()); return Date.now() - last < 120000; } catch { return true; } };
canvas.addEventListener("webglcontextlost", () => { canvas.style.visibility = "hidden"; lost = setTimeout(() => goPlain(), 4000); }); canvas.addEventListener("webglcontextrestored", () => { clearTimeout(lost); if (performance.now() < 10000 || again()) goPlain(); else location.reload(); });
renderer.autoClear = false; const OVER = [new THREE.Plane(V(0, 1, 0), 0)], UNDER = [new THREE.Plane(V(0, -1, 0), 0)], NONE = [];
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(29, 1, 0.1, 90), HALF = Math.tan(rad(14.5)), world = new THREE.Group(), floor = new THREE.Group(); scene.add(world, floor);      // world: everything the ice mirrors. floor: the ice and what lies on it
const key = new THREE.DirectionalLight("#ffffff", 2.2), back = new THREE.DirectionalLight("#cfe2ff", 1.6); key.position.set(-2, 3, 4); back.position.set(3, 1, -3); scene.add(new THREE.HemisphereLight("#ffffff", "#33363e", 0.4), key, back);

// ---- black ice, and the dark behind it -----------------------------------------------------------------------------------------------------------
const time = { value: 0 }, tint = { value: new THREE.Color() }, pools = { value: PROJECTS.map(() => V()) }, colors = PROJECTS.map((p) => new THREE.Color(p.color)), middle = V();
const wall = new THREE.Mesh(new THREE.PlaneGeometry(190, 90), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { noise, time, tint }, vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform vec3 tint; uniform float time; varying vec3 vAt; void main() { float mist = texture(noise, vec3(vAt.xy * vec2(0.016, 0.03), time * 0.006)).r; gl_FragColor = vec4(vec3(0.0030, 0.0036, 0.0050) + tint * (0.25 + 1.5 * mist) * exp(-abs(vAt.y) * 0.26) * exp(-vAt.x * vAt.x / 196.0), 1.0); }` })); wall.renderOrder = -10; wall.frustumCulled = false; scene.add(wall);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { noise, pools, middle: { value: middle }, colors: { value: colors } }, vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform vec3 pools[4], colors[4], middle; varying vec3 vW;
    void main() { vec3 eye = normalize(cameraPosition - vW); vec2 q = vW.xz; float a = texture(noise, vec3(q * 0.11, 0.3)).r, b = texture(noise, vec3(q * 0.63, 0.6)).r, g = texture(noise, vec3(q * 3.1, 0.1)).r, mirror = 0.05 + 0.95 * pow(1.0 - clamp(eye.y, 0.0, 1.0), 5.0);
      float frost = clamp(smoothstep(0.49, 0.66, a * 0.6 + b * 0.4) * (0.35 + 1.1 * g), 0.0, 1.0), hair = (1.0 - smoothstep(0.0, 0.03, texture(noise, vec3(q * 0.33, 0.85)).g)) * smoothstep(0.42, 0.62, b); vec3 light = vec3(0.0);
      for (int i = 0; i < 4; i++) { float d = distance(q, pools[i].xy); light += colors[i] * pools[i].z * (0.55 * exp(-d * d * 1.3) + 0.16 * exp(-d * 1.1)); }      // the light in the cracks shines through the ice around them
      vec3 c = vec3(0.0030, 0.0036, 0.0050) + light * (0.09 + 0.30 * frost + 0.35 * hair) + frost * vec3(0.007, 0.0085, 0.011) + hair * 0.012; gl_FragColor = vec4(c, (1.0 - mirror * mix(0.55, 0.16, frost)) * smoothstep(27.0, 10.0, distance(vW, middle))); }` })); ground.renderOrder = 1; floor.add(ground);

// ---- the swords, their cracks, and the screens of the apps ---------------------------------------------------------------------------------------------
const parts = await loadParts("./parts.gz").catch(plain), swords = makeSwords(renderer, parts, PROJECTS.map((p) => p.tones)), cracks = PROJECTS.map((p, i) => makeCracks(p.color, p.tones, 23 + i * 101)), chips = PROJECTS.map((p) => makeChips(p.color, 150));
swords.forEach((s) => world.add(s, s.userData.crystals)); floor.add(...cracks); scene.add(...chips);
const apps = makeApps(renderer, pages, colors, swords[0].userData.room); world.add(...apps.objects);

// ---- the name: one "yes" for every sword ------------------------------------------------------------------------------------------------------------------
const word = new THREE.Group(), lamp = { value: V(-0.35, 0.55, -0.75).normalize() }, ground_ = { value: 0 }, title = PROJECTS.map(() => ({ smash: { value: 0 }, middle: { value: 0 }, span: { value: 1 }, ground: ground_, time, sun: lamp, hit: { value: V(0, 1, 0) }, shade: { value: 1.25 } })); world.add(word);

let drop = 0, rise = 0;                                                         // how far the swords have fallen, and how far the apps have come up (in seconds, if it were a film)
// ---- where things stand ----------------------------------------------------------------------------------------------------------------------------------------
const SIZE = 0.75, DEEP = 0.62, LEAN = [5, -3, 4, -6].map(rad); let upright = false, far = 9.3, near = 9, high = 1.35, SPOTS = [], shape = "";
const BUNCH = [[-0.52, 0.02, 13], [0.20, -0.42, -4], [0.66, 0.10, -16], [0.04, 0.44, 4]], CELLS = [];
function layout() {
  camera.aspect = W / H; camera.updateProjectionMatrix(); upright = camera.aspect < 1; far = Math.max((upright ? 4.3 : 8.7) / (2 * HALF * camera.aspect), upright ? 17.5 : 10.3); near = upright ? 12 : 9; high = upright ? 9.2 : 1.35;
  const rows = upright ? NAME.match(/.{1,6}/g) : [NAME], tall = 2 * HALF * near * camera.aspect * 0.84 / nameSize(rows, 1).wide, y = nameSize(rows, tall).high / 2 + tall * 0.082, step = (nameSize(["xx"], tall).wide - nameSize(["x"], tall).wide), now_ = [rows.join(), tall.toFixed(3)].join();
  const out_ = clamp(HALF * camera.aspect * (8.3 * high + far * (far - 3.1)) / Math.hypot(8.3, far) - 0.8, 0.9, 1.9); SPOTS = upright ? [[-1.15, -4.6], [1.15, -4.6], [-out_, 3.1], [out_, 3.1]] : [-3, -1, 1, 3].map((n, i) => [n * Math.min(1.02, 0.125 * 2 * HALF * far * camera.aspect), i % 3 ? -0.3 : 0.1]);
  title.forEach((t, i) => { t.middle.value = upright ? (i % 2 ? 1.5 : -1.5) * step : clamp(SPOTS[i][0], (i * 3 - 7) * step, (i < 3 ? i * 3 - 5 : 7) * step); t.span.value = upright || i < 3 ? 2 * step : 4 * step; }); word.position.set(0, y, 0); ground_.value = -y; word.userData.step = step;
  if (now_ !== shape) { shape = now_; word.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); word.clear(); word.add(makeName(rows, tall, title, { parts: PROJECTS.map((p) => shades(p.color)) })); }
  // Next to every sword there is a free part of the window (in pixels). The screens of its app are made to fit in there, so this works for every window.
  overview(9, 9, [0, 0], true); const px = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }, at = SPOTS.map(([x, z], i) => px(x - 1.45 * Math.tan(LEAN[i]), 1.45, z)[0]), step_ = (at[3] - at[0]) / 3, least = Math.min(0.42 * W, 160), rests = [];
  SPOTS.forEach(([x, z], i) => {
    let l, r, t, b; if (!upright) { l = at[i] + step_ * 0.115; r = Math.min(W - 20, (at[i + 1] ?? at[i] + step_) - step_ * 0.115); t = px(0, 2.52, 0)[1]; b = px(0, 0.28, 0)[1]; } else if (i < 2) { l = 12; r = Math.max(at[0] - 0.035 * W, l + least); t = Math.max(92, px(0, 3.1, z)[1]); b = px(0, 0.15, z)[1]; } else { r = W / 2 - 6; l = Math.min(at[2] + 0.035 * W, r - least); t = px(0, 0, -3.65)[1] + (W > 600 ? 74 : 32); b = px(0, 0.1, z)[1]; }
    if (upright && i % 2) [l, r] = [W - r, W - l]; CELLS[i] = [l, r].map((x) => { v.set(x / W * 2 - 1, 0, 0.5).unproject(camera).sub(camera.position); return camera.position.clone().addScaledVector(v, (z - 0.9 - camera.position.z) / v.z); }); const own = apps.panels.filter((o) => o.app === i), gap = 8, wide_ = Math.min(r - l, ...own.map((o) => o.shape * (b - t - gap * (own.length - 1)) / own.length)), tall_ = own.reduce((sum, o) => sum + wide_ / o.shape, gap * (own.length - 1)); let y = (t + b - tall_) / 2;
    for (const o of own) { const high_ = wide_ / o.shape, deep = z - 0.9; v.set((l + r) / W - 1, 1 - (2 * y + high_) / H, 0.5).unproject(camera).sub(camera.position); v.multiplyScalar((deep - camera.position.z) / v.z); const away = v.dot(camera.getWorldDirection(new THREE.Vector3())); v.add(camera.position); rests.push({ x: v.x, y: v.y, z: deep, tall: high_ / H * 2 * HALF * away, pitch: upright ? -Math.atan2(high - 0.9, far) : 0, yaw: upright ? (i % 2 ? -0.10 : 0.10) : (1.5 - i) * 0.09 }); y += high_ + gap; }
  });
  apps.place(rests, SPOTS, upright ? { x: 0, y: 1.6, z: -0.6, wide: Math.min(3.5, HALF * camera.aspect * 16.5), deep: 5.6, dip: 0.2, roll: 0.3 } : { x: MIDDLE, y: 1.32, z: -0.1, wide: Math.min(4.1, 0.43 * 2 * HALF * far * camera.aspect), deep: 2.5, dip: 0.36, roll: 0.22 });
}

// ---- one sword at one place. T: seconds since it began to fall (a big number: it has been there for long). leave: seconds since somebody pulled at it, or -1 ---------------
const FALL = 0.24, PULL = 0.10, q1 = new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), v = V(), lift = [0, 0, 0, 0], over = [0, 0, 0, 0], out = (x) => 1 - (1 - x) ** 3; let now = 0, shake = 0, leaning = new THREE.Vector2();
function act(i, x, z, lean, T, leave = -1, start = 4.4, power = 1) {
  const s = swords[i], { crystals, glow, turn } = s.userData, c = cracks[i], h = chips[i], after = T - FALL, pulled = leave - PULL, still = calm.matches ? 0 : now, up = (after < 0 ? start * (1 - (Math.max(0, T) / FALL) ** 1.15) : 0) + (pulled > 0 ? 9 * (pulled / 0.16) ** 2 : 0) + 0.12 * lift[i];
  s.visible = T > 0 && up < 9; s.scale.setScalar(SIZE); s.quaternion.setFromAxisAngle(Z, lean + (after > 0 ? 0.05 * Math.exp(-after * 8) * Math.sin(after * 44) : 0) + (leave >= 0 && pulled < 0 ? 0.03 * Math.sin(leave * 190) : 0)).multiply(q1.setFromAxisAngle(Y, -0.25 + 0.16 * Math.sin(still * 0.6 + i * 1.6) + 0.35 * lift[i] + (pulled > 0 ? pulled * 14 : 0)));
  s.position.set(x, up - DEEP * SIZE, z).sub(v.set(0, TIP * SIZE, 0).applyQuaternion(s.quaternion)); glow.value = 0.05 + 0.35 * lift[i]; turn(still * 0.12 + leaning.x * 0.9 + i);
  crystals.visible = after > 0; crystals.position.set(x, 0, z); crystals.scale.set(1, 1 - Math.exp(-after * 9) * Math.cos(after * 20), 1); c.visible = after > 0; c.position.set(x, 0.004, z); c.userData.grow.value = out(part(after, 0, 0.7)); c.userData.time.value = still; const bright = power * (1 + 0.9 * lift[i] + 1.6 * Math.exp(-Math.max(0, after) * 5) + (pulled > 0 ? 1.4 * Math.exp(-pulled * 5) : 0)); c.userData.power.value = bright; pools.value[i].set(x, z, after > 0 ? bright * c.userData.grow.value : 0);
  const since = leave >= PULL ? pulled : after; h.visible = since > 0 && since < 1 && !calm.matches; h.position.set(x, 0.02, z); h.userData.since.value = since;
}
const jolt = (k) => calm.matches ? 0 : 0.045 * shake * Math.sin(now * k);
function look(x, y, z, ax, ay, az) { camera.position.set(x + jolt(93), y + jolt(81), z); camera.lookAt(ax + jolt(67) * 0.5, ay, az); camera.updateMatrixWorld(); middle.set(ax, 0, az); wall.quaternion.setFromAxisAngle(Y, Math.atan2(x - ax, z - az)); wall.position.set(ax, 0, az).addScaledVector(v.set(ax - x, 0, az - z).normalize(), 22); }
// The camera starts close to the name and backs away while the swords fall. It never stands still while somebody scrolls. past: how far they have scrolled past the four swords, and past the four apps (0 to 1)
const MIDDLE = 0.60, NOBODY = new THREE.Vector2();
function overview(d, r, past, still) {
  const k = smoothstep(d, 0, 0.8), m = upright ? 0 : smoothstep(r, 0.1, 1.3), mix = (a, b) => a + (b - a) * k, l = still ? NOBODY : leaning, side = still ? 0 : -(upright ? 1.3 : 0.75) * Math.sin(Math.PI * clamp(part(d, 0.15, DONE) * 0.65 + past[0] * 0.35, 0, 1)), x = MIDDLE * m;
  look(x + side + l.x * 0.35, mix(upright ? 1.7 : 0.8, high) + 0.15 * m + l.y * 0.12, (mix(near, far) + Math.max(0, 9.35 / (2 * HALF * camera.aspect) - far) * m) * (1 - 0.06 * past[1]), x + side * 0.35, mix(upright ? 0.75 : 0.12, upright ? 0.9 : 1.3) + 0.09 * m, 0);
}
const edge = (z) => { v.set(0, 1, 0.5).unproject(camera).sub(camera.position); return camera.position.y + v.y / v.z * (z - camera.position.z); };      // how high the upper edge of the window is at that distance

// ---- what the picture shows. s: 0 the name, 1 the four swords, 2 the apps around them, 3 the end, 10 to 13 the page of an app. t: how long it has been open. leave: how long ago it was left, or -1 -----
const GAP = 0.12, DONE = 1.5, LAND = 0.62, BREAK = 0.05, cold = new THREE.Color(0.012, 0.015, 0.022); let past = [0, 0]; const broken = (i) => upright ? (i < 2 ? 0.10 : 0.14) : 0.17;      // when a sword gets to its part of the name      // GAP: from one falling sword to the next. LAND: when the swords at the end begin to fall. BREAK: when the screens come out of the ice
function pose(s, t, leave, who) {
  for (const o of [...swords, ...swords.map((s) => s.userData.crystals), ...cracks, ...chips, ...apps.objects, word]) o.visible = false; pools.value.forEach((p) => p.setZ(0)); const wait = calm.matches ? 9 : t;
  if (s <= 2) {
    overview(drop, rise, past); tint.value.copy(cold); word.visible = drop < 1.35; if (word.visible) { title.forEach((o, i) => { o.smash.value = Math.max(0, drop - i * GAP - broken(i)) * 1.25; }); }
    const since = rise - BREAK, power = since > 0 ? 1 + 1.5 * Math.exp(-since * 2.6) : 1; SPOTS.forEach(([x, z], i) => act(i, x, z, LEAN[i], drop - i * GAP, who === i || who === 9 ? leave : -1, edge(z) + DEEP * SIZE, power)); cracks.forEach((c) => c.scale.set(1, 1, 0.72));
    if (rise > 0) apps.show(calm.matches ? RISEN : rise, calm.matches ? 0 : now, lift); if (since > 0 && since < 1 && !calm.matches) { chips.forEach((h, i) => { h.visible = true; h.position.set(SPOTS[i][0], 0.02, SPOTS[i][1]); h.userData.since.value = since; }); }
    if (drop < 1.2) { const n = upright ? 1.5 : 1, w = word.userData.step; pools.value.forEach((p, i) => { if (!p.z) p.set((upright ? (i % 2 ? 1.5 : -1.5) : i < 3 ? i * 3 - 6 : 4.5) * w, 0.1, 0.55 * n * (1 - part(drop, i * GAP + 0.1, i * GAP + 0.5))); }); } }
  else if (s === 3) { cracks.forEach((c) => c.scale.set(1, 1, 1)); tint.value.copy(cold).multiplyScalar(1.3); BUNCH.forEach(([x, z, lean], i) => act(i, x, z, rad(lean), wait - LAND + 0.15 - i * 0.09, leave)); const away = upright ? Math.max(17, 4.1 / (2 * HALF * camera.aspect)) : Math.max(9.4, 8 / (2 * HALF * camera.aspect)), shift = upright ? 0 : -0.40 * HALF * away * camera.aspect; look(shift + leaning.x * 0.3, 1.5 + leaning.y * 0.12, away, shift, upright ? 0.55 : 1.75, 0); }
  else { const i = s - 10; tint.value.copy(colors[i]).multiplyScalar(0.030); look(0, 1.35, 9.3, 0, 1.5, 0); }
}

// ---- drawing: what the ice mirrors, then the real thing, then the cut, glow around bright things, and film colors ---------------------------------------------------------------
const target = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), slim = { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, depthBuffer: true, samples: 4 }, whole = target(slim), quick = [target(slim), target(slim)], mixed = target({ ...slim, samples: 0, depthBuffer: false }), soft = [0, 1, 2].map(() => [target(), target()]);
function draw(to) {
  renderer.setRenderTarget(to); renderer.clear(); renderer.clippingPlanes = UNDER; world.scale.y = -1; floor.visible = false; wall.visible = true; const flying = chips.map((c) => c.visible); chips.forEach((c) => { c.visible = false; }); renderer.render(scene, camera);
  renderer.clippingPlanes = OVER; world.scale.y = 1; floor.visible = true; wall.visible = false; chips.forEach((c, i) => { c.visible = flying[i]; }); renderer.render(scene, camera); renderer.clippingPlanes = NONE;
}
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); sheet.frustumCulled = false; const paper = new THREE.Scene(); paper.add(sheet);
const pass = (uniforms, code) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: `varying vec2 at; ${code}` }), run = (material, to) => { sheet.material = material; renderer.setRenderTarget(to); renderer.render(paper, flat); };
// The cut. The old picture is split along one line (kind 0), along two (1) or around a circle (2). Its pieces move away, and the new picture is behind them.
const slice = pass({ from: { value: quick[0].texture }, to: { value: quick[1].texture }, aspect: { value: 1 }, kind: { value: 0 }, one: { value: new THREE.Vector2(1, 0) }, two: { value: new THREE.Vector2(0, 1) }, head: { value: 0 }, glow: { value: 0 }, slide: { value: 0 }, open: { value: 0 }, turn: { value: 0 }, fall: { value: 0 }, tint: { value: new THREE.Color() } }, `
  uniform sampler2D from, to; uniform float aspect, head, glow, slide, open, turn, fall; uniform int kind; uniform vec2 one, two; uniform vec3 tint; const float R = 0.30;
  vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); } float inside(vec2 p) { vec2 d = vec2(aspect, 1.0) * 0.5 - abs(p); return step(0.0, min(d.x, d.y)); } vec3 old(vec2 p) { return max(texture2D(from, p / vec2(aspect, 1.0) + 0.5).rgb, 0.0); }
  vec3 streak(float along, float off, float h) { float w = 0.0042 * sqrt(max(0.0, 1.0 - along * along)) + 0.0004, on = smoothstep(h, h - 0.06, along) * step(abs(along), 1.0); return (vec3(3.4) * exp(-off * off / (w * w)) + (tint * 1.6 + 0.25) * exp(-abs(off) * 34.0) * 0.55 * (1.0 - along * along)) * on * (1.0 + 2.5 * exp(-max(h - along, 0.0) * 5.0)); }
  void main() { vec2 p = (at - 0.5) * vec2(aspect, 1.0), nA = vec2(-one.y, one.x), nB = vec2(-two.y, two.x); vec3 c = max(texture2D(to, at).rgb, 0.0) * smoothstep(-0.15, 0.55, open); float px = 1.2 * fwidth(p.y), rim = 0.0;
    if (kind < 2) for (int i = 0; i < 4; i++) { if (kind == 0 && i > 1) break; float s = i % 2 == 0 ? 1.0 : -1.0, r = i < 2 ? 1.0 : -1.0; vec2 away = kind == 0 ? nA * s * open + one * s * slide : (nA * s + nB * r) * open * 0.80; away.y -= fall * (s < 0.0 ? 1.0 : 0.6);
        vec2 q = spin(p - away, -turn * s * (kind == 0 ? 1.0 : r)); float a = dot(q, nA) * s, b = kind == 0 ? 9.0 : dot(q, nB) * r, near = min(a, b), k = smoothstep(0.0, px, near) * inside(q); c = mix(c, old(q), k); rim += k * exp(-max(near, 0.0) * 70.0); }
    else { vec2 q = p / (1.0 + open * 2.0); float far = length(q); float k = smoothstep(R, R + px, far); c = mix(c, old(q), k); rim += k * exp(-max(far - R, 0.0) * 60.0); q = spin(p + vec2(0.0, fall * 1.5), turn * 2.2) / max(0.2, 1.0 - fall * 0.25); far = length(q); k = smoothstep(R, R - px, far); c = mix(c, old(q), k); rim += k * exp(-max(R - far, 0.0) * 60.0); }
    c += (tint + 0.12) * rim * 0.9 * step(0.0005, open + slide + fall) * (1.0 - smoothstep(0.35, 1.0, open)); float L = length(vec2(aspect, 1.0)) * 0.56;
    if (glow > 0.0) { if (kind < 2) { c += streak(dot(p, one) / L, dot(p, nA), head) * glow; if (kind == 1) c += streak(dot(p, two) / L, dot(p, nB), head - 0.9) * glow; } else { float a = fract(atan(p.x, p.y + 1e-6) / 6.28318 + 1.0) * 1.9 - 0.95; c += streak(a * 0.8, length(p) - R, head) * glow; } }
    gl_FragColor = vec4(clamp(c, 0.0, 60.0), 1.0); }`);      // clamp and max also catch what a graphics card can't work out: that turns black here instead of white
const bright = pass({ from: { value: null }, step_: { value: new THREE.Vector2() }, cut: { value: 1 } }, `uniform sampler2D from; uniform vec2 step_; uniform float cut; void main() { vec3 c = vec3(0.0); for (int i = 0; i < 9; i++) c += clamp(texture2D(from, at + step_ * vec2(i % 3 - 1, i / 3 - 1)).rgb, 0.0, 12.0); c /= 9.0; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * mix(1.0, smoothstep(0.75, 2.2, l), cut), 1.0); }`);
const blur = pass({ from: { value: null }, step_: { value: new THREE.Vector2() } }, `uniform sampler2D from; uniform vec2 step_; void main() { vec3 c = texture2D(from, at).rgb * 0.227; c += (texture2D(from, at + step_ * 1.385).rgb + texture2D(from, at - step_ * 1.385).rgb) * 0.316; c += (texture2D(from, at + step_ * 3.231).rgb + texture2D(from, at - step_ * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`);
const print = pass({ from: { value: null }, size: { value: new THREE.Vector2() }, small: { value: 0 }, a: { value: soft[0][0].texture }, b: { value: soft[1][0].texture }, c: { value: soft[2][0].texture }, flash: { value: 0 }, shade: { value: 1 }, time }, `uniform sampler2D from, a, b, c; uniform float flash, shade, time, small; uniform vec2 size; vec3 even(vec2 p) { vec3 c = max(texture2D(from, p).rgb, 0.0); return c / (1.0 + max(c.r, max(c.g, c.b))); }
  vec3 crisp(vec2 p) {                                                           // the smaller picture, made as big as the screen without getting soft (Catmull-Rom in five looks, and a little sharper on top)
    vec2 q = p * size, m = floor(q - 0.5) + 0.5, f = q - m, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2, l = (m - 1.0) / size, k = (m + w2 / w) / size, h = (m + 2.0) / size;
    vec3 up = even(vec2(k.x, l.y)), left = even(vec2(l.x, k.y)), mid = even(k), right = even(vec2(h.x, k.y)), down = even(vec2(k.x, h.y)); vec4 e = vec4(w.x * w0.y, w0.x * w.y, w3.x * w.y, w.x * w3.y); float all_ = w.x * w.y;
    vec3 c = (up * e.x + left * e.y + right * e.z + down * e.w + mid * all_) / (all_ + e.x + e.y + e.z + e.w); c += (c - (up + left + right + down) * 0.25) * 0.18; c = clamp(c, min(mid, min(min(up, down), min(left, right))), max(mid, max(max(up, down), max(left, right)))); return c / max(0.02, 1.0 - max(c.r, max(c.g, c.b))); }
  void main() { vec3 x = small > 1.5 ? crisp(at) : max(texture2D(from, at).rgb, 0.0); x += texture2D(a, at).rgb * 0.10 + texture2D(b, at).rgb * 0.09 + texture2D(c, at).rgb * 0.10; vec2 m = at - 0.5; x *= 1.0 - 0.45 * dot(m, m) * 1.4; x += texture2D(c, at).rgb * flash * 1.6; x *= 0.92 * shade;
    x = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); x = mix(x * 12.92, 1.055 * pow(max(x, 0.0031308), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, x)); x += (fract(sin(dot(gl_FragCoord.xy + fract(time) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014; gl_FragColor = vec4(x, 1.0); }`);
const most = () => Math.min(devicePixelRatio, 2); let sharp = Math.min(devicePixelRatio, 1.5), full = most() > 1.5, flash = 0, redraw = null;
const smaller = () => { const k = Math.min(1, sharp / most()), w = Math.round(canvas.width * k), h = Math.round(canvas.height * k); for (const t of [...quick, mixed]) { t.setSize(w, h); renderer.initRenderTarget(t); } };
function fit() { W = canvas.clientWidth; H = canvas.clientHeight; renderer.setPixelRatio(most()); renderer.setSize(W, H, false); const { width: w, height: h } = canvas, k = Math.min(1, 1.5 / most()); whole.samples = 2; if (most() > 1.5) { whole.setSize(w, h); renderer.initRenderTarget(whole); } smaller(); soft.forEach((p, i) => p.forEach((t) => t.setSize(Math.max(2, w * k >> (i + 2)), Math.max(2, h * k >> (i + 2))))); layout(); redraw?.(); }
function paint() {
  let big; if (!cut) { pose(state, age, -1); draw(big = full ? whole : quick[0]); } else { const { a, b, w, who, kind } = cut; pose(a, 9, w, who); draw(quick[0]); pose(b, w, -1); draw(quick[1]); split(w, kind, b); run(slice, big = mixed); }
  print.uniforms.from.value = big.texture; print.uniforms.size.value.set(big.width, big.height); print.uniforms.small.value = big.width === canvas.width ? 0 : cut ? 1 : 2; let from = big;
  soft.forEach(([one, two], i) => { bright.uniforms.from.value = from.texture; bright.uniforms.step_.value.set(0.42 / one.width, 0.42 / one.height); bright.uniforms.cut.value = i ? 0 : 1; run(bright, one); for (const [a, b, x, y] of [[one, two, 1 / one.width, 0], [two, one, 0, 1 / one.height]]) { blur.uniforms.from.value = a.texture; blur.uniforms.step_.value.set(x, y); run(blur, b); } from = one; });
  print.uniforms.flash.value = flash; run(print, null);
}

// ---- how each cut goes: [kind, angle in degrees, how much the pieces slide along the cut, how much they turn, how much they fall] -----------------------------------------------------
const LONG = 1.25, OPENS = 0.30, CUTS = { 10: [0, -34, 0.42, 0.10, 0.10], 11: [0, 84, 0, -0.42, 0.25], 12: [1, 0, 0, 0.35, 0.10], 13: [2, 0, 0, 1, 1], 3: [0, 7, 0.10, 0.05, 0.25] };
function split(w, [kind, angle, slide, turn, fall], b) {
  const s = slice.uniforms, e = part(w, 0.36, 0.98), go = e * e * (3 - 2 * e), a = kind === 1 ? Math.atan2(0.86, camera.aspect) : rad(angle); s.aspect.value = camera.aspect; s.kind.value = kind; s.one.value.set(Math.cos(a), Math.sin(a)); s.two.value.set(Math.cos(a), -Math.sin(a)); s.tint.value.copy(colors[b > 9 ? b - 10 : 3]);
  s.head.value = part(w, 0.20, kind === 1 ? 0.36 : 0.30) * (kind === 1 ? 3.2 : 2.3) - 1.1; s.glow.value = smoothstep(w, 0.19, 0.21) * (1 - smoothstep(w, 0.42, 0.72)); const nudge = 0.012 * smoothstep(w, 0.30, 0.34); s.slide.value = slide * go + nudge * (slide ? 1 : 0); s.open.value = nudge * 0.35 + (kind === 2 ? 1.35 : kind === 1 ? 1.05 : 0.95) * go * go; s.turn.value = turn * go; s.fall.value = fall * go * go * (kind === 2 ? 1 : 1.2);
}

// ---- the pages are normal text and not part of the 3D picture, so they are cut on their own: copies of the old page fly away with the pieces, and a new page only shows where the cut is open -----------------
// The copies are made once. They and the next page lie ready before they are needed (there, but too faint to see), so nothing stutters when a cut begins.
const OUT = { 10: CUTS[11], 11: CUTS[12], 12: CUTS[13], 13: CUTS[3] }, torn = pages.map(() => { const e = document.createElement("div"); e.className = "torn"; e.inert = true; document.body.append(e); return e; });      // OUT: how each page is cut
function pieces(kind) {                                                         // the same pieces as in "slice": outlines [x, y] with the middle of the screen at 0 and its height as 1, and how far each one has moved
  const { one: { value: one }, two: { value: two }, open: { value: open }, slide: { value: slide }, turn: { value: turn }, fall: { value: fall } } = slice.uniforms, w = camera.aspect / 2, nA = [-one.y, one.x], nB = [-two.y, two.x];
  if (kind === 2) { const ring = Array.from({ length: 72 }, (_, i) => [0.30 * Math.cos(i / 36 * Math.PI), 0.30 * Math.sin(i / 36 * Math.PI)]); return [{ points: ring, hole: true, x: 0, y: 0, turn: 0, size: 1 + open * 2 }, { points: ring, x: 0, y: -fall * 1.5, turn: -turn * 2.2, size: Math.max(0.2, 1 - fall * 0.25) }]; }
  const side = (list, n, s) => list.flatMap((p, i) => { const q = list[(i + 1) % list.length], a = (p[0] * n[0] + p[1] * n[1]) * s, c = (q[0] * n[0] + q[1] * n[1]) * s, k = a / (a - c); return [...(a >= 0 ? [p] : []), ...(a * c < 0 ? [[p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]] : [])]; }), box = [[-w, -0.5], [w, -0.5], [w, 0.5], [-w, 0.5]];
  return [[1, 1], [-1, 1], [1, -1], [-1, -1]].slice(0, kind ? 4 : 2).map(([s, r]) => { const half = side(box, nA, s), way = (i) => kind ? (nA[i] * s + nB[i] * r) * open * 0.8 : nA[i] * s * open + (i ? one.y : one.x) * s * slide; return { points: kind ? side(half, nB, r) : half, x: way(0), y: way(1) - fall * (s < 0 ? 1 : 0.6), turn: turn * s * (kind ? r : 1), size: 1 }; });
}
const line = (points) => "M" + points.map(([x, y]) => `${((x + camera.aspect / 2) * H).toFixed(1)} ${((0.5 - y) * H).toFixed(1)}`).join("L") + "Z", all_ = () => `M0 0H${W}V${H}H0Z`;
function tear() {                                                               // makes the copies, again for every new size of the window
  pages.forEach(({ article }, i) => { split(0, OUT[i + 10], 3); torn[i].replaceChildren(...pieces(OUT[i + 10][0]).map(({ points, hole }) => { const c = article.cloneNode(true); for (const name of ["id", "class", "inert"]) c.removeAttribute(name); c.className = article.classList.contains("wide") ? "wide" : ""; c.style.clipPath = `path(evenodd, "${hole ? all_() : ""}${line(points)}")`; return c; })); });
}
const lower = (i, y) => { for (const c of torn[i].children) c.firstElementChild.style.transform = `translate3d(0, ${-y.toFixed(2)}px, 0)`; };      // the text of the copies, that many pixels up
const moved = ({ points, x, y, turn, size }) => { const c = Math.cos(turn) * size, s = Math.sin(turn) * size; return points.map(([a, b]) => [a * c - b * s + x, a * s + b * c + y]); };
function tearing() {                                                            // for every picture of a cut
  const { a, b, kind: [kind] } = cut, now_ = pieces(kind);
  if (a > 9) now_.forEach((p, i) => { torn[a - 10].children[i].style.transform = `translate(${(p.x * H).toFixed(1)}px, ${(-p.y * H).toFixed(1)}px) rotate(${(-p.turn).toFixed(4)}rad) scale(${p.size.toFixed(4)})`; });
  if (b > 9) pages[b - 10].article.style.clipPath = `path(evenodd, "${now_[0].hole ? "" : all_()}${now_.map((p) => line(moved(p))).join("")}")`;
}
function whole_() { for (const p of pages) p.article.style.clipPath = ""; for (const t of torn) for (const c of t.children) c.style.transform = ""; }

// ---- the way down. The intro (the name, the swords, the apps racing around them) rolls by itself. After it this is a normal page, and what somebody sees only depends on how far they have scrolled -----------
// Every part takes some of the way (1 is the height of the window). In every part something moves, so scrolling never does nothing.
const WAY = [["drop", 0.9], ["swords", 0.2], ["rise", 1.2], ["apps", 0.12], ["cut", 0.7, 2, 10], ["page", 0.25, 10], ["cut", 0.65, 10, 11], ["page", 0.25, 11], ["cut", 0.65, 11, 12], ["page", 0.25, 12], ["cut", 0.65, 12, 13], ["page", 0.25, 13], ["cut", 0.75, 13, 3], ["end", 0.3]];
const ORDER = [0, 1, 2, 10, 11, 12, 13, 3], SOFT = 0.07, HIT = 3 * GAP + FALL;      // SOFT: a mouse wheel moves in steps, so the picture follows it within a blink
const begin = (a) => a > 2 ? 0.19 : 0.06, first = 0.55;                         // where in a cut its part begins, and how much of the first part belongs to the falling swords
const HOLD = 1.2, ROLL = { drop: 2.2, swords: 0.5, rise: 3 };                      // the intro in seconds: how long the name stands there, and how long each part takes
let legs = [], total = 0, pos = 0, state = 0, age = 9, cut = null, leap = null, shake_ = [], touched = -1e9, rolled = 0, held = 0, rewind = false, touching = false;      // rolled: how far the intro has come by itself. The place is always that plus the scrolling, so scrolling moves the intro along too
const slides = PROJECTS.map(() => -1), slide = (i, y) => { if (slides[i] === y) return; slides[i] = y; pages[i].sheet.style.transform = `translate3d(0, ${-y.toFixed(2)}px, 0)`; };      // the text of a page, that many pixels up
const leg = (kind, a) => legs.find((l) => l.kind === kind && (a === undefined || l.a === a)), start = (s) => s === 0 ? 0 : s === 2 ? leg("apps").from + 1 : s === 3 ? leg("end").from + leg("end").len : leg("page", s).from + 1;

const down = () => Math.max(0, scrollY), aim = () => clamp(rolled + down(), 0, total), length = () => { document.body.style.height = `${total - rolled + H}px`; };
function put(to, y = 0) { rolled = Math.min(to, start(2)); held = 0; rewind = false; length(); scrollTo(0, to - rolled + y); }      // go to a place: up to the four apps that is the intro, and the rest is scrolling
const rolling = () => rolled + down() < start(2) - 0.5;
function roll(dt) {
  const end = start(2), y = down(); if (rewind && !y) { rolled = Math.max(0, rolled - end / 0.9 * dt); if (!rolled) { rewind = false; held = 0; } return; } rewind = false;
  if (rolling()) { if (rolled + y < 1 && (held += dt) < HOLD) return; const l = legs.find((l) => rolled + y < l.from + l.len); rolled = Math.min(end - y, calm.matches ? end : rolled + l.len / (ROLL[l.kind] ?? 0.1) * dt); if (!rolling()) length(); }
  else if (rolled < end - 0.5 && pos >= end - 0.5 && !touching && performance.now() - touched > 300) put(pos);      // somebody scrolled during the intro: from now on the page begins at the four apps for them too
}
function measure() {                                                            // how long everything is. When the window changes, the same thing stays in view
  if (isPlain()) return; const old = legs.find((l) => pos < l.from + l.len) ?? legs.at(-1), share = old ? (pos - old.from) / old.len : 0; let from = 0;
  legs = WAY.map(([kind, k, a, b], n) => { const len = k * H + (kind === "page" ? Math.max(0, pages[a - 10].sheet.offsetHeight - H) : 0), l = { kind, a, b, n, from, len }; from += len; return l; }); total = from; length(); tear(); pages.forEach((p, i) => lower(i, leg("page", i + 10).len));
  if (old) { const l = legs[old.n]; pos = l.from + l.len * clamp(share, 0, 1); const wait = held; put(leap ? start(leap.to) : pos); held = wait; if (!leap) locate(); }
  const film = (t) => t < HIT ? t / HIT * first : first + (t - HIT) / (DONE - HIT) * (1 - first), at = (kind, k) => leg(kind).from + leg(kind).len * k, bang = () => { shake = 1; };      // what can be heard and felt at which place
  shake_ = [[at("drop", film(broken(0))), smash], ...[0, 1, 2, 3].map((i) => [at("drop", film(i * GAP + FALL)), i < 3 ? bang : () => { bang(); hit(); flash = calm.matches ? 0 : 0.16; }]), [at("rise", BREAK / RISEN), () => { shake = 0.7; smash(); }], ...legs.filter((l) => l.kind === "cut").map((l) => [l.from + l.len * (0.29 - begin(l.a)) / (0.99 - begin(l.a)), smash])];
}
function open_(c) { const same = c && cut && c.a === cut.a && c.b === cut.b; if (same) { cut.w = c.w; return; } whole_(); cut = c && { ...c, kind: c.a > 9 ? OUT[c.a] : CUTS[c.b], who: c.a <= 2 && c.b > 9 ? c.b - 10 : 9 }; }
function locate() {                                                             // what there is to see at this place
  const l = legs.find((l) => pos < l.from + l.len) ?? legs.at(-1), p = clamp((pos - l.from) / l.len, 0, 1), { kind, a, b } = l, after = (k) => legs[l.n].from > leg(k).from ? 1 : kind === k ? p : 0;
  drop = kind === "drop" ? (p < first ? p / first * HIT : HIT + (p - first) / (1 - first) * (DONE - HIT)) : DONE; rise = after("rise") * RISEN; past = [after("swords"), after("apps")];
  if (kind === "cut") { if (a > 9) slide(a - 10, leg("page", a).len); if (b > 9) slide(b - 10, 0); state = a; open_({ a, b, w: begin(a) + p * (0.99 - begin(a)) }); return; }
  open_(null); state = kind === "drop" ? (drop > 0 ? 1 : 0) : kind === "swords" ? 1 : kind === "page" ? a : kind === "end" ? 3 : 2; age = kind === "end" ? 0.99 + p * 1.1 : 9; if (kind === "page") slide(a - 10, pos - l.from);
}
function jump(to) {                                                             // a click goes somewhere directly, with one cut: 0 the name, 2 the four apps, 10 to 13 a page
  if (leap || isPlain()) return; const here = cut ? (cut.w > 0.6 ? cut.b : cut.a) : state, y = start(to); if (here <= 2 && to <= 2) { if (to || calm.matches) return put(y); put(Math.min(pos, start(2))); rewind = true; return; } if (here === to) return scrollTo({ top: y - rolled, behavior: calm.matches ? "auto" : "smooth" });
  const back = ORDER.indexOf(to) < ORDER.indexOf(here), [a, b] = back ? [to, here] : [here, to]; if (to <= 2) [drop, rise, past] = to ? [DONE, RISEN, [1, 0]] : [0, 0, [0, 0]]; if (to > 9) slide(to - 10, 0); open_(null); state = a; age = 9; const from = a > 2 ? 0.17 : 0; open_({ a, b, w: back ? LONG : from }); if (a > 9) lower(a - 10, slides[a - 10]); leap = { a, to, from, way: back ? -1 : 1 }; put(y);
}
function advance(dt) {
  if (leap) { const was = cut.w; cut.w = clamp(was + dt * 1.35 * leap.way * (calm.matches ? 2.2 : 1), leap.from, LONG); if (was < 0.29 && cut.w >= 0.29) smash(); whoosh(calm.matches ? 0 : 0.9 * hill(part(cut.w, 0.10, 0.45))); if (leap.way > 0 ? cut.w < LONG : cut.w > leap.from) return; const { a, to } = leap; leap = null; if (a > 9) lower(a - 10, leg("page", a).len); pos = start(to); locate(); if (focus) (to > 9 ? pages[to - 10].article : to === 2 ? labels[read] : null)?.focus({ preventScroll: true }); return; }
  roll(dt); const was = pos, to = aim(); pos = calm.matches || Math.abs(to - pos) < 0.4 ? to : pos + (to - pos) * (1 - Math.exp(-dt / SOFT)); if (pos !== was || !legs.placed) { legs.placed = true; locate(); }
  for (const [y, act_] of shake_) if (was < y && pos >= y) act_(); const speed = Math.abs(pos - was) / Math.max(dt, 0.004) / H; whoosh(calm.matches || state > 9 && !cut ? 0 : 0.9 * (rolling() && pos > was ? 0.8 : Math.min(1, speed * 0.6)) * (cut ? hill(part(cut.w, 0.06, 0.6)) : rise ? hill(part(rise, 0, 1.4)) : drop < 0.6 ? 0.6 : 0));      // the faster somebody scrolls, the louder the air. In the intro it's always the same
}

// ---- the text on top ----------------------------------------------------------------------------------------------------------------------------------------------------
let focus = false, read = 0, dirty = 3;
function text() {
  const w = cut ? cut.w : 0, open = w > OPENS, names = state <= 2 && (!cut || w < 0.10) && rise > 1.2, on = (e, yes) => e.classList.toggle("on", !!yes), page = cut ? (w > 0.6 ? cut.b : cut.a) : state; if (page > 9) read = page - 10;
  on($("#pick"), names); labels.forEach((l) => on(l, names)); if (names) tags(); on($("#end"), cut ? cut.b === 3 && w > 0.9 : state === 3);
  document.body.classList.toggle("free", rise > 1.2 && state > 1 || !!cut); document.body.classList.toggle("reading", cut ? cut.a > 9 && w < 0.42 || cut.b > 9 && w > 0.8 : state > 9); menu.forEach((m, i) => { if ((i === page - 10) !== m.hasAttribute("aria-current")) i === page - 10 ? m.setAttribute("aria-current", "true") : m.removeAttribute("aria-current"); });
  const n = (legs.find((l) => pos < l.from + l.len) ?? legs.at(-1)).n, soon = legs.slice(Math.max(0, n - 1), Math.max(n, 2) + 3), ready = (e, now_, next) => { on(e, now_); e.classList.toggle("near", !now_ && next); if (e.inert === !!now_ && e.id) e.inert = !now_; };      // what is needed in the parts around this one
  pages.forEach((p, i) => { const s = i + 10; ready(p.article, cut ? s === cut.a && !open || s === cut.b && open : state === s, over[i] || soon.some((l) => l.a === s || l.b === s)); ready(torn[i], cut && s === cut.a && open, soon.some((l) => l.kind === "cut" && l.a === s)); });
}
function tags() {                                                            // the names under the swords. The whole sword can be clicked, and the screens next to it
  const spot = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }; labels.forEach((l, i) => { const [x, z] = SPOTS[i], [X] = spot(x, 0, z), [, bottom] = spot(x, 0, upright ? z + 0.95 : 1.65), [, top] = spot(x, (HEAD - TIP - DEEP) * SIZE, z), wide = upright ? Math.max(W * 0.27, 124) : W * 0.20, [a, b] = CELLS[i].map(({ x, y, z }) => spot(x, y, z)[0]), M = upright ? X : (X + b) / 2, from = Math.min(M - wide / 2, a), to = Math.max(M + wide / 2, b);
    l.style.transform = `translate(${from.toFixed(1)}px, ${top.toFixed(1)}px)`; l.style.width = (to - from).toFixed(0) + "px"; l.style.padding = `${(bottom - top).toFixed(0)}px ${(to - M - wide / 2).toFixed(0)}px 0 ${(M - wide / 2 - from).toFixed(0)}px`; });
}

// ---- clicks. The Back button of the browser closes a page that was opened with a click ----------------------------------------------------------------------------------------
const clicked = (e, act) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); focus = !e.detail; act(); };
const visit = (i) => { if (leap) return; history[history.state?.page >= 0 ? "replaceState" : "pushState"]({ page: i }, ""); jump(i + 10); }, leave = () => { if (history.state?.page >= 0) history.back(); else jump(2); };
labels.forEach((l, i) => { l.addEventListener("click", (e) => clicked(e, () => visit(i))); for (const [n, on] of [["pointerenter", 1], ["focus", 1], ["pointerleave", 0], ["blur", 0]]) l.addEventListener(n, () => { over[i] = on; }); });
menu.forEach((m, i) => { m.addEventListener("click", (e) => clicked(e, () => visit(i))); m.addEventListener("pointerenter", () => { over[i] = 1; }); m.addEventListener("pointerleave", () => { over[i] = 0; }); });
pages.forEach((p) => { p.back.addEventListener("click", (e) => clicked(e, leave)); p.article.addEventListener("focusin", (e) => { if (e.target === p.article || leap || cut) return; const { top, bottom } = e.target.getBoundingClientRect(); if (bottom > H - 24) scrollBy(0, bottom - H + 60); else if (top < 90) scrollBy(0, top - 110); }); });      // somebody who uses the Tab key always sees where they are
$("#skip").addEventListener("click", (e) => clicked(e, () => { if (leap) return; put(start(2)); pos = aim(); locate(); }));
$("h1 a").addEventListener("click", (e) => clicked(e, () => jump(0)));
addEventListener("popstate", (e) => { const i = e.state?.page ?? -1; if (i >= 0) jump(i + 10); else if (state > 2 || cut) jump(2); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && (state > 2 || cut)) leave(); });
addEventListener("scroll", () => { touched = performance.now(); }, { passive: true }); for (const n of ["touchstart", "touchend", "touchcancel"]) addEventListener(n, (e) => { touching = e.touches.length > 0; }, { passive: true });

// ---- every picture --------------------------------------------------------------------------------------------------------------------------------------------------------
const mouse = new THREE.Vector2(); addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && !calm.matches) mouse.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); });
addEventListener("resize", () => { if (isPlain()) return; if (canvas.clientWidth !== W || canvas.clientHeight !== H || renderer.getPixelRatio() !== most()) { fit(); measure(); } }); redraw = () => { dirty = 3; }; fit(); const keep = keepFluent(sharp, (v) => { sharp = v; smaller(); }, Math.min(1, sharp * 0.8)); let before = performance.now(), late = 0;
goPlain = () => { if (isPlain()) return; const i = (cut ? cut.b : state) - 10; renderer.setAnimationLoop(null); whole_(); document.body.classList.add("plain"); for (const p of pages) p.article.inert = false; $("#end").inert = false; if (pages[i]) pages[i].article.scrollIntoView(); else scrollTo(0, 0); };
function frame(ms) {                                                            // one late picture is a hiccup and only counts a little. When all of them are late, everything still takes as long as it should
  const gap = (ms - before) / 1000, dt = Math.min(gap, Math.max(0.1, late), 1), moving = !!leap || pos !== aim() || ms - touched < 140; full = keep(ms - before, moving) && most() > 1.5 && !moving; before = ms; late = gap; now += dt; time.value = 40 + now; flash *= Math.exp(-dt * 7); shake *= Math.exp(-dt * 9); leaning.lerp(mouse, 1 - Math.exp(-dt / 0.25)); lift.forEach((l, i) => { lift[i] += (over[i] - l) * (1 - Math.exp(-dt / 0.08)); });
  advance(dt); if (state < 10 || cut || dirty > 0) { paint(); dirty = state > 9 && !cut ? dirty - 1 : 3; } text(); if (cut) tearing();
}
{ const seen = []; pose(1, 9, -1); scene.traverse((o) => { seen.push([o, o.visible]); o.visible = true; }); renderer.setRenderTarget(quick[0]); for (const planes of [UNDER, OVER]) { renderer.clippingPlanes = planes; await renderer.compileAsync(scene, camera); renderer.render(scene, camera); } renderer.clippingPlanes = NONE; for (const [o, seen_] of seen) o.visible = seen_; drop = DONE; rise = RISEN; cut = { a: 2, b: 10, w: 0.5, who: 0, kind: CUTS[10] }; paint(); cut = null; drop = rise = 0; }      // build everything before the first scroll, so nothing stutters
history.scrollRestoration = "manual"; history.replaceState(null, "", location.pathname + location.search); scrollTo(0, 0);      // it always starts with the name, also after a refresh
document.body.classList.remove("wait"); measure(); { const watch = new ResizeObserver(() => { if (legs.some((l) => l.kind === "page" && Math.abs(l.len - 0.25 * H - Math.max(0, pages[l.a - 10].sheet.offsetHeight - H)) > 1)) measure(); }); pages.forEach((p) => watch.observe(p.sheet)); } $("#home").classList.remove("on"); if (!isPlain()) renderer.setAnimationLoop(frame);
