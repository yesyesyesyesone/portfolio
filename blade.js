// The four swords, one for every app, and the ice they break: a blade of black ice in loose pieces on a chain, a dark guard, and the ring with the y on top. All four have the same shape; only the colors in the ice are different.
import * as THREE from "three";
import { mergeGeometries } from "./three-0.180.0/BufferGeometryUtils.js";
import { ICE, noise, addRim } from "./ice.js";

const GUARD = 1.02, TOP = 0.80, PIECES = 6, PITCH = 0.45, ACROSS = [-1, -0.80, -0.36, -0.20, 0, 0.20, 0.36, 0.80, 1], THICK = [0, 0.62, 1, 0.40, 0.34, 0.40, 1, 0.62, 0];      // from one cutting edge to the other: sharp edge, slope, ridge, groove down the middle
export const TIP = TOP - PIECES * PITCH - 1.05, HEAD = GUARD + 0.10 + 0.92 + 0.27 + 0.133 * 1.95;      // where the sword ends at the bottom and at the top

// One piece of blade: an arrowhead pointing down, with barbs swept back at the top.
function piece(out, { top, long, wide, end, point, barb, thick, tip }) {
  const rows = tip ? [0, 0.05, 0.25, 0.5, 0.75, 0.9, 1] : [0, 0.09, 0.5, 0.91, 1], side = (z) => rows.map((v) => ACROSS.map((u, i) => {
    const w = tip ? wide * (1 - v ** 1.7) : THREE.MathUtils.lerp(wide, end, Math.min(1, v * 1.15) ** 0.6), a = Math.abs(u), cut = v === 0 || (v === 1 && !tip);
    return [u * w, top - long * v - point * (1 - a) * (tip ? 1 - v : 1) + barb * a ** 5 * (1 - v) ** 3, z * thick * THICK[i] * (cut ? 0.55 : 1) * (tip ? 1 - v ** 2 : 1)];
  }));
  const front = side(1), back = side(-1), quad = (rim, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) out.push([p[0], p[1], p[2], rim]); }, pale = (r, i) => i === 0 || i === 7 ? 1 : r === 0 ? 0.7 : 0;
  for (const [s, flip] of [[front, false], [back, true]]) for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < 8; i++) flip ? quad(pale(r, i), s[r][i], s[r][i + 1], s[r + 1][i + 1], s[r + 1][i]) : quad(pale(r, i), s[r][i], s[r + 1][i], s[r + 1][i + 1], s[r][i + 1]);
  for (const [r, flip] of [[0, false], [rows.length - 1, true]]) for (let i = 0; i < 8; i++) flip ? quad(0.8, front[r][i], back[r][i], back[r][i + 1], front[r][i + 1]) : quad(0.8, front[r][i], front[r][i + 1], back[r][i + 1], back[r][i]);
}
function solid(points) {                                                       // flat faces with hard edges
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(points.flatMap((p) => p.slice(0, 3)), 3)); g.setAttribute("rim", new THREE.Float32BufferAttribute(points.map((p) => p[3]), 1)); g.computeVertexNormals(); return g;
}
const only = (g, rim) => { const n = g.index ? g.toNonIndexed() : g.clone(); for (const name of Object.keys(n.attributes)) if (name !== "position" && name !== "normal" && !(rim && name === "rim")) n.deleteAttribute(name); if (rim && !n.attributes.rim) n.setAttribute("rim", new THREE.BufferAttribute(new Float32Array(n.attributes.position.count), 1)); return n; };

// Dark, with many thin slanted lights all the way round, in white and the five ice colors: what these swords reflect.
function colorfulRoom(renderer) {
  const room = new THREE.Scene(), dark = new THREE.Color("#0d1016"); room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: dark, side: THREE.BackSide })));
  const light = (color, power, degrees, wide, tall, height, slant) => { const shape = new THREE.PlaneGeometry(wide, tall, 6, 1), shine = new THREE.Color(color).multiplyScalar(power), one = new THREE.Color(), colors = [];      // bright down the middle, fading out to both sides
    for (let i = 0; i < shape.attributes.uv.count; i++) one.copy(dark).lerp(shine, Math.sin(Math.PI * shape.attributes.uv.getX(i)) ** 2).toArray(colors, i * 3);
    shape.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3)); const m = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.position.set(10 * Math.sin(degrees * Math.PI / 180), height, 10 * Math.cos(degrees * Math.PI / 180)); m.lookAt(0, height * 0.4, 0); m.rotateZ(slant); room.add(m); };
  const order = [ICE.blue, "#ffffff", ICE.pink, ICE.green, ICE.purple, "#ffffff", ICE.red, ICE.blue, ICE.pink];
  for (let i = 0; i < 27; i++) { const c = order[i % 9], white = c === "#ffffff"; light(c, white ? 6 : 12, i * 13.33 + 4 * Math.sin(i * 2.3), white ? 0.5 : 0.7 + 0.5 * Math.abs(Math.sin(i * 1.3)), 16, Math.sin(i * 1.7), 0.5); }
  light("#ffffff", 5, 0, 9, 3, 11, 0); light("#7fb4ff", 2, 180, 9, 4, -10, 0); const maker = new THREE.PMREMGenerator(renderer), result = maker.fromScene(room, 0.008).texture; maker.dispose(); return result;
}

// Black ice: deep wet color with black patches and thin cracks. Five colors run through each other like marble. grain: how fine the pattern is, pale: how light the edges get.
function blackIce({ grain = 1, pale = 0.5, tones, room, glow }) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMap: room, envMapIntensity: 1.5 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { noise, colors: { value: tones.map((c) => new THREE.Color(c)) }, grain: { value: grain }, pale: { value: pale }, glow });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float rim; varying float vRim; varying vec3 vIce;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvIce = position; vRim = rim;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        uniform sampler3D noise; uniform mat3 normalMatrix; uniform vec3 colors[5]; uniform float grain, pale, glow; varying float vRim; varying vec3 vIce; float iceFrost; vec3 iceDeep;
        vec4 marble(float t) { t = fract(t) * 5.0; int one = int(t), two = one == 4 ? 0 : one + 1; float f = smoothstep(0.30, 0.70, fract(t)); return vec4(mix(colors[one], colors[two], f), 4.0 * f * (1.0 - f)); }      // rgb: color, a: how close to a border
        vec4 ice(vec3 p) { const vec3 aside = vec3(0.3, 0.3, -0.3) / 64.0; return 0.5 * (texture(noise, p + aside) + texture(noise, p - aside)); }      // two looks close together: no squares or stripes in the shine`)
      .replace("#include <color_fragment>", `
        vec4 wide = ice(vIce * 0.83 * grain), close = ice(vIce * 2.9 * grain + 0.37), tiny = ice(vIce * 9.0 * grain + 0.71); float thinness = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
        vec4 mixed = marble(vIce.y * 0.55 * grain + atan(vIce.x, vIce.z) * 0.15915 + (wide.r - 0.5) * 2.1 + (close.r - 0.5) * 0.7 + (tiny.r - 0.5) * 0.12 + thinness * 0.16); vec3 tint = mixed.rgb;      // shifts a little as it turns
        float edge = smoothstep(0.45, 1.0, vRim + (close.r - 0.5) * 0.8 + (tiny.r - 0.5) * 0.5) * pale, crack = (1.0 - smoothstep(0.0, 0.055, wide.g)) * smoothstep(0.4, 0.6, close.r) + (1.0 - smoothstep(0.0, 0.07, close.g)) * 0.5 * smoothstep(0.5, 0.62, wide.r); iceFrost = clamp(max(edge, crack * 0.8), 0.0, 1.0);
        float dark = smoothstep(0.435, 0.555, wide.r * 0.42 + close.r * 0.42 + tiny.r * 0.16); iceDeep = mix(tint * tint * 0.10 + 0.004, tint * 1.12, dark * (1.0 - 0.45 * mixed.a)); iceDeep += tint * 0.45 * pow(close.b, 2.0) * dark;      // dark: the black in black ice
        vec3 white = mix(tint * 1.3, vec3(0.85, 0.90, 0.95), 0.42 + 0.4 * crack); diffuseColor.rgb = mix(iceDeep, white, iceFrost);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.10, 0.34, iceFrost);")
      .replace("#include <normal_fragment_maps>", `
        { vec3 q = vIce * 2.9 * grain + 0.37; const vec2 e = vec2(1.0 / 64.0, 0.0); vec3 slope = normalMatrix * (vec3(texture(noise, q + e.xyy).r, texture(noise, q + e.yxy).r, texture(noise, q + e.yyx).r) - vec3(texture(noise, q - e.xyy).r, texture(noise, q - e.yxy).r, texture(noise, q - e.yyx).r)); normal = normalize(normal - (slope - dot(slope, normal) * normal) * (1.0 - 0.7 * iceFrost) / grain); }      // how the ice bulges, measured in the noise itself, so it is smooth up close`)
      .replace("#include <emissivemap_fragment>", `
        { float thin = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0); totalEmissiveRadiance += iceDeep * (0.14 + 0.9 * thin + glow) * (1.0 - 0.8 * iceFrost); }      // light that comes through the thin parts`);
  };
  m.customProgramCacheKey = () => "black ice"; return m;
}

// Splinters of ice that stand around the place where a sword went in.
function cluster() {
  let seed = 23; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spread = (n) => (random() - 0.5) * 2 * n, out = [], turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
  for (let i = 0; i < 19; i++) { const a = i * 2.4 + spread(0.3), far = 0.15 + 0.46 * (i / 19) ** 0.8, high = (0.56 - 0.38 * (i / 19)) * (0.55 + 0.7 * random()), w = 0.03 + 0.04 * random() + high * 0.07; turn.setFromUnitVectors(up, p.set(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6).normalize().clone());
    const at = (x, y, z, rim) => { p.set(x, y, z).applyQuaternion(turn); return [p.x + Math.cos(a) * far, p.y - 0.04, p.z + Math.sin(a) * far, rim]; }, ring = (y, r, rim) => Array.from({ length: 5 }, (_, k) => at(r * Math.cos(k / 5 * 6.283 + i), y, r * Math.sin(k / 5 * 6.283 + i), rim)), foot = ring(0, w, 0), neck = ring(high * 0.72, w * 0.82, 0.35), top = at(spread(w * 0.5), high, spread(w * 0.5), 1);
    for (let k = 0; k < 5; k++) { const n = (k + 1) % 5; out.push(foot[k], neck[k], neck[n], foot[k], neck[n], foot[n], neck[k], top, neck[n]); } }
  return out;
}

// parts: the ring, the y and one link of the chain. tones: the colors of each app. Gives back one group for every app; userData.glow makes its ice shine from inside, userData.turn slides the lights over it.
export function makeSwords(renderer, parts, tones) {
  const room = colorfulRoom(renderer), blade = [], cross = [], move = new THREE.Matrix4();
  for (let i = 0; i < PIECES; i++) { const w = 0.37 - 0.085 * i / PIECES; piece(blade, { top: TOP - i * PITCH, long: PITCH - 0.085, wide: w, end: w * 0.70, point: 0.13, barb: 0.10, thick: 0.062 }); }
  piece(blade, { top: TOP - PIECES * PITCH, long: 1.05, wide: 0.285, point: 0.13, barb: 0.10, thick: 0.062, tip: true });
  const wing = [[0, 0.15, -0.02, -0.42, 0.115], [0.11, 0.14, -0.02, -0.33, 0.11], [0.21, 0.08, 0, -0.17, 0.09], [0.34, 0.075, 0, -0.085, 0.07], [0.56, 0.10, 0.03, -0.05, 0.06], [0.76, 0.19, 0.11, 0.04, 0.045], [0.96, 0.42, 0.42, 0.42, 0]];      // the guard: place along the wing, top, ridge, bottom, how thick
  for (const sx of [1, -1]) for (const sz of [1, -1]) for (let i = 0; i + 1 < wing.length; i++) {
    const [a, b] = [wing[i], wing[i + 1]], at = (w, k) => [sx * w[0], w[k], k === 2 ? sz * w[4] : sz * w[4] * 0.18, 0], turn = sx * sz > 0;
    for (const k of [1, 2]) { const q = [at(a, k), at(a, k + 1), at(b, k + 1), at(b, k)]; if (!turn) q.reverse(); cross.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    for (const k of [1, 3]) if (sz > 0) { const flat = (w, z) => [sx * w[0], w[k], z * w[4] * 0.18, 0], q = [flat(a, 1), flat(b, 1), flat(b, -1), flat(a, -1)]; if ((k === 1) !== (sx > 0)) q.reverse(); cross.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
  const low = GUARD + 0.10, long = 0.92, gem = new THREE.OctahedronGeometry(0.095, 0); gem.scale(0.75, 1.5, 1.55); gem.translate(0, GUARD - 0.03, 0); const grip = new THREE.CylinderGeometry(0.066, 0.074, long, 24, 20); grip.translate(0, low + long / 2, 0);
  class Wrap extends THREE.Curve { constructor(way) { super(); this.way = way; } getPoint(t, p = new THREE.Vector3()) { const a = this.way * (t * Math.PI * 7 + 0.4), r = 0.076 - 0.006 * t; return p.set(r * Math.sin(a), low + 0.03 + t * (long - 0.06), r * Math.cos(a)); } }
  const link = only(parts.link), links = Array.from({ length: Math.ceil((PIECES * PITCH + 0.3) / 0.091) }, (_, i) => link.clone().applyMatrix4(move.makeRotationY(Math.PI / 4 + Math.PI / 2 * (i % 2)).setPosition(0, TOP + 0.1 - i * 0.091, 0)));
  const ends = [low + 0.02, low + long].map((y) => only(new THREE.CylinderGeometry(0.094, 0.094, 0.055, 8).translate(0, y, 0))), top = ["ring", "mark"].map((n) => { const g = parts[n].clone(); if (!g.attributes.rim) addRim(g); return only(g, true).scale(1.95, 1.95, 1.95).translate(0, low + long + 0.27, 0); });
  const shapes = { ice: mergeGeometries([solid(blade), only(gem, true), only(grip, true)]), top: mergeGeometries(top), steel: mergeGeometries([...links, ...ends]), guard: only(solid(cross)).translate(0, GUARD, 0), dark: mergeGeometries([1, -1].map((way) => only(new THREE.TubeGeometry(new Wrap(way), 220, 0.021, 6)))) };
  const metal = (rough) => new THREE.MeshStandardMaterial({ color: "#8a93a0", metalness: 1, roughness: rough, envMap: room }), steel = metal(0.22), guard = metal(0.20), dark = new THREE.MeshStandardMaterial({ color: "#14161b", roughness: 0.55, metalness: 0.2, envMap: room });
  const pile = solid(cluster());
  return tones.map((t) => { const s = new THREE.Group(), glow = { value: 0 }, crystals = new THREE.Mesh(pile, blackIce({ grain: 1.4, pale: 0.5, tones: t, room, glow })); crystals.frustumCulled = false; const ice = blackIce({ grain: 0.62, pale: 0.8, tones: t, room, glow }), clay = blackIce({ grain: 1.55, pale: 0.12, tones: t, room, glow }); s.userData = { glow, crystals, room, turn: (y) => { for (const m of [ice, clay, steel, guard, dark, crystals.material]) m.envMapRotation.y = y; } };
    for (const [shape, material] of [["ice", ice], ["top", clay], ["steel", steel], ["guard", guard], ["dark", dark]]) { const m = new THREE.Mesh(shapes[shape], material); m.frustumCulled = false; s.add(m); } return s; });
}

// Splinters that jump out where a sword goes in or comes out. since: seconds since that moment.
export function makeChips(color, N = 110) {
  const one = new THREE.TetrahedronGeometry(0.075), g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", one.attributes.position); g.instanceCount = N; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; g.setAttribute("own", new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, rnd), 4));
  const own = { since: { value: 9 }, tint: { value: new THREE.Color(color) } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: own, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 own; uniform float since; varying vec3 vAt; varying float vWhite; vec3 spin(vec3 p, vec3 a, float t) { return p * cos(t) + cross(a, p) * sin(t) + a * dot(a, p) * (1.0 - cos(t)); }
      void main() { float a = own.x * 6.2832, go = 0.25 + 1.9 * own.y * own.y, t = since; vec3 p = spin(position * vec3(0.55, 1.5, 0.55) * (0.3 + 1.1 * own.w) * (1.0 - smoothstep(0.55, 1.0, t)), normalize(own.xyz - 0.45), 3.0 * a + t * (6.0 + 14.0 * own.z)) + vec3(cos(a) * go, 0.9 + 3.6 * own.z, sin(a) * go) * t - vec3(0.0, 4.4 * t * t, 0.0);
        vec4 at = modelViewMatrix * vec4(p, 1.0); vAt = at.xyz; vWhite = own.w; gl_Position = projectionMatrix * at; }`,
    fragmentShader: `uniform vec3 tint; varying vec3 vAt; varying float vWhite; void main() { vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))); float l = max(dot(n, normalize(vec3(-0.5, 0.7, 0.55))), 0.0); gl_FragColor = vec4(mix(tint, vec3(0.9, 0.96, 1.0), 0.25 + 0.5 * vWhite) * (0.16 + 1.5 * l * l), 1.0); }` }));
  m.frustumCulled = false; m.userData = own; return m;
}

// Cracks that run through the ice away from a sword, with light in them. grow: how far they have come (0 to 1), power: how bright they are.
export function makeCracks(color, tones, start) {
  let seed = start; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spread = (n) => (random() - 0.5) * 2 * n, at = [], own = [], tint = [], index = [], WIDE = 0.15, colors = [color, ...tones].map((c) => new THREE.Color(c));
  const crack = (x, z, way, long, thick, c, from) => { const line = [[x, z]], more = []; let left = long;
    while (left > 0) { const go = 0.09 + 0.21 * random(); way += spread(0.42); x += Math.cos(way) * go; z += Math.sin(way) * go; left -= go; line.push([x, z]); if (random() < 0.34 && long > 0.45 && left > 0.1) more.push([x, z, way + (random() < 0.5 ? -1 : 1) * (0.5 + 0.6 * random()), left * 0.6, thick * 0.6, c, from + long - left]); }
    let d = from; const first = at.length / 3, end = line.length - 1; line.forEach((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(end, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = 1 - i / end, w = WIDE * (0.3 + 0.7 * e); if (i) d += Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1]);
      for (const s of [-1, 1]) { at.push(q[0] - (b[1] - a[1]) / l * w * s, 0, q[1] + (b[0] - a[0]) / l * w * s); own.push(s, w, d, thick * e ** 0.7); tint.push(c.r, c.g, c.b); } if (i) { const k = first + i * 2; index.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); more.forEach((m) => crack(...m)); };
  for (let i = 0; i < 13; i++) crack(0, 0, i / 13 * 6.283 + spread(0.2), 1.5 + 1.7 * random(), 0.024, i % 3 ? colors[0] : colors[1 + i % 5], 0);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("own", new THREE.Float32BufferAttribute(own, 4)); g.setAttribute("tint", new THREE.Float32BufferAttribute(tint, 3)); g.setIndex(index); const u = { grow: { value: 1 }, power: { value: 1 }, time: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec4 own; attribute vec3 tint; varying vec4 vOwn; varying vec3 vTint; void main() { vOwn = vec4(own.x * own.y, own.yzw); vTint = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float grow, power, time; varying vec4 vOwn; varying vec3 vTint; void main() { float d = abs(vOwn.x), px = fwidth(vOwn.x) * 0.9, w = max(vOwn.w, px), thin = min(1.0, vOwn.w / px), end = grow * 3.6, on = smoothstep(end, end - 0.25, vOwn.z), ahead = (vOwn.z - end + 0.15) / 0.16, front = exp(-ahead * ahead) * (1.0 - grow);
      float body = smoothstep(w, w * 0.45, d) * thin, core = smoothstep(w * 0.55, w * 0.15, d) * thin, halo = exp(-d * 26.0) * (1.0 - d / vOwn.y); vec3 c = vTint * (body * 1.5 + halo * 0.34) + (vTint * 0.4 + 0.6) * core * 1.3; gl_FragColor = vec4(c * on * (0.86 + 0.14 * sin(time * 1.3 - vOwn.z * 3.0)) * (1.0 + 3.0 * front) * power, 1.0); }` })); m.frustumCulled = false; m.renderOrder = 3; m.userData = u; return m;
}

// The ring with the y and the chain link are modelled in Blender. Everything else about the swords is made here.
export async function loadParts(url) {
  let b; for (let i = 1; !b; i++) try { const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status); b = await r.arrayBuffer(); } catch (e) { if (i === 4) throw e; await new Promise((go) => setTimeout(go, 250 * 2 ** i)); }
  const [x, y] = new Uint8Array(b, 0, 2); if (x === 0x1f && y === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return Object.fromEntries(JSON.parse(new TextDecoder().decode(new Uint8Array(b, 0, 400))).map(({ name, points, index, size, p, n, i }) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(new Int16Array(b, 400 + p, points * 3), (v) => v / 32767 * size), 3)); g.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from(new Int8Array(b, 400 + n, points * 3), (v) => v / 127), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, 400 + i, index), 1)); return [name, g]; }));
}
