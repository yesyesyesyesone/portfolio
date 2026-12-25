// Ice, and what it mirrors: a lamp and a few soft lights. All drawn in code: no pictures and no files from any game.
import * as THREE from "three";

export const ICE = { blue: "#0b7fa8", green: "#17a02c", red: "#c01410", purple: "#7d12bd", pink: "#e3177f" };

// ---- a block of noise that repeats in every direction ----------------------------------------------------------------
// red: soft clouds   green: distance to big cracks   blue: distance to small cracks   alpha: fine grain
function noiseBlock(size = 64) {
  let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lattice = (n) => { const v = Float32Array.from({ length: n ** 3 }, random); return (x, y, z) => {
    x *= n; y *= n; z *= n; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t) => t * t * (3 - 2 * t), a = s(x - X), b = s(y - Y), c = s(z - Z);
    const at = (i, j, k) => v[((X + i) % n) + n * (((Y + j) % n) + n * ((Z + k) % n))], mix = (p, q, t) => p + (q - p) * t;
    return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), a), mix(at(0, 1, 0), at(1, 1, 0), a), b), mix(mix(at(0, 0, 1), at(1, 0, 1), a), mix(at(0, 1, 1), at(1, 1, 1), a), b), c);
  }; };
  const cells = (n) => { const p = Float32Array.from({ length: 3 * n ** 3 }, random); return (x, y, z) => {
    x *= n; y *= n; z *= n; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let one = 9, two = 9;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const at = 3 * (((X + i + n) % n) + n * (((Y + j + n) % n) + n * ((Z + k + n) % n)));
      const dx = X + i + p[at] - x, dy = Y + j + p[at + 1] - y, dz = Z + k + p[at + 2] - z, d = dx * dx + dy * dy + dz * dz;
      if (d < one) { two = one; one = d; } else if (d < two) two = d;
    }
    return Math.sqrt(two) - Math.sqrt(one);
  }; };
  const soft = [lattice(3), lattice(6), lattice(12)], big = cells(4), fine = cells(9), grain = lattice(32), data = new Uint16Array(4 * size ** 3), half = THREE.DataUtils.toHalfFloat;
  for (let z = 0, o = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = x / size, b = y / size, c = z / size;
    data[o++] = half(soft[0](a, b, c) * 0.55 + soft[1](a, b, c) * 0.3 + soft[2](a, b, c) * 0.15);
    data[o++] = half(Math.min(1, big(a, b, c))); data[o++] = half(Math.min(1, fine(a, b, c))); data[o++] = half(grain(a, b, c));
  }
  const t = new THREE.Data3DTexture(data, size, size, size);
  t.type = THREE.HalfFloatType;                                            // finer steps than 256 levels, so the shine is smooth
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
export const noise = { value: noiseBlock() };

// How far every point sticks out, 0 to 1: frost sits on whatever sticks out.
export function addRim(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, index = geometry.index.array, count = p.count;
  let rim = new Float32Array(count); const links = new Float32Array(count), a = new THREE.Vector3(), b = new THREE.Vector3(), way = new THREE.Vector3();
  const pairs = []; for (let i = 0; i < index.length; i += 3) pairs.push(index[i], index[i + 1], index[i + 1], index[i + 2], index[i + 2], index[i]);
  for (let i = 0; i < pairs.length; i += 2) {
    const [f, t] = [pairs[i], pairs[i + 1]];
    way.subVectors(a.fromBufferAttribute(p, f), b.fromBufferAttribute(p, t)).normalize();
    rim[f] += way.dot(a.fromBufferAttribute(n, f)); rim[t] -= way.dot(b.fromBufferAttribute(n, t)); links[f]++; links[t]++;
  }
  for (let i = 0; i < count; i++) rim[i] /= links[i] || 1;
  for (let round = 0; round < 3; round++) {                                // smooth it out a little
    const next = rim.slice(), sum = new Float32Array(count).fill(1);
    for (let i = 0; i < pairs.length; i += 2) { next[pairs[i]] += rim[pairs[i + 1]]; next[pairs[i + 1]] += rim[pairs[i]]; sum[pairs[i]]++; sum[pairs[i + 1]]++; }
    rim = next.map((v, i) => v / sum[i]);
  }
  const top = rim.slice().sort()[Math.floor(count * 0.96)] || 1;
  geometry.setAttribute("rim", new THREE.BufferAttribute(rim.map((v) => Math.min(1, Math.max(0, v / top))), 1));
}

// Real ice. You look into it: veils, cracks and tiny bubbles sit at different depths and slide past each other.
// tones: five colors that run through it. along: which way they run, [x, y, z, start]. grain: how fine the pattern is. milk: how cloudy it is.
// move: code that moves a splinter. It sets pivot (the middle of the splinter), at (how far it has gone), turn and size. film: how much of a rainbow is on it; with a film the five colors also repeat.
export function realIce({ tones, along = [0, 0.1, 0, 0.5], grain = 1, milk = 0.3, frost = 1, blur = 0.5, film = 0, uniforms = {}, attributes = "", move = "" }) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { noise, tones: { value: tones.map((c) => new THREE.Color(c)) }, along: { value: new THREE.Vector4(...along) }, grain: { value: grain }, milk: { value: milk }, frost: { value: frost }, blur: { value: blur }, film: { value: film }, ...uniforms },
    vertexShader: `attribute float rim; ${attributes} uniform vec3 sun; varying vec3 vAt, vN, vEye, vWorld, vSun, vOut; varying float vRim;
      vec3 spin(vec3 p, vec3 a, float t) { return p * cos(t) + cross(a, p) * sin(t) + a * dot(a, p) * (1.0 - cos(t)); } mat3 spun(vec3 a, float t) { return mat3(spin(vec3(1.0, 0.0, 0.0), a, t), spin(vec3(0.0, 1.0, 0.0), a, t), spin(vec3(0.0, 0.0, 1.0), a, t)); }
      void main() { vec3 at = vec3(0.0), pivot = vec3(0.0); mat3 turn = mat3(1.0), m = mat3(modelMatrix); float size = 1.0, s2 = dot(m[0], m[0]); ${move}
        vec4 w = modelMatrix * vec4(pivot + turn * (position - pivot) * size + at, 1.0); vWorld = w.xyz; vAt = position; vN = normal; vRim = rim; vOut = m * (turn * normal); vEye = position + transpose(turn) * (transpose(m) * (cameraPosition - w.xyz)) / s2; vSun = transpose(turn) * (transpose(m) * sun) / sqrt(s2); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform vec3 tones[5], sun, hit; uniform vec4 along; uniform float grain, milk, frost, blur, film, time, shade; varying vec3 vAt, vN, vEye, vWorld, vSun, vOut; varying float vRim;
      vec3 tintAt(vec3 p, float n) { float t = dot(p, along.xyz) + along.w + (n - 0.5) * blur; t = film > 0.0 ? min(fract(t) * 5.0, 4.9999) : clamp(t, 0.0, 0.9999) * 4.0; int i = int(t); return mix(tones[i], tones[(i + 1) % 5], smoothstep(0.15, 0.85, fract(t))); }
      vec3 around(vec3 r, float lamps) {                                                       // what the ice reflects: the lamp, and two soft lights that slide over every edge
        float s = max(dot(r, sun), 0.0); vec3 v = mat3(viewMatrix) * r, c = vec3(1.0, 0.96, 0.90) * (smoothstep(0.9975, 0.9995, s) * 34.0 + pow(s, 60.0) * 0.9);
        float a = (atan(v.x, v.z + 1e-6) + v.y * 0.55) * 4.0, k = floor(a / 6.2832 + 0.25); return c + vec3(0.92, 0.96, 1.0) * (smoothstep(0.90, 0.97, sin(a)) * (1.1 + 0.9 * sin(k * 2.4)) + 0.22 * smoothstep(0.2, 1.0, sin(a))) * smoothstep(0.98, 0.55, abs(v.y)) * 1.5 * lamps + vec3(0.010, 0.013, 0.020); }
      void main() { float face = gl_FrontFacing ? 1.0 : -1.0; vec3 n = normalize(vN) * face, out_ = normalize(vOut) * face, way = normalize(vAt - vEye), q = vAt * grain; vec4 a = texture(noise, q * 0.7 + 0.13), b = texture(noise, q * 3.1 + 0.41);
        vec3 wave = vec3(a.r, texture(noise, q * 0.7 + 0.47).r, texture(noise, q * 0.7 + 0.81).r) - 0.5, m = normalize(n + wave * 0.12 + (vec3(b.r, b.a, b.b) - 0.5) * 0.012), r = refract(way, m, 0.763);
        float sunny = max(dot(m, vSun), 0.0), behind = pow(max(dot(r, vSun), 0.0), 2.0), lit = 0.30 + 1.15 * sunny + 1.7 * behind, through = 1.0; vec3 body = vec3(0.0), tint = tintAt(vAt, a.r);
        for (int i = 0; i < 6; i++) { float k = float(i), d = 0.015 + 0.055 * k * (k + 1.5); vec4 x = texture(noise, (q + r * d) * (0.74 - 0.03 * k) + 0.19 * k); vec3 here = tintAt(vAt + r * d / grain, x.r);
          float veil = smoothstep(0.42, 0.70, x.r), crack = exp(-pow(x.g / (0.007 + 0.026 * x.a + 0.005 * k), 2.0)) * smoothstep(0.40, 0.56, x.r), thin = (1.0 - smoothstep(0.0, 0.045, x.b)) * smoothstep(0.54, 0.68, x.r);
          body += through * exp(-d * 1.1) * lit * (here * (0.035 + 0.44 * veil * veil) + mix(here, vec3(1.0), 0.5) * milk * veil * 0.30 + mix(here, vec3(1.0), 0.72) * (crack * 0.95 + thin * 0.28)); through *= 1.0 - 0.20 * veil - 0.55 * crack; }
        float cold = smoothstep(0.62, 1.0, vRim + (a.r - 0.5) * 0.7 + (b.r - 0.5) * 0.5) * frost; vec3 snow = mix(tint, vec3(0.88, 0.94, 1.0), 0.62) * (0.10 + 1.05 * sunny + 0.55 * behind + 0.22 * max(-dot(out_, hit), 0.0) * vec3(0.5, 0.75, 1.0)) * (0.70 + 0.6 * b.r);
        vec3 look = normalize(vWorld - cameraPosition), bent = normalize(out_ + wave * 0.05), back = reflect(look, bent); float slant = clamp(dot(-look, bent), 0.0, 1.0), mirror = 0.075 + 0.60 * pow(1.0 - slant, 5.0); mirror *= 1.0 - 0.7 * cold;
        vec3 seen = around(refract(look, bent, 0.80), 0.10) * mix(tint, vec3(1.0), 0.15) * through * 0.75, shine_ = min(around(back, 1.0), 6.0); if (film > 0.0) shine_ *= mix(vec3(1.0), 0.35 + 1.3 * (0.5 + 0.5 * cos(6.2832 * ((1.1 + 1.5 * a.r) * (0.35 + 0.65 * slant) * vec3(1.0, 1.22, 1.48) + vec3(0.0, 0.05, 0.12)))), film);      // film: a thin layer on top that splits the light into colors, like oil on water
        vec3 c = mix(body + seen, snow, cold * 0.70) * (1.0 - mirror) + shine_ * (mirror + 0.05 * film); gl_FragColor = vec4(c * shade, 1.0); }` });
}
