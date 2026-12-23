import { MIDI_MAX, MIDI_MIN } from './constants';

export interface MidiCallbacks {
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
  onSustain?: (down: boolean) => void;
  onStatus: (status: string, deviceName: string | null) => void;
}

class MidiManager {
  private access: MIDIAccess | null = null;
  private boundInputs: MIDIInput[] = [];

  async connect(callbacks: MidiCallbacks): Promise<boolean> {
    if (typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
      callbacks.onStatus('Web MIDI unsupported (use Chrome or Edge)', null);
      return false;
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      const bindAll = () => {
        this.boundInputs.forEach((input) => {
          input.onmidimessage = null;
        });
        this.boundInputs = [];
        const inputs = Array.from(this.access!.inputs.values());
        if (inputs.length === 0) {
          callbacks.onStatus('MIDI ready — plug in PSR-E213 cable', null);
          return;
        }
        inputs.forEach((input) => {
          input.onmidimessage = (event: MIDIMessageEvent) => {
            if (!event.data || event.data.length < 2) return;
            const status = event.data[0] & 0xf0;
            const data1 = event.data[1];
            const data2 = event.data[2] ?? 0;

            if (status === 0x90 && data2 > 0) {
              callbacks.onNoteOn(data1, data2 / 127);
            } else if (status === 0x80 || (status === 0x90 && data2 === 0)) {
              callbacks.onNoteOff(data1);
            } else if (status === 0xb0 && data1 === 64) {
              callbacks.onSustain?.(data2 >= 64);
            }
          };
          this.boundInputs.push(input);
        });
        const name = inputs[0].name || 'USB MIDI Device';
        callbacks.onStatus(`Connected: ${name}`, name);
      };

      bindAll();
      this.access.onstatechange = bindAll;
      return true;
    } catch {
      callbacks.onStatus('MIDI permission denied', null);
      return false;
    }
  }

  disconnect(): void {
    this.boundInputs.forEach((input) => {
      input.onmidimessage = null;
    });
    this.boundInputs = [];
  }
}

export const midiManager = new MidiManager();

export interface MicPitchCallbacks {
  onPitch: (midi: number | null, cents: number, freq: number) => void;
  onError: (msg: string) => void;
}

class MicPitchDetector {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private buf: Float32Array<ArrayBuffer> | null = null;
  private rafId: number | null = null;
  private lastMidi: number | null = null;
  private stableCount = 0;

  async start(callbacks: MicPitchCallbacks): Promise<boolean> {
    this.stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      callbacks.onError('Microphone access unavailable in this browser');
      return false;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      const source = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      source.connect(this.analyser);
      this.buf = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));

      const detect = () => {
        if (!this.analyser || !this.buf || !this.ctx) return;
        this.analyser.getFloatTimeDomainData(this.buf);
        const freq = this.autoCorrelate(this.buf, this.ctx.sampleRate);
        if (freq > 60 && freq < 1600) {
          const midiFloat = 69 + 12 * Math.log2(freq / 440);
          const midi = Math.round(midiFloat);
          const cents = Math.round((midiFloat - midi) * 100);
          if (midi >= MIDI_MIN && midi <= MIDI_MAX) {
            if (midi === this.lastMidi) {
              this.stableCount++;
            } else {
              this.lastMidi = midi;
              this.stableCount = 1;
            }
            if (this.stableCount >= 3) {
              callbacks.onPitch(midi, cents, freq);
            }
          }
        } else {
          this.stableCount = 0;
          this.lastMidi = null;
          callbacks.onPitch(null, 0, 0);
        }
        this.rafId = window.setTimeout(detect, 65);
      };
      detect();
      return true;
    } catch {
      callbacks.onError('Microphone permission denied');
      return false;
    }
  }

  stop(): void {
    if (this.rafId !== null) {
      window.clearTimeout(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.buf = null;
    this.lastMidi = null;
    this.stableCount = 0;
  }

  private autoCorrelate(buffer: Float32Array<ArrayBuffer>, sampleRate: number): number {
    const size = buffer.length;
    let rms = 0;
    for (let i = 0; i < size; i++) {
      rms += buffer[i] * buffer[i];
    }
    rms = Math.sqrt(rms / size);
    if (rms < 0.015) return -1;

    let r1 = 0;
    let r2 = size - 1;
    const thres = 0.2;
    for (let i = 0; i < size / 2; i++) {
      if (Math.abs(buffer[i]) < thres) { r1 = i; break; }
    }
    for (let i = 1; i < size / 2; i++) {
      if (Math.abs(buffer[size - i]) < thres) { r2 = size - i; break; }
    }
    const sliced = buffer.subarray(r1, r2);
    const n = sliced.length;
    if (n < 64) return -1;

    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let j = 0; j < n - i; j++) {
        sum += sliced[j] * sliced[j + i];
      }
      c[i] = sum;
    }

    let d = 0;
    while (d < n - 1 && c[d] > c[d + 1]) d++;
    let maxVal = -1;
    let maxPos = -1;
    for (let i = d; i < n; i++) {
      if (c[i] > maxVal) {
        maxVal = c[i];
        maxPos = i;
      }
    }
    if (maxPos <= 0) return -1;

    // Parabolic interpolation for sharper pitch estimation
    const x1 = maxPos > 0 ? c[maxPos - 1] : c[maxPos];
    const x2 = c[maxPos];
    const x3 = maxPos + 1 < n ? c[maxPos + 1] : c[maxPos];
    const a = (x1 + x3 - 2 * x2) / 2;
    const b = (x3 - x1) / 2;
    const T0 = a !== 0 ? maxPos - b / (2 * a) : maxPos;
    return sampleRate / T0;
  }
}

export const micPitchDetector = new MicPitchDetector();
