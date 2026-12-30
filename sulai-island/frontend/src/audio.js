// Tiny WebAudio engine: a soft synthesized pad + UI blips. No audio files needed.
let ctx = null
let master = null
let pad = null
const state = { music: true, sfx: true }

function ensure() {
  if (ctx) return ctx
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = 0.9
  master.connect(ctx.destination)
  return ctx
}

function startPad() {
  if (!ctx || pad) return
  const out = ctx.createGain()
  out.gain.value = 0
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 700
  filter.connect(out)
  out.connect(master)

  // Gentle Amaj9-ish chord
  const freqs = [110, 164.81, 220, 277.18, 329.63, 415.3]
  const oscs = freqs.map((f, i) => {
    const o = ctx.createOscillator()
    o.type = i % 2 ? 'sine' : 'triangle'
    o.frequency.value = f
    o.detune.value = (i - 2.5) * 4
    const g = ctx.createGain()
    g.gain.value = 0.05
    o.connect(g)
    g.connect(filter)
    o.start()
    return o
  })

  // Slow breathing on the filter
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 0.07
  const lfoGain = ctx.createGain()
  lfoGain.gain.value = 260
  lfo.connect(lfoGain)
  lfoGain.connect(filter.frequency)
  lfo.start()

  pad = { out, oscs, lfo }
  fade(state.music ? 0.8 : 0)
}

function fade(to) {
  if (!pad || !ctx) return
  const now = ctx.currentTime
  pad.out.gain.cancelScheduledValues(now)
  pad.out.gain.setTargetAtTime(to, now, 0.6)
}

export function unlock() {
  const c = ensure()
  if (!c) return
  if (c.state === 'suspended') c.resume()
  startPad()
}

export function setMusic(on) {
  state.music = on
  if (on) unlock()
  fade(on ? 0.8 : 0)
}

export function setSfx(on) {
  state.sfx = on
}

export function blip(kind = 'click') {
  if (!state.sfx) return
  const c = ensure()
  if (!c) return
  if (c.state === 'suspended') c.resume()
  const now = c.currentTime
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = 'sine'
  const [f1, f2, dur, vol] =
    kind === 'hover' ? [660, 760, 0.09, 0.025] :
    kind === 'open' ? [440, 880, 0.22, 0.06] :
    kind === 'close' ? [660, 330, 0.16, 0.05] :
    [520, 700, 0.12, 0.05]
  o.frequency.setValueAtTime(f1, now)
  o.frequency.exponentialRampToValueAtTime(f2, now + dur)
  g.gain.setValueAtTime(0.0001, now)
  g.gain.exponentialRampToValueAtTime(vol, now + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
  o.connect(g)
  g.connect(master)
  o.start(now)
  o.stop(now + dur + 0.02)
}
