// A name in ice over the Earth. Scrolling drops a sword through it and into the ground. The Earth itself is alive: clouds drift and change all the time.
// This file is the first part, up to the hit. What comes after it is in journey.js.
import * as THREE from "three";
import { GLTFLoader } from "./three-0.180.0/GLTFLoader.js";
import { mergeGeometries } from "./three-0.180.0/BufferGeometryUtils.js";
import { iceMaterial, addRim, makeRoom, noise } from "./ice.js";
import { makeName, nameSize, shades } from "./name.js";
import { PROJECTS } from "./projects.js";
import { smash, hit, whoosh, fade } from "./sound.js";
import { pages, labels, menu } from "./pages.js";
import { makeJourney } from "./journey.js";
import { keepFluent } from "./sharpness.js";

const NAME = "yesyesyesyesone";                                               // the name on the home screen: change it here (and in index.html)

const { clamp, lerp, smoothstep, degToRad: rad } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), calm = matchMedia("(prefers-reduced-motion: reduce)");
const plain = (e) => { document.body.classList.add("plain"); throw e; };                      // when 3D doesn't work or something can't be loaded, there are still the four pages
const canvas = document.querySelector("canvas"); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); } catch (e) { plain(e); }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200); scene.environment = makeRoom(renderer);

// ---- where everything happens: up = straight out of the ground where the sword lands, east and north lie flat on the ground --------
const SIZE = 3, GROW = 2.2, RADIUS = SIZE * GROW, up = V(0, Math.sin(rad(33)), Math.cos(rad(33))), east = V(1, 0, 0), north = up.clone().cross(east);
const place = (e, n, u, out = V(0, 0, 0)) => out.set(0, 0, 0).addScaledVector(east, e).addScaledVector(north, n).addScaledVector(up, u + RADIUS);
const sun = V(0, 0, 0).addScaledVector(east, -0.70).addScaledVector(north, 0.42).addScaledVector(up, 0.50).normalize();
const u = { time: { value: 0 }, sun: { value: sun }, hit: { value: up }, crack: { value: 0 }, blast: { value: 0 }, heat: { value: 0 }, push: { value: 0 }, wave: { value: 0 }, waveOn: { value: 0 }, force: { value: 0 }, shade: { value: 1 }, noise };

// ---- downloads ----------------------------------------------------------------------------------------------------------------
// The two models are zipped, that makes them less than half as big.
const unpack = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status); const b = await r.arrayBuffer(), [x, y] = new Uint8Array(b, 0, 2); return x === 0x1f && y === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b; };
const picture = (name, color) => new THREE.TextureLoader().loadAsync(`./earth/${name}.webp`).then((t) => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; });
const loadChunks = async () => { const b = await unpack("./earth/earth.bin.gz"), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n;
  return head.parts.map((p) => { const g = new THREE.BufferGeometry(), whole = (o) => new THREE.BufferAttribute(new Int16Array(b, at + o, p.points * 4), 4, true);
    g.setAttribute("position", whole(p.position)); g.setAttribute("center", whole(p.center)); g.setAttribute("light", new THREE.BufferAttribute(new Uint8Array(b, at + p.light, p.points * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, at + p.index, p.corners), 1));
    g.addGroup(0, p.inside, 0); if (p.corners > p.inside) g.addGroup(p.inside, p.corners - p.inside, 1); return { name: p.name, geometry: g, reach: head.reach }; }); };
const files = Promise.all([loadChunks(), unpack("./sword.glb.gz").then((b) => new GLTFLoader().parseAsync(b, "")), picture("color", true), picture("ground"), picture("clouds")]); files.catch(() => {});

// ---- space ---------------------------------------------------------------------------------------------------------------------------
{ let seed = 11; const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647, N = 5200, at = new Float32Array(N * 3), look = new Float32Array(N * 4), c = new THREE.Color();
  for (let i = 0; i < N; i++) { const z = 2 * any() - 1, a = any() * 6.283, r = Math.sqrt(1 - z * z); at.set([r * Math.cos(a) * 90, z * 90, r * Math.sin(a) * 90], i * 3); const heat = any(), b = any() ** 7; c.setRGB(1, 1, 1).lerp(new THREE.Color(heat < 0.55 ? "#9fc0ff" : "#ffc9a0"), any() * 0.8); look.set([c.r, c.g, c.b, 0.10 + b * 1.9], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setAttribute("look", new THREE.BufferAttribute(look, 4));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { dots: u.dots = { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 look; uniform float dots; varying vec4 vLook; void main() { vLook = look; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_PointSize = dots * (1.5 + 1.5 * min(look.a, 1.0)); }`,
    fragmentShader: `varying vec4 vLook; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vLook.rgb * vLook.a * smoothstep(1.0, 0.1, d) * 1.6, 1.0); }` })); stars.frustumCulled = false; stars.renderOrder = -9; scene.add(stars);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { noise }, vertexShader: `varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D noise; varying vec3 vWay; void main() { vec3 d = normalize(vWay); float band = dot(d, normalize(vec3(0.52, 0.62, -0.58))), a = texture(noise, d * 0.55).r, b = texture(noise, d * 1.4 + 0.3).r, c = texture(noise, d * 4.1 + 0.7).r;
      float milk = exp(-pow((band + (a - 0.5) * 0.35) / 0.20, 2.0)), dust = smoothstep(0.38, 0.66, a * 0.4 + b * 0.35 + c * 0.25); vec3 color = vec3(0.0010, 0.0014, 0.0034) + milk * dust * mix(vec3(0.030, 0.040, 0.090), vec3(0.085, 0.048, 0.080), smoothstep(0.42, 0.62, b)) * 0.8;
      gl_FragColor = vec4(color, 1.0); }` })); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky); }

// ---- light --------------------------------------------------------------------------------------------------------------------
const beam = new THREE.DirectionalLight("#fff3e2", 3.2), back = new THREE.DirectionalLight("#7fb0ff", 1.3), ember = new THREE.PointLight("#ff6a1e", 0, 9, 1.6); beam.position.copy(sun).multiplyScalar(20); beam.target.position.set(0, 0, 0); place(8, 3, 2, back.position); scene.add(beam, back, ember, new THREE.HemisphereLight("#cfe0ff", "#23304a", 0.35));
const face = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up);

// ---- the force that pushes back: a shell of hot air around the tip, wind along the blade, sparks -------------------------------------------
const force = new THREE.Group(); scene.add(force); force.quaternion.copy(face);
{ const line = Array.from({ length: 60 }, (_, i) => { const y = 7.5 * (i / 59) ** 2; return new THREE.Vector2(1.12 * Math.sqrt(y) / (1 + 0.10 * y), y); });
  const shell = new THREE.Mesh(new THREE.LatheGeometry(line, 72), new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vAt, vN, vWorld; void main() { vAt = position; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform float time, force; varying vec3 vAt, vN, vWorld;
      void main() { float y = vAt.y; vec2 round_ = normalize(vAt.xz + 0.0001); float edge = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vWorld))), 1.7), run = texture(noise, vec3(round_ * 0.62, y * 0.10 - time * 0.55)).r, thin = texture(noise, vec3(round_ * 2.3, y * 0.16 - time * 0.9)).r;
        float streak = smoothstep(0.42, 0.72, run * 0.55 + thin * 0.45), power = 3.4 * exp(-y * 3.4) + (0.10 + 1.25 * edge) * (0.22 + 1.4 * streak) * exp(-y * 0.52);
        vec3 color = mix(vec3(1.0, 0.86, 0.66), vec3(1.0, 0.36, 0.07), smoothstep(0.0, 0.45, y)); color = mix(color, vec3(0.92, 0.12, 0.38), smoothstep(0.5, 2.2, y)); color = mix(color, vec3(0.30, 0.22, 1.0), smoothstep(1.8, 4.6, y));
        gl_FragColor = vec4(color * power * force, 1.0); }` })); shell.renderOrder = 5; force.add(shell);
  const N = 110, one = new THREE.PlaneGeometry(1, 1), wind = new THREE.InstancedBufferGeometry(); wind.index = one.index; wind.setAttribute("position", one.attributes.position); wind.instanceCount = N; wind.setAttribute("own", new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, Math.random), 4));
  const lines = new THREE.Mesh(wind, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 own; uniform float time; varying vec3 vC; varying float vA; void main() { float y = mod(own.x * 11.0 + time * (7.0 + 9.0 * own.y), 11.0), size = 0.7 + 1.5 * own.z, a = own.w * 6.283 + y * 0.10, r = (0.55 + 1.3 * own.y) * sqrt(min(y, 3.0)) * 0.72 + 0.05;
      vec4 at = modelViewMatrix * vec4(cos(a) * r, y - 0.2, sin(a) * r, 1.0); vec3 way = normalize(mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0)), side = normalize(cross(way, at.xyz)); at.xyz += way * position.y * size + side * position.x * 0.020; gl_Position = projectionMatrix * at;
      vA = smoothstep(0.0, 0.8, y) * smoothstep(11.0, 5.0, y) * (1.0 - abs(position.y) * 1.9); vC = mix(vec3(0.45, 0.75, 1.0), vec3(1.0, 0.45, 0.16), step(0.62, own.z)); }`,
    fragmentShader: `uniform float force; varying vec3 vC; varying float vA; void main() { gl_FragColor = vec4(vC * max(vA, 0.0) * force * 1.5, 1.0); }` })); lines.frustumCulled = false; lines.renderOrder = 5; force.add(lines); }
const fire = new THREE.Group(); fire.quaternion.copy(face); place(0, 0, 0, fire.position); scene.add(fire); const sparks = { force: u.force, stab: { value: 0 }, tip: { value: 0 }, time: u.time, dots: u.dots };
{ const N = 1500, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute("own", new THREE.BufferAttribute(Float32Array.from({ length: N * 4 }, Math.random), 4));
  const all = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: sparks, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 own; uniform float time, force, stab, tip, dots; varying vec3 vC; void main() { float late = fract(own.w * 57.3), t = fract(own.x + time * (0.35 + 0.9 * own.y) * mix(1.0, 0.42, stab)), a = own.z * 6.283 + t * 1.2 * (late - 0.5);
      vec3 blown = vec3(cos(a) * (0.12 + 1.9 * sqrt(t) * own.w), tip + 0.1 + 7.0 * t * (0.25 + own.y), sin(a) * (0.12 + 1.9 * sqrt(t) * own.w)), burst = vec3(cos(a) * (0.15 + 2.6 * t * own.w), 0.1 + 4.6 * t * (0.3 + own.y) - 1.6 * t * t, sin(a) * (0.15 + 2.6 * t * own.w));
      vec4 at = modelViewMatrix * vec4(mix(blown, burst, stab), 1.0); gl_Position = projectionMatrix * at; float on = max(force, stab * 0.75) * (1.0 - t) * smoothstep(0.0, 0.05, t); gl_PointSize = dots * (1.0 + 26.0 * own.w * own.w * late / -at.z) * (0.5 + 0.7 * (1.0 - t));
      vC = mix(vec3(1.0, 0.20, 0.03), vec3(1.0, 0.72, 0.34), 1.0 - t) * on * (1.0 + 2.4 * late); }`,
    fragmentShader: `varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * smoothstep(1.0, 0.0, d), 1.0); }` })); all.frustumCulled = false; all.renderOrder = 6; fire.add(all); }

// ---- the picture: glow around bright things, then film colors --------------------------------------------------------------------------------
const target = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), whole = target({ depthBuffer: true, samples: 4 }), soft = [0, 1, 2].map(() => [target(), target()]);
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); sheet.frustumCulled = false; const paper = new THREE.Scene(); paper.add(sheet);
const pass = (uniforms, code) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: `varying vec2 at; ${code}` });
const bright = pass({ from: { value: null }, step_: { value: new THREE.Vector2() }, cut: { value: 1 } }, `uniform sampler2D from; uniform vec2 step_; uniform float cut; void main() { vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) c += min(texture2D(from, at + step_ * vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0)).rgb, 12.0); c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * mix(1.0, smoothstep(0.75, 2.2, l), cut), 1.0); }`);
const blur = pass({ from: { value: null }, step_: { value: new THREE.Vector2() } }, `uniform sampler2D from; uniform vec2 step_; void main() { vec3 c = texture2D(from, at).rgb * 0.227; c += (texture2D(from, at + step_ * 1.385).rgb + texture2D(from, at - step_ * 1.385).rgb) * 0.316; c += (texture2D(from, at + step_ * 3.231).rgb + texture2D(from, at - step_ * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`);
const print = pass({ from: { value: whole.texture }, a: { value: soft[0][0].texture }, b: { value: soft[1][0].texture }, c: { value: soft[2][0].texture }, flash: { value: 0 }, rush: { value: 0 }, wash: { value: new THREE.Vector4(0, 0, 0, 0) }, time: u.time }, `uniform sampler2D from, a, b, c; uniform float flash, rush, time; uniform vec4 wash;
  void main() { vec3 x = texture2D(from, at).rgb; if (rush > 0.001) { vec2 to = (0.5 - at) * rush; float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); for (int i = 0; i < 9; i++) x += texture2D(from, at + to * (float(i) + j) / 9.0).rgb; x *= 0.1; }      // everything rushes past
    x += texture2D(a, at).rgb * 0.30 + texture2D(b, at).rgb * 0.34 + texture2D(c, at).rgb * 0.42; vec2 m = at - 0.5; x *= 1.0 - 0.55 * dot(m, m) * 1.4; x = x * (1.0 + 2.5 * flash) + texture2D(c, at).rgb * flash * 3.0 + vec3(0.10, 0.06, 0.03) * flash; x = mix(x, wash.rgb, wash.a); x *= 0.92;
    x = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); x = mix(x * 12.92, 1.055 * pow(max(x, 0.0031308), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, x)); x += (fract(sin(dot(gl_FragCoord.xy + fract(time) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014; gl_FragColor = vec4(x, 1.0); }`);
const draw = (material, to) => { sheet.material = material; renderer.setRenderTarget(to); renderer.render(paper, flat); };
function paint() {
  renderer.setRenderTarget(whole); renderer.render(scene, camera); let from = whole;
  soft.forEach(([one, two], i) => { bright.uniforms.from.value = from.texture; bright.uniforms.step_.value.set(0.5 / one.width, 0.5 / one.height); bright.uniforms.cut.value = i ? 0 : 1; draw(bright, one); for (const [a, b, x, y] of [[one, two, 1 / one.width, 0], [two, one, 0, 1 / one.height]]) { blur.uniforms.from.value = a.texture; blur.uniforms.step_.value.set(x, y); draw(blur, b); } from = one; });
  draw(print, null);
}

// ---- what happens when: how far down the page (0 to 1), and the value there ----------------------------------------------------------------------
const track = (...keys) => (t) => { let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++; const [a, x] = keys[i - 1], [b, y] = keys[i], k = smoothstep(t, a, b); return x.map ? x.map((v, j) => lerp(v, y[j], k)) : lerp(x, y, k); };
const gap = track([0, 3.4], [0.30, 2.0], [0.42, 0.42], [0.50, 1.35], [0.60, 0.16], [0.66, 0.42], [0.725, -2.1], [1, -2.3]), pushBack = track([0.28, 0], [0.42, 1], [0.69, 1], [0.735, 0]), chipping = track([0.43, 0], [0.74, 1.05], [1, 1.25]), cracking = track([0.70, 0], [0.80, 0.7], [1, 1]), blasting = track([0.705, 0], [0.86, 1], [1, 1.12]), hot = track([0.34, 0], [0.62, 0.35], [0.71, 0.5], [0.76, 1], [1, 0.85]), shove = track([0.34, 0], [0.60, 0.13], [0.70, 0.16], [0.82, 0.34], [1, 0.38]);
const eye = track([0, [-12.5, -22, 7.5]], [0.30, [-8.6, -11.5, 3.4]], [0.44, [-7.4, -8.4, 2.8]], [0.62, [-4.9, -5.9, 1.7]], [0.74, [-6.2, -7.4, 4.0]], [1, [-7.4, -9.0, 6.0]]), aim = track([0, [1.2, 0, 1.2]], [0.30, [0.3, 0, 2.4]], [0.44, [0, 0, 3.0]], [0.62, [0, 0, 1.7]], [0.74, [0, 0, 1.4]], [1, [0, 0, 0.9]]), tilt = track([0, 0.42], [0.30, 0.36], [0.44, 0.44], [0.62, 0.55], [0.74, 0.36], [1, 0.26]), zoom = track([0, 40], [0.44, 46], [0.62, 50], [0.74, 48], [1, 44]);

// How loud the air is around the sword: it starts with the fall, roars while the force pushes back, and goes quiet for a blink right before the hit.
const roar = track([0, 0.4], [0.28, 0.6], [0.42, 1], [0.695, 1], [0.716, 0], [1, 0]);
let still = 0, sharp = Math.min(devicePixelRatio, 1.5), now = 0, before = performance.now(), at = 0, flash = 0, was = 0, wasHome = 0;
function fit() { renderer.setPixelRatio(sharp); renderer.setSize(innerWidth, innerHeight, false); const w = Math.round(innerWidth * sharp), h = Math.round(innerHeight * sharp); whole.setSize(w, h); soft.forEach((p, i) => p.forEach((t) => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))))); camera.aspect = innerWidth / innerHeight; u.dots.value = sharp; }
addEventListener("resize", fit); fit(); const keep = keepFluent(sharp, (v) => { sharp = v; fit(); });
const e1 = V(0, 0, 0), e2 = V(0, 0, 0), roll = new THREE.Quaternion(), shakeOf = (k, s) => Math.sin(now * 61 * s + k) * 0.6 + Math.sin(now * 97 * s + k * 2.3) * 0.4;
// The home screen is the first part of the page: the name hangs above the place where the sword will land.
const HOME = 0.18, HANG = 4.5, homeEye = [-5.2, -14.2, 6.2], homeAim = [0, 0, HANG - 0.75], homeTilt = 0.15, homeZoom = 40, drop = track([0, 17], [0.10, 15.5], [0.80, 3.9], [1, 3.4]), title = { smash: { value: 0 }, span: { value: 1 }, time: u.time }, word = new THREE.Group(); scene.add(word);
const COLORS = PROJECTS.map((p) => p.color), PARTS = [...COLORS.map((c) => shades(c)), shades(...COLORS)];      // each yes is one project, the one at the end is all of them
const mouse = new THREE.Vector2(), leaning = new THREE.Vector2(); addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); });
const turned = new THREE.Quaternion(); let shape = "";
function hang() {                                                              // the name always faces the home camera and fits the screen
  const narrow = clamp(1.25 / camera.aspect, 1, 1.9), upright = camera.aspect < 0.9, rows = upright && NAME.length > 9 ? NAME.match(/.{1,6}/g) : [NAME], from = place(homeEye[0] * narrow, homeEye[1] * narrow, homeEye[2] * (0.6 + 0.4 * narrow)), at_ = place(0, 0, HANG + (upright ? 0.9 : 0)), see = 2 * from.distanceTo(at_) * Math.tan(rad(homeZoom / 2));
  const one = nameSize(rows, 1), tall = Math.min(see * camera.aspect * 0.80 / one.wide, see * (upright ? 0.34 : 0.50) / one.high, 3.2), now_ = rows.join() + tall.toFixed(2);
  camera.up.copy(up); camera.position.copy(from); camera.lookAt(place(...homeAim)); camera.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), homeTilt)); turned.copy(camera.quaternion); word.position.copy(at_);
  if (now_ !== shape) { shape = now_; word.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); word.clear(); word.add(makeName(rows, tall, title, { parts: PARTS })); title.span.value = nameSize(rows, tall).wide / 2; }
}
addEventListener("resize", hang); hang();
// The name is there right away. The Earth and everything below it are still on their way.
const early = !location.hash && scrollY < 40, first = () => { if (window.__ready) return; camera.updateProjectionMatrix(); word.quaternion.copy(turned); paint(); }; u.time.value = 40; if (early) { addEventListener("resize", first); first(); }
const [parts, swordFile, colorMap, groundMap, cloudMap] = await files.catch(plain);

// ---- the Earth ----------------------------------------------------------------------------------------------------------------
// Moves a chunk: loosens near the place that was hit, and flies away right in the middle of it.
const BREAK = `
  attribute vec4 center; attribute vec2 light; uniform float crack, blast, moves; uniform vec3 hit; const float REACH = ${parts[0].reach.toFixed(3)};
  float rnd(vec3 p, float k) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)) + k * 19.19) * 43758.5453); }
  vec3 spin(vec3 p, vec3 a, float t) { return p * cos(t) + cross(a, p) * sin(t) + a * dot(a, p) * (1.0 - cos(t)); }
  vec3 broken(vec3 p, inout vec3 n, out float near) {
    vec3 c = center.xyz * REACH, way = normalize(c), r = vec3(rnd(center.xyz, 1.0), rnd(center.xyz, 2.0), rnd(center.xyz, 3.0)); float far = acos(clamp(dot(way, hit), -1.0, 1.0)), reach = 0.10 + 0.62 * crack;
    near = far; float loose = crack * smoothstep(reach, reach * 0.12, far) * (0.45 + 0.9 * r.x) * mix(0.12, 1.0, moves), fly = moves * blast * smoothstep(0.17, 0.10, far + 0.03 * r.y);
    vec3 axis = normalize(cross(way, r - 0.5) + 0.0001), side = normalize(way - hit * dot(way, hit) + 0.0001); float angle = loose * 0.30 * (r.z - 0.35) + fly * (2.0 + 6.0 * r.x);
    n = spin(n, axis, angle); return c + spin(p - c, axis, angle) * (1.0 - 0.05 * loose - 0.45 * fly) + way * (loose * (0.015 + 0.10 * r.y * r.y) + fly * (0.35 + 1.5 * r.z)) + side * fly * (0.25 + 0.9 * r.x);
  }`;

const surface = new THREE.ShaderMaterial({ uniforms: { ...u, moves: { value: 1 }, colorMap: { value: colorMap }, groundMap: { value: groundMap }, cloudMap: { value: cloudMap } },
  vertexShader: `${BREAK}
    varying vec3 vRest, vNormal2, vWorld;
    void main() { vec3 p = position * REACH, n = normalize(p); float near; vRest = n; p = broken(p, n, near); vNormal2 = normalize(mat3(modelMatrix) * n); vec4 w = modelMatrix * vec4(p, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    precision highp sampler3D; uniform sampler2D colorMap, groundMap, cloudMap; uniform sampler3D noise; uniform vec3 sun, hit; uniform float time, push, heat, wave, waveOn, shade; varying vec3 vRest, vNormal2, vWorld;
    const float PI = 3.14159265;
    vec2 spot(vec3 d) { return vec2(atan(-d.z, d.x) / (2.0 * PI) + 0.5 + 28.0 / 360.0, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5); }
    vec4 look(sampler2D m, vec3 d) { vec2 p = spot(d), a = dFdx(p), b = dFdy(p); a.x -= floor(a.x + 0.5); b.x -= floor(b.x + 0.5); return textureGrad(m, p, a, b); }      // no line where the map ends
    vec3 turn(vec3 d, float a) { float c = cos(a), s = sin(a); return vec3(c * d.x + s * d.z, d.y, c * d.z - s * d.x); }
    float cloudsAt(vec3 d) {
      float far = acos(clamp(dot(d, hit), -1.0, 1.0)), hole = 1.0;
      if (push > 0.0) { vec3 away = normalize(d - hit * dot(d, hit) + 0.00001); float from = max(0.0, far - push * exp(-far * far / (push * 0.9 + 0.02))); hole = smoothstep(push * 0.45, push * 1.15, far + 0.05 * (texture(noise, d * 4.0).r - 0.5)); d = hit * cos(from) + away * sin(from); }   // the force shoves the clouds aside
      float lat = asin(clamp(d.y, -1.0, 1.0)), wind = 0.9 * cos(lat * 5.5) - 0.55, sum = 0.0;                          // winds blow west near the equator and east farther up
      vec3 bend = texture(noise, d * 0.55 + 0.13).rrr - 0.5; bend = cross(d, vec3(texture(noise, d * 0.6 + 0.3).r, texture(noise, d * 0.6 + 0.6).r, texture(noise, d * 0.6 + 0.9).r) - 0.5);
      for (int k = 0; k < 2; k++) { float t = fract(time / 26.0 + 0.5 * float(k)), on = 1.0 - abs(2.0 * t - 1.0); vec3 q = turn(normalize(d + bend * (t - 0.5) * 0.26), time * 0.010 + wind * (t - 0.5) * 0.16); sum += on * look(cloudMap, q).r; }
      vec3 moved = turn(d, time * 0.014); float fine = 0.40 * texture(noise, moved * 3.1 + time * 0.004).r + 0.33 * texture(noise, moved.yzx * 10.3 - time * 0.008).r + 0.27 * texture(noise, moved.zxy * 31.0 + time * 0.02).r;
      return hole * clamp(sum * 1.10 - 0.05 - (fine - 0.40) * 1.7 * (1.0 - sum * 0.62) * smoothstep(0.0, 0.20, sum), 0.0, 1.0);
    }
    void main() {
      vec3 d = normalize(vRest), N = normalize(vNormal2), eye = normalize(cameraPosition - vWorld); float facing = max(dot(N, eye), 0.0), far = acos(clamp(dot(d, hit), -1.0, 1.0));
      vec3 ground = look(colorMap, d).rgb; vec2 more = look(groundMap, d).rg; float land = smoothstep(0.03, 0.07, more.r);
      vec3 e = normalize(cross(vec3(0.0, 1.0, 0.0), d)), n = cross(d, e); float s = 0.0022, bump = 0.55 * land;                       // mountains catch the light
      vec3 rough = N - bump * (e * (look(groundMap, normalize(d + e * s)).r - more.r) + n * (look(groundMap, normalize(d + n * s)).r - more.r)) * 7.0;
      float ripple = texture(noise, d.yzx * 9.3 + d * 3.1 + time * 0.02).r - 0.5; rough = normalize(rough + (1.0 - land) * 0.022 * ripple * (e + n));
      ground = mix(ground, ground * (0.50 + 0.55 * texture(noise, d * 7.7).r + 0.45 * texture(noise, d.zxy * 24.0).r), land);
      float light = dot(rough, sun), flat_ = dot(N, sun), day = smoothstep(-0.10, 0.25, flat_);
      vec3 shine = mix(vec3(1.0, 0.36, 0.12), vec3(1.0, 0.965, 0.91), smoothstep(-0.02, 0.34, flat_)) * 2.7;
      vec3 high = normalize(d + (eye - N * facing) * 0.006 / max(facing, 0.25)); float cloud = cloudsAt(high), toSun = cloudsAt(normalize(high + sun * 0.011)), shadow = cloudsAt(normalize(d + sun * 0.015));
      vec3 color = ground * (shine * max(light, 0.0) * (1.0 - 0.72 * shadow) + vec3(0.010, 0.016, 0.034) * (0.4 + day));
      vec3 h = normalize(sun + eye); float gleam = max(dot(rough, h), 0.0), edge = 0.02 + 0.98 * pow(1.0 - max(dot(h, eye), 0.0), 5.0);
      color += (1.0 - land) * (1.0 - shadow) * shine * day * edge * (pow(gleam, 420.0) * 2.2 + pow(gleam, 70.0) * 0.22);                 // the sun on the water
      float relief = clamp(1.0 + 1.7 * (cloud - toSun), 0.30, 1.5); vec3 white = vec3(0.90, 0.93, 0.97) * (shine * smoothstep(-0.06, 0.9, flat_ + 0.05) * relief * 0.50 + vec3(0.014, 0.022, 0.045) * (0.3 + day));
      color += vec3(1.0, 0.50, 0.17) * more.g * smoothstep(0.05, -0.16, flat_) * 2.6 * (1.0 - 0.9 * cloud);                              // cities at night
      color = mix(color, white, smoothstep(0.0, 0.95, cloud) * 0.96);
      vec3 air = mix(vec3(0.95, 0.42, 0.16), vec3(0.20, 0.46, 1.0), smoothstep(-0.05, 0.30, flat_)) * day; color = mix(color, air * 0.85, pow(1.0 - facing, 3.6) * 0.62) + air * 0.012;
      float ring = exp(-pow((far - wave) / (0.012 + 0.05 * wave), 2.0)) * waveOn; color += vec3(1.0, 0.72, 0.45) * ring * 1.6 + vec3(1.0, 0.33, 0.07) * heat * (0.9 * exp(-far * 13.0) + 0.16 * exp(-far * 4.0));
      gl_FragColor = vec4(color * shade, 1.0);
    }` });

// Rock and ice below the surface. It glows in the color of its app deep down, and like lava where the sword went in.
const inside = (color, power, rock) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, tint: { value: new THREE.Color(color) }, power: { value: power }, rock: { value: rock }, moves: { value: rock } },
  vertexShader: `${BREAK}
    varying vec3 vRest, vWorld; varying vec2 vLight; varying float vNear;
    void main() { vec3 p = position.xyz * REACH, n = normalize(p); vRest = p; vLight = light; p = broken(p, n, vNear); vec4 w = modelMatrix * vec4(p, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    precision highp sampler3D; uniform sampler3D noise; uniform vec3 sun, tint; uniform float power, rock, heat, time, shade; varying vec3 vRest, vWorld; varying vec2 vLight; varying float vNear;
    void main() {
      vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld))), eye = normalize(cameraPosition - vWorld); float cloud = texture(noise, vRest * 0.55).r, fine = texture(noise, vRest * 2.3).r;
      vec2 lit = clamp(vLight, 0.0, 1.0); vec3 base = mix(mix(tint * 0.01, tint * 0.32, smoothstep(0.42, 0.66, cloud)), mix(vec3(0.030, 0.022, 0.018), vec3(0.16, 0.115, 0.085), fine * fine * 1.6), rock);
      vec3 color = base * (max(dot(N, sun), 0.0) * 2.6 + 0.10) + tint * lit.y * 0.10 + tint * pow(max(dot(N, normalize(sun + eye)), 0.0), 40.0) * (1.0 - rock);
      float thrown = rock * step(vNear, 0.17); color += tint * pow(lit.x, 5.0) * power * (0.35 + 0.65 * smoothstep(0.0, 0.5, 1.0 - heat)) * (1.0 - thrown);
      float hot = heat * exp(-vNear * 3.4) * (0.35 + 1.5 * smoothstep(0.35, 0.62, texture(noise, vRest * 0.9 + time * 0.012).r)); color += mix(vec3(1.0, 0.09, 0.008), vec3(1.0, 0.30, 0.035), min(hot, 1.0)) * hot * mix(0.9, 0.10 + 2.6 * lit.x * sqrt(lit.x), rock) * mix(mix(1.5, 2.6, rock), 0.30 * smoothstep(0.35, 1.0, lit.x), thrown);
      gl_FragColor = vec4(color * shade, 1.0);
    }` });
const LAYERS = { crust: ["#58d000", 1.1, 1], mantle: ["#ff4205", 1.8, 0], outer_core: ["#5a22ff", 2.8, 0], inner_core: ["#ff1480", 2.4, 0] }, earth = new THREE.Group(); earth.scale.setScalar(GROW); scene.add(earth);
for (const p of parts) { const layer = p.name.replace(/_(left|right)$/, ""), m = inside(...LAYERS[layer]), mesh = new THREE.Mesh(p.geometry, layer === "crust" ? [m, surface] : [m]); mesh.frustumCulled = false; mesh.name = p.name; mesh.userData.layer = layer; earth.add(mesh); }

const air = new THREE.Mesh(new THREE.SphereGeometry(RADIUS * 1.12, 96, 64), new THREE.ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 sun; uniform float shade; varying vec3 vWorld; void main() { vec3 way = normalize(vWorld - cameraPosition), near = cameraPosition - way * dot(cameraPosition, way); float high = length(near) / ${RADIUS.toFixed(3)} - 1.0, lit = dot(normalize(near), sun);
    float thick = high > 0.0 ? 0.80 * exp(-high / 0.0095) + 0.07 * exp(-high / 0.032) * smoothstep(0.115, 0.05, high) : 0.34 * exp(high / 0.032); float day = smoothstep(-0.30, 0.42, lit);
    vec3 color = mix(vec3(1.0, 0.34, 0.12), mix(vec3(0.42, 0.68, 1.0), vec3(0.13, 0.36, 1.0), smoothstep(0.0, 0.03, high)), smoothstep(-0.22, 0.28, lit)); gl_FragColor = vec4(color * thick * day * 1.25 * shade, 1.0); }` })); air.renderOrder = 3; scene.add(air);

// ---- the sword -----------------------------------------------------------------------------------------------------------------------
const TIP = -5.40, sword = new THREE.Group(), broke = { value: 0 }, lost = { value: 0 }; scene.add(sword);
{ const piles = {}, box = (k) => piles[k] ||= []; swordFile.scene.updateMatrixWorld(true);
  swordFile.scene.traverse((o) => { if (!o.isMesh) return;
    let g = new THREE.BufferGeometry(), from = o.geometry, n = from.attributes.position.count, whole = o; while (whole.parent && !/^(blade|chip|chain|link|guard|gem|grip|wrap|fittings|ring|mark)/.test(whole.name)) whole = whole.parent; const chip = whole.name.startsWith("chip");
    g.setAttribute("position", from.attributes.position.clone()); g.setAttribute("normal", from.attributes.normal.clone()); g.setIndex(from.index.clone());
    if (/^(ring|mark)/.test(whole.name)) addRim(g); else { const r = from.attributes._rim; g.setAttribute("rim", new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => r ? r.getX(i) : 0), 1)); }
    g.applyMatrix4(o.matrixWorld);
    if (chip) { const c = from.attributes._center, at = V(0, 0, 0), all = new Float32Array(n * 3); for (let i = 0; i < n; i++) at.set(c.getX(i), c.getZ(i), -c.getY(i)).applyMatrix4(o.matrixWorld).toArray(all, i * 3); g.setAttribute("center", new THREE.BufferAttribute(all, 3)); }
    box((chip ? "chip " : "") + o.material.name).push(g); });
  const metal = (color, rough) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough, envMapIntensity: 1.1 }), looks = { "Black Ice": () => iceMaterial({ grain: 0.62, pale: 1.0, milk: 0.42 }), Steel: () => metal("#aab4c2", 0.2), "Dark steel": () => metal("#3d434e", 0.26), Cord: () => new THREE.MeshStandardMaterial({ color: "#15161b", roughness: 0.62 }) };
  for (const [name, list] of Object.entries(piles)) { const chip = name.startsWith("chip "), m = looks[name.replace("chip ", "")]();
    if (chip) { const first = m.onBeforeCompile, key = m.customProgramCacheKey?.(); m.onBeforeCompile = (s, r) => { first?.call(m, s, r); Object.assign(s.uniforms, { broke, lost, time: u.time });
        s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
          attribute vec3 center; uniform float broke, lost, time; float rnd(float k) { return fract(sin(dot(center, vec3(12.98, 78.23, 37.71)) + k * 7.7) * 43758.5453); } vec3 spin(vec3 p, vec3 a, float t) { return p * cos(t) + cross(a, p) * sin(t) + a * dot(a, p) * (1.0 - cos(t)); }`)
          .replace("#include <project_vertex>", `{ float late = 0.55 * smoothstep(-5.4, -0.6, center.y) + 0.25 * rnd(1.0), k = smoothstep(late, late + 0.20, broke) * (0.35 + 0.65 * smoothstep(late, 1.25, broke)); vec3 axis = normalize(vec3(rnd(2.0), rnd(3.0), rnd(4.0)) - 0.5);
              transformed = center + spin(transformed - center, axis, k * (2.0 + 9.0 * rnd(5.0)) + k * time * 0.5 * (rnd(6.0) - 0.5)) * (1.0 - 0.25 * k) * (1.0 - lost)
                + k * vec3(sign(center.x) * (0.35 + 1.5 * rnd(7.0)), 0.3 + 3.6 * rnd(8.0) * rnd(8.0) + 0.06 * sin(time * 1.3 + 9.0 * rnd(9.0)), 1.9 * (rnd(10.0) - 0.35)); }
            #include <project_vertex>`); }; m.customProgramCacheKey = () => "chip" + (key ?? m.type); }
    const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.frustumCulled = false; sword.add(mesh); } }
// ---- the story ----------------------------------------------------------------------------------------------------------------
// Where the page is in the story (see journey.js): every part of the page says when it begins and ends.
const journey = await makeJourney({ scene, camera, u, sword, TIP, earth, air, force, fire, ember, beam, print, broke, lost, word, place, up, east, north, face, calm, intro, GROW, RADIUS, leaning, clock: () => now }).catch(plain);
const part = (q) => document.querySelector(q), CRYSTALS = 6.35, LANDING = 0.16; let points = [[0, 0], [1, 1]];
function measure() {
  const h = innerHeight; pages.forEach((p) => p.section.classList.remove("long")); const long = pages.map((p) => p.article.offsetHeight > h * 1.06); pages.forEach((p, i) => p.section.classList.toggle("long", long[i])); journey.layout(); points = [[0, 0]];      // long: doesn't fit on this screen, so it scrolls
  ["#intro", "#layers", "#split", "#four"].forEach((q, i) => { const e = part(q); points.push([e.offsetTop + e.offsetHeight, [1, 5, 6, 7][i]]); });
  pages.forEach(({ section: e }, i) => points.push([e.offsetTop + LANDING * h, 8 + 2 * i], [e.offsetTop + e.offsetHeight - h, 9 + 2 * i])); points.push([document.documentElement.scrollHeight - h, 16]);
}
const along = (list, x, a, b) => { let i = 1; while (i < list.length - 1 && x > list[i][a]) i++; const p = list[i - 1], q = list[i]; return lerp(p[b], q[b], clamp((x - p[a]) / Math.max(1e-6, q[a] - p[a]), 0, 1)); }, yOf = (story) => along(points, story, 1, 0), wanted = () => window.__at ?? along(points, scrollY, 0, 1);
document.fonts?.ready.then(measure); measure();
let wide = innerWidth, high = innerHeight; addEventListener("resize", () => { const s = at, turned = wide !== innerWidth || Math.abs(high - innerHeight) > high * 0.2; wide = innerWidth; high = innerHeight; measure(); if (turned && !trip) go(s); });      // stay at the same moment when the window changes. Not for the address bar of a phone, that would stop the scrolling
let jumped = false; const go = (story) => { scrollTo({ top: Math.round(yOf(story)), behavior: "instant" }); at = wanted(); jumped = true; glide = null; idle = 0; lastY = scrollY; };
// Skip intro: a short cut to black, then straight to the four crystals.
part("#skip").addEventListener("click", () => { document.body.classList.add("cut"); setTimeout(() => { go(CRYSTALS); flash = 0; document.body.classList.remove("cut"); }, 240); });
// Clicking a crystal or a name flies straight there, from wherever you are.
let trip = null, focus = -1;
function fly(to, e) {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); const here = at > 7.5 && at < 15.3 ? clamp(Math.round((at - 8.5) / 2), 0, 3) : at >= 15.3 ? 4 : -1; history.replaceState(null, "", "#" + pages[to].section.id);
  if (here === to) return scrollTo({ top: Math.round(yOf(8 + 2 * to)), behavior: "instant" });
  go(8 + 2 * to); trip = { from: here, to, w: here < 0 ? 0.03 : 0, home: scrollY }; focus = e.detail ? -1 : to;      // opened with the keyboard: carry on from there with the keyboard
}
// Somebody who stops scrolling in the middle of a flight doesn't stay in the tunnel: the rest plays by itself, in the direction they were going.
let glide = null, idle = 0, lastY = scrollY, way = 1; for (const e of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(e, () => { glide = null; idle = 0; }, { passive: true });
function coast(dt) {
  const k = Math.floor((at - 7) / 2), w = at - 7 - 2 * k, flying = at > 7 && w > (k ? 0.012 : 0.07) && w < 0.985; if (trip || calm.matches || window.__at !== undefined || !flying && !glide) { glide = null; idle = 0; lastY = scrollY; return; }
  if (!glide) { if (scrollY !== lastY) { way = Math.sign(scrollY - lastY); idle = 0; } else idle += dt; lastY = scrollY; if (idle < 0.28) return; glide = { y: scrollY, to: yOf(way > 0 ? 8 + 2 * k : k ? 7 + 2 * k : 6.9), speed: 0 }; }
  const left = glide.to - glide.y, step = Math.min(Math.abs(left), dt * (glide.speed = Math.min(lerp(glide.speed, innerHeight * (k === 4 ? 0.95 : 0.8), 1 - Math.exp(-dt / 0.25)), Math.abs(left) * 5 + 30))); glide.y += Math.sign(left) * step; scrollTo({ top: glide.y, behavior: "instant" }); lastY = scrollY; if (Math.abs(left) < 1) glide = null, idle = 0;
}
[...labels, ...menu].forEach((a, i) => a.addEventListener("click", (e) => fly(i % 4, e)));
part("h1 a").addEventListener("click", (e) => { e.preventDefault(); trip = null; history.replaceState(null, "", location.pathname); document.body.classList.add("cut"); setTimeout(() => { go(0); flash = 0; document.body.classList.remove("cut"); }, 240); });
const direct = () => { const i = pages.findIndex((p) => "#" + p.section.id === location.hash); if (i >= 0) { trip = null; go(8 + 2 * i); } }; addEventListener("hashchange", direct);
function intro(all, silent) {                                                  // the first part. silent: only the picture, for later parts that build on it
  const k = Math.min(1, all / HOME), t0 = Math.max(0, (all - HOME) / (1 - HOME)), t = t0 < 0.13 ? t0 * 2 : 0.26 + (t0 - 0.13) / 0.87 * 0.74, home = 1 - smoothstep(k, 0.42, 1), p = pushBack(t), g = k < 1 ? drop(k) : gap(t), jolt = calm.matches ? 0 : p; Object.assign(u.force, { value: p }); u.crack.value = cracking(t); u.blast.value = blasting(t); u.heat.value = hot(t); u.push.value = shove(t); broke.value = chipping(t); u.wave.value = smoothstep(t, 0.71, 1) * 1.5; u.waveOn.value = smoothstep(t, 0.712, 0.735) * (1 - smoothstep(t, 0.80, 0.97)) + 0.22 * p * (0.6 + 0.4 * Math.sin(now * 5));
  if (p > 0.05 && p < 1.01 && t < 0.70) u.wave.value = 0.10 + 0.32 * ((now * 0.55) % 1), u.waveOn.value = 0.20 * p * (1 - ((now * 0.55) % 1));
  sword.quaternion.copy(face).multiply(roll.setFromAxisAngle(e1.set(0, 1, 0), rad(-62) + 0.30 * Math.sin(t * 11) * (1 - smoothstep(t, 0.25, 0.45)) + (1 - k) * 1.5)).multiply(roll.setFromAxisAngle(e1.set(0, 0, 1), jolt * 0.010 * shakeOf(1, 1)));
  place(jolt * 0.022 * shakeOf(2, 1), jolt * 0.022 * shakeOf(4, 1), g + jolt * 0.05 * shakeOf(3, 0.6) - TIP, sword.position);
  title.smash.value = clamp((k - 0.70) / 0.30, 0, 1) * 0.55 + clamp(t / 0.24, 0, 1) * 0.95; word.visible = t < 0.24; sword.visible = k > 0.08;
  word.quaternion.copy(turned).multiply(roll.setFromAxisAngle(e1.set(0, 1, 0), leaning.x * 0.10)).multiply(roll.setFromAxisAngle(e1.set(1, 0, 0), -leaning.y * 0.07));
  place(0, 0, g - 0.20, force.position); force.visible = p > 0.002; sparks.tip.value = Math.max(0, g); sparks.stab.value = smoothstep(t, 0.715, 0.74); fire.visible = p > 0.002 || sparks.stab.value > 0;
  place(-0.5, -0.6, 0.55, ember.position); ember.intensity = 22 * p + 24 * smoothstep(t, 0.71, 0.75) * (0.85 + 0.15 * Math.sin(now * 13));
  const narrow = clamp(1.25 / camera.aspect, 1, 1.9), [a, b, c] = eye(t).map((v, i) => lerp(v, homeEye[i], home)), hitShake = calm.matches ? 0 : 0.012 * p + 0.16 * Math.exp(-Math.abs(t - 0.735) * 45) + (k < 1 ? 0.10 * Math.exp(-Math.abs(k - 0.76) * 16) : 0); place(a * narrow, b * narrow, c * (0.6 + 0.4 * narrow), camera.position); camera.position.addScaledVector(up, hitShake * shakeOf(7, 0.8)).addScaledVector(east, hitShake * shakeOf(9, 0.8));
  camera.fov = lerp(zoom(t), homeZoom, home); camera.up.copy(up); camera.lookAt(place(...aim(t).map((v, i) => lerp(v, homeAim[i], home)), e2)); camera.quaternion.multiply(roll.setFromAxisAngle(e1.set(0, 0, 1), lerp(tilt(t), homeTilt, home))); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  if (silent || jumped) { was = t; wasHome = k; if (!silent) jumped = false; return; }      // no sounds for something nobody saw
  if (was < 0.722 && t >= 0.722) { hit(); if (!calm.matches) flash = 0.55; } else if (was > 0.70 && t <= 0.70) fade("explosion"); was = t;
  if (wasHome < 0.72 && k >= 0.72) { smash(); if (!calm.matches) flash = Math.max(flash, 0.22); } else if (wasHome > 0.6 && k <= 0.6) fade("glass"); wasHome = k;
  whoosh((k < 1 ? 0.4 * smoothstep(k, 0.74, 1) : roar(t)) * lerp(1, 0.4 * p, smoothstep(still, 0.25, 2.5)));      // when nobody scrolls, a falling sword goes silent and a pushing one calms down
}
function frame(ms) {
  const dt = Math.min((ms - before) / 1000, 0.1), from = at; before = ms; now += dt; u.time.value = 40 + now * (calm.matches ? 0.35 : 1); flash *= Math.exp(-dt * 7); leaning.lerp(mouse, 1 - Math.exp(-dt / 0.25));
  if (trip) { trip.w += dt / (calm.matches ? 0.7 : trip.from < 0 ? 2.5 : 2.3); at = wanted(); if (trip.w >= 1 || Math.abs(scrollY - trip.home) > innerHeight * 0.5) { trip = null; if (focus >= 0) requestAnimationFrame(() => { pages[focus].article.querySelector("h2").focus({ preventScroll: true }); focus = -1; }); } }
  else { coast(dt); const to = wanted(); if (Math.abs(to - at) > 3) { at = to; jumped = true; } else at += (to - at) * (window.__at !== undefined ? 1 : 1 - Math.exp(-dt / 0.13)); }
  still = Math.abs(at - from) > 0.004 * dt ? 0 : still + dt; journey.pose(at, trip); if (rise < 1) u.shade.value *= smoothstep(rise = Math.min(1, rise + dt / 1.1), 0, 1); flash = Math.max(flash, journey.flash()); print.uniforms.flash.value = flash; scene.environmentRotation.y = now * 0.10;
  const c = document.body.classList, page = trip ? trip.to : at > 7.9 && at < 15.1 ? clamp(Math.round((at - 8.5) / 2), 0, 3) : -1; c.toggle("moved", scrollY > 40); c.toggle("free", at > 5.9); c.toggle("long-page", page >= 0 && journey.rects()[page].long && (!trip || trip.w > 0.93) && at > 7.93 + 2 * page); if (page !== current) { current = page; if (location.hash && page >= 0 && "#" + pages[page].section.id !== location.hash || location.hash && at > 15.5) history.replaceState(null, "", location.pathname); menu.forEach((a, i) => i === page ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); } paint();
  keep(ms - last); last = ms;
}
let last = before, current = -1, rise = early ? 0 : 1;
{ const seen = []; scene.traverse((o) => { seen.push([o, o.visible]); o.visible = true; }); intro(0.5, true); journey.warm(); force.visible = fire.visible = word.visible = true; paint(); for (const [o, v] of seen) o.visible = v; }      // build everything before the first scroll
direct(); at = wanted(); journey.pose(at); renderer.setAnimationLoop(frame); flash = 0; was = wasHome = at > 0.5 ? 1 : 0; window.__ready = performance.now(); document.body.classList.remove("wait"); part("#home p").textContent = "Scroll down"; window.__story = go; window.__where = () => at;
