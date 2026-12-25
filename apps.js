// The screens of the apps. One scroll brings all of them up at once: they break out of the ice, race around the four swords with light behind them, and each one stops next to its own sword.
import * as THREE from "three";

const { clamp, lerp, smoothstep, smootherstep } = THREE.MathUtils, STEPS = 64, TAIL = 0.34;
export const RISEN = 1.5;                                                       // seconds until everything stands still
// The last step of the picture (film colors, see "print" in main.js) changes every color. This is that step backwards, so a screenshot comes out in its own colors.
const UNFILM = "vec3 unfilm(vec3 y) { y = min(y, 0.80); vec3 a = 2.51 - 2.43 * y, b = 0.59 * y - 0.03; return (b + sqrt(b * b + 0.56 * a * y)) / (1.84 * a); }";

export function makeApps(renderer, pages, colors, room) {
  const ring = { x: 0, y: 1.3, z: 0, wide: 4, deep: 2.4, dip: 0.3, roll: 0.2 }, p = new THREE.Vector3(), turned = new THREE.Euler(0, 0, 0, "YXZ");
  const metal = new THREE.MeshStandardMaterial({ color: "#1a1d24", metalness: 1, roughness: 0.3, envMap: room, envMapIntensity: 0.6 });
  const panels = pages.flatMap(({ shots }, app) => shots.map(({ img, size: [w, h] }, n) => {
    const shape = w / h, group = new THREE.Group(), own = { picture: { value: null }, on: { value: 0 }, light: { value: 1 } }, glass = new THREE.ShaderMaterial({ uniforms: own, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D picture; uniform float on, light; varying vec2 vUv; ${UNFILM} void main() { gl_FragColor = vec4(unfilm(texture2D(picture, vUv).rgb) * on * light + 0.002, 1.0); }` });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(shape, 1), glass), behind = new THREE.Mesh(front.geometry, glass); front.position.z = 0.0141; behind.position.z = -0.0141; behind.rotation.y = Math.PI; group.add(new THREE.Mesh(new THREE.BoxGeometry(shape + 0.018, 1.018, 0.016), metal), front, behind);
    // the light behind it: a band that is as tall as the screen, bright at both edges
    const at = new Float32Array((STEPS + 1) * 4), index = [], light = new THREE.BufferGeometry(), power = { value: 0 }; for (let k = 0; k <= STEPS; k++) { at.set([k / STEPS, 0, k / STEPS, 1], k * 4); if (k < STEPS) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }
    light.setAttribute("position", new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage)); light.setAttribute("at", new THREE.BufferAttribute(at, 2)); light.setIndex(index);
    const band = new THREE.Mesh(light, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { color: { value: colors[app] }, power }, vertexShader: "attribute vec2 at; varying vec2 vAt; void main() { vAt = at; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 color; uniform float power; varying vec2 vAt; void main() { float edge = max(0.0, min(vAt.y, 1.0 - vAt.y)), tail = pow(clamp(1.0 - vAt.x, 0.0, 1.0), 1.7); gl_FragColor = vec4((color * (3.2 * exp(-pow(edge / 0.020, 2.0)) + 0.55 * exp(-edge * 11.0) + 0.07) + vec3(0.9) * exp(-pow(edge / 0.009, 2.0)) * tail) * tail * power, 1.0); }" })); band.frustumCulled = false; band.renderOrder = 2;
    const load = async (tries = 1) => { try { await img.decode(); } catch (e) { if (tries > 5) return; await new Promise((go) => setTimeout(go, 400 * tries)); return load(tries + 1); } const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; renderer.initTexture(t); own.picture.value = t; own.on.value = 1; }; load();
    return { app, n, shape, group, band, own, power, foot: new THREE.Vector3(), rest: { x: 0, y: 0, z: 0, tall: 1, yaw: 0, pitch: 0 }, end: 0, off: 0 };
  }));

  // where the middle of a screen is at one moment. T: seconds since the scroll
  function where(o, T) {
    const a = smoothstep(T, 0, 0.30), b = smootherstep(T, 0.70, 1.42), angle = o.end - 7.2 * (1 - clamp(T / 1.42, 0, 1)) ** 2.1 + o.off * (1 - b), { foot, rest } = o;
    p.set(ring.x + Math.sin(angle) * ring.wide, ring.y - ring.dip * Math.cos(angle) + ring.roll * Math.sin(angle), ring.z + Math.cos(angle) * ring.deep).lerp(foot, 1 - a); p.set(lerp(p.x, rest.x, b), lerp(p.y, rest.y, b), lerp(p.z, rest.z, b)); return { a, b, angle, tall: rest.tall * lerp(lerp(0.08, 0.74, a), 1, b) };
  }
  return {
    panels, objects: panels.flatMap((o) => [o.group, o.band]),
    // rest: for every screen where it ends up. around: the way all of them race along
    place(rests, feet, around) {
      Object.assign(ring, around); panels.forEach((o, k) => { Object.assign(o.rest, rests[k]); o.foot.set(feet[o.app][0], 0.1, feet[o.app][1]); o.end = Math.atan2((o.rest.x - ring.x) / ring.wide, (o.rest.z - ring.z) / ring.deep); if (o.end < 0) o.end += Math.PI * 2; });
      [...panels].sort((a, b) => a.end - b.end || b.n - a.n).forEach((o, k) => { o.off = 0.2 + k * Math.PI * 2 / panels.length - o.end; });      // while they race, there is the same distance between all of them
    },
    show(T, now, lift) {
      for (const o of panels) {
        const { a, b, angle, tall } = where(o, T), { rest, group } = o, still = b * (1 + 0.05 * lift[o.app]) + 1 - b; group.visible = T > 0; group.position.copy(p); group.position.y += 0.030 * Math.sin(now * 0.9 + o.app * 1.7) * b; group.position.z += 0.25 * lift[o.app] * b;
        group.quaternion.setFromEuler(turned.set(rest.pitch * b, lerp(angle > Math.PI ? angle - Math.PI * 2 : angle, rest.yaw, smoothstep(T, 0.62, 1.38)), -0.16 * a * (1 - b))); group.scale.setScalar(tall * still); o.own.light.value = 1 + 1.4 * Math.exp(-T * 4);
        o.power.value = smoothstep(T, 0.02, 0.16) * (1 - smoothstep(T, 1.05, 1.5)); o.band.visible = o.power.value > 0; if (!o.band.visible) continue;
        const to = o.band.geometry.attributes.position; for (let k = 0; k <= STEPS; k++) { const t = Math.max(0, T - k / STEPS * TAIL), high = where(o, t).tall * 0.5; to.setXYZ(k * 2, p.x, p.y - high, p.z); to.setXYZ(k * 2 + 1, p.x, p.y + high, p.z); } to.needsUpdate = true;
      }
    },
  };
}
