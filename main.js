// Four swords, one for every app. First the name, then the first scroll drops the swords through it and into the ice. After that, every step cuts the screen open: a preview of the first project, its whole page, the preview of the next one, and so on.
import * as THREE from "three";
import { noise } from "./ice.js";
import { makeName, nameSize, shades } from "./name.js";
import { makeSwords, makeChips, makeCracks, loadParts, TIP, HEAD } from "./blade.js";
import { PROJECTS } from "./projects.js";
import { smash, hit, whoosh } from "./sound.js";
import { pages, labels, menu } from "./pages.js";
import { keepFluent } from "./sharpness.js";

const NAME = "yesyesyesyesone";                                               // the name on the home screen: change it here (and in index.html)

const { clamp, lerp, smoothstep, degToRad: rad } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), part = (x, a, b) => clamp((x - a) / (b - a), 0, 1), hill = (x) => Math.sin(Math.PI * clamp(x, 0, 1)), calm = matchMedia("(prefers-reduced-motion: reduce)"), $ = (q) => document.querySelector(q);
const plain = (e) => { document.body.classList.add("plain"); throw e; };       // when 3D doesn't work or something can't be loaded, there are still the four pages
const canvas = $("canvas"); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); } catch (e) { plain(e); }
canvas.addEventListener("webglcontextrestored", () => performance.now() > 10000 ? location.reload() : document.body.classList.add("plain"));      // after a long sleep the graphics chip can forget everything. Then the page starts again
renderer.autoClear = false; const OVER = [new THREE.Plane(V(0, 1, 0), 0)], UNDER = [new THREE.Plane(V(0, -1, 0), 0)], NONE = [];
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(29, 1, 0.1, 90), HALF = Math.tan(rad(14.5)), world = new THREE.Group(), floor = new THREE.Group(); scene.add(world, floor);      // world: everything the ice mirrors. floor: the ice and what lies on it
const key = new THREE.DirectionalLight("#ffffff", 2.2), back = new THREE.DirectionalLight("#cfe2ff", 1.6); key.position.set(-2, 3, 4); back.position.set(3, 1, -3); scene.add(new THREE.HemisphereLight("#ffffff", "#33363e", 0.4), key, back);

// ---- black ice, and the dark behind it -----------------------------------------------------------------------------------------------------------
const time = { value: 0 }, tint = { value: new THREE.Color() }, pools = { value: PROJECTS.map(() => V()) }, colors = PROJECTS.map((p) => new THREE.Color(p.color)), middle = V();
const wall = new THREE.Mesh(new THREE.PlaneGeometry(190, 90), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { noise, time, tint }, vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform vec3 tint; uniform float time; varying vec3 vAt; void main() { float mist = texture(noise, vec3(vAt.xy * vec2(0.016, 0.03), time * 0.006)).r; gl_FragColor = vec4(vec3(0.0030, 0.0036, 0.0050) + tint * (0.25 + 1.5 * mist) * exp(-abs(vAt.y) * 0.26) * exp(-pow(vAt.x / 14.0, 2.0)), 1.0); }` })); wall.renderOrder = -10; wall.frustumCulled = false; scene.add(wall);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { noise, pools, middle: { value: middle }, colors: { value: colors } }, vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform vec3 pools[4], colors[4], middle; varying vec3 vW;
    void main() { vec3 eye = normalize(cameraPosition - vW); vec2 q = vW.xz; float a = texture(noise, vec3(q * 0.11, 0.3)).r, b = texture(noise, vec3(q * 0.63, 0.6)).r, g = texture(noise, vec3(q * 3.1, 0.1)).r, mirror = 0.05 + 0.95 * pow(1.0 - clamp(eye.y, 0.0, 1.0), 5.0);
      float frost = clamp(smoothstep(0.49, 0.66, a * 0.6 + b * 0.4) * (0.35 + 1.1 * g), 0.0, 1.0), hair = (1.0 - smoothstep(0.0, 0.03, texture(noise, vec3(q * 0.33, 0.85)).g)) * smoothstep(0.42, 0.62, b); vec3 light = vec3(0.0);
      for (int i = 0; i < 4; i++) { float d = distance(q, pools[i].xy); light += colors[i] * pools[i].z * (0.55 * exp(-d * d * 1.3) + 0.16 * exp(-d * 1.1)); }      // the light in the cracks shines through the ice around them
      vec3 c = vec3(0.0030, 0.0036, 0.0050) + light * (0.09 + 0.30 * frost + 0.35 * hair) + frost * vec3(0.007, 0.0085, 0.011) + hair * 0.012; gl_FragColor = vec4(c, (1.0 - mirror * mix(0.55, 0.16, frost)) * smoothstep(27.0, 10.0, distance(vW, middle))); }` })); ground.renderOrder = 1; floor.add(ground);

// ---- the swords, their cracks, and the screens of the apps ---------------------------------------------------------------------------------------------
const parts = await loadParts("./parts.gz").catch(plain), swords = makeSwords(renderer, parts, PROJECTS.map((p) => p.tones)), cracks = PROJECTS.map((p, i) => makeCracks(p.color, p.tones, 23 + i * 101)), chips = PROJECTS.map((p) => makeChips(p.color, 150));
swords.forEach((s) => world.add(s, s.userData.crystals)); floor.add(...cracks); scene.add(...chips);
// The last step of the picture (film colors, see "print") changes every color. This is that step backwards, so a screenshot comes out in its own colors.
const UNFILM = "vec3 unfilm(vec3 y) { y = min(y, 0.80); vec3 a = 2.51 - 2.43 * y, b = 0.59 * y - 0.03; return (b + sqrt(b * b + 0.56 * a * y)) / (1.84 * a); }";
const screens = pages.map(({ size: [w, h], img }) => { const tall = Math.min(3.35, Math.sqrt(7.4 * h / w)), wide = tall * w / h, s = new THREE.Group(), own = { picture: { value: null }, on: { value: 0 } }; s.userData = { own, wide, tall };
  const face = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.ShaderMaterial({ uniforms: own, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `uniform sampler2D picture; uniform float on; varying vec2 vUv; ${UNFILM} void main() { gl_FragColor = vec4(unfilm(texture2D(picture, vUv).rgb) * on + 0.002, 1.0); }` })); face.position.set(0, tall / 2 + 0.05, 0.031);
  const body = new THREE.Mesh(new THREE.BoxGeometry(wide + 0.05, tall + 0.05, 0.06), new THREE.MeshStandardMaterial({ color: "#1a1d24", metalness: 1, roughness: 0.3, envMap: swords[0].userData.room, envMapIntensity: 0.6 })); body.position.y = tall / 2 + 0.05; s.add(body, face); world.add(s);
  const load = async (n = 1) => { try { await img.decode(); } catch (e) { if (n > 5) return; await new Promise((go) => setTimeout(go, 400 * n)); return load(n + 1); } const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; renderer.initTexture(t); own.picture.value = t; own.on.value = 1; }; load(); return s; });

// ---- the name: one "yes" for every sword ------------------------------------------------------------------------------------------------------------------
const word = new THREE.Group(), lamp = { value: V(-0.35, 0.55, -0.75).normalize() }, ground_ = { value: 0 }, title = PROJECTS.map(() => ({ smash: { value: 0 }, middle: { value: 0 }, span: { value: 1 }, ground: ground_, time, sun: lamp, hit: { value: V(0, 1, 0) }, shade: { value: 1.25 } })); world.add(word);

// ---- where things stand ----------------------------------------------------------------------------------------------------------------------------------------
const SIZE = 0.75, DEEP = 0.62, LEAN = [5, -3, 4, -6].map(rad); let upright = false, far = 9.3, near = 9, high = 1.35, SPOTS = [], shape = "";
// Every project is seen from its own side. [turn around the sword, height of the camera, distance, where the sword is on the screen (-1 to 1), the screen of the app: x, z, turn]
const VIEWS = [[0.16, 1.15, 9.0, 0.12, 1.42, -1.25, -0.30], [-0.20, 2.1, 9.2, 0.10, 1.95, -1.15, -0.24], [0.10, 0.62, 9.0, 0.02, 1.62, -1.5, -0.20], [-0.26, 1.5, 9.3, 0.00, 2.75, -1.45, -0.16]], BUNCH = [[-0.52, 0.02, 13], [0.20, -0.42, -4], [0.66, 0.10, -16], [0.04, 0.44, 4]];
function layout() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); upright = camera.aspect < 1; far = Math.max((upright ? 4.3 : 8.7) / (2 * HALF * camera.aspect), upright ? 17.5 : 10.3); near = upright ? 12 : 9; high = upright ? 9.2 : 1.35;
  const rows = upright ? NAME.match(/.{1,6}/g) : [NAME], tall = 2 * HALF * near * camera.aspect * 0.84 / nameSize(rows, 1).wide, y = nameSize(rows, tall).high / 2 + tall * 0.082, step = (nameSize(["xx"], tall).wide - nameSize(["x"], tall).wide), now_ = [rows.join(), tall.toFixed(3)].join();
  const out_ = clamp(HALF * camera.aspect * (8.3 * high + far * (far - 3.1)) / Math.hypot(8.3, far) - 0.8, 0.9, 1.9); SPOTS = upright ? [[-1.15, -4.6], [1.15, -4.6], [-out_, 3.1], [out_, 3.1]] : [-3, -1, 1, 3].map((n, i) => [n * Math.min(1.02, 0.125 * 2 * HALF * far * camera.aspect), i % 3 ? -0.3 : 0.1]);
  title.forEach((t, i) => { t.middle.value = upright ? (i % 2 ? 1.5 : -1.5) * step : clamp(SPOTS[i][0], (i * 3 - 7) * step, (i < 3 ? i * 3 - 5 : 7) * step); t.span.value = upright || i < 3 ? 2 * step : 4 * step; }); word.position.set(0, y, 0); ground_.value = -y; word.userData.step = step;
  if (now_ !== shape) { shape = now_; word.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); word.clear(); word.add(makeName(rows, tall, title, { parts: PROJECTS.map((p) => shades(p.color)) })); }
}

// ---- one sword at one place. T: seconds since it began to fall (a big number: it has been there for long). leave: seconds since somebody pulled at it, or -1 ---------------
const FALL = 0.24, PULL = 0.10, q1 = new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), v = V(), lift = [0, 0, 0, 0], over = [0, 0, 0, 0], out = (x) => 1 - (1 - x) ** 3; let now = 0, shake = 0, leaning = new THREE.Vector2();
function act(i, x, z, lean, T, leave = -1, start = 4.4, power = 1) {
  const s = swords[i], { crystals, glow, turn } = s.userData, c = cracks[i], h = chips[i], after = T - FALL, pulled = leave - PULL, still = calm.matches ? 0 : now, up = (after < 0 ? start * (1 - (Math.max(0, T) / FALL) ** 1.4) : 0) + (pulled > 0 ? 9 * (pulled / 0.16) ** 2 : 0) + 0.12 * lift[i];
  s.visible = T > 0 && up < 9; s.scale.setScalar(SIZE); s.quaternion.setFromAxisAngle(Z, lean + (after > 0 ? 0.05 * Math.exp(-after * 8) * Math.sin(after * 44) : 0) + (leave >= 0 && pulled < 0 ? 0.03 * Math.sin(leave * 190) : 0)).multiply(q1.setFromAxisAngle(Y, -0.25 + 0.16 * Math.sin(still * 0.6 + i * 1.6) + 0.35 * lift[i] + (pulled > 0 ? pulled * 14 : 0)));
  s.position.set(x, up - DEEP * SIZE, z).sub(v.set(0, TIP * SIZE, 0).applyQuaternion(s.quaternion)); glow.value = 0.05 + 0.35 * lift[i]; turn(still * 0.12 + leaning.x * 0.9 + i);
  crystals.visible = after > 0; crystals.position.set(x, 0, z); crystals.scale.set(1, 1 - Math.exp(-after * 9) * Math.cos(after * 20), 1); c.visible = after > 0; c.position.set(x, 0.004, z); c.userData.grow.value = out(part(after, 0, 0.7)); c.userData.time.value = still; const bright = power * (1 + 0.9 * lift[i] + 1.6 * Math.exp(-Math.max(0, after) * 5) + (pulled > 0 ? 1.4 * Math.exp(-pulled * 5) : 0)); c.userData.power.value = bright; pools.value[i].set(x, z, after > 0 ? bright * c.userData.grow.value : 0);
  const since = leave >= PULL ? pulled : after; h.visible = since > 0 && since < 1 && !calm.matches; h.position.set(x, 0.02, z); h.userData.since.value = since; if (since > 0) shake = Math.max(shake, Math.exp(-since * 9));
}
const jolt = (k) => calm.matches ? 0 : 0.045 * shake * Math.sin(now * k);
function look(x, y, z, ax, ay, az) { camera.position.set(x + jolt(93), y + jolt(81), z); camera.lookAt(ax + jolt(67) * 0.5, ay, az); camera.updateMatrixWorld(); middle.set(ax, 0, az); wall.quaternion.setFromAxisAngle(Y, Math.atan2(x - ax, z - az)); wall.position.set(ax, 0, az).addScaledVector(v.set(ax - x, 0, az - z).normalize(), 22); }
const overview = (d) => { const k = smoothstep(d, 0, 0.8), mix = (a, b) => a + (b - a) * k; look(leaning.x * 0.35, mix(upright ? 1.7 : 0.8, high) + leaning.y * 0.12, mix(near, far), 0, mix(upright ? 0.75 : 0.12, upright ? 0.9 : 1.3), 0); };      // it starts close to the name and backs away while the swords fall

// ---- what the picture shows. s: 0 the name, 1 the four swords, 2 to 5 a project, 6 the end, 10 to 13 the page of a project. t: seconds since it opened. leave: seconds since it was left, or -1 -----
const GAP = 0.12, DONE = 1.5, LAND = 0.62, cold = new THREE.Color(0.012, 0.015, 0.022);      // GAP: from one falling sword to the next. LAND: when the sword of a new project begins to fall
function pose(s, t, leave, who) {
  for (const o of [...swords, ...swords.map((s) => s.userData.crystals), ...cracks, ...chips, ...screens, word]) o.visible = false; pools.value.forEach((p) => p.setZ(0)); shake = 0; const wait = calm.matches ? 9 : t;
  if (s <= 1) {
    tint.value.copy(cold); word.visible = drop < 1.35; if (word.visible) { title.forEach((o, i) => { o.smash.value = Math.max(0, drop - i * GAP - 0.17) * 1.25; }); }
    SPOTS.forEach(([x, z], i) => act(i, x, z, LEAN[i], drop - i * GAP, who === i || who === 9 ? leave : -1, upright ? 6.5 : 4.4)); overview(drop); cracks.forEach((c) => c.scale.set(1, 1, 0.72));
    if (drop < 1.2) { const n = upright ? 1.5 : 1, w = word.userData.step; pools.value.forEach((p, i) => { if (!p.z) p.set((upright ? (i % 2 ? 1.5 : -1.5) : i < 3 ? i * 3 - 6 : 4.5) * w, 0.1, 0.55 * n * (1 - part(drop, i * GAP + 0.1, i * GAP + 0.5))); }); } }
  else if (s < 6) { cracks[s - 2].scale.set(1, 1, 1); const i = s - 2, [turn, y, d, at, sx, sz, st] = VIEWS[i], { own, wide, tall } = screens[i].userData, away = upright ? Math.max(17, 4.1 / (2 * HALF * camera.aspect)) : Math.max(d, 7.9 / (2 * HALF * camera.aspect)), shift = upright ? 1.12 : -at * HALF * away * camera.aspect, a = turn + leaning.x * 0.05, drift = calm.matches ? 0 : 0.03 * Math.sin(now * 0.4);
    tint.value.copy(colors[i]).multiplyScalar(0.050).lerp(cold, 0.35); act(i, 0, 0, LEAN[i] * 0.8, wait - LAND, leave); const scr = screens[i]; scr.visible = true; scr.position.set(upright ? 1.85 : sx, 0, sz); scr.rotation.set(-0.05, st, 0); scr.scale.setScalar(upright ? Math.min(1, 2.6 / wide) : 1); own.on.value = own.picture.value ? 0.25 + 0.75 * smoothstep(wait, LAND + FALL, LAND + FALL + 0.25) : 0;
    const e = a + drift, aimY = upright ? 0.60 : 1.80; v.set(shift, 0, 0).applyAxisAngle(Y, e); const ax = v.x, az = v.z; look(ax + Math.sin(e) * away, y + (upright ? 1.2 : 0) + leaning.y * 0.12, az + Math.cos(e) * away, ax, aimY, az); }
  else if (s === 6) { cracks.forEach((c) => c.scale.set(1, 1, 1)); tint.value.copy(cold).multiplyScalar(1.3); BUNCH.forEach(([x, z, lean], i) => act(i, x, z, rad(lean), wait - LAND + 0.15 - i * 0.09, leave)); const away = upright ? Math.max(17, 4.1 / (2 * HALF * camera.aspect)) : Math.max(9.4, 8 / (2 * HALF * camera.aspect)), shift = upright ? 0 : -0.40 * HALF * away * camera.aspect; look(shift + leaning.x * 0.3, 1.5 + leaning.y * 0.12, away, shift, upright ? 0.55 : 1.75, 0); }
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
  vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); } float inside(vec2 p) { vec2 d = vec2(aspect, 1.0) * 0.5 - abs(p); return step(0.0, min(d.x, d.y)); } vec3 old(vec2 p) { return texture2D(from, p / vec2(aspect, 1.0) + 0.5).rgb; }
  vec3 streak(float along, float off, float h) { float w = 0.0042 * sqrt(max(0.0, 1.0 - along * along)) + 0.0004, on = smoothstep(h, h - 0.06, along) * step(abs(along), 1.0); return (vec3(3.4) * exp(-pow(off / w, 2.0)) + (tint * 1.6 + 0.25) * exp(-abs(off) * 34.0) * 0.55 * (1.0 - along * along)) * on * (1.0 + 2.5 * exp(-max(h - along, 0.0) * 5.0)); }
  void main() { vec2 p = (at - 0.5) * vec2(aspect, 1.0), nA = vec2(-one.y, one.x), nB = vec2(-two.y, two.x); vec3 c = texture2D(to, at).rgb * smoothstep(-0.15, 0.55, open); float px = 1.2 * fwidth(p.y), rim = 0.0;
    if (kind < 2) for (int i = 0; i < 4; i++) { if (kind == 0 && i > 1) break; float s = i % 2 == 0 ? 1.0 : -1.0, r = i < 2 ? 1.0 : -1.0; vec2 away = kind == 0 ? nA * s * open + one * s * slide : (nA * s + nB * r) * open * 0.80; away.y -= fall * (s < 0.0 ? 1.0 : 0.6);
        vec2 q = spin(p - away, -turn * s * (kind == 0 ? 1.0 : r)); float a = dot(q, nA) * s, b = kind == 0 ? 9.0 : dot(q, nB) * r, near = min(a, b), k = smoothstep(0.0, px, near) * inside(q); c = mix(c, old(q), k); rim += k * exp(-near * 70.0); }
    else { vec2 q = p / (1.0 + open * 2.0); float far = length(q); float k = smoothstep(R, R + px, far); c = mix(c, old(q), k); rim += k * exp(-(far - R) * 60.0); q = spin(p + vec2(0.0, fall * 1.5), turn * 2.2) / max(0.2, 1.0 - fall * 0.25); far = length(q); k = smoothstep(R, R - px, far); c = mix(c, old(q), k); rim += k * exp(-(R - far) * 60.0); }
    c += (tint + 0.12) * rim * 0.9 * step(0.0005, open + slide + fall) * (1.0 - smoothstep(0.35, 1.0, open)); float L = length(vec2(aspect, 1.0)) * 0.56;
    if (glow > 0.0) { if (kind < 2) { c += streak(dot(p, one) / L, dot(p, nA), head) * glow; if (kind == 1) c += streak(dot(p, two) / L, dot(p, nB), head - 0.9) * glow; } else { float a = fract(atan(p.x, p.y) / 6.28318 + 1.0) * 1.9 - 0.95; c += streak(a * 0.8, length(p) - R, head) * glow; } }
    gl_FragColor = vec4(min(c, 60.0), 1.0); }`);
const bright = pass({ from: { value: null }, step_: { value: new THREE.Vector2() }, cut: { value: 1 } }, `uniform sampler2D from; uniform vec2 step_; uniform float cut; void main() { vec3 c = vec3(0.0); for (int i = 0; i < 9; i++) c += min(texture2D(from, at + step_ * vec2(i % 3 - 1, i / 3 - 1)).rgb, 12.0); c /= 9.0; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * mix(1.0, smoothstep(0.75, 2.2, l), cut), 1.0); }`);
const blur = pass({ from: { value: null }, step_: { value: new THREE.Vector2() } }, `uniform sampler2D from; uniform vec2 step_; void main() { vec3 c = texture2D(from, at).rgb * 0.227; c += (texture2D(from, at + step_ * 1.385).rgb + texture2D(from, at - step_ * 1.385).rgb) * 0.316; c += (texture2D(from, at + step_ * 3.231).rgb + texture2D(from, at - step_ * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`);
const print = pass({ from: { value: null }, size: { value: new THREE.Vector2() }, small: { value: 0 }, a: { value: soft[0][0].texture }, b: { value: soft[1][0].texture }, c: { value: soft[2][0].texture }, flash: { value: 0 }, shade: { value: 1 }, time }, `uniform sampler2D from, a, b, c; uniform float flash, shade, time, small; uniform vec2 size; vec3 even(vec2 p) { vec3 c = texture2D(from, p).rgb; return c / (1.0 + max(c.r, max(c.g, c.b))); }
  vec3 crisp(vec2 p) {                                                           // the smaller picture, made as big as the screen without getting soft (Catmull-Rom in five looks, and a little sharper on top)
    vec2 q = p * size, m = floor(q - 0.5) + 0.5, f = q - m, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2, l = (m - 1.0) / size, k = (m + w2 / w) / size, h = (m + 2.0) / size;
    vec3 up = even(vec2(k.x, l.y)), left = even(vec2(l.x, k.y)), mid = even(k), right = even(vec2(h.x, k.y)), down = even(vec2(k.x, h.y)); vec4 e = vec4(w.x * w0.y, w0.x * w.y, w3.x * w.y, w.x * w3.y); float all_ = w.x * w.y;
    vec3 c = (up * e.x + left * e.y + right * e.z + down * e.w + mid * all_) / (all_ + e.x + e.y + e.z + e.w); c += (c - (up + left + right + down) * 0.25) * 0.18; c = clamp(c, min(mid, min(min(up, down), min(left, right))), max(mid, max(max(up, down), max(left, right)))); return c / max(0.02, 1.0 - max(c.r, max(c.g, c.b))); }
  void main() { vec3 x = small > 1.5 ? crisp(at) : texture2D(from, at).rgb; x += texture2D(a, at).rgb * 0.10 + texture2D(b, at).rgb * 0.09 + texture2D(c, at).rgb * 0.10; vec2 m = at - 0.5; x *= 1.0 - 0.45 * dot(m, m) * 1.4; x += texture2D(c, at).rgb * flash * 1.6; x *= 0.92 * shade;
    x = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); x = mix(x * 12.92, 1.055 * pow(max(x, 0.0031308), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, x)); x += (fract(sin(dot(gl_FragCoord.xy + fract(time) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014; gl_FragColor = vec4(x, 1.0); }`);
const most = () => Math.min(devicePixelRatio, 2); let sharp = Math.min(devicePixelRatio, 1.5), full = most() > 1.5, flash = 0, redraw = null;
const smaller = () => { const k = Math.min(1, sharp / most()), w = Math.round(canvas.width * k), h = Math.round(canvas.height * k); for (const t of [...quick, mixed]) { t.setSize(w, h); renderer.initRenderTarget(t); } };
function fit() { renderer.setPixelRatio(most()); renderer.setSize(innerWidth, innerHeight, false); const { width: w, height: h } = canvas, k = Math.min(1, 1.5 / most()); whole.samples = 2; if (most() > 1.5) { whole.setSize(w, h); renderer.initRenderTarget(whole); } smaller(); soft.forEach((p, i) => p.forEach((t) => t.setSize(Math.max(2, w * k >> (i + 2)), Math.max(2, h * k >> (i + 2))))); layout(); redraw?.(); }
function paint() {
  let big; if (!cut) { pose(state, age, -1); draw(big = full ? whole : quick[0]); } else { const { a, b, w, who, kind } = cut; pose(a, 9, w, who); draw(quick[0]); pose(b, w, -1); draw(quick[1]); split(w, kind); run(slice, big = mixed); }
  print.uniforms.from.value = big.texture; print.uniforms.size.value.set(big.width, big.height); print.uniforms.small.value = big.width === canvas.width ? 0 : cut ? 1 : 2; let from = big;
  soft.forEach(([one, two], i) => { bright.uniforms.from.value = from.texture; bright.uniforms.step_.value.set(0.42 / one.width, 0.42 / one.height); bright.uniforms.cut.value = i ? 0 : 1; run(bright, one); for (const [a, b, x, y] of [[one, two, 1 / one.width, 0], [two, one, 0, 1 / one.height]]) { blur.uniforms.from.value = a.texture; blur.uniforms.step_.value.set(x, y); run(blur, b); } from = one; });
  print.uniforms.flash.value = flash; run(print, null);
}

// ---- how each cut goes: [kind, angle in degrees, how much the pieces slide along the cut, how much they turn, how much they fall] -----------------------------------------------------
const LONG = 1.25, CUTS = { 2: [0, -34, 0.42, 0.10, 0.10], 3: [0, 84, 0, -0.42, 0.25], 4: [1, 0, 0, 0.35, 0.10], 5: [2, 0, 0, 1, 1], 6: [0, 7, 0.10, 0.05, 0.25], 10: [0, 28, 0.35, 0, 0], 11: [0, -62, 0.35, 0, 0], 12: [1, 0, 0, 0, 0], 13: [0, 62, 0.35, 0, 0] };
function split(w, [kind, angle, slide, turn, fall]) {
  const s = slice.uniforms, e = part(w, 0.36, 0.98), go = e * e * (3 - 2 * e), a = kind === 1 ? Math.atan2(0.86, camera.aspect) : rad(angle); s.aspect.value = camera.aspect; s.kind.value = kind; s.one.value.set(Math.cos(a), Math.sin(a)); s.two.value.set(Math.cos(a), -Math.sin(a)); s.tint.value.copy(colors[cut.b > 9 ? cut.b - 10 : clamp(cut.b - 2, 0, 3)]);
  s.head.value = part(w, 0.20, kind === 1 ? 0.36 : 0.30) * (kind === 1 ? 3.2 : 2.3) - 1.1; s.glow.value = smoothstep(w, 0.19, 0.21) * (1 - smoothstep(w, 0.42, 0.72)); const nudge = 0.012 * smoothstep(w, 0.30, 0.34); s.slide.value = slide * go + nudge * (slide ? 1 : 0); s.open.value = nudge * 0.35 + (kind === 2 ? 1.35 : kind === 1 ? 1.05 : 0.95) * go * go; s.turn.value = turn * go; s.fall.value = fall * go * go * (kind === 2 ? 1 : 1.2);
}

// ---- the pages are normal text and not part of the 3D picture, so they are cut on their own: copies of the old page fly away with the pieces, and a new page only shows where the cut is open -----------------
const torn = document.createElement("div"); torn.id = "torn"; torn.inert = true; document.body.append(torn);
function pieces(kind) {                                                         // the same pieces as in "slice": outlines [x, y] with the middle of the screen at 0 and its height as 1, and how far each one has moved
  const { one: { value: one }, two: { value: two }, open: { value: open }, slide: { value: slide }, turn: { value: turn }, fall: { value: fall } } = slice.uniforms, w = camera.aspect / 2, nA = [-one.y, one.x], nB = [-two.y, two.x];
  if (kind === 2) { const ring = Array.from({ length: 72 }, (_, i) => [0.30 * Math.cos(i / 36 * Math.PI), 0.30 * Math.sin(i / 36 * Math.PI)]); return [{ points: ring, hole: true, x: 0, y: 0, turn: 0, size: 1 + open * 2 }, { points: ring, x: 0, y: -fall * 1.5, turn: -turn * 2.2, size: Math.max(0.2, 1 - fall * 0.25) }]; }
  const side = (list, n, s) => list.flatMap((p, i) => { const q = list[(i + 1) % list.length], a = (p[0] * n[0] + p[1] * n[1]) * s, c = (q[0] * n[0] + q[1] * n[1]) * s, k = a / (a - c); return [...(a >= 0 ? [p] : []), ...(a * c < 0 ? [[p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]] : [])]; }), box = [[-w, -0.5], [w, -0.5], [w, 0.5], [-w, 0.5]];
  return [[1, 1], [-1, 1], [1, -1], [-1, -1]].slice(0, kind ? 4 : 2).map(([s, r]) => { const half = side(box, nA, s), way = (i) => kind ? (nA[i] * s + nB[i] * r) * open * 0.8 : nA[i] * s * open + (i ? one.y : one.x) * s * slide; return { points: kind ? side(half, nB, r) : half, x: way(0), y: way(1) - fall * (s < 0 ? 1 : 0.6), turn: turn * s * (kind ? r : 1), size: 1 }; });
}
const line = (points) => "M" + points.map(([x, y]) => `${((x + camera.aspect / 2) * innerHeight).toFixed(1)} ${((0.5 - y) * innerHeight).toFixed(1)}`).join("L") + "Z", all_ = () => `M0 0H${innerWidth}V${innerHeight}H0Z`;
function tear() {                                                               // when a cut begins
  if (cut.b > 9 && cut.way > 0) pages[cut.b - 10].article.scrollTop = 0; if (cut.a < 10) return; const old = pages[cut.a - 10].article; split(cut.w, cut.kind); torn.style.opacity = 0;
  torn.replaceChildren(...pieces(cut.kind[0]).map(({ points, hole }) => { const c = old.cloneNode(true); c.removeAttribute("id"); c.classList.add("on"); c.style.clipPath = `path(evenodd, "${hole ? all_() : ""}${line(points)}")`; return c; })); for (const c of torn.children) c.scrollTop = old.scrollTop;
}
function tearing() {                                                            // for every picture of a cut
  const { a, b, w, kind: [kind] } = cut, begun = w > 0.30, now_ = a > 9 || b > 9 ? pieces(kind) : [];
  if (a > 9) { pages[a - 10].article.classList.toggle("on", !begun); torn.style.opacity = +begun; now_.forEach((p, i) => { torn.children[i].style.transform = `translate(${(p.x * innerHeight).toFixed(1)}px, ${(-p.y * innerHeight).toFixed(1)}px) rotate(${(-p.turn).toFixed(4)}rad) scale(${p.size.toFixed(4)})`; }); }
  if (b > 9) { const { article } = pages[b - 10]; article.classList.toggle("on", begun); article.style.clipPath = `path(evenodd, "${all_()}${now_.map(({ points, x, y }) => line(points.map((p) => [p[0] + x, p[1] + y]))).join("")}")`; }
}
function whole_() { torn.replaceChildren(); for (const p of pages) p.article.style.clipPath = ""; }

// ---- moving on. One push is one step, however far somebody scrolls: it starts right away and plays to its end ---------------------------------------------------------------------
let state = 0, age = 9, drop = 0, cut = null, queue = 0, wish = -1, fast = 1, rested = 0, sum = 0, spent = false, used = false; const busy = () => !!cut || (state === 1 && drop < DONE) || (state === 0 && drop > 0);
const ORDER = [0, 1, 2, 10, 3, 11, 4, 12, 5, 13, 6], place = (s) => ORDER.indexOf(s);      // the name, the swords, then a preview and the page of every project, and the end
function go(to) {
  if (cut) { wish = to; queue = 0; fast = 1.8; return; } if (to === state) return; fast = 1; if (state <= 1 && to <= 1) { state = to; return; } if (state <= 1) { state = 1; drop = DONE; }
  const back = place(to) < place(state), [a, b] = back ? [to, state] : [state, to]; cut = { a, b, w: back ? LONG : 0, way: back ? -1 : 1, kind: CUTS[b], who: a === 1 ? (b < 6 ? b - 2 : 9) : a < 6 ? a - 2 : 9 }; tear();
}
function step(way) { if (busy()) { queue = way; fast = 1.8; return; } const to = ORDER[place(state) + way]; if (to !== undefined) go(to); }
function advance(dt) {
  const k = dt * fast * (calm.matches ? 2.2 : 1); let wind = 0;
  if (state <= 1 && !cut) { const was = drop; drop = clamp(drop + (state ? k : -k * 1.8), 0, DONE); const passed = (x) => was < x && drop >= x; if (passed(0.14)) smash(); if (passed(3 * GAP + FALL)) { hit(); flash = calm.matches ? 0 : 0.16; } if (was !== drop && (drop === DONE || drop === 0)) arrive(); wind = state && drop < 0.5 ? 0.5 : 0; }
  if (cut) { const was = cut.w; cut.w = clamp(cut.w + k * cut.way * (cut.b > 9 ? 1.35 : 1), 0, LONG); if (was < 0.29 && cut.w >= 0.29) smash(); wind = 0.9 * hill(part(cut.w, 0.10, 0.45)); if (cut.way > 0 ? cut.w >= LONG : cut.w <= 0) { state = cut.way > 0 ? cut.b : cut.a; age = cut.way > 0 ? LONG : 9; cut = null; whole_(); arrive(); } } else age += dt;
  whoosh(calm.matches ? 0 : wind);
}
function arrive() { rested = performance.now(); fast = 1; spent = used = true; sum = 0; if (wish >= 0) { const to = wish; wish = -1; queue = 0; go(to); } else if (queue) { const way = queue; queue = 0; step(way); } }

// ---- the text on top ----------------------------------------------------------------------------------------------------------------------------------------------------
let shown = "", focus = false, dirty = 3; const project = (s) => s > 9 ? s - 10 : s > 1 && s < 6 ? s - 2 : -1;
function text() {
  const at = !cut ? (state === 1 && drop < 1.0 || state === 0 && drop > 0.02 ? -1 : state) : cut.way > 0 ? (cut.w > 0.96 && cut.b < 10 ? cut.b : -1) : cut.w < 0.10 && cut.a < 10 ? cut.a : -1; if (at === 1) tags(); else if (at > 1 && at < 6) frame_(at - 2); const page = project(cut ? (cut.way > 0 ? cut.b : cut.a) : state), next = [at, page, state > 0, !cut].join(); if (next === shown) return; shown = next;
  $("#home").classList.toggle("on", at === 0); $("#pick").classList.toggle("on", at === 1); $("#end").classList.toggle("on", at === 6); labels.forEach((l) => l.classList.toggle("on", at === 1)); document.body.classList.toggle("free", state > 0 && (drop > 0.9 || state > 1)); menu.forEach((m, i) => i === page ? m.setAttribute("aria-current", "true") : m.removeAttribute("aria-current"));
  pages.forEach((p, i) => { p.hello.classList.toggle("on", at === i + 2); if (!cut) p.article.classList.toggle("on", state === i + 10); document.body.classList.toggle("reading", at > 9); if (at === i + 10) p.article.focus({ preventScroll: true }); if (at === i + 2 && focus) { p.hello.focus({ preventScroll: true }); } });
}
function tags() { const spot = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }; labels.forEach((l, i) => { const [x, z] = SPOTS[i], [X] = spot(x, 0, z), [, bottom] = spot(x, 0, upright ? z + 0.95 : 2.35), [, top] = spot(x, (HEAD - TIP - DEEP) * SIZE, z), wide = upright ? innerWidth * 0.40 : innerWidth * 0.19; l.style.transform = `translate(${(X - wide / 2).toFixed(1)}px, ${top.toFixed(1)}px)`; l.style.width = wide.toFixed(0) + "px"; l.style.paddingTop = (bottom - top).toFixed(0) + "px"; }); }

function frame_(i) { const s = screens[i], { wide, tall } = s.userData, xs = [], ys = []; s.updateMatrixWorld(); for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { v.set(x * wide / 2, 0.05 + y * tall, 0).applyMatrix4(s.matrixWorld).project(camera); xs.push((v.x + 1) / 2 * innerWidth); ys.push((1 - v.y) / 2 * innerHeight); } const l = Math.min(...xs), t = Math.min(...ys); pages[i].glass.style.cssText = `left:${l.toFixed(0)}px;top:${t.toFixed(0)}px;width:${(Math.max(...xs) - l).toFixed(0)}px;height:${(Math.max(...ys) - t).toFixed(0)}px`; }

// ---- scrolling, swiping, keys and clicks --------------------------------------------------------------------------------------------------------------------------------------
const reading = () => state > 9 && !cut ? pages[state - 10].article : null, room = (a, d) => d > 0 ? a.scrollTop + a.clientHeight < a.scrollHeight - 2 : a.scrollTop > 1;
let last = -1e9, peak = 0, finger = null;
addEventListener("wheel", (e) => {
  const d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1), t = e.timeStamp, a = reading(), other = d * sum < 0, late = t - rested; if (e.ctrlKey || document.body.classList.contains("plain") || Math.abs(e.deltaX) > Math.abs(d)) return;
  if (t - last > 160 || other) { spent = used = false; peak = 0; if (!a || other || t - last > 700) sum = 0; } last = t; peak = Math.max(peak, Math.abs(d));
  if (busy() || a && late < 500 && Math.abs(d) < 15) { e.preventDefault(); if (busy() && !used && Math.abs(sum += d) > 60) fast = 1.8; return; }      // while something moves, more pushing only makes it faster: nothing gets skipped
  if (used && late > 450 && Math.abs(d) > Math.max(8, peak * 0.6)) { spent = used = false; sum = 0; }      // what is left of a push that already moved on doesn't count, unless somebody really keeps scrolling
  if (a && !used && room(a, d)) { spent = true; sum = 0; return; } e.preventDefault(); sum += d;      // a page that is longer than the screen scrolls first, and it takes a new push to leave it
  if (!spent && Math.abs(sum) >= (a ? 60 : 4)) { spent = used = true; sum = 0; step(Math.sign(d)); }
}, { passive: false });
addEventListener("touchstart", (e) => { const a = reading(), t = e.touches[0]; finger = e.touches.length === 1 ? [t.clientX, t.clientY, a, !a || !room(a, 1), !a || !room(a, -1)] : null; }, { passive: true });
addEventListener("touchmove", (e) => { if (!finger || document.body.classList.contains("plain")) return; const x = finger[0] - e.touches[0].clientX, d = finger[1] - e.touches[0].clientY, a = reading(); if (!d || a !== finger[2] || !finger[d > 0 ? 3 : 4]) return; if (e.cancelable) e.preventDefault(); if (Math.abs(d) > (a ? 60 : 18) && Math.abs(d) > Math.abs(x)) { finger = null; step(Math.sign(d)); } }, { passive: false });
addEventListener("keydown", (e) => { if (e.metaKey || e.ctrlKey || e.altKey || document.body.classList.contains("plain")) return; if (e.key === "Escape") return state > 9 && !cut ? leave() : (state > 1 || cut) && go(1); const way = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, " ": e.shiftKey ? -1 : 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key], a = reading(); if (!way || e.repeat && busy() || e.key === " " && e.target.closest?.("button") || a && e.key !== "ArrowRight" && e.key !== "ArrowLeft" && room(a, way)) return; e.preventDefault(); if (!e.repeat) step(way); });
const clicked = (e, act) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); focus = !e.detail; act(); };
const leave = () => { if (state < 10) return; if (history.state?.page >= 0) history.back(); else go(state - 8); }, visit = (i) => { if (cut || project(state) !== i) go(i + 2); else leave(); };
labels.forEach((l, i) => { l.addEventListener("click", (e) => clicked(e, () => visit(i))); for (const [n, on] of [["pointerenter", 1], ["focus", 1], ["pointerleave", 0], ["blur", 0]]) l.addEventListener(n, () => { over[i] = on; }); });
menu.forEach((m, i) => m.addEventListener("click", (e) => clicked(e, () => visit(i))));
pages.forEach((p, i) => { p.hello.addEventListener("click", (e) => clicked(e, () => { if (state !== i + 2 || cut) return; history.pushState({ page: i }, ""); go(i + 10); })); for (const [n, on] of [["pointerover", 1], ["focus", 1], ["pointerout", 0], ["blur", 0]]) p.hello.addEventListener(n, () => { over[i] = on; }); p.back.addEventListener("click", (e) => clicked(e, leave)); });
$("#skip").addEventListener("click", (e) => clicked(e, () => { if (cut || state > 1) return; state = 1; drop = DONE; arrive(); }));
$("h1 a").addEventListener("click", (e) => clicked(e, () => { if (state > 1 || cut) go(1); else if (state) go(0); }));
addEventListener("popstate", (e) => { const i = e.state?.page ?? -1; if (i >= 0) go(i + 10); else if (state > 9) go(state - 8); });

// ---- every picture --------------------------------------------------------------------------------------------------------------------------------------------------------
const mouse = new THREE.Vector2(); addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && !calm.matches) mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); });
addEventListener("resize", fit); redraw = () => { dirty = 3; }; fit(); const keep = keepFluent(sharp, (v) => { sharp = v; smaller(); }, Math.min(1, sharp * 0.8)); let before = performance.now();
function frame(ms) {
  const dt = Math.min((ms - before) / 1000, 0.1), moving = busy(); full = keep(ms - before, moving) && most() > 1.5 && !moving; before = ms; now += dt; time.value = 40 + now; flash *= Math.exp(-dt * 7); leaning.lerp(mouse, 1 - Math.exp(-dt / 0.25)); lift.forEach((l, i) => { lift[i] += (over[i] - l) * (1 - Math.exp(-dt / 0.08)); });
  advance(dt); if (state < 10 || cut || dirty > 0) { paint(); dirty = state > 9 && !cut ? dirty - 1 : 3; } text(); if (cut) tearing();
}
{ const seen = []; pose(1, 9, -1); scene.traverse((o) => { seen.push([o, o.visible]); o.visible = true; }); renderer.setRenderTarget(quick[0]); for (const planes of [UNDER, OVER]) { renderer.clippingPlanes = planes; await renderer.compileAsync(scene, camera); renderer.render(scene, camera); } renderer.clippingPlanes = NONE; for (const [o, seen_] of seen) o.visible = seen_; cut = { a: 1, b: 2, w: 0.5, who: 0, kind: CUTS[2] }; paint(); cut = null; }      // build everything before the first scroll, so nothing stutters
history.replaceState(null, "", location.pathname + location.search);      // it always starts with the name, also after a refresh
document.body.classList.remove("wait"); $("#home").textContent = "Scroll down"; renderer.setAnimationLoop(frame);
