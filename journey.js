// Everything after the intro: down through the four layers, the Earth splits, the four crystals, the flight into each app, and the end.
// "story" counts what happens: 0 to 1 is the intro, 1 to 5 the layers, 5 to 6 the split, 6 to 7 the crystals. Then a flight and a page for every app: 8 to 9, 10 to 11, 12 to 13, 14 to 15. 16 is the end.
import * as THREE from "three";
import { makeShaft, STEP, deep, CAMERA } from "./shaft.js";
import { makePane, makeCrystal, makeChamber, makeStreaks, makeBurst } from "./crystals.js";
import { pages, labels, names } from "./pages.js";
import { PROJECTS } from "./projects.js";
import { smash, hit, whoosh, fade } from "./sound.js";

const { clamp, lerp, smoothstep, degToRad: rad } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const part = (x, a, b) => clamp((x - a) / (b - a), 0, 1), out = (x) => 1 - (1 - x) ** 2.6, hill = (x) => Math.sin(Math.PI * clamp(x, 0, 1)), pulse = (x, at, before, after) => x < at ? smoothstep(x, at - before, at) : 1 - smoothstep(x, at, at + after);
const LIGHT = ["#58d000", "#ff4205", "#5a22ff", "#ff1480"], FOV = 42, NEAR = 6, OUT = 0.13, IN = 0.42, PIERCE = 0.80;      // OUT, IN: when a flight has left the last app, and when it goes into the crystal. PIERCE: when the sword breaks a picture
const tan = (fov) => Math.tan(rad(fov / 2));

export async function makeJourney({ scene, camera, u, sword, TIP, earth, air, force, fire, ember, beam, print, broke, lost, word, place, up, east, north, face, calm, intro, GROW, RADIUS, leaning, clock }) {
  const pictures = await Promise.all(pages.map(({ img }) => img.decode().then(() => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; })));
  const tints = PROJECTS.map((p) => new THREE.Color(p.color)), shape = pages.map(({ size: [w, h] }) => w / h), sized = (area, most) => shape.map((a) => { const tall = Math.min(most, Math.sqrt(area / a)); return [tall * a, tall]; });
  const PANE = sized(22, 5.3), FROZEN = sized(1.9, 1.85), shaft = makeShaft(u, LIGHT), hall = makeChamber(pictures[0]), streaks = makeStreaks(), burst = makeBurst();
  const panes = PANE.map(([w, h], i) => makePane(pictures[i], w, h, PROJECTS[i].color)), crystals = FROZEN.map(([w, h], i) => makeCrystal(pictures[i], w, h, PROJECTS[i].color));
  shaft.group.quaternion.copy(face); place(0, 0, 0, shaft.group.position);

  // small rocks that fly out when the Earth breaks in two
  const rubble = (() => { const N = 300, g = new THREE.InstancedBufferGeometry(), from = shaft.rocks[0]; for (const k of ["position", "normal", "rim"]) g.setAttribute(k, from.attributes[k]); g.instanceCount = N; const way = new Float32Array(N * 3), d = V();
    for (let i = 0; i < N; i++) { const a = Math.random() * 6.283; d.set(0, 0, 0).addScaledVector(north, Math.cos(a)).addScaledVector(up, Math.sin(a)).addScaledVector(east, (Math.random() - 0.5) * 0.5).toArray(way, i * 3); }
    g.setAttribute("way", new THREE.InstancedBufferAttribute(way, 3)); g.setAttribute("own", new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, Math.random), 4)); const own = { go: { value: 0 }, sun: u.sun, time: u.time };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: own, vertexShader: `attribute vec3 way; attribute vec4 own; attribute float rim; uniform float go, time; varying vec3 vN; varying float vHot, vRim, vShade; vec3 spin(vec3 p, vec3 a, float t) { return p * cos(t) + cross(a, p) * sin(t) + a * dot(a, p) * (1.0 - cos(t)); }
        void main() { vec3 axis = normalize(own.xyz - 0.5 + 0.001), side = vec3(sign(way.x + 0.0001), 0.0, 0.0); float t = go * (4.0 + 9.0 * own.y) + time * 0.4 * (own.z - 0.5), size = 0.03 + 0.30 * pow(own.w, 5.0); vN = spin(normal, axis, t); vHot = own.z * exp(-go * 3.0); vRim = rim; vShade = own.x;
          gl_Position = projectionMatrix * viewMatrix * vec4(spin(position * size * (0.7 + 0.6 * own.xyz), axis, t) + way * (${(RADIUS * 0.93).toFixed(2)} + go * (1.2 + 9.5 * own.y * own.y)) + side * go * 5.0 * own.x, 1.0); }`,
      fragmentShader: `uniform vec3 sun; varying vec3 vN; varying float vHot, vRim, vShade; void main() { vec3 n = normalize(vN); gl_FragColor = vec4(mix(vec3(0.09, 0.07, 0.055), vec3(0.20, 0.17, 0.14), vShade) * (0.12 + 2.6 * max(dot(n, sun), 0.0)) * (1.0 + 0.6 * vRim) + vec3(1.0, 0.27, 0.04) * vHot * (0.7 + 2.0 * vRim), 1.0); }` })); m.frustumCulled = false; m.userData = own; return m; })();
  const extras = [shaft.group, hall, streaks, burst, rubble, ...panes, ...crystals]; scene.add(...extras);

  // ---- helpers ------------------------------------------------------------------------------------------------------------------------------------------
  const a = V(), b = V(), c = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), euler = new THREE.Euler(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), H = up.clone().multiplyScalar(-RADIUS), wobble = (k, s = 1) => Math.sin(clock() * s + k * 2.1) * 0.6 + Math.sin(clock() * 0.61 * s + k * 4.7) * 0.4;
  function look(eye, aim, fov, tilt) { place(...eye, camera.position); camera.fov = fov; camera.up.copy(up); camera.lookAt(place(...aim, a)); camera.quaternion.multiply(q1.setFromAxisAngle(Z, tilt)); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
  function inView(o, x, y, z, rx = 0, ry = 0, rz = 0, scale = 1) { o.visible = true; o.position.set(x, y, z).applyMatrix4(camera.matrixWorld); o.quaternion.copy(camera.quaternion).multiply(q1.setFromEuler(euler.set(rx, ry, rz))); o.scale.setScalar(scale); }      // puts something in front of the camera: x to the right, y up, z towards us
  function halves(open, apart, turn) { for (const m of earth.children) { const s = m.name.endsWith("left") ? -1 : 1; q1.setFromAxisAngle(north, s * open); q2.setFromAxisAngle(up, s * turn); m.position.copy(H).sub(a.copy(H).applyQuaternion(q1)).addScaledVector(east, s * apart).divideScalar(GROW); m.quaternion.copy(q2).multiply(q1); } }
  function wash(color, power, amount) { const w = print.uniforms.wash.value; if (amount <= w.w) return; b.set(color.r, color.g, color.b).multiplyScalar(power); w.set(b.x, b.y, b.z, amount); }
  function shine(at, size, color, power, over = true) { burst.visible = power > 0.003; burst.material.depthTest = !over; burst.position.copy(at); burst.quaternion.copy(camera.quaternion); burst.scale.setScalar(size); burst.userData.power.value = power; burst.userData.time.value = clock(); burst.userData.tint.value.copy(color); }
  function crystal(i, x, y, z, rx, ry, rz, scale, dim = 1) { const m = crystals[i]; inView(m, x, y, z, rx, ry, rz, scale); m.userData.dim.value = dim; m.userData.look(camera, clock()); }
  function hallOf(i, dim, z) { inView(hall, leaning.x * -0.5, leaning.y * -0.3, z, 0.10 + leaning.y * 0.05, 0.4 + i * 1.7 - leaning.x * 0.06 + clock() * 0.006, 0.12); hall.userData.tint.value.copy(tints[i]); hall.userData.deep.value.copy(tints[i]).multiplyScalar(0.10); hall.userData.dim.value = dim; hall.userData.look(camera, clock()); }
  function drive(speed, travel, tint) { streaks.visible = speed > 0.004; streaks.userData.speed.value = speed; streaks.userData.travel.value = travel; streaks.userData.tint.value.copy(tint); print.uniforms.rush.value = speed * 0.10; }
  const white = new THREE.Color("#ffffff"), gold = new THREE.Color("#ff8a35"), rose = new THREE.Color("#ffd0e4");

  // ---- where things go on this screen ------------------------------------------------------------------------------------------------------------------------
  let spots = [], view, rects = [], shrink = [], upright = false, inShaft = 11.5, ways = 0;
  function layout() {
    const s = camera.aspect, narrow = clamp(1.6 / s, 1, 2.0); upright = s < 1.05; inShaft = 11.5 * clamp(1.2 / s, 1, 1.18);
    view = { eye: [-2.6 * narrow, -20.2 * narrow, 2.4 + 2 * (narrow - 1)], aim: [0, 0, -6.1], tilt: upright ? 1.12 : 0.09 };
    const half = FROZEN.map(([w]) => w / 2 * 1.16 + 0.34), low = FROZEN.map(([, h]) => Math.max(h / 2 * 1.08, 0.78) + 1.5);
    if (upright) { const wide = Math.max(half[0] + half[1], half[2] + half[3]) * 2 + 0.2, d = Math.max(wide / 0.94 / s, 11.6) / 2 / tan(FOV), tall = 2 * d * tan(FOV); spots = [0, 1, 2, 3].map((i) => { const row = i >> 1, l = half[row * 2], r = half[row * 2 + 1]; return [i % 2 ? (l + r) / 2 + (l - r) / 2 + 0.05 : -(l + r) / 2 + (l - r) / 2 - 0.05, tall * (row ? -0.185 : 0.215), -d]; }); }
    else { const gap = 0.42, wide = half.reduce((x, y) => x + 2 * y, 0) + 3 * gap, d = Math.max(wide / 0.84 / s, 6.9) / 2 / tan(FOV); let x = -wide / 2; spots = half.map((h) => { x += h; const p = [x, 0.52, -d]; x += h + gap; return p; }); }
    ways = { half, low }; shrink = PANE.map(([w]) => Math.min(1, 0.88 * 2 * inShaft * tan(46) * s / w));
    rects = pages.map(({ article, img }) => { const p = article.getBoundingClientRect(), r = img.getBoundingClientRect(); return { x: r.left - p.left + r.width / 2, y: r.top - p.top + r.height / 2, h: r.height, long: article.offsetHeight > innerHeight * 1.06 }; });
  }
  const spot = (p) => { a.copy(p).project(camera); return [(a.x + 1) / 2 * innerWidth, (1 - a.y) / 2 * innerHeight]; };

  // ---- 1 to 5: the sword goes down through the four layers -------------------------------------------------------------------------------------------------------
  const DIVE = 0.15, offset = V(), aimAt = V();
  function inside(y, away, low, tilt) { const [x, z] = CAMERA, k = inShaft / 11.5; look([x * away * k, -z * away * k, y + (8.55 + (1 - away) * 2.4) * k], [0, 0, y - low], 46, tilt); }
  const tiltOf = (i) => [0.27, -0.17, 0.24, -0.20][clamp(i, 0, 3)];
  function layers(q) {
    if (q < DIVE) {                                                              // first the camera goes down the hole after the sword
      intro(1, true); const e = part(q, 0, DIVE), k = e ** 1.8; b.copy(place(-0.25, -0.42, 0.42, V())); camera.position.lerp(b, k * 0.95); camera.fov = lerp(camera.fov, 62, k); sword.position.addScaledVector(up, -3.2 * k); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); place(0, 0, -0.3, c); shine(c, 2.2 + 3 * k, gold, 1.5 * smoothstep(e, 0.35, 1)); wash(gold, 0.9, smoothstep(e, 0.80, 1)); print.uniforms.rush.value = calm.matches ? 0 : 0.07 * k; whoosh(0.5 * k); return; }
    intro(1, true); earth.visible = air.visible = fire.visible = word.visible = false; shaft.group.visible = true;
    const j = Math.floor(q + 1 - PIERCE), g = q + 1 - PIERCE - j, start = j ? deep(j - 1) + 0.35 : -4, fall = part(g, j ? 0 : 0.34, 0.52), tip = lerp(start, deep(j) + 1.0, out(fall)) - 0.65 * part(g, 0.52, 1), slide = part(g, j ? 0.05 : 0.30, 0.56), way = slide * slide * slide * (slide * (slide * 6 - 15) + 10), y = lerp(j ? deep(j - 1) : deep(0) + 6, deep(j), way), rush = calm.matches ? 0 : hill(slide), shake = calm.matches ? 0 : 0.10 * Math.exp(-g * 30) * (j > 0);
    inside(y + shake * wobble(3, 60), 1 - 0.36 * rush, 2.6 * rush, lerp(tiltOf(j - 1), tiltOf(j), way) + shake * 0.12 * wobble(1, 50) + 0.012 * wobble(5, 0.7));
    sword.visible = true; sword.quaternion.copy(face).multiply(q1.setFromAxisAngle(Y, rad(-62) + (calm.matches ? 0 : 2 * Math.PI * out(fall)))); place(0, 0, tip - TIP + 0.03 * wobble(2, 1.1), sword.position); broke.value = 1.25; lost.value = 1;
    const speed = calm.matches ? 0 : (1 - part(g, 0, 0.5)) ** 1.5 * smoothstep(g, 0, 0.03) * (j > 0 || g > 0.36); u.force.value = 0.85 * speed; force.visible = speed > 0.01; place(0, 0, tip - 0.2, force.position); print.uniforms.rush.value = 0.022 * rush;
    const on = Math.min(j, 3), tint = tints[on]; ember.color.copy(tint); place(0.4, -1.6, y + 1.6, ember.position); ember.intensity = 26; beam.intensity = 0.9;
    shaft.own.lampY.value = lerp(y, tip, 0.5); shaft.own.lampTint.value.copy(tints[Math.max(0, on - 1)]).lerp(tint, way); shaft.own.lamp.value = 0.85 + 0.5 * speed; shaft.own.core.value = j > 3 ? smoothstep(g, 0.02, 0.2) : 0;
    for (const i of [j - 1, j]) { if (i < 0 || i > 3) continue; const m = panes[i], hurt = part(q, i + PIERCE - 0.005, i + PIERCE + 0.30) * 1.42; if (hurt >= 1.4) continue; const keep = [camera.position.clone(), camera.quaternion.clone(), camera.fov];
      inside(deep(i), 1, 0, tiltOf(i)); m.visible = true; m.quaternion.copy(camera.quaternion).multiply(q1.setFromEuler(euler.set(0.05, -0.17, -0.035 * Math.sign(tiltOf(i))))); place(0, 0, deep(i), m.position); m.scale.setScalar(shrink[i]); if (i === j && g > 0.54) names[i].at = spot(a.set(0, -PANE[i][1] / 2, 0).multiplyScalar(shrink[i]).applyQuaternion(m.quaternion).add(m.position));
      camera.position.copy(keep[0]); camera.quaternion.copy(keep[1]); camera.fov = keep[2]; camera.updateMatrixWorld(); m.userData.smash.value = hurt; m.userData.on.value = i === j ? smoothstep(g, j ? -0.08 : 0.26, j ? 0.20 : 0.42) : 1; m.userData.frost.value = 0.8; m.userData.halo.value = 1; m.userData.time.value = clock(); }
    shaft.update(camera, clamp(j - 1 + way, 0, 3)); if (q < DIVE + 0.04) wash(gold, 0.9, 1 - smoothstep(q, DIVE, DIVE + 0.04)); if (j > 3) { place(0, 0, tip - 1.5, c); shine(c, 16 + 14 * g / 0.2, rose, 2.4 * smoothstep(g, 0.01, 0.19)); wash(rose, 1.5, smoothstep(g, 0.13, 0.195)); } whoosh(calm.matches ? 0 : 0.10 + 0.55 * speed);
  }

  // ---- 5 to 6: the Earth breaks in two, and four crystals come out. x: how far that is. dx, dy, dz: how far the camera has already gone towards a crystal --------
  const BANG = 0.15;
  function split(x, dx = 0, dy = 0, dz = 0) {
    intro(1, true); word.visible = false; const eye0 = [camera.position.clone(), camera.quaternion.clone(), camera.fov], k = smoothstep(x, 0.04, 0.60), sway = 1 - Math.min(1, -dz / 3); look(view.eye, view.aim, FOV, view.tilt + 0.012 * wobble(4, 0.35)); camera.position.lerpVectors(eye0[0], b.copy(camera.position), k); camera.quaternion.slerpQuaternions(eye0[1], q2.copy(camera.quaternion), k); camera.fov = lerp(eye0[2], FOV, k);
    const shake = calm.matches ? 0 : 0.05 * smoothstep(x, 0.05, BANG) * (x < BANG) + 0.30 * Math.exp(-Math.max(0, x - BANG) * 22) * (x >= BANG); camera.position.addScaledVector(up, shake * wobble(7, 55)).addScaledVector(east, shake * wobble(9, 47)); camera.updateMatrixWorld(); a.set(dx + leaning.x * 0.25 * sway, dy + leaning.y * 0.15 * sway, dz).applyQuaternion(camera.quaternion); camera.position.add(a); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const go = part(x, BANG, 1), open = 0.34 * out(part(go, 0, 0.30)) * (1 - smoothstep(go, 0.22, 0.75)) + 0.05 * smoothstep(go, 0.2, 0.8), apart = 7.6 * smoothstep(go, 0.10, 0.86), turn = (upright ? 0.95 : 0.72) * smoothstep(go, 0.12, 0.90); halves(open + 0.004 * wobble(1, 0.5) * go, apart, turn); air.visible = go <= 0; fire.visible = false; u.heat.value = 0.85 + 1.5 * smoothstep(x, 0.02, BANG) * (1 - smoothstep(go, 0.1, 0.5)); u.waveOn.value = 0; u.shade.value = 1 - 0.68 * smoothstep(go, 0.45, 0.95); rubble.visible = go > 0; rubble.userData.go.value = out(go) * 1.1;
    sword.visible = go > 0; sword.quaternion.copy(face).multiply(q1.setFromAxisAngle(Y, rad(-62) + 0.10 * wobble(6, 0.3))); place(0, 0, -RADIUS - 4.2 - TIP + 0.12 * wobble(8, 0.5) - (upright ? 26 * smoothstep(go, 0.35, 0.95) : 0), sword.position); broke.value = 1.25; lost.value = 1; ember.color.copy(rose); place(-1, -3, -RADIUS + 1, ember.position); ember.intensity = 40;
    place(0, 0, lerp(-1.5, -RADIUS + 0.6, part(go, 0, 0.3)), c); shine(c, 15, rose, ((1.6 * (1 - smoothstep(x, 0, 0.06)) + 0.75 * smoothstep(x, 0.04, BANG)) * (x < BANG) + (x >= BANG) * (0.10 + 1.5 * Math.exp(-go * 7))) * (calm.matches ? 0.4 : 1), go < 0.2); wash(rose, 1.5, 1 - smoothstep(x, 0, 0.032));
    if (go > 0) crystals.forEach((_, i) => { const e = part(go, 0.12 + 0.05 * i, 0.78 + 0.055 * i), k = e * e * (3 - 2 * e), [X, Y, Z] = spots[i], far = Math.exp(lerp(Math.log(20.4 * (upright ? 1.7 : 1)), Math.log(-Z), k)), s = far / -Z; if (e <= 0) return;      // from the middle of the Earth out to us, falling a little on the way
      crystal(i, lerp((i - 1.5) * 0.7, X * s, k) - dx + leaning.x * 0.04, lerp(-0.4, Y * s, k) - 2.4 * hill(k) * (1 - k) + 0.05 * wobble(i, 0.7) * k - dy, -far - dz, (1 - k) * 5 * (i % 2 ? 1 : -1) + 0.03 * wobble(i + 3, 0.5), (1 - k) * (4 + i) + 0.12 * (1.5 - i) * 0.6 + 0.06 * wobble(i + 7, 0.4) - leaning.x * 0.08, (1 - k) * 2.2 + 0.03 * wobble(i + 5, 0.45), lerp(0.25, 1, smoothstep(k, 0, 0.35)), 0.95); });
    whoosh(calm.matches || x < BANG ? 0 : 0.35 * hill(part(go, 0.1, 0.8)));
  }
  function tags(on) { labels.forEach((l, i) => { l.classList.toggle("on", on); if (!on) return; const low = upright ? ways.low[i] : Math.max(...ways.low); a.set(...spots[i]).applyMatrix4(camera.matrixWorld); const d = -spots[i][2], px = innerHeight / 2 / tan(FOV) / d, [x, y] = spot(a), w = ways.half[i] * 2 * px, top = (ways.low[i] - 0.35) * px; l.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - top).toFixed(1)}px)`; l.style.width = w.toFixed(0) + "px"; l.style.paddingTop = (top + low * px + (upright ? -4 : 2)).toFixed(0) + "px"; }); }

  // ---- a flight. from: -1 for the four crystals, 0 to 3 for an app, 4 for the end. to: the app, or 4 for the end. w: how far it is -----------------------------------
  const rest = () => { look(view.eye, view.aim, FOV, view.tilt); earth.visible = air.visible = force.visible = fire.visible = word.visible = sword.visible = false; };
  function landed(i, z, lead = 1) { const r = rects[i], tall = 2 * NEAR * tan(FOV); inView(panes[i], (r.x / innerWidth - 0.5) * tall * camera.aspect * lead, (0.5 - r.y / innerHeight) * tall * lead, -z, 0, 0, 0, r.h / innerHeight * tall / PANE[i][1]); const m = panes[i].userData; m.on.value = 1; m.frost.value = 0; m.halo.value = smoothstep(z, NEAR, NEAR * 1.6); m.smash.value = 0; m.time.value = clock(); return m; }
  function flight(from, to, w) {
    const quiet = calm.matches, fast = quiet ? 0 : smoothstep(w, from < 0 ? 0.12 : 0.02, 0.26) * (1 - smoothstep(w, 0.70, 0.94)), tint = tints[Math.min(to, 3)], travel = w * 330 + clock() * 14;
    if (to === 4 && w >= 0.47) return finish(w, fast, travel);
    if (from < 0 && w < IN) {                                                    // from the four crystals straight into one of them
      const [x, y, z] = spots[to], e = part(w, 0, IN), d = -z * Math.exp(e * e * Math.log(0.5 / -z)), k = smoothstep(e, 0, 0.45); split(1, x * k, y * k, z + d); }
    else { rest();
      if (from >= 0 && from < 4 && w < OUT) { const e = w / OUT; hallOf(from, (upright ? 0.20 : 0.34) + 0.7 * e * e, 16 * e * e * e); if (!rects[from].long) { const m = landed(from, lerp(NEAR, 0.8, e * e), 1 - smoothstep(e, 0.1, 0.9)); m.smash.value = e * 1.25; } }
      else if (to < 4 && w < IN) { const e = part(w, OUT - 0.05, IN), d = 150 * Math.exp(e ** 0.8 * Math.log(0.5 / 150)), side = to % 2 ? -1 : 1; crystal(to, side * 0.55 * d * 0.25 * (1 - e), -0.12 * d * 0.25 * (1 - e), -d, 0.25 * (1 - e), side * 1.1 * (1 - smoothstep(e, 0.2, 0.75)), side * 0.35 * (1 - e), 1, smoothstep(e, 0, 0.2)); } }
    if (to < 4 && w >= IN) { rest(); const e = part(w, IN + 0.05, 0.95); hallOf(to, (upright ? 0.20 : 0.34) * smoothstep(w, 0.68, 0.95), -9 * (1 - smoothstep(w, 0.66, 0.97))); hall.visible = w > 0.68; if (e > 0) landed(to, 170 * Math.exp((1 - (1 - e) ** 1.7) * Math.log(NEAR / 170))); }
    const leave = from >= 0 && from < 4 && !quiet ? pulse(w, OUT, 0.05, 0.08) : 0, enter = to < 4 && !quiet ? pulse(w, IN, 0.05, 0.16) : 0, glow = Math.max(1.7 * leave, 2.4 * enter + (to < 4 && w > IN ? 0.5 * fast * (1 - smoothstep(w, 0.55, 0.8)) : 0));
    if (glow > 0) { c.set(0, 0, -60).applyMatrix4(camera.matrixWorld); shine(c, 34 + 30 * Math.max(leave, enter), leave > enter ? tints[from] : tint, glow); }      // light rays hide the cut from one place to the next
    if (to === 4 && w > (quiet ? 0.1 : 0.40)) { c.set(0, 0, -60).applyMatrix4(camera.matrixWorld); shine(c, 60, white, quiet ? 0 : 2.0 * pulse(w, 0.47, 0.05, 0.12)); wash(white, calm.matches ? 0.02 : 0.4, calm.matches ? pulse(w, 0.47, 0.35, 0.12) : 0.6 * pulse(w, 0.47, 0.03, 0.04)); }
    drive(fast, travel, tint); if (from >= 0 && from < 4 && !quiet) wash(tints[from], 0.35, 0.55 * pulse(w, OUT, 0.03, 0.05)); if (to < 4) wash(tint, quiet ? 0.06 : 0.55, quiet ? pulse(w, 0.42, 0.40, 0.45) : 0.6 * pulse(w, IN, 0.03, 0.045)); whoosh(0.8 * fast);
  }
  function finish(w, fast, travel) {                                             // home again: the Earth is whole, and the four crystals repair the sword
    intro(0, true); word.visible = false; sword.visible = true; const back = smoothstep(w, 0.47, 0.70), tall = 2 * 15 * tan(camera.fov), wide = tall * camera.aspect, grow = upright ? 0.64 : 1.12, x = upright ? 0 : wide * 0.235, y = upright ? tall * 0.20 : 0; camera.updateMatrixWorld();
    inView(sword, x + 0.05 * wobble(1, 0.4), y + 1.15 * grow + 0.10 * wobble(2, 0.5) + 3 * (1 - back), -15 - 60 * (1 - back) ** 2, 0, 0, upright ? -0.32 : -0.34, grow); sword.quaternion.multiply(q1.setFromAxisAngle(Y, -0.38 + 0.22 * wobble(3, 0.25) + (1 - back) * 4)); sword.updateMatrixWorld();
    lost.value = 1 - smoothstep(w, 0.60, 0.68); broke.value = 1.25 * (1 - smoothstep(w, 0.70, 0.97)); let glow = 0, one = 0;
    crystals.forEach((_, i) => { const e = part(w, 0.56 + 0.06 * i, 0.74 + 0.06 * i), k = e * e * (3 - 2 * e), side = i % 2 ? 1 : -1; if (e <= 0) return; b.set(0, -3.9 + 1.35 * i, 0.1).applyMatrix4(sword.matrixWorld).applyMatrix4(c4.copy(camera.matrixWorld).invert()); const p = pulse(w, 0.74 + 0.06 * i, 0.02, 0.075); if (p > glow) { glow = p; one = i; shineAt.copy(b); }
      if (e < 1) crystal(i, lerp(side * (3.4 + i * 0.3), b.x, k) + side * 1.6 * hill(k) * (1 - k), lerp(i < 2 ? 2.2 : -2.0, b.y, k), lerp(1.5, b.z, k ** 0.7), (1 - k) * 2 * side, k * 5 * side, side * (1 - k), lerp(0.8, 0.10, k)); });
    if (glow > 0) shine(shineAt.applyMatrix4(camera.matrixWorld), 5.5, tints[one], glow * (calm.matches ? 0.2 : 0.8)); if (w < 0.60) { c.set(0, 0, -60).applyMatrix4(camera.matrixWorld); shine(c, 60, white, calm.matches ? 0 : 2.0 * pulse(w, 0.47, 0.05, 0.12)); wash(white, calm.matches ? 0.02 : 0.4, calm.matches ? pulse(w, 0.47, 0.35, 0.12) : 0.6 * pulse(w, 0.47, 0.03, 0.04)); } drive(fast, travel, white); whoosh(0.7 * fast);
  }
  const c4 = new THREE.Matrix4(), shineAt = V();

  // ---- the whole story -------------------------------------------------------------------------------------------------------------------------------------------
  let was = 0, shown = "";
  function show(page, first, tagged, name, end) { const next = [page, first, tagged, name, end].join(); if (tagged || next !== shown) tags(tagged); if (name >= 0) names[name].place(); if (next === shown) return; shown = next; pages.forEach((p, i) => { p.section.classList.toggle("on", i === page); p.section.classList.toggle("landed", i === page && first); }); names.forEach((n, i) => n.classList.toggle("on", i === name)); document.querySelector("#end").classList.toggle("on", end); document.querySelector("#pick").classList.toggle("on", tagged); }
  function pose(s, trip) {                                                       // trip: a flight that plays by itself after a click, { from, to, w }
    for (const o of extras) o.visible = false; earth.visible = air.visible = true; print.uniforms.rush.value = 0; print.uniforms.wash.value.w = 0; beam.intensity = 3.2; ember.color.set("#ff6a1e"); lost.value = 0; u.shade.value = 1; sword.scale.setScalar(1); if (s > 5 && s < 7.5 || trip?.from < 0) ; else halves(0, 0, 0);
    let page = -1, first = false, tagged = false, name = -1, end = false;
    if (trip) { flight(trip.from, trip.to, trip.w); page = trip.w > 0.93 ? trip.to : -1; first = trip.w > 0.97; end = trip.to === 4 && trip.w > 0.9; }
    else if (s <= 1) intro(s);
    else if (s < 5) { layers(s - 1); const g = (s - 1) % 1; name = g > 0.32 && g < PIERCE + 0.01 && names[Math.floor(s - 1)].at ? Math.floor(s - 1) : -1; }
    else if (s < 7) { split(Math.min(1, s - 5)); tagged = s > 5.93; }
    else { const k = Math.min(4, Math.floor((s - 7) / 2)), w = s - 7 - 2 * k; if (w < 1 && !(k === 4 && w >= 0.9999)) { flight(k - 1, k, w); tagged = k === 0 && w < 0.05; page = w < 0.03 && k ? k - 1 : w > 0.93 ? k : -1; first = w > 0.97; end = k === 4 && w > 0.9; } else if (k === 4) { flight(3, 4, 1); end = true; } else { rest(); hallOf(k, upright ? 0.20 : 0.34, 0); page = k; first = true; whoosh(0); } }
    show(page, first, tagged, name, end);
    if (!trip && Math.abs(s - was) < 0.4) {                                      // the three sounds, when something breaks. Not when somebody jumps across the page
      for (let i = 0; i < 4; i++) { const at = 1 + i + PIERCE + 0.012, leave = 9 + 2 * i + 0.012; if (was < at && s >= at) { smash(); flashes(0.25); } else if (was > at - 0.02 && s <= at - 0.02) fade("glass"); if (was < leave && s >= leave && !rects[i].long) smash(); }
      const bang = 5 + BANG; if (was < bang && s >= bang) { hit(); flashes(0.6); } else if (was > bang - 0.02 && s <= bang - 0.02) fade("explosion"); }
    was = s;
  }
  let flash = 0; const flashes = (v) => { if (!calm.matches) flash = Math.max(flash, v); };
  function warm() { for (const o of extras) { o.visible = true; } shaft.update(camera, 1.5); burst.userData.power.value = streaks.userData.speed.value = 1; }      // everything at once, only to get it ready before the first picture
  return { pose, layout, warm, flash: () => { const f = flash; flash = 0; return f; }, rects: () => rects };
}
