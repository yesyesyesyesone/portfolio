// Black ice, colored glass and the light they reflect. All drawn in code: no pictures or files from the game.
// The ice is deep wet color with black patches and thin cracks. All five colors run through each other like marble.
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

// swirl: how far it takes to run through all five colors. grain: how fine the pattern is. pale: how light the edges get.
export function iceMaterial({ swirl = 0.55, grain = 1, pale = 0.5, milk = 0, tones = [ICE.blue, ICE.purple, ICE.pink, ICE.red, ICE.green] } = {}) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 1.5 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { noise, colors: { value: tones.map((c) => new THREE.Color(c)) }, swirl: { value: swirl }, grain: { value: grain }, pale: { value: pale }, milk: { value: milk } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float rim; varying float vRim, vUp; varying vec3 vIce;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 inPlace = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          inPlace = instanceMatrix * inPlace;
        #endif
        vIce = inPlace.xyz; vRim = rim; vUp = normal.y;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        uniform sampler3D noise; uniform vec3 colors[5]; uniform float swirl, grain, pale, milk; varying float vRim, vUp; varying vec3 vIce;
        float iceHeight; float iceFrost; vec3 iceDeep;
        vec4 marble(float t) { t = fract(t) * 5.0; int one = int(t), two = one == 4 ? 0 : one + 1; float f = smoothstep(0.30, 0.70, fract(t));   // rgb: color, a: how close to a border
          return vec4(mix(colors[one], colors[two], f), 4.0 * f * (1.0 - f)); }
        vec4 ice(vec3 p) { const vec3 aside = vec3(0.3, 0.3, -0.3) / 64.0; return 0.5 * (texture(noise, p + aside) + texture(noise, p - aside)); }   // two looks close together: no squares or stripes in the shine`)
      .replace("#include <color_fragment>", `
        vec4 wide = ice(vIce * 0.83 * grain), close = ice(vIce * 2.9 * grain + 0.37), tiny = ice(vIce * 9.0 * grain + 0.71);
        float thinness = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
        vec4 mixed = marble(vIce.y * swirl * grain + atan(vIce.x, vIce.z) * 0.15915 + (wide.r - 0.5) * 2.1 + (close.r - 0.5) * 0.7 + (tiny.r - 0.5) * 0.12 + thinness * 0.16);   // shifts a little as it turns
        vec3 tint = mixed.rgb;
        float edge = smoothstep(0.45, 1.0, vRim + (close.r - 0.5) * 0.8 + (tiny.r - 0.5) * 0.5) * pale;
        float crack = (1.0 - smoothstep(0.0, 0.055, wide.g)) * smoothstep(0.4, 0.6, close.r) + (1.0 - smoothstep(0.0, 0.07, close.g)) * 0.5 * smoothstep(0.5, 0.62, wide.r);
        iceFrost = clamp(max(edge, crack * 0.8), 0.0, 1.0);
        float dark = smoothstep(0.435, 0.555, wide.r * 0.42 + close.r * 0.42 + tiny.r * 0.16);                              // the black in black ice
        iceDeep = mix(tint * tint * 0.10 + 0.004, tint * 1.12, dark * (1.0 - 0.45 * mixed.a));
        iceDeep += tint * 0.45 * pow(close.b, 2.0) * dark;
        vec3 white = mix(tint * 1.3, vec3(0.85, 0.90, 0.95), 0.42 + 0.4 * crack);                          // pale, but still in color
        iceDeep = mix(iceDeep, mix(vec3(dot(tint, vec3(0.3, 0.5, 0.2))), tint, 0.62) * 0.75 + vec3(0.16, 0.19, 0.21), milk * (0.35 + 0.65 * smoothstep(0.15, 0.75, vRim)));
        diffuseColor.rgb = mix(iceDeep, white, iceFrost);
        iceHeight = close.r * 0.012 + iceFrost * (0.005 + 0.004 * tiny.r) - crack * 0.004;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.10, 0.34, iceFrost);")
      .replace("#include <normal_fragment_maps>", `
        { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
          vec3 slope = sign(det) * (dFdx(iceHeight) * r1 + dFdy(iceHeight) * r2);
          normal = normalize(abs(det) * normal - slope * 0.9 / (grain * grain)); }`)
      .replace("#include <emissivemap_fragment>", `
        { float thin = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);                         // light coming through the thin parts
          totalEmissiveRadiance += iceDeep * (0.14 + 0.9 * thin) * (1.0 - 0.8 * iceFrost); }`);
  };
  m.customProgramCacheKey = () => "ice";
  return m;
}

// See-through glass in one color with a mirror-like surface: slightly wavy, so reflections run across it like on real glass,
// with a thin rainbow film on top, and the light behind it splits into colors at the edges.
export function glassMaterial(color, edge, lit = 0.03) {                      // lit: how much of its own color it gives off
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.72), roughness: 0.04, transmission: 1, thickness: 0.06, ior: 1.75, dispersion: 5,
    attenuationColor: new THREE.Color(color), attenuationDistance: 0.2, envMapIntensity: 1.35, clearcoat: 1, clearcoatRoughness: 0.02,
    iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 460] });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { noise, inner: { value: new THREE.Color(color) }, outer: { value: new THREE.Color(edge) }, lit: { value: lit } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vCard;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCard = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 inner, outer; uniform float lit; uniform sampler3D noise; varying vec3 vCard;")
      .replace("#include <clearcoat_normal_fragment_maps>", `
        { vec3 at = vec3(vCard.xy * 0.30, vCard.z + inner.r * 3.1 + inner.b), step = vec3(0.012, 0.0, 0.0);              // gentle waves
          float here = texture(noise, at).r; vec2 wave = vec2(texture(noise, at + step.xyy).r - here, texture(noise, at + step.yxy).r - here);
          vec3 lean = normalize(dFdx(vViewPosition)) * wave.x - normalize(dFdy(vViewPosition)) * wave.y;
          normal = normalize(normal + lean * 0.35); clearcoatNormal = normalize(clearcoatNormal + lean * 0.7); }`)
      .replace("#include <emissivemap_fragment>", `
        { vec2 far = abs(vCard.xy) - vec2(0.5, 0.33333) + 0.06; float rim = length(max(far, 0.0)) + min(max(far.x, far.y), 0.0) - 0.06;   // 0 on the outline, less inside
          float line = smoothstep(-0.012, -0.002, rim), glow = exp(rim * 16.0);
          totalEmissiveRadiance += inner * (lit + 0.16 * glow) + outer * 0.35 * line; }`);
  };
  m.onBeforeCompile = ((before) => (s) => { before(s);
    // the spine and flowers mirrored in the glass: the picture behind it, flipped, stretched wide and a little wavy, strongest towards the sides
    s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `
        { vec4 on = projectionMatrix * vec4(-vViewPosition, 1.0); vec2 at = on.xy / on.w; float ripple = texture(noise, vec3(vCard.xy * 0.9, inner.g)).r - 0.5;
          vec2 flip = vec2(at.x * -0.36 + ripple * 0.10, at.y + 0.10 + ripple * 0.06) * 0.5 + 0.5;
          vec3 mirrored = getTransmissionSample(flip, 0.12, 1.5).rgb; float side = smoothstep(0.02, 0.5, abs(vCard.x)), slant = 0.55 + 0.45 * sin((vCard.x * 1.1 + vCard.y) * 9.0 + at.y * 5.0);
          outgoingLight += mirrored * mix(vec3(1.0), inner * 1.6, 0.25) * (0.10 + 0.50 * side) * slant; }
        #include <opaque_fragment>`);
  })(m.onBeforeCompile);
  m.customProgramCacheKey = () => "glass";
  return m;
}

// The room everything reflects: dark, with many thin slanted lights all the way round, in white and the five ice colors.
export function makeRoom(renderer) {
  const room = new THREE.Scene(), dark = new THREE.Color("#0d1016");
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: dark, side: THREE.BackSide })));
  const light = (color, power, degrees, wide, tall, height, slant) => {      // bright down the middle, fading out to both sides
    const shape = new THREE.PlaneGeometry(wide, tall, 6, 1), shine = new THREE.Color(color).multiplyScalar(power), one = new THREE.Color(), colors = [];
    for (let i = 0; i < shape.attributes.uv.count; i++) one.copy(dark).lerp(shine, Math.sin(Math.PI * shape.attributes.uv.getX(i)) ** 2).toArray(colors, i * 3);
    shape.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const m = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.position.set(10 * Math.sin(degrees * Math.PI / 180), height, 10 * Math.cos(degrees * Math.PI / 180)); m.lookAt(0, height * 0.4, 0); m.rotateZ(slant); room.add(m);
  };
  const order = [ICE.blue, "#ffffff", ICE.pink, ICE.green, ICE.purple, "#ffffff", ICE.red, ICE.blue, ICE.pink];
  for (let i = 0; i < 27; i++) { const c = order[i % 9], white = c === "#ffffff"; light(c, white ? 6 : 12, i * 13.33 + 4 * Math.sin(i * 2.3), white ? 0.5 : 0.7 + 0.5 * Math.abs(Math.sin(i * 1.3)), 16, Math.sin(i * 1.7), 0.5); }
  light("#ffffff", 5, 0, 9, 3, 11, 0); light("#7fb4ff", 2, 180, 9, 4, -10, 0);
  const maker = new THREE.PMREMGenerator(renderer), result = maker.fromScene(room, 0.008).texture;
  maker.dispose();
  return result;
}
