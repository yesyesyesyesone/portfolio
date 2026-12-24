// The way down: a shaft through the four layers of the Earth. Every layer has its own rock or crystal, and light in the color of its app.
// In here y is the height above the ground, and the sword falls straight down the middle.
import * as THREE from "three";
import { noise } from "./ice.js";
import { cut, solid, prism } from "./crystals.js";

export const STEP = 15, deep = (i) => -13 - i * STEP;                          // where the picture of layer i hangs
const TOP = [3, deep(1) + 4, deep(2) + 4, deep(3) + 4, deep(4) - 6], WIDE = 8.7;      // where each layer begins, and how wide the shaft is
export const CAMERA = [-2.6, 7.3];                                             // the camera slides down along this line: no rocks here

let seed = 41; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wild = (n) => (rnd() - 0.5) * 2 * n;
const f = (v) => v.toFixed(3);
const LAYER = `
  uniform vec3 tints[4]; float into(float y, float top) { return smoothstep(top + 0.7, top - 0.7, y); }
  vec3 tintAt(float y) { vec3 c = tints[0]; c = mix(c, tints[1], into(y, ${f(TOP[1])})); c = mix(c, tints[2], into(y, ${f(TOP[2])})); return mix(c, tints[3], into(y, ${f(TOP[3])})); }
  float deepAt(float y) { return into(y, ${f(TOP[1])}) + into(y, ${f(TOP[2])}) + into(y, ${f(TOP[3])}); }
  vec3 mist(vec3 c, float eyeY, float far) { float y = eyeY - 13.0; vec3 air = mix(mix(mix(tints[0] * 0.016, tints[1] * 0.026, smoothstep(${f(TOP[1] + 5)}, ${f(TOP[1] - 5)}, y)), tints[2] * 0.040, smoothstep(${f(TOP[2] + 5)}, ${f(TOP[2] - 5)}, y)), tints[3] * 0.045, smoothstep(${f(TOP[3] + 5)}, ${f(TOP[3] - 5)}, y)); return mix(c, air, 1.0 - exp(-max(0.0, far - 12.0) * 0.095)); }      // far away everything fades into the color of the layer we are in
`;

export function makeShaft(u, colors) {
  const group = new THREE.Group(), own = { noise, time: u.time, tints: { value: colors.map((c) => new THREE.Color(c)) }, eyeIn: { value: new THREE.Vector3() }, lampY: { value: 0 }, lamp: { value: 1 }, lampTint: { value: new THREE.Color("#ffffff") }, core: { value: 0 } };
  const see = `varying vec3 vAt, vN; varying float vRim, vRock;`;
  const wall = new THREE.ShaderMaterial({ uniforms: own,
    vertexShader: `attribute float rim, kind; ${see} void main() { vec4 p = instanceMatrix * vec4(position, 1.0); vAt = p.xyz; mat3 m = mat3(instanceMatrix); vN = m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))); vRim = rim; vRock = kind; gl_Position = projectionMatrix * modelViewMatrix * p; }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform vec3 eyeIn, lampTint; uniform float time, lampY, lamp, core; ${see} ${LAYER}
      vec3 room(vec3 r, vec3 tint) { float a = (atan(r.x, r.z) + r.y * 0.5) * 5.0, one = pow(max(sin(a), 0.0), 14.0) * smoothstep(1.0, 0.2, abs(r.y)); return mix(vec3(1.0), tint * 1.6, step(0.5, fract(floor(a / 6.2832 + 0.25) * 0.381))) * one; }
      void main() {
        vec3 N = normalize(vN), V = eyeIn - vAt; float far = length(V); V /= far; vec4 big = texture(noise, vAt * 0.17), fine = texture(noise, vAt * 0.83 + 0.3); float y = vAt.y + (big.r - 0.5) * 2.2, deep = deepAt(y), r = length(vAt.xz); vec3 tint = tintAt(y), away = vec3(vAt.x, 0.0, vAt.z) / r;
        vec3 rough = vec3(texture(noise, vAt * 1.7).r, texture(noise, vAt * 1.7 + 0.33).r, texture(noise, vAt * 1.7 + 0.66).r) - 0.5; N = normalize(N + rough * mix(0.16, 1.5, vRock));
        vec3 L = vec3(0.0, lampY, 0.0) - vAt; float l = length(L); L /= l; float lit = lamp * 52.0 / (l * l + 10.0), front = max(dot(N, L), 0.0), shine = max(dot(N, normalize(L + V)), 0.0), open_ = smoothstep(${f(WIDE + 1.5)}, ${f(WIDE - 1.4)}, r);
        float glow = smoothstep(${f(WIDE - 0.9)}, ${f(WIDE + 1.5)}, r), behind = (0.25 + 0.75 * smoothstep(-0.7, 0.5, dot(N, away))) * glow * glow, edge = smoothstep(0.55, 1.0, vRim + (fine.a - 0.5) * 0.9 + (fine.r - 0.5) * 0.8);      // the light behind the rocks comes through the gaps
        vec3 stone = mix(vec3(0.034, 0.030, 0.028), vec3(0.24, 0.20, 0.165), smoothstep(0.30, 0.75, fine.r) * (0.45 + 0.55 * big.r)) * mix(1.0, 0.40, smoothstep(0.4, 1.0, deep)) * (1.0 + 0.5 * edge) * (0.75 + 0.5 * fine.a);
        vec3 rock = stone * (mix(lampTint, vec3(1.0, 0.95, 0.9), 0.55) * front * lit * 2.1 * (0.35 + 0.65 * open_) + tint * 0.05) + tint * behind * (0.16 + 2.2 * stone) + stone * vec3(0.55, 0.74, 1.0) * (max(N.y, 0.0) + 0.2) * 3.0 * smoothstep(-13.0, 2.0, vAt.y);
        float gap = texture(noise, vAt * 0.31 + 0.6 + (fine.rgb - 0.5) * 0.012).g / (0.026 + 0.062 * fine.r), vein = (0.40 * exp(-gap * gap) + 0.55 * exp(-gap * gap * 5.0)) * smoothstep(0.52, 0.66, big.r); rock += tint * vein * (0.22 + 1.1 * deep) * (0.75 + 0.25 * sin(time * 1.3 + vAt.y * 2.0));                                  // thin glowing cracks in the rock
        vec3 R = refract(-V, N, 0.72), ice = vec3(0.0); float open = 1.0;                                                                                                        // crystals: look into them, a few steps deep
        for (int i = 0; i < 3; i++) { vec4 x = texture(noise, (vAt + R * (0.12 + 0.42 * float(i))) * 0.42 + 0.21 * float(i)); float veil = smoothstep(0.42, 0.70, x.r), crack = exp(-pow(x.g / (0.026 + 0.045 * x.a), 2.0)) * 0.8 * smoothstep(0.50, 0.66, x.r); ice += open * (tint * veil * 0.20 + mix(tint, vec3(1.0), 0.45) * crack * 0.22); open *= 1.0 - 0.3 * veil; }
        vec3 pale = mix(tint, vec3(1.0, 0.95, 0.98), 0.45); float thin = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 crystal = ice * (0.10 + 1.5 * lit * (0.25 + front) * (0.3 + 0.7 * open_)) + tint * behind * 0.40 + pale * (edge * 0.22 * lit * (0.2 + front) + pow(shine, 160.0) * lit * 1.8 * smoothstep(0.35, 0.62, fine.r)) + room(reflect(-V, N), tint) * (0.05 + 0.6 * thin) * (0.25 + 0.75 * open_) + mix(lampTint, tint, 0.5) * front * lit * 0.055;
        vec3 color = mix(crystal, rock, vRock); color += tint * core * 1.4 * smoothstep(26.0, 0.0, vAt.y - (${f(TOP[4])}));
        gl_FragColor = vec4(mist(color, eyeIn.y, far), 1.0); }` });

  // the wall behind the rocks: soil with glowing veins, then lava, then light
  const backing = new THREE.Mesh(new THREE.CylinderGeometry(WIDE + 1.9, WIDE + 1.9, TOP[0] - TOP[4], 72, 1, true), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: own, vertexShader: `varying vec3 vAt; void main() { vAt = position + vec3(0.0, ${f((TOP[0] + TOP[4]) / 2)}, 0.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform vec3 eyeIn; uniform float time, core; varying vec3 vAt; ${LAYER}
      void main() { float far = length(eyeIn - vAt); vec3 q = vAt * vec3(0.13, 0.10, 0.13); vec4 a = texture(noise, q + vec3(0.0, time * 0.006, 0.0)), b = texture(noise, q * 2.7 + vec3(0.0, time * 0.017, a.r * 0.4)); float y = vAt.y + (a.r - 0.5) * 2.2, deep = deepAt(y); vec3 tint = tintAt(y);
        float flow = smoothstep(0.36, 0.70, a.r * 0.6 + b.r * 0.4), power = mix(0.75, 1.5, smoothstep(0.3, 1.0, deep)) * mix(1.0, 0.42, smoothstep(1.4, 2.6, deep)); vec3 c = tint * (0.12 + 2.1 * flow * flow) * power + mix(tint, vec3(1.0, 0.85, 0.6), 0.45) * pow(flow, 5.0) * power * 1.6; c += tint * core * 2.0;
        gl_FragColor = vec4(mist(c, eyeIn.y, far), 1.0); }` }));
  backing.position.y = (TOP[0] + TOP[4]) / 2; group.add(backing); const floor = new THREE.Mesh(new THREE.CircleGeometry(WIDE + 2, 48).rotateX(-Math.PI / 2).translate(0, (TOP[4] - TOP[0]) / 2, 0), backing.material); backing.material.side = THREE.DoubleSide; floor.position.y = backing.position.y; group.add(floor);

  const I = new THREE.Matrix4(), rock = () => { const p = [], N = 11; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; p.push([[Math.cos(a) * r + wild(0.28), y + wild(0.28), Math.sin(a) * r + wild(0.28)], 0.72 + 0.34 * rnd()]); } return solid([[cut(p), I, 1]], 0.09); };
  const shapes = { rock: [rock(), rock(), rock()], crystal: [0, 1, 2].map(() => solid([[prism(0.5, 3.4 + wild(0.4), 0.9), I, 0]], 0.07)) };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(), layers = [];
  const at = new THREE.Vector3(), away = new THREE.Vector3(), eye = new THREE.Vector3(), to = new THREE.Vector3(), blocks = (x, size) => [0, 1, 2, 3].some((i) => { eye.set(CAMERA[0], deep(i) + 9, CAMERA[1]); to.set(0, deep(i), 0).sub(eye); const l = to.length(), t = Math.min(1.05, Math.max(0, to.divideScalar(l).dot(x.clone().sub(eye)) / l)); return eye.addScaledVector(to, t * l).distanceTo(x) < 2.4 + 2.6 * t + size; });      // is this between the camera and a picture?
  const WHAT = [[300, 0.10, 1.45], [330, 0, 1.35], [330, 0.86, 1.15], [360, 1, 1.05]];      // how many pieces, how many of them crystals, how big
  WHAT.forEach(([count, share, size], layer) => { const lists = { rock: [[], [], []], crystal: [[], [], []] };
    for (let i = 0; i < count; i++) { const y = lerp(TOP[layer], TOP[layer + 1], (i + rnd()) / count), a = i * 2.39996 + wild(0.25), kind = rnd() < share ? "crystal" : "rock", r = WIDE + (kind === "rock" ? wild(0.9) + 0.5 : 1.0 + wild(0.4)), k = size * (0.62 + 0.95 * rnd() * rnd() + 0.2 * rnd());
      p.set(Math.cos(a) * r, y, Math.sin(a) * r); if (Math.hypot(p.x - CAMERA[0], p.z - CAMERA[1]) < 3.4) continue; let reach = k;
      if (kind === "rock") { q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)); s.set(k * (1 + wild(0.25)), k * (1 + wild(0.25)), k * (1 + wild(0.25))); } else { way.set(-Math.cos(a) + wild(0.45), 0.25 + wild(0.7), -Math.sin(a) + wild(0.45)).normalize(); q.setFromUnitVectors(Y, way); s.set(k * (1.1 + 0.5 * rnd()), k * (0.7 + 0.75 * rnd()), k * (1.1 + 0.5 * rnd())); if (layer === 0) s.multiplyScalar(0.55); reach = 3.6 * s.y; }
      if ([0, 0.5, 1].some((t) => blocks(at.copy(p).addScaledVector(kind === "rock" ? away.set(0, 0, 0) : way, t * reach), kind === "rock" ? k : 0.5))) continue;
      lists[kind][i % 3].push(m.compose(p, q, s).clone()); }
    const all = new THREE.Group(); for (const [kind, three] of Object.entries(lists)) three.forEach((list, n) => { if (!list.length) return; const mesh = new THREE.InstancedMesh(shapes[kind][n], wall, list.length); list.forEach((x, i) => mesh.setMatrixAt(i, x)); mesh.frustumCulled = false; all.add(mesh); }); layers.push(all); group.add(all); });

  // dust that floats in the light, always around the camera
  const N = 520, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute("own", new THREE.BufferAttribute(Float32Array.from({ length: N * 4 }, rnd), 4));
  const dust = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...own, dots: u.dots }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 own; uniform float time, dots; uniform vec3 eyeIn; varying vec3 vC; ${LAYER} void main() { float low = eyeIn.y - 26.0, y = low + mod(own.x * 30.0 + time * (0.15 + 0.7 * own.w) - low, 30.0), a = own.y * 6.283 + time * 0.03 * (own.w - 0.5), r = 8.0 * sqrt(own.z); vec4 at = modelViewMatrix * vec4(cos(a) * r, y, sin(a) * r, 1.0); gl_Position = projectionMatrix * at;
      gl_PointSize = dots * clamp(1.0 + 26.0 * own.w * own.w / -at.z, 1.0, 9.0); vC = mix(tintAt(y), vec3(1.0), 0.35) * (0.10 + 0.9 * own.w * own.w) * smoothstep(1.5, 4.0, -at.z); }`,
    fragmentShader: `varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * smoothstep(1.0, 0.0, d), 1.0); }` })); dust.frustumCulled = false; dust.renderOrder = 4; group.add(dust);

  const inverse = new THREE.Matrix4();
  return { group, own, rocks: shapes.rock, update(camera, layer) { group.updateMatrixWorld(); own.eyeIn.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(group.matrixWorld).invert()); layers.forEach((l, i) => { l.visible = i - layer < 2.3 && layer - i < 1.6; }); } };
}
const lerp = (a, b, t) => a + (b - a) * t;
