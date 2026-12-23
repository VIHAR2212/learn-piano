import * as THREE from 'three';
import {
  LabelMode,
  midiToSargam,
  midiToWestern,
  ScaleMode,
} from './constants';

export interface LcdState {
  powerOn: boolean;
  voiceId: string;
  voiceName: string;
  scale: ScaleMode;
  bpm: number;
  modeLabel: string;
  noteText: string;
  subText: string;
  beat: number;
  metronomeOn: boolean;
}

export function createSpeakerGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 0, size, size);

  const step = 12;
  for (let y = 6; y < size; y += step) {
    const offset = (Math.floor(y / step) % 2) * (step / 2);
    for (let x = 6; x < size + step; x += step) {
      ctx.beginPath();
      ctx.arc(x + offset, y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#050608';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + offset - 0.8, y - 0.8, 1.1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#2A303B';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBrushedChassisTexture(
  baseHex: string,
  grainAlpha: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 128);

  for (let y = 0; y < 128; y++) {
    const shade = (Math.sin(y * 1.9) * 0.5 + Math.random() * 0.5) * 255;
    ctx.fillStyle = `rgba(${shade > 128 ? 255 : 0}, ${shade > 128 ? 255 : 0}, ${shade > 128 ? 255 : 0}, ${grainAlpha})`;
    ctx.fillRect(0, y, 512, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// Brushed silver-blue PSR-E213 control faceplate with authentic silkscreen borders & labels
export function createSilverFaceplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, '#B2BECA');
  grad.addColorStop(0.5, '#A6B3C2');
  grad.addColorStop(1, '#92A0B0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Horizontal brushed aluminum sheen lines
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < c.height; y += 3) {
    ctx.fillRect(0, y, c.width, 1);
  }
  ctx.fillStyle = 'rgba(15,23,42,0.03)';
  for (let y = 1; y < c.height; y += 5) {
    ctx.fillRect(0, y, c.width, 1);
  }

  // Coordinate mapper from faceplate 3D world coords (x: -3.62..3.62, z: -1.16..0.0)
  // onto canvas (0..2048, 0..512)
  const fxMin = -3.62;
  const fxMax = 3.62;
  const fzMin = -1.18;
  const fzMax = -0.02;
  const mx = (wx: number) => ((wx - fxMin) / (fxMax - fxMin)) * c.width;
  const mz = (wz: number) => ((wz - fzMin) / (fzMax - fzMin)) * c.height;

  // Section outlines matching original PSR-E213
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(mx(-3.45), mz(-1.08), mx(-2.0) - mx(-3.45), mz(-0.76) - mz(-1.08)); // Power/Vol
  ctx.strokeRect(mx(-3.36), mz(-0.70), mx(-2.05) - mx(-3.36), mz(-0.42) - mz(-0.70)); // Y.E.S.
  ctx.strokeRect(mx(-3.36), mz(-0.37), mx(-0.52) - mx(-3.36), mz(-0.08) - mz(-0.37)); // Transport + ACMP
  ctx.strokeRect(mx(0.75), mz(-1.08), mx(3.38) - mx(0.75), mz(-0.10) - mz(-1.08)); // Mode & Numpad

  // Crisp printed silkscreen labels
  ctx.fillStyle = '#1E293B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '700 20px "DM Sans", sans-serif';
  ctx.fillText('STANDBY/ON', mx(-3.22), mz(-1.04));
  ctx.fillText('MASTER VOLUME', mx(-2.72), mz(-1.09));
  ctx.fillText('DEMO', mx(-2.18), mz(-1.04));

  // Volume dial tick marks around knob at (-2.72, -0.92)
  const vx = mx(-2.72);
  const vy = mz(-0.92);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3.5;
  for (let i = 0; i <= 10; i++) {
    const a = -2.35 + (i / 10) * 3.1;
    ctx.beginPath();
    ctx.moveTo(vx + Math.cos(a) * 52, vy + Math.sin(a) * 52);
    ctx.lineTo(vx + Math.cos(a) * 64, vy + Math.sin(a) * 64);
    ctx.stroke();
  }
  ctx.font = '700 13px "IBM Plex Mono", monospace';
  ctx.fillText('MIN', vx - 56, vy + 46);
  ctx.fillText('MAX', vx + 56, vy + 46);

  // Y.E.S. Lesson Banner
  ctx.fillStyle = '#1E3A8A';
  ctx.font = '700 20px "DM Sans", sans-serif';
  ctx.fillText('LESSON (Y.E.S.)', mx(-2.7), mz(-0.67));

  ctx.fillStyle = '#1E293B';
  ctx.font = '700 17px "DM Sans", sans-serif';
  ctx.fillText('STYLE & TRANSPORT', mx(-2.4), mz(-0.33));
  ctx.fillText('ACCOMPANIMENT', mx(-1.1), mz(-0.33));

  ctx.fillText('METRONOME', mx(0.95), mz(-1.04));
  ctx.fillText('TEMPO / TAP', mx(1.0), mz(-0.71));
  ctx.fillText('FUNCTION', mx(1.22), mz(-0.44));

  ctx.fillText('SONG', mx(1.56), mz(-1.04));
  ctx.fillText('STYLE', mx(2.2), mz(-1.04));
  ctx.fillText('VOICE', mx(1.88), mz(-1.04));
  ctx.fillStyle = '#C2410C';
  ctx.font = '700 20px "DM Sans", sans-serif';
  ctx.fillText('PORTABLE GRAND', mx(2.66), mz(-1.06));
  ctx.fillStyle = '#1E293B';
  ctx.font = '700 17px "DM Sans", sans-serif';
  ctx.fillText('SOUND FX', mx(3.12), mz(-1.04));

  // Circular silver-ring dial graphic behind 0–9 numpad
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(mx(1.94), mz(-0.45), 140, 128, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle corner silkscreen PSR-E213
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'right';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PSR-E213', mx(3.5), mz(-0.08));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// Top dark slate-grey Legend Band (#3B4350) matching original index.html
export function createLegendBandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3B4350';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = '#252B36';
  ctx.fillRect(0, 0, c.width, 10);
  ctx.fillRect(0, c.height - 10, c.width, 10);

  const cols = [
    { title: 'VOICE (001-375)', items: ['001 Grand Piano', '018 Harmonium', '049 Warm Strings'] },
    { title: 'STYLE (001-100)', items: ['001 8BeatPop', '016 Ballad', '078 World/Ind'] },
    { title: 'SONG (001-102)', items: ['001 Demo 1', '035 World', '090 Chord Study'] },
    { title: 'Y.E.S. LESSON', items: ['1. Listen & Learn', '2. Timing', '3. Waiting Mode'] },
    { title: 'FUNCTION', items: ['04 Transpose (+1=Kali 1)', '11 Reverb', '20 MIDI Local'] },
  ];
  const colW = c.width / cols.length;
  cols.forEach((col, i) => {
    const x = i * colW;
    if (i > 0) {
      ctx.strokeStyle = '#556072';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x, c.height - 18);
      ctx.stroke();
    }
    ctx.fillStyle = '#F1F5F9';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(col.title, x + 28, 58);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 23px "IBM Plex Mono", monospace';
    col.items.forEach((txt, j) => {
      ctx.fillText(txt, x + 28, 106 + j * 44);
    });
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDeskWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0c0e12');
  grad.addColorStop(0.5, '#12151c');
  grad.addColorStop(1, '#090b0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 120; i++) {
    const y = (i / 120) * 512;
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.78)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrandPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 710;
  canvas.height = 100;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14171D';
  ctx.fillRect(0, 0, 710, 100);

  ctx.fillStyle = '#F3F4F6';
  ctx.font = '700 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText('YAMAHA', 355, 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createButtonCapTexture(
  label: string,
  baseHex: string,
  maxAnisotropy: number,
  isRound = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = isRound ? 128 : 128;
  canvas.height = isRound ? 128 : 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (isRound) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 0, 128, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 59, 128, 5);
  }

  const isLight =
    baseHex === '#C8CDD6' || baseHex === '#D4D8E0' || baseHex === '#9ca3af' || baseHex === '#d4d8e0';
  ctx.fillStyle = isLight ? '#111827' : '#F8FAFC';
  ctx.font = isRound ? '700 28px "IBM Plex Mono", monospace' : '700 22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, isRound ? 66 : 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// High-contrast warm ivory white keys & satin ebony black keys with dual Western + Sargam labels
export function createKeyLabelTexture(
  midi: number,
  isBlack: boolean,
  scale: ScaleMode,
  labelMode: LabelMode,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = isBlack ? 112 : 128;
  canvas.height = isBlack ? 240 : 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (labelMode === 'off') {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const western = midiToWestern(midi);
  const sargam = midiToSargam(midi, scale);
  const isSa = sargam.short === 'S';
  const isMidC = midi === 60;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (isBlack) {
    if (isSa) {
      ctx.fillStyle = 'rgba(255, 106, 0, 0.34)';
      ctx.beginPath();
      ctx.roundRect(8, 22, canvas.width - 16, canvas.height - 36, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 159, 67, 0.72)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (labelMode === 'dual') {
      ctx.fillStyle = isSa ? '#FCD34D' : '#FF9F43';
      ctx.font = '700 44px "IBM Plex Mono", monospace';
      ctx.fillText(sargam.full, canvas.width / 2, 92);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 32px "IBM Plex Mono", monospace';
      ctx.fillText(western.replace('#', '♯'), canvas.width / 2, 168);
    } else if (labelMode === 'sargam') {
      ctx.fillStyle = isSa ? '#FCD34D' : '#FF9F43';
      ctx.font = '700 50px "IBM Plex Mono", monospace';
      ctx.fillText(sargam.full, canvas.width / 2, 126);
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 38px "IBM Plex Mono", monospace';
      ctx.fillText(western.replace('#', '♯'), canvas.width / 2, 126);
    }
  } else {
    if (isSa) {
      ctx.fillStyle = 'rgba(255, 106, 0, 0.22)';
      ctx.beginPath();
      ctx.roundRect(8, 18, canvas.width - 16, canvas.height - 32, 12);
      ctx.fill();
    } else if (isMidC) {
      ctx.fillStyle = 'rgba(200, 75, 0, 0.12)';
      ctx.beginPath();
      ctx.roundRect(8, 18, canvas.width - 16, canvas.height - 32, 12);
      ctx.fill();
    }
    if (labelMode === 'dual') {
      ctx.fillStyle = '#C84B00';
      ctx.font = '700 52px "IBM Plex Mono", monospace';
      ctx.fillText(sargam.full, canvas.width / 2, 96);
      ctx.fillStyle = '#111318';
      ctx.font = '700 40px "IBM Plex Mono", monospace';
      ctx.fillText(western, canvas.width / 2, 178);
    } else if (labelMode === 'sargam') {
      ctx.fillStyle = '#C84B00';
      ctx.font = '700 58px "IBM Plex Mono", monospace';
      ctx.fillText(sargam.full, canvas.width / 2, 130);
    } else {
      ctx.fillStyle = isMidC ? '#C84B00' : '#111318';
      ctx.font = '700 48px "IBM Plex Mono", monospace';
      ctx.fillText(western, canvas.width / 2, 130);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export class LcdCanvasController {
  public readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  public readonly texture: THREE.CanvasTexture;

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 160;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
  }

  draw(state: LcdState): void {
    const ctx = this.ctx;
    const w = 512;
    const h = 160;

    if (!state.powerOn) {
      ctx.fillStyle = '#252B22';
      ctx.fillRect(0, 0, w, h);
      this.texture.needsUpdate = true;
      return;
    }

    // Authentic olive-sage monochrome Yamaha PSR-E213 LCD (#7A8B66)
    ctx.fillStyle = '#7A8B66';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#33402A';
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, w - 10, h - 10);

    ctx.fillStyle = '#1A2414';
    ctx.font = '700 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`VOICE:${state.voiceId} ${state.voiceName.slice(0, 12)}`, 18, 18);

    ctx.textAlign = 'right';
    ctx.fillText(`TEMPO:${String(state.bpm).padStart(3, '0')}`, w - 18, 18);

    ctx.fillStyle = 'rgba(26,36,20,0.28)';
    ctx.fillRect(16, 48, w - 32, 2);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#141D0F';
    ctx.font = '700 38px "IBM Plex Mono", monospace';
    ctx.fillText(state.noteText || 'PLAY ANY KEY', 18, 62);

    ctx.font = '700 17px "IBM Plex Mono", monospace';
    ctx.fillText(
      `MODE:${state.modeLabel.toUpperCase().slice(0, 14)}`,
      18,
      118
    );

    ctx.textAlign = 'right';
    ctx.fillText(
      state.scale === 'kali1' ? 'SA=C# KALI 1' : 'SA=C SAFED 1',
      w - 18,
      118
    );

    // Subtle 4-beat markers
    for (let i = 0; i < 4; i++) {
      const active = state.metronomeOn && state.beat === i;
      ctx.fillStyle = active ? '#141D0F' : 'rgba(20,29,15,0.22)';
      ctx.fillRect(w - 118 + i * 24, 72, 16, 16);
    }

    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

export function createRearPortPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14171D';
  ctx.fillRect(0, 0, 1024, 128);

  const items = [
    { x: 185, text: 'MIDI IN' },
    { x: 300, text: 'MIDI OUT' },
    { x: 440, text: 'SUSTAIN' },
    { x: 565, text: 'PHONES/OUTPUT' },
    { x: 720, text: 'DC IN 12V' },
  ];
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  items.forEach((it) => {
    ctx.fillText(it.text, it.x, 30);
  });
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 14px "DM Sans", sans-serif';
  ctx.fillText('YAMAHA PSR-E213 REAR INTERFACE · USE 5-PIN USB-TO-MIDI ADAPTER', 460, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
