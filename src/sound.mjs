const CHORDS = [
  [0, 7, 12], [0, 3, 10], [0, 7, 14], [0, 3, 7], [0, 5, 10],
  [0, 2, 9], [0, 5, 12], [0, 4, 9], [0, 5, 11], [0, 7, 16],
];
const ROOTS = [48, 45, 52, 43, 41, 46, 50, 53, 47, 55];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

export class Sound {
  ctx = null;
  next = 0;
  beat = 0;
  lastBed = 0;
  noiseBuf = null;

  open(s) {
    try {
      if (!this.ctx) {
        const A = window.AudioContext || window.webkitAudioContext;
        this.ctx = new A();
        this.bus = {};
        for (const k of ['music', 'amb', 'sfx']) {
          const g = this.ctx.createGain();
          g.connect(this.ctx.destination);
          this.bus[k] = g;
        }

        // #24 Procedural stereo convolution reverb tail
        const sr = this.ctx.sampleRate;
        const irLen = Math.floor(sr * 1.65);
        const ir = this.ctx.createBuffer(2, irLen, sr);
        for (let ch = 0; ch < 2; ch++) {
          const data = ir.getChannelData(ch);
          for (let i = 0; i < irLen; i++) {
            const env = Math.pow(1 - i / irLen, 2.7);
            data[i] = (Math.random() * 2 - 1) * env * 0.42;
          }
        }
        this.reverb = this.ctx.createConvolver();
        this.reverb.buffer = ir;
        this.wet = this.ctx.createGain();
        this.wet.gain.value = 0.24;
        this.reverb.connect(this.wet);
        this.wet.connect(this.ctx.destination);
        this.bus.music.connect(this.reverb);
        this.bus.sfx.connect(this.reverb);

        // Shared white/pink/brown noise buffers for foley & layered ambience
        const nLen = sr * 3;
        this.noiseBuf = this.ctx.createBuffer(2, nLen, sr);
        for (let ch = 0; ch < 2; ch++) {
          const d = this.noiseBuf.getChannelData(ch);
          let b = 0;
          for (let i = 0; i < nLen; i++) {
            b = (b + 0.032 * (Math.random() * 2 - 1)) * 0.976;
            d[i] = b * 2.2;
          }
        }

        // Dual ambient noise beds (wind/surf low-band + foliage/shimmer high-band)
        const srcA = this.ctx.createBufferSource();
        srcA.buffer = this.noiseBuf;
        srcA.loop = true;
        this.filter = this.ctx.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.frequency.value = 420;
        this.ambGainA = this.ctx.createGain();
        this.ambGainA.gain.value = 0.72;
        srcA.connect(this.filter);
        this.filter.connect(this.ambGainA);
        this.ambGainA.connect(this.bus.amb);
        srcA.start();

        const srcB = this.ctx.createBufferSource();
        srcB.buffer = this.noiseBuf;
        srcB.loop = true;
        this.bandFilter = this.ctx.createBiquadFilter();
        this.bandFilter.type = 'bandpass';
        this.bandFilter.frequency.value = 1100;
        this.bandFilter.Q.value = 1.4;
        this.ambGainB = this.ctx.createGain();
        this.ambGainB.gain.value = 0.16;
        srcB.connect(this.bandFilter);
        this.bandFilter.connect(this.ambGainB);
        this.ambGainB.connect(this.bus.amb);
        srcB.start();
      }
      this.ctx.resume().catch(() => {});
      this.vol(s);
    } catch {}
  }

  vol(s) {
    if (!this.ctx) return;
    for (const k of ['music', 'amb', 'sfx']) {
      this.bus[k].gain.setTargetAtTime(s[k] * (k === 'amb' ? 0.68 : 0.55), this.ctx.currentTime, 0.065);
    }
  }

  tone(f, d = 0.3, vol = 0.19, type = 'sine', delay = 0, tag = 'sfx', end = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t + 0.028);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g);
    g.connect(this.bus[tag] || this.bus.sfx);
    osc.start(t);
    osc.stop(t + d + 0.04);
  }

  noiseBurst(dur = 0.14, freq = 900, q = 1.2, vol = 0.15, type = 'bandpass', delay = 0, tag = 'sfx') {
    if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(freq, t);
    flt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.bus[tag] || this.bus.sfx);
    src.start(t, Math.random() * 1.4, dur + 0.03);
    src.stop(t + dur + 0.04);
  }

  // #24 FM glassy bell / struck bronze harmonic voice
  bell(f, dur = 1.8, vol = 0.12, ratio = 2.75, modIdx = 2.4, delay = 0, tag = 'music') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modG = this.ctx.createGain();
    const g = this.ctx.createGain();
    car.frequency.setValueAtTime(f, t);
    mod.frequency.setValueAtTime(f * ratio, t);
    modG.gain.setValueAtTime(f * modIdx, t);
    modG.gain.exponentialRampToValueAtTime(1, t + dur * 0.75);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    mod.connect(modG);
    modG.connect(car.frequency);
    car.connect(g);
    g.connect(this.bus[tag] || this.bus.music);
    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.04);
    mod.stop(t + dur + 0.04);
  }

  // #26 Multi-layered foley SFX
  event(k, index = 0) {
    if (!this.ctx) return;
    const jit = 0.92 + Math.random() * 0.16;

    if (k === 'step') {
      // Surface-specific footsteps by biome/layer
      if (index === 2) {
        // Frostcrown snow crunch
        this.noiseBurst(0.11, 2100 * jit, 1.1, 0.12, 'highpass');
        this.tone(95 * jit, 0.09, 0.06, 'triangle', 0, 'sfx', 48);
      } else if (index === 3 || index === 6) {
        // Mire / Coast damp gravel & splash
        this.noiseBurst(0.14, 1450 * jit, 0.9, 0.11, 'bandpass');
        this.tone(110 * jit, 0.1, 0.08, 'sine', 0, 'sfx', 55);
      } else if (index === 4 || index === 5 || index === 9 || index >= 10) {
        // Stone / Crystal / Astral crisp tap
        this.noiseBurst(0.06, 1750 * jit, 2.2, 0.08, 'bandpass');
        this.tone(160 * jit, 0.08, 0.09, 'triangle', 0, 'sfx', 68);
      } else if (index === 8) {
        // Sunken Sands dry sand scuff
        this.noiseBurst(0.16, 2600 * jit, 0.7, 0.11, 'bandpass');
      } else {
        // Vale / Elderwood / Amberwood soft grass & earth
        this.noiseBurst(0.09, 780 * jit, 1.3, 0.08, 'bandpass');
        this.tone(96 * jit, 0.11, 0.09, 'triangle', 0, 'sfx', 38);
      }
      return;
    }

    if (k === 'swing') {
      this.noiseBurst(0.16, 1250 * jit, 1.5, 0.14, 'bandpass');
      this.tone(260 * jit, 0.14, 0.09, 'triangle', 0, 'sfx', 85);
      return;
    }
    if (k === 'bow') {
      this.tone(185 * jit, 0.16, 0.16, 'triangle', 0, 'sfx', 320);
      this.noiseBurst(0.14, 2400 * jit, 1.8, 0.11, 'bandpass', 0.02);
      return;
    }
    if (k === 'hit') {
      this.tone(138 * jit, 0.22, 0.26, 'triangle', 0, 'sfx', 38);
      this.noiseBurst(0.12, 1600 * jit, 1.0, 0.16, 'bandpass');
      return;
    }
    if (k === 'block') {
      this.bell(640 * jit, 0.38, 0.14, 1.92, 1.6, 0, 'sfx');
      this.noiseBurst(0.08, 2200, 1.8, 0.12, 'highpass');
      return;
    }
    if (k === 'dodge') {
      this.noiseBurst(0.2, 920 * jit, 0.9, 0.14, 'bandpass');
      this.tone(190, 0.16, 0.07, 'sine', 0, 'sfx', 110);
      return;
    }
    if (k === 'drink') {
      this.tone(420, 0.12, 0.11, 'sine', 0, 'sfx', 680);
      this.tone(540, 0.16, 0.11, 'sine', 0.09, 'sfx', 860);
      return;
    }
    if (k === 'page') {
      this.noiseBurst(0.09, 2800 * jit, 0.8, 0.09, 'bandpass');
      return;
    }
    if (k === 'spell') {
      if (index === 0) {
        this.noiseBurst(0.42, 680, 0.9, 0.18, 'lowpass');
        this.tone(210, 0.45, 0.17, 'sawtooth', 0, 'sfx', 480);
      } else if (index === 1) {
        this.bell(920, 0.65, 0.13, 2.41, 2.2, 0, 'sfx');
        this.noiseBurst(0.28, 3200, 1.6, 0.11, 'highpass');
      } else if (index === 2) {
        this.bell(660, 0.9, 0.14, 2.0, 1.2, 0, 'sfx');
        this.tone(440, 0.6, 0.11, 'sine', 0.05, 'sfx', 880);
      } else if (index === 3) {
        this.tone(110, 0.48, 0.25, 'sine', 0, 'sfx', 38);
        this.noiseBurst(0.32, 340, 0.8, 0.2, 'lowpass');
      } else if (index === 4) {
        this.tone(523, 0.45, 0.14, 'sine', 0, 'sfx', 659);
        this.tone(784, 0.58, 0.11, 'triangle', 0.08, 'sfx', 1046);
      } else {
        this.bell(740, 0.72, 0.13, 3.1, 1.9, 0, 'sfx');
        this.tone(330, 0.45, 0.12, 'sine', 0, 'sfx', 990);
      }
      return;
    }
    if (k === 'coin') {
      this.bell(880, 0.24, 0.11, 2.0, 0.8, 0, 'sfx');
      this.bell(1318, 0.34, 0.11, 2.0, 0.8, 0.07, 'sfx');
      return;
    }
    if (k === 'awaken' || k === 'discovery' || k === 'end') {
      const notes = k === 'awaken' ? [0, 4, 7, 12, 16, 24] : [0, 7, 12, 16, 24];
      for (let n = 0; n < notes.length; n++) {
        this.bell(hz(52 + notes[n]), k === 'awaken' ? 2.2 : 1.5, 0.14, 2.0, 1.3, n * 0.14, 'sfx');
      }
    }
  }

  // #25 Spatialized biome environment beds
  env(layer, i, { waterDist = 99, monumentDist = 99, awakened = false } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t - this.lastBed < 0.25) return;
    this.lastBed = t;

    const wetLevel = layer === 1 ? 0.52 : layer >= 3 ? 0.44 : layer === 2 ? 0.36 : 0.22;
    this.wet.gain.setTargetAtTime(wetLevel, t, 0.4);

    const baseCut = [360, 620, 950, 310, 520, 210, 820, 560, 460, 220][i] || 400;
    const proxWater = waterDist < 24 ? (1 - waterDist / 24) * 380 : 0;
    this.filter.frequency.setTargetAtTime(layer >= 3 ? 190 : baseCut + proxWater, t, 0.5);

    const highGain = layer >= 3 ? 0.05 : i === 2 || i === 6 || i === 8 ? 0.28 : 0.14;
    this.ambGainB.gain.setTargetAtTime(highGain, t, 0.5);

    // Subtle organic ambient textures (birdsong in Vale/Elderwood, fire crackle in Ash, crystal hum in Deep/Monument)
    if (layer === 0 && (i === 0 || i === 1 || i === 7) && Math.random() < 0.07) {
      const f = 1450 + Math.random() * 900;
      this.tone(f, 0.11, 0.035, 'sine', 0, 'amb', f * 1.28);
      this.tone(f * 1.18, 0.09, 0.03, 'sine', 0.13, 'amb', f * 0.92);
    } else if (layer === 0 && i === 4 && Math.random() < 0.18) {
      this.noiseBurst(0.05, 2900 + Math.random() * 1400, 2.2, 0.045, 'bandpass', 0, 'amb');
    } else if ((awakened && monumentDist < 22) || layer === 1) {
      if (Math.random() < 0.15) {
        const root = ROOTS[i] + 12;
        this.tone(hz(root + CHORDS[i][Math.floor(Math.random() * 3)]), 1.6, 0.03, 'sine', 0, 'amb');
      }
    }
  }

  // #24 Biome-customized musical score with distinct synthesized instruments
  tick(i, boss = false, ending = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t < this.next) return;
    const c = CHORDS[i];
    const n = this.beat++;
    const tempo = boss ? 0.31 : ending ? 1.05 : 0.62 + (i % 3) * 0.15;
    this.next = t + tempo;

    if (boss) {
      this.tone(hz(36 + c[n % 3]), 0.28, 0.16, 'triangle', 0, 'music', hz(28));
      if (n % 2 === 0) this.bell(hz(48 + c[(n + 1) % 3]), 0.42, 0.09, 2.75, 2.1, 0, 'music');
      if (n % 4 === 0) this.tone(56, 0.42, 0.22, 'sine', 0, 'music', 26);
      return;
    }

    if (n % 13 < 10) {
      const root = ROOTS[i];
      if (n % 4 === 0) {
        // Warm bowed bass / reed drone
        this.tone(hz(root - 12), 3.6, 0.19, i === 4 || i === 8 ? 'sawtooth' : 'sine', 0, 'music');
      }
      if (n % 2 === 0) {
        const note = hz(root + c[n % 3] + 12);
        if (i === 2 || i === 5 || i === 9 || ending) {
          // Glassy FM bell / celestial chime
          this.bell(note, 2.1, 0.11, i === 5 ? 2.75 : 2.0, 1.4, 0, 'music');
        } else if (i === 4 || i === 8) {
          // Struck bronze resonance
          this.bell(note, 1.6, 0.12, 1.41, 2.1, 0, 'music');
        } else {
          // Plucked wooden harp / flute melody
          this.tone(note, 1.85, 0.13, i === 1 || i === 3 ? 'triangle' : 'sine', 0, 'music');
        }
      }
      if (n % 7 === 0) {
        this.tone(hz(root + 19), 3.4, 0.08, 'sine', 0.25, 'music');
      }
    }
  }
}
