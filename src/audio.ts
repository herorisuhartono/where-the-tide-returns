// The soundscape is synthesized locally. One shared stereo noise buffer feeds
// continuous beds and short foley, with separate envelopes for individual cues.
type Environment = {
  storm: number
  daylight: number
  sea: number
  moving: boolean
  sailing: boolean
  fire: number
  threat: number
}
const unit = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)
const jitter = (n: number) => (Math.random() * 2 - 1) * n

export class Sound {
  private ctx?: AudioContext
  private master?: GainNode
  private noise!: AudioBuffer
  private beds: GainNode[] = []
  private volume = 0.82
  private tick = 0
  private nextMix = 0
  private nextStep = 0
  private lastStep = -1
  private nextBird = 1.8
  private nextNote = 5
  private nextSpark = 0
  private nextPulse = 0
  private nextBoat = 0
  private phrase = 0
  private side = 1
  private warnedAt = -10

  start() {
    if (typeof AudioContext === 'undefined') return
    if (!this.ctx) {
      let c: AudioContext
      try {
        c = new AudioContext({ latencyHint: 'interactive' })
      } catch {
        return
      }
      this.ctx = c
      const master = (this.master = c.createGain())
      master.gain.value = this.volume
      const limit = c.createDynamicsCompressor()
      limit.threshold.value = -13
      limit.knee.value = 8
      limit.ratio.value = 5
      limit.attack.value = 0.003
      limit.release.value = 0.21
      master.connect(limit).connect(c.destination)
      this.noise = c.createBuffer(2, 96000, 24000)
      for (let ch = 0; ch < 2; ch++) {
        const samples = this.noise.getChannelData(ch)
        for (let i = 0; i < samples.length; i++) samples[i] = jitter(1)
      }
      // Far breakers, shore foam, wind, rain on leaves, coals, water alongside the hull.
      for (const [hz, q, rate] of [
        [205, 0.68, 0.79],
        [1150, 0.49, 1.03],
        [490, 1.5, 0.87],
        [3750, 0.63, 1.15],
        [380, 0.72, 1.23],
        [920, 0.95, 0.97],
      ]) {
        const src = this.source(rate)
        const g = c.createGain()
        g.gain.value = 0
        src.connect(this.filter(hz, q)).connect(g).connect(master)
        src.start(0, Math.random() * 3)
        this.beds.push(g)
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
  }

  setVolume(v: number) {
    this.volume = unit(v)
    if (this.ctx && this.master)
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03)
  }

  private source(rate: number) {
    const src = this.ctx!.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    src.playbackRate.value = rate
    return src
  }

  private filter(hz: number, q: number) {
    const f = this.ctx!.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = hz
    f.Q.value = q
    return f
  }

  private envelope(delay: number, duration: number, level: number, pan: number, attack: number) {
    const c = this.ctx!,
      now = c.currentTime + delay
    const g = c.createGain()
    g.gain.value = 0
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(level, now + Math.min(attack, duration * 0.45))
    g.gain.exponentialRampToValueAtTime(0.00001, now + duration)
    if (pan) {
      const p = c.createStereoPanner()
      p.pan.value = Math.min(1, Math.max(-1, pan))
      g.connect(p).connect(this.master!)
    } else g.connect(this.master!)
    return g
  }

  private tone(
    hz: number,
    end: number,
    dur: number,
    level: number,
    delay = 0,
    pan = 0,
    attack = 0.008,
    type: OscillatorType = 'sine',
  ) {
    const c = this.ctx!,
      now = c.currentTime + delay
    const src = c.createOscillator()
    src.type = type
    src.frequency.setValueAtTime(hz, now)
    src.frequency.exponentialRampToValueAtTime(end, now + dur * 0.68)
    src.connect(this.envelope(delay, dur, level, pan, attack))
    src.start(now)
    src.stop(now + dur + 0.01)
  }

  private grit(hz: number, dur: number, level: number, delay = 0, pan = 0, attack = 0.008, q = 0.8) {
    const now = this.ctx!.currentTime + delay
    const src = this.source(1 + jitter(0.16))
    src.connect(this.filter(hz, q)).connect(this.envelope(delay, dur, level, pan, attack))
    src.start(now, Math.random() * 3)
    src.stop(now + dur + 0.01)
  }

  // Tiny plucked instrument with a slightly inharmonic upper partial.
  private chime(hz: number, strength: number, at = 0, pan = 0, len = 1.3) {
    this.tone(hz, hz, len, strength, at, pan, 0.006)
    this.tone(hz * 2.017, hz * 2, len * 0.73, strength * 0.43, at, pan, 0.004)
    this.tone(hz * 4.19, hz * 4.17, len * 0.31, strength * 0.13, at, pan, 0.002)
    this.grit(2200, 0.053, strength * 0.27, at, pan, 0.002)
  }

  play(name: string) {
    if (!this.ctx || !this.volume) return
    const now = this.ctx.currentTime
    switch (name) {
      case 'step':
        if (now - this.lastStep < 0.23) break
        this.lastStep = now
        this.side = -this.side
        this.grit(220 + jitter(42), 0.24, 0.45, 0, this.side * 0.17, 0.014)
        this.grit(1640 + jitter(610), 0.31, 0.115, 0.026, this.side * 0.21, 0.032)
        this.grit(3900, 0.09, 0.034, 0.084, this.side * 0.15)
        break
      case 'pickup':
        this.grit(1110, 0.19, 0.13)
        this.chime(590, 0.049, 0.018, -0.08, 0.52)
        this.chime(881, 0.032, 0.079, 0.12, 0.49)
        break
      case 'craft':
        for (const at of [0, 0.16, 0.36]) {
          this.grit(512, 0.168, 0.31, at, 0.14)
          this.tone(209 + jitter(16), 103, 0.21, 0.11, at, 0.12, 0.004, 'triangle')
        }
        this.chime(587, 0.064, 0.49, -0.08)
        this.chime(880, 0.049, 0.58, 0.09)
        break
      case 'fire':
        this.grit(2840, 0.12, 0.23)
        this.grit(511, 0.84, 0.41, 0.08, 0, 0.19)
        this.grit(1760, 1.5, 0.13, 0.12, 0, 0.27)
        break
      case 'eat':
        for (const at of [0, 0.14, 0.31]) {
          this.grit(1800 + jitter(470), 0.14, 0.144, at)
          this.grit(390, 0.17, 0.22, at + 0.03)
        }
        break
      case 'drink':
        this.grit(1810, 0.57, 0.11, 0, 0, 0.06)
        for (let i = 0; i < 5; i++)
          this.tone(227 + jitter(56), 553 + jitter(122), 0.143, 0.065, 0.076 * i)
        break
      case 'strike':
        this.grit(714, 0.39, 0.37, 0, 0.08, 0.084)
        this.grit(148, 0.26, 0.58, 0.105)
        break
      case 'warning':
        if (now - this.warnedAt < 1.3) break
        this.warnedAt = now
        // Rough, falling boar grunt and a double snort.
        for (const at of [0, 0.24]) {
          this.tone(145, 54, 0.55, 0.122, at, 0, 0.029, 'triangle')
          this.grit(285, 0.56, 0.74, at, 0, 0.048, 2.8)
          this.grit(1120, 0.27, 0.11, at + 0.03, 0, 0.023)
        }
        break
      case 'hit':
        this.tone(130, 41, 0.48, 0.217, 0, 0, 0.002, 'triangle')
        this.grit(245, 0.38, 0.55)
        this.grit(2350, 0.15, 0.199)
        break
      case 'paper':
        this.grit(3140, 0.33, 0.098, 0, -0.22, 0.066)
        this.grit(1140, 0.26, 0.134, 0.122, 0.22, 0.039)
        break
      case 'save':
        this.chime(440, 0.046, 0, -0.16, 0.86)
        this.chime(659, 0.046, 0.09, 0.13, 1.05)
        break
      case 'land':
      case 'launch':
        this.grit(180, 0.68, 0.69)
        this.tone(152, 89, 0.32, 0.087)
        this.grit(960, 1.53, 0.265, 0.04, 0.03, 0.21)
        for (let j = 0; j < 6; j++) this.grit(2950, 0.16, 0.045, 0.19 + j * 0.062, jitter(0.55))
        break
      case 'thunder':
        this.grit(736, 0.34, 0.3, 0, -0.27)
        this.grit(210, 1.9, 0.83, 0.04, -0.23, 0.079)
        for (let j = 0; j < 6; j++)
          this.grit(85 + jitter(21), 3.35, 0.63 - j * 0.065, 0.19 + j * 0.357, jitter(0.58), 0.175)
        break
      case 'clue':
        this.play('paper')
        ;[293.66, 440, 523.25, 659.25, 587.33].forEach((v, i) =>
          this.chime(v, 0.089 - i * 0.006, 0.13 + i * 0.19, jitter(0.35), 2.81),
        )
        this.tone(146.83, 146.4, 5, 0.047, 0.18, 0, 0.44, 'triangle')
        break
      case 'talk':
        this.chime(392, 0.036, 0, -0.04, 0.65)
        this.chime(523.25, 0.035, 0.105, 0.04, 0.6)
        break
      case 'click':
        this.grit(1700, 0.066, 0.132)
        this.tone(720, 620, 0.063, 0.041)
    }
  }

  update(dt: number, p: Environment) {
    if (!this.ctx || !this.volume || !Number.isFinite(dt) || dt <= 0) return
    this.tick += Math.min(0.2, dt)
    const t = this.tick
    // Smoothly interpolate bed levels in audio time, so low frame rates
    // cannot make the sea or storm volume zipper.
    if (t < this.nextMix) return
    this.nextMix = t + 0.06
    const storm = unit(p.storm),
      light = unit(p.daylight),
      sea = unit(p.sea),
      fire = unit(p.fire),
      threat = unit(p.threat)
    const swell = 0.5 + 0.32 * Math.sin(t * 1.06) + 0.18 * Math.sin(t * 0.563 + 3.2)
    const gust = 0.5 + 0.33 * Math.sin(t * 0.63) + 0.17 * Math.sin(t * 1.71)
    const gain = (i: number, v: number) =>
      this.beds[i].gain.setTargetAtTime(v, this.ctx!.currentTime, 0.12)
    gain(0, 0.039 + sea * (0.077 + 0.205 * swell) + storm * 0.13)
    gain(1, 0.008 + sea * (0.013 + 0.102 * swell * swell) + storm * 0.024)
    gain(2, 0.017 + 0.022 * gust + storm * (0.089 + 0.117 * gust))
    gain(3, storm * (0.071 + 0.039 * gust))
    gain(4, fire * (0.115 + 0.049 * gust))
    gain(5, p.sailing ? 0.052 + 0.067 * swell : 0)
    if (p.moving && !p.sailing && t > this.nextStep) {
      this.play('step')
      this.nextStep = t + 0.393 + jitter(0.028)
    }
    if (fire > 0.07 && t > this.nextSpark) {
      this.grit(
        2400 + jitter(1500),
        0.048 + jitter(0.02),
        fire * (0.18 + jitter(0.1)),
        0,
        jitter(0.27),
        0.001,
      )
      this.nextSpark = t + 0.07 + Math.random() ** 2 * 0.63
    }
    if (p.sailing && t > this.nextBoat) {
      this.grit(1200, 0.7, 0.19, 0, jitter(0.65), 0.115)
      this.tone(201, 166, 0.39, 0.019, 0.15, 0.2, 0.062, 'triangle')
      this.nextBoat = t + 1.18 + jitter(0.47)
    }
    if (threat > 0.12 && t > this.nextPulse) {
      this.tone(90, 44, 0.36, 0.144 * threat)
      this.tone(73, 43, 0.31, 0.107 * threat, 0.158)
      this.nextPulse = t + 1.31 - 0.76 * threat
    }
    if (t > this.nextBird && storm < 0.51 && threat < 0.42) {
      const pan = jitter(0.79)
      if (light > 0.42) {
        const pitch = 1300 + jitter(410)
        this.tone(pitch, pitch * 1.5, 0.26, 0.039, 0, pan, 0.059)
        this.tone(pitch * 1.36, pitch * 0.81, 0.42, 0.036, 0.173, pan, 0.078)
        if (Math.random() < 0.54) this.tone(pitch * 0.96, pitch * 1.39, 0.26, 0.022, 0.52, pan, 0.045)
        this.nextBird = t + 6 + jitter(4)
      } else {
        const pitch = 3400 + jitter(386)
        for (let i = 0; i < 5; i++) this.tone(pitch, pitch * 1.025, 0.113, 0.009, i * 0.095, pan, 0.016)
        if (Math.random() < 0.23) this.tone(490, 298, 1.37, 0.039, 0.65, -pan, 0.21)
        this.nextBird = t + 1.52 + jitter(0.93)
      }
    }
    if (t > this.nextNote && threat < 0.22 && storm < 0.28) {
      const notes = [
        [293.66, 440, 659.25],
        [261.63, 392, 587.33],
        [220, 329.63, 523.25],
        [196, 293.66, 440],
      ][this.phrase++ % 4]
      const base = notes[0] / 2
      this.tone(base, base, 9, 0.033, 0, -0.21, 1.1, 'triangle')
      this.tone(base * 1.503, base * 1.497, 8, 0.023, 0.16, 0.29, 1.24)
      if (light > 0.35) notes.forEach((n, i) => this.chime(n, 0.027, i * 0.64, jitter(0.42), 4.2))
      this.nextNote = t + 18 + jitter(8)
    }
  }
}
