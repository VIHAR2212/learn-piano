import { midiToFreq, VOICES } from './constants';

interface ActiveVoice {
  oscillators: OscillatorNode[];
  gains: GainNode[];
  filter: BiquadFilterNode;
  stopTimeout?: number;
}

class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private activeNotes = new Map<number, ActiveVoice>();
  private sustainedNotes = new Set<number>();
  private sustainDown = false;
  private volume = 0.72;
  private voiceIndex = 0;
  private metroTimer: number | null = null;
  private metroBeat = 0;
  private onBeatCb?: (beat: number) => void;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      // Subtle compressor for clean chords
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.12;

      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      // Procedural warm room reverb impulse
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(this.ctx, 1.4, 2.8);
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.18;
      this.masterGain.connect(this.reverbGain);
      this.reverbGain.connect(this.reverbNode);
      this.reverbNode.connect(comp);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createImpulseResponse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return impulse;
  }

  setVolume(val: number): void {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setVoiceIndex(idx: number): void {
    this.voiceIndex = ((idx % VOICES.length) + VOICES.length) % VOICES.length;
  }

  setSustain(down: boolean): void {
    this.sustainDown = down;
    if (!down) {
      this.sustainedNotes.forEach((midi) => this.stopNoteNow(midi));
      this.sustainedNotes.clear();
    }
  }

  noteOn(midi: number, velocity = 0.85, autoReleaseSec?: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    // Retrigger cleanly if already active
    if (this.activeNotes.has(midi)) {
      this.stopNoteNow(midi);
    }
    this.sustainedNotes.delete(midi);

    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const voice = VOICES[this.voiceIndex] ?? VOICES[0];
    const vel = Math.max(0.15, Math.min(1, velocity));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const cutoff = Math.min(12000, voice.brightness + vel * 1600 + (midi - 60) * 35);
    filter.frequency.setValueAtTime(cutoff * 1.4, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, cutoff * 0.55), now + 0.85);
    filter.Q.value = voice.id === '105' ? 4.2 : 0.9;
    filter.connect(this.masterGain);

    const oscillators: OscillatorNode[] = [];
    const gains: GainNode[] = [];

    if (voice.id === '001') {
      // Grand Piano layered harmonics
      const layers: Array<{ type: OscillatorType; ratio: number; detune: number; amp: number; decay: number }> = [
        { type: 'triangle', ratio: 1, detune: 0, amp: 0.42, decay: 2.3 },
        { type: 'sawtooth', ratio: 1, detune: 3.5, amp: 0.14, decay: 1.45 },
        { type: 'sine', ratio: 2, detune: -2, amp: 0.14, decay: 1.1 },
        { type: 'sine', ratio: 3, detune: 1.5, amp: 0.05, decay: 0.65 },
      ];
      for (const layer of layers) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = layer.type;
        osc.frequency.setValueAtTime(freq * layer.ratio, now);
        osc.detune.value = layer.detune;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(layer.amp * vel, now + 0.009);
        g.gain.exponentialRampToValueAtTime(0.0008, now + layer.decay);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        oscillators.push(osc);
        gains.push(g);
      }
    } else if (voice.id === '018') {
      // Harmonium reed (warm dual detuned saw/triangle)
      for (const detune of [-6, 0, 6]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = detune === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.value = detune;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime((detune === 0 ? 0.24 : 0.1) * vel, now + 0.045);
        g.gain.setTargetAtTime((detune === 0 ? 0.2 : 0.085) * vel, now + 0.08, 0.2);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        oscillators.push(osc);
        gains.push(g);
      }
    } else if (voice.id === '049') {
      // Warm strings
      for (const detune of [-7, 7]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.value = detune;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.16 * vel, now + 0.18);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        oscillators.push(osc);
        gains.push(g);
      }
    } else if (voice.id === '074') {
      // Bansuri Flute
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.32 * vel, now + 0.075);
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      oscillators.push(osc);
      gains.push(g);
    } else {
      // Sitar-inspired resonant pluck
      for (const [ratio, amp] of [[1, 0.24], [2, 0.12], [1.5, 0.08]] as const) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * ratio, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(amp * vel, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 1.8);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        oscillators.push(osc);
        gains.push(g);
      }
    }

    const entry: ActiveVoice = { oscillators, gains, filter };
    if (autoReleaseSec && autoReleaseSec > 0) {
      entry.stopTimeout = window.setTimeout(() => this.noteOff(midi), autoReleaseSec * 1000);
    }
    this.activeNotes.set(midi, entry);
  }

  noteOff(midi: number): void {
    if (this.sustainDown) {
      this.sustainedNotes.add(midi);
      return;
    }
    this.stopNoteNow(midi);
  }

  private stopNoteNow(midi: number): void {
    const entry = this.activeNotes.get(midi);
    if (!entry || !this.ctx) return;
    if (entry.stopTimeout) window.clearTimeout(entry.stopTimeout);
    const now = this.ctx.currentTime;
    const release = 0.22;
    entry.gains.forEach((g) => {
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0.0001, now, release * 0.32);
    });
    entry.oscillators.forEach((osc) => {
      try {
        osc.stop(now + release + 0.06);
      } catch {
        // already stopped
      }
    });
    this.activeNotes.delete(midi);
  }

  stopAll(): void {
    Array.from(this.activeNotes.keys()).forEach((m) => this.stopNoteNow(m));
    this.sustainedNotes.clear();
  }

  playClick(accent = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, now + 0.04);
    g.gain.setValueAtTime(accent ? 0.22 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playButtonTick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.03);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  startMetronome(bpm: number, onBeat?: (beat: number) => void): void {
    this.stopMetronome();
    this.onBeatCb = onBeat;
    this.metroBeat = 0;
    const intervalMs = Math.max(180, (60 / Math.max(30, Math.min(240, bpm))) * 1000);
    const fire = () => {
      const b = this.metroBeat % 4;
      this.playClick(b === 0);
      this.onBeatCb?.(b);
      this.metroBeat++;
    };
    fire();
    this.metroTimer = window.setInterval(fire, intervalMs);
  }

  stopMetronome(): void {
    if (this.metroTimer !== null) {
      window.clearInterval(this.metroTimer);
      this.metroTimer = null;
    }
  }
}

export const audioEngine = new PianoAudioEngine();
