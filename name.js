// A word in solid cracked ice, cut from the letters in letters.js. Every letter is made of separate splinters, so it can shatter.
import * as THREE from "three";
import { LINES, WIDE } from "./letters.js";
import { realIce } from "./ice.js";

const NEXT = 5.75;                                                             // from one letter to the next
const EDGE = [[0, 0], [0.15, 0.72], [0.5, 1], [0.85, 0.72], [1, 0], [0.85, -0.72], [0.5, -1], [0.15, -0.72]], PALE = [1, 0.25, 0.55, 0.25, 1, 0.25, 0.55, 0.25];      // the cut through a stroke: like a blade
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wild = (n) => (rnd() - 0.5) * 2 * n;

// One color as five close shades of ice; several colors side by side for a mix.
export function shades(...colors) {
  if (colors.length > 1) return Array.from({ length: 5 }, (_, i) => colors[i % colors.length]);
  return [[0, 0.50], [0.008, 0.40], [-0.006, 0.56], [0.016, 0.33], [0.004, 0.46]].map(([turn, light]) => { const c = new THREE.Color(colors[0]), h = c.getHSL({}); return "#" + c.setHSL((h.h + turn + 1) % 1, Math.max(h.s, 0.86), light).getHexString(); });
}

// rows: the word split over lines. tall: height of a letter. The middle of everything is at 0.
// parts: the shades for each three letters, counted through the whole word.
export function makeName(rows, tall, uniforms, { weight = 0.98, deep = 0.62, parts = [undefined] } = {}) {
  let at, rim, center, own, count_ = 0; const k = tall / 6, piles = parts.map(() => [[], [], [], []]), line = 6 * 1.36, high = (rows.length - 1) * line + 6;
  const face = (points, pales, mid, dust = 0) => { for (let i = 1; i < points.length - 1; i++) for (const j of [0, i, i + 1]) { at.push(...points[j]); rim.push(pales[j]); center.push(...mid); own.push(dust); } };
  rows.forEach((word, row) => { const wide = (word.length - 1) * NEXT + 4;
    [...word.toUpperCase()].forEach((letter, n) => { [at, rim, center, own] = piles[Math.min(parts.length - 1, Math.floor(count_++ / 3))]; const X = (n * NEXT - wide / 2) * WIDE, Y = high / 2 - row * line;
      for (const text of (LINES[letter] ?? "").split("|").filter(Boolean)) {
        const p = text.split(" ").map((q) => q.split(",").map(Number)).map(([x, y]) => [X + x * WIDE, Y - y]), closed = p.length > 2 && p[0].join() === p.at(-1).join(), last = p.length - 1, feet = closed || [[0, 1], [last, last - 1]].forEach(([e, f]) => { if (p[e][0] !== p[f][0]) return; const y = p[e][1]; if (y < Y - 5.99) p[e][1] = y - weight / 2; else if (y > Y - 0.01) p[e][1] = y + weight / 2; }), sides = [], sharp = [];
        const way = (i) => { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
        for (let i = 0; i <= last; i++) { const ways = closed ? [way((i - 1 + last) % last), way(i % last)] : [i ? way(i - 1) : way(0), i < last ? way(i) : way(last - 1)], nx = -ways[0][1] - ways[1][1], ny = ways[0][0] + ways[1][0], l = Math.hypot(nx, ny), long_ = 1 / ((nx * -ways[0][1] + ny * ways[0][0]) / l), out = Math.min(3, long_) * weight / 2; sharp.push(long_ > 2.4 && (p[i][1] > Y - 0.01 || p[i][1] < Y - 5.99)); sides.push([nx / l * out, ny / l * out]); }
        for (let i = 0; i < last; i++) { const long = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), count = Math.max(1, Math.round(long / 1.05)), cuts = [[0, 0]]; for (let c = 1; c < count; c++) cuts.push([(c + wild(0.24)) / count, (c + wild(0.24)) / count]); cuts.push([1, 1]);
          const end = (e, s) => { const j = i + e, [wx, wy] = way(i); if (!sharp[j] || Math.abs(wy) < 0.5) return [p[j][0] + s * sides[j][0], p[j][1] + s * sides[j][1]];
              const level = p[j][1] > Y - 3 ? Y + weight / 2 : Y - 6 - weight / 2, x = p[j][0] - s * wy * weight / 2, y = p[j][1] + s * wx * weight / 2; return [Math.min(X + 4 * WIDE + weight / 2, Math.max(X - weight / 2, x + wx * (level - y) / wy)), level]; }, ends = [end(0, 1), end(1, 1), end(0, -1), end(1, -1)];
          const spot = (t, u, z) => { const lx = [0, 1].map((d) => ends[0][d] + (ends[1][d] - ends[0][d]) * t), rx = [0, 1].map((d) => ends[2][d] + (ends[3][d] - ends[2][d]) * t); return [(lx[0] + (rx[0] - lx[0]) * u) * k, (lx[1] + (rx[1] - lx[1]) * u) * k, z * deep * k]; };
          for (let c = 0; c < count; c++) { const lift = wild(0.10), ring = (e) => EDGE.map(([u, z]) => spot(cuts[c + e][0] + (cuts[c + e][1] - cuts[c + e][0]) * u, u, z ? z + lift : 0)), a = ring(0), b = ring(1), mid = [0, 1, 2].map((d) => [...a, ...b].reduce((s, q) => s + q[d], 0) / 16);
            EDGE.forEach((_, e) => { const f = (e + 1) % 8; face([a[e], a[f], b[f], b[e]], [PALE[e], PALE[f], PALE[f], PALE[e]], mid); }); face([...a].reverse(), PALE, mid); face(b, PALE, mid);
            for (let d = 0; d < 2; d++) { const s = (0.05 + 0.13 * rnd()) * 6 * k * 0.55, m = mid.map((v) => v + wild(0.35 * k)), q = Array.from({ length: 4 }, () => [m[0] + wild(s), m[1] + wild(s * 1.6), m[2] + wild(s)]); for (const [x, y, z] of [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]]) face([q[x], q[y], q[z]], [1, 0.3, 0.3], m, 1); } } } } }); });
  const all = new THREE.Group(); piles.forEach(([at, rim, center, own], part) => { if (!at.length) return;
  const g = new THREE.BufferGeometry(); for (const [name, list, n] of [["position", at, 3], ["rim", rim, 1], ["center", center, 3], ["dust", own, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); g.computeVertexNormals();
  g.computeBoundingBox(); const { min, max } = g.boundingBox, wide_ = max.x - min.x, mixed = parts[part].length > 1 && new Set(parts[part]).size < 5;
  const m = realIce({ tones: parts[part], along: [1 / wide_, 0, 0, -min.x / wide_], blur: mixed ? 0.22 : 0.9, grain: 2.3 / tall, milk: 0.25, frost: 0.8, uniforms: uniforms[part] ?? uniforms, attributes: "attribute vec3 center; attribute float dust; uniform float smash, span, middle, ground; float rnd(float k) { return fract(sin(dot(center, vec3(12.98, 78.23, 37.71)) + k * 7.7) * 43758.5453); }",
    move: `float late = 0.20 * abs(center.x - middle) / span + 0.04 * rnd(1.0), k = max(0.0, smash - late), go = 1.0 - exp(-k * 2.6); vec3 r = vec3(rnd(5.0), rnd(6.0), rnd(7.0)), away = vec3(sign(center.x - middle + 0.001) * (0.3 + 2.0 * r.x), 0.0, -0.9 + 4.2 * r.z * r.z);
      pivot = center; turn = spun(normalize(vec3(rnd(2.0), rnd(3.0), rnd(4.0)) - 0.5), go * (2.0 + 8.0 * rnd(8.0))); size = mix(1.0, step(0.0001, k), dust) * (1.0 - smoothstep(0.75, 1.30, k)); at = away * go; at.y = max((3.9 * r.y - 0.3) * k - 4.6 * k * k, min(0.0, ground - pivot.y + 0.03));` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; all.add(mesh); }); return all;
}
export const nameSize = (rows, tall) => ({ wide: (Math.max(...rows.map((r) => r.length)) * NEXT - NEXT + 4) * WIDE * tall / 6, high: ((rows.length - 1) * 1.36 + 1) * tall });
