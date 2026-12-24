// The sounds of the intro: glass when the sword breaks the name, a whoosh while it pushes through the air, and the explosion.
// All three are real recordings; ../sounds/bake.mjs makes these files and says where they come from.
// Nothing is loaded or heard until somebody presses the button. Browsers don't allow sound before a click anyway.
const button = document.querySelector("#sound"), NAMES = ["glass", "whoosh", "explosion"], REPEAT = [1.7, 7.3];      // this part of the whoosh repeats for as long as it is needed (bake.mjs makes the ends fit)
let ctx, out, files, on = false, wind = null; const ringing = {};

const load = async () => Object.fromEntries(await Promise.all(NAMES.map(async (name) => {
  const r = await fetch(`./sounds/${name}.mp3`); if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const sound = await ctx.decodeAudioData(await r.arrayBuffer()), x = sound.getChannelData(0); let i = 0; while (i < 9600 && Math.abs(x[i]) < 0.004) i++;
  return [name, { sound, lead: Math.max(0, i / sound.sampleRate - 0.002) }];      // some browsers put a bit of silence in front: skip it, or the hit comes late
})));
// Up to 0.88 this changes nothing. What is louder gets rounded instead of cut off, so several sounds at once never crackle.
function softly() { const half = ctx.createGain(), curve = ctx.createWaveShaper(), N = 4097; half.gain.value = 0.5; curve.curve = Float32Array.from({ length: N }, (_, i) => { const x = (i / (N - 1) * 2 - 1) * 2, a = Math.abs(x); return Math.sign(x) * (a < 0.88 ? a : 0.88 + 0.11 * Math.tanh((a - 0.88) / 0.11)); }); half.connect(curve).connect(ctx.destination); return half; }
const label = (text = on ? "Turn sound off" : "Turn sound on") => { button.textContent = text; };

button.addEventListener("click", async (e) => {
  if (e.detail) button.blur();                                                  // after a mouse click the space bar should scroll the page, not press this again
  on = !on; label();
  if (!on) { out.gain.setTargetAtTime(0, ctx.currentTime, 0.04); setTimeout(() => { if (on) return; for (const name in ringing) fade(name, 0); still(0); ctx.suspend(); }, 250); return; }
  if (!ctx) { if (navigator.audioSession) navigator.audioSession.type = "playback"; ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0; out.connect(softly()); }      // "playback": iPhones play it even when they are set to silent
  ctx.resume(); out.gain.setTargetAtTime(1, ctx.currentTime, 0.04);
  try { files ??= await load(); } catch { if (on) { on = false; label("Sound didn't load, try again"); } }
});
document.addEventListener("visibilitychange", () => { if (on) document.hidden ? ctx.suspend() : ctx.resume(); });

function ring(name) {
  if (!on || !files) return; fade(name, 0.05); const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = files[name].sound; n.connect(g).connect(out); n.start(0, files[name].lead);
  ringing[name] = { n, g }; n.onended = () => { if (ringing[name]?.n === n) delete ringing[name]; };
}
export function fade(name, time = 0.6) { const r = ringing[name]; if (!r) return; delete ringing[name]; r.g.gain.setTargetAtTime(0, ctx.currentTime, time / 4 + 0.001); r.n.stop(ctx.currentTime + time * 1.5 + 0.01); }
export const smash = () => { ringing.explosion?.g.gain.setTargetAtTime(0.4, ctx.currentTime, 0.06); ring("glass"); };      // glass is still heard when the explosion isn't over yet
let boom = -9; export function hit() { if (!on || !files) return; boom = ctx.currentTime; still(0.03); fade("glass", 0.1); ring("explosion"); }      // everything else makes room for the explosion

function still(time) { if (!wind) return; wind.g.gain.cancelScheduledValues(ctx.currentTime); wind.g.gain.setTargetAtTime(0, ctx.currentTime, time / 3 + 0.001); wind.n.stop(ctx.currentTime + time * 2 + 0.01); wind = null; }
export function whoosh(level) {                                                 // called for every picture: 0 is silent, 1 is as loud as it gets
  if (!on || !files) return; level *= Math.min(1, Math.max(0, (ctx.currentTime - boom - 0.6) / 1.4));      // the explosion is heard alone first
  if (level < 0.01) { if (wind && ctx.currentTime - wind.heard > 0.8) still(0.1); else if (wind?.level) { wind.level = 0; wind.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02); } return; }
  if (!wind) { const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = files.whoosh.sound; n.loop = true; [n.loopStart, n.loopEnd] = REPEAT; g.gain.value = 0; n.connect(g).connect(out); n.start(0, 0.5); wind = { n, g, level: 0 }; }
  wind.heard = ctx.currentTime; if (Math.abs(level - wind.level) > 0.01) { wind.g.gain.setTargetAtTime(level, ctx.currentTime, level > wind.level ? 0.07 : 0.15); wind.level = level; }
}
