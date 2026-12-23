export type ScaleMode = 'kali1' | 'safed1'; // Kali 1: C# = Sa, Safed 1: C = Sa
export type LabelMode = 'dual' | 'sargam' | 'western' | 'off';
export type PracticeMode = 'free' | 'alankar' | 'ear' | 'songs';
export type CameraPreset = 'player' | 'overview' | 'top' | 'panel' | 'rear' | 'hands';
export type HandSide = 'L' | 'R';
export type FingerNumber = 1 | 2 | 3 | 4 | 5;
export type CrossoverKind = 'thumb-under' | 'cross-over';

export interface FingerInfo {
  number: FingerNumber;
  name: string;
  short: string;
  color: string;
}

export const FINGER_INFO: Record<FingerNumber, FingerInfo> = {
  1: { number: 1, name: 'Thumb', short: 'T', color: '#f59e0b' },  // Amber
  2: { number: 2, name: 'Index', short: 'I', color: '#10b981' },  // Emerald
  3: { number: 3, name: 'Middle', short: 'M', color: '#38bdf8' }, // Sky
  4: { number: 4, name: 'Ring', short: 'R', color: '#a78bfa' },   // Violet
  5: { number: 5, name: 'Pinky', short: 'P', color: '#f43f5e' },  // Rose
};

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export const SARGAM_TABLE: ReadonlyArray<{ short: string; full: string; isShuddha: boolean }> = [
  { short: 'S', full: 'Sa', isShuddha: true },
  { short: 'r', full: 're', isShuddha: false },
  { short: 'R', full: 'Re', isShuddha: true },
  { short: 'g', full: 'ga', isShuddha: false },
  { short: 'G', full: 'Ga', isShuddha: true },
  { short: 'M', full: 'Ma', isShuddha: true },
  { short: 'm', full: 'Ma′', isShuddha: false }, // Tivra Ma
  { short: 'P', full: 'Pa', isShuddha: true },
  { short: 'd', full: 'dha', isShuddha: false },
  { short: 'D', full: 'Dha', isShuddha: true },
  { short: 'n', full: 'ni', isShuddha: false },
  { short: 'N', full: 'Ni', isShuddha: true },
];

export function getSaOffset(scale: ScaleMode): number {
  return scale === 'kali1' ? 1 : 0; // C# = 1, C = 0
}

export function getSaBaseMidi(scale: ScaleMode): number {
  return scale === 'kali1' ? 61 : 60; // C#4 (Kali 1) or C4 (Safed 1)
}

export function isBlackKey(midi: number): boolean {
  const pc = midi % 12;
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
}

export function midiToWestern(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[midi % 12]}${octave}`;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToSargam(midi: number, scale: ScaleMode): {
  short: string;
  full: string;
  octaveShift: number;
  decorated: string;
  isShuddha: boolean;
} {
  const baseSa = getSaBaseMidi(scale);
  const diff = midi - baseSa;
  const octaveShift = Math.floor(diff / 12);
  const degree = ((diff % 12) + 12) % 12;
  const info = SARGAM_TABLE[degree];
  const mark =
    octaveShift < 0 ? '̣'.repeat(Math.min(2, -octaveShift)) : octaveShift > 0 ? '̇'.repeat(Math.min(2, octaveShift)) : '';
  const decorated = `${info.short}${mark}`;
  return {
    short: info.short,
    full: info.full,
    octaveShift,
    decorated,
    isShuddha: info.isShuddha,
  };
}

export interface KeySpec {
  midi: number;
  western: string;
  isBlack: boolean;
  x: number; // world X in meters/studio units
  width: number;
  whiteIndex: number; // 0..35 for white keys, nearest left white key index for black
}

// Physical proportions for Yamaha PSR-E213 61 keys (C2=36 .. C7=96)
export const MIDI_MIN = 36;
export const MIDI_MAX = 96; // 61 keys total (36 white, 25 black)
export const WHITE_KEY_PITCH = 0.235;
export const WHITE_KEY_WIDTH = 0.22;
export const WHITE_KEY_LENGTH = 1.38;
export const WHITE_KEY_HEIGHT = 0.16;
export const BLACK_KEY_WIDTH = 0.132;
export const BLACK_KEY_LENGTH = 0.86;
export const BLACK_KEY_HEIGHT = 0.14;
export const KEYBED_TOTAL_WIDTH = 36 * WHITE_KEY_PITCH;

// Slight Yamaha-accurate black-key horizontal offsets relative to the white-key boundary
const BLACK_OFFSET_BY_PC: Record<number, number> = {
  1: -0.015, // C#
  3: 0.015,  // D#
  6: -0.018, // F#
  8: 0.0,    // G#
  10: 0.018, // A#
};

export const KEY_SPECS: KeySpec[] = (() => {
  const keys: KeySpec[] = [];
  let whiteIdx = 0;
  const startX = -KEYBED_TOTAL_WIDTH / 2 + WHITE_KEY_PITCH / 2;

  for (let midi = MIDI_MIN; midi <= MIDI_MAX; midi++) {
    const black = isBlackKey(midi);
    if (!black) {
      keys.push({
        midi,
        western: midiToWestern(midi),
        isBlack: false,
        x: startX + whiteIdx * WHITE_KEY_PITCH,
        width: WHITE_KEY_WIDTH,
        whiteIndex: whiteIdx,
      });
      whiteIdx++;
    } else {
      const pc = midi % 12;
      const offset = BLACK_OFFSET_BY_PC[pc] ?? 0;
      const boundaryX = startX + (whiteIdx - 0.5) * WHITE_KEY_PITCH;
      keys.push({
        midi,
        western: midiToWestern(midi),
        isBlack: true,
        x: boundaryX + offset,
        width: BLACK_KEY_WIDTH,
        whiteIndex: whiteIdx - 1,
      });
    }
  }
  return keys;
})();

export const KEY_BY_MIDI: Record<number, KeySpec> = Object.fromEntries(
  KEY_SPECS.map((k) => [k.midi, k])
);

// Laptop keyboard mapping (centered so C4 / C#4 Kali 1 are right under the fingers)
export const COMPUTER_KEY_MAP: Record<string, number> = {
  // Lower octave C3..B3 on Z row
  KeyZ: 48, KeyX: 50, KeyC: 52, KeyV: 53, KeyB: 55, KeyN: 57, KeyM: 59,
  // Main playable octave C4..E5 on ASDF row + WETYU black keys
  KeyA: 60, KeyW: 61, KeyS: 62, KeyE: 63, KeyD: 64, KeyF: 65, KeyT: 66,
  KeyG: 67, KeyY: 68, KeyH: 69, KeyU: 70, KeyJ: 71, KeyK: 72, KeyO: 73,
  KeyL: 74, KeyP: 75, Semicolon: 76, Quote: 77,
};

export interface PanelControlSpec {
  id: string;
  label: string;
  shortLabel: string;
  group: 'power' | 'lesson' | 'mode' | 'transport' | 'numpad' | 'style' | 'voice' | 'rear';
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
  shape: 'rect' | 'round' | 'knob' | 'port';
  y?: number;
  mechanism: string;
  tip: string;
  action?: 'power' | 'grand' | 'metronome' | 'tempoDown' | 'tempoUp' | 'playPause' | 'stop' | 'voiceNext' | 'voicePrev' | 'demo' | 'chord' | 'yes' | 'volUp' | 'volDown';
}

// 34 front-panel controls (matching the Yamaha PSR-E213 layout) + 5 rear ports
export const PANEL_CONTROLS: PanelControlSpec[] = [
  // Power & Volume (left deck)
  {
    id: 'power',
    label: 'STANDBY / ON',
    shortLabel: 'PWR',
    group: 'power',
    x: -3.22,
    z: -0.92,
    w: 0.24,
    d: 0.14,
    color: '#991b1b',
    shape: 'rect',
    mechanism: 'Latching power switch routing 12V DC (or 6x AA cells) to the AWM tone generator and backlit LCD rail.',
    tip: 'Press to wake the keyboard audio engine and reset to Voice 001 Grand Piano.',
    action: 'power',
  },
  {
    id: 'volume',
    label: 'MASTER VOLUME',
    shortLabel: 'VOL',
    group: 'power',
    x: -2.72,
    z: -0.92,
    w: 0.28,
    d: 0.28,
    color: '#252932',
    shape: 'knob',
    mechanism: 'Rotary analog potentiometer attenuating the stereo amplifier stage before the 12cm speakers and PHONES output.',
    tip: 'Keep around 10–12 o’clock during practice to hear dynamic touch clearly.',
    action: 'volUp',
  },
  {
    id: 'demo',
    label: 'DEMO',
    shortLabel: 'DEMO',
    group: 'lesson',
    x: -2.18,
    z: -0.92,
    w: 0.23,
    d: 0.12,
    color: '#323741',
    shape: 'rect',
    mechanism: 'Starts the PSR-E213 internal demonstration sequence cycling showcase voices and accompaniment styles.',
    tip: 'In this studio, click DEMO to trigger the current song or drill preview.',
    action: 'demo',
  },

  // Left-center Lesson & Metronome cluster (Y.E.S. Yamaha Education Suite)
  {
    id: 'yes-listen',
    label: 'LISTEN & LEARN',
    shortLabel: 'LSTN',
    group: 'lesson',
    x: -3.18,
    z: -0.56,
    w: 0.24,
    d: 0.11,
    color: '#2c3340',
    shape: 'rect',
    mechanism: 'Y.E.S. Lesson Step 1: Plays melody and left-hand chords continuously so your ear absorbs the phrasing first.',
    tip: 'Listen to the rising/falling contour before placing fingers on keys.',
    action: 'yes',
  },
  {
    id: 'yes-timing',
    label: 'TIMING',
    shortLabel: 'TIME',
    group: 'lesson',
    x: -2.86,
    z: -0.56,
    w: 0.24,
    d: 0.11,
    color: '#2c3340',
    shape: 'rect',
    mechanism: 'Y.E.S. Lesson Step 2: Scores rhythmic timing regardless of pitch accuracy so beginners lock into the beat.',
    tip: 'Pair with Metronome for steady Alankar tempo control.',
    action: 'yes',
  },
  {
    id: 'yes-waiting',
    label: 'WAITING',
    shortLabel: 'WAIT',
    group: 'lesson',
    x: -2.54,
    z: -0.56,
    w: 0.24,
    d: 0.11,
    color: '#1e3a5f',
    shape: 'rect',
    mechanism: 'Y.E.S. Lesson Step 3: Pauses song playback at each note until the matching MIDI/key pitch is pressed.',
    tip: 'Ideal for memorizing Bollywood phrases and thumb-under crossovers.',
    action: 'yes',
  },
  {
    id: 'chord-dict',
    label: 'CHORD DICT.',
    shortLabel: 'DICT',
    group: 'lesson',
    x: -2.22,
    z: -0.56,
    w: 0.24,
    d: 0.11,
    color: '#2c3340',
    shape: 'rect',
    mechanism: 'Displays exact fingered notes on the LCD keyboard diagram for Major, Minor, and 7th left-hand chords.',
    tip: 'Learn simple Sa-Ga-Pa triads to back Indian melodies.',
    action: 'chord',
  },

  // Transport cluster (under left LCD flank)
  {
    id: 'ab-repeat',
    label: 'A-B REPEAT',
    shortLabel: 'A-B',
    group: 'transport',
    x: -3.18,
    z: -0.22,
    w: 0.22,
    d: 0.12,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Marks start (A) and end (B) measures of a song phrase to loop tricky bars continuously.',
    tip: 'Loop two-measure Alankar transitions until fingerings feel effortless.',
  },
  {
    id: 'rew',
    label: 'REW',
    shortLabel: '<<',
    group: 'transport',
    x: -2.89,
    z: -0.22,
    w: 0.22,
    d: 0.12,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Steps backward one measure or restarts the current drill phrase from beat 1.',
    tip: 'Quickly jump back to rehearse the opening Sargam phrase.',
    action: 'stop',
  },
  {
    id: 'ff',
    label: 'FF',
    shortLabel: '>>',
    group: 'transport',
    x: -2.6,
    z: -0.22,
    w: 0.22,
    d: 0.12,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Fast-forwards song playback position by measure increments.',
    tip: 'Skip straight to the antara or chorus section when practicing.',
  },
  {
    id: 'pause',
    label: 'PAUSE',
    shortLabel: 'II',
    group: 'transport',
    x: -2.31,
    z: -0.22,
    w: 0.22,
    d: 0.12,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Freezes playback mid-bar without losing the current beat index.',
    tip: 'Pause to inspect finger crossovers on the 3D hands.',
    action: 'playPause',
  },
  {
    id: 'start-stop',
    label: 'START / STOP',
    shortLabel: 'PLAY',
    group: 'transport',
    x: -1.96,
    z: -0.22,
    w: 0.34,
    d: 0.14,
    color: '#b45309',
    shape: 'rect',
    mechanism: 'Primary transport trigger for starting and stopping songs, Alankar auto-play, or style accompaniment.',
    tip: 'Click to toggle demo playback of the selected drill or Indian song.',
    action: 'playPause',
  },

  // Accompaniment / Style buttons (lower left row)
  {
    id: 'acmp',
    label: 'ACMP ON/OFF',
    shortLabel: 'ACMP',
    group: 'style',
    x: -1.52,
    z: -0.22,
    w: 0.22,
    d: 0.11,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Splits the keyboard at the Split Point so left-hand keys trigger automatic bass and chord backing.',
    tip: 'Turn on when playing Bollywood songs with left-hand chords.',
    action: 'chord',
  },
  {
    id: 'sync-start',
    label: 'SYNC START',
    shortLabel: 'SYNC',
    group: 'style',
    x: -1.24,
    z: -0.22,
    w: 0.22,
    d: 0.11,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Arms rhythm playback so the backing beat launches the exact moment you press a left-hand key.',
    tip: 'Prevents rushed entries on slow ballad intros.',
  },
  {
    id: 'intro-ending',
    label: 'INTRO / ENDING',
    shortLabel: 'INTR',
    group: 'style',
    x: -0.96,
    z: -0.22,
    w: 0.22,
    d: 0.11,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Inserts a musical intro turnaround before beat 1 or a resolved cadence ending.',
    tip: 'Great for finishing live song performances cleanly.',
  },
  {
    id: 'main-fill',
    label: 'MAIN / AUTO FILL',
    shortLabel: 'FILL',
    group: 'style',
    x: -0.68,
    z: -0.22,
    w: 0.22,
    d: 0.11,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Switches between Main A/B drum patterns with a seamless rhythmic fill at the bar boundary.',
    tip: 'Use before moving from mukhda (verse) into antara (chorus).',
  },

  // Metronome, Tempo, Function (above right edge of LCD)
  {
    id: 'metronome',
    label: 'METRONOME',
    shortLabel: 'METR',
    group: 'mode',
    x: 0.88,
    z: -0.92,
    w: 0.24,
    d: 0.12,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Generates a precision quartz-timed click accented on beat 1 of each measure.',
    tip: 'Click to toggle the live metronome click in the studio.',
    action: 'metronome',
  },
  {
    id: 'tempo-down',
    label: 'TEMPO -',
    shortLabel: 'T-',
    group: 'mode',
    x: 0.88,
    z: -0.58,
    w: 0.19,
    d: 0.11,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Decreases BPM in 1-beat steps from 280 down to 11 BPM for slow muscle-memory practice.',
    tip: 'Slow down Alankars to 60–75 BPM when mastering crossovers.',
    action: 'tempoDown',
  },
  {
    id: 'tempo-up',
    label: 'TEMPO +',
    shortLabel: 'T+',
    group: 'mode',
    x: 1.13,
    z: -0.58,
    w: 0.19,
    d: 0.11,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Increases BPM up to 280 BPM for fast classical taan and Bollywood rhythmic drills.',
    tip: 'Raise speed by 5 BPM only after 3 clean passes.',
    action: 'tempoUp',
  },
  {
    id: 'function',
    label: 'FUNCTION',
    shortLabel: 'FUNC',
    group: 'mode',
    x: 1.13,
    z: -0.92,
    w: 0.22,
    d: 0.12,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Cycles hidden global parameters: Transpose (Kali 1/Safed 1), Tuning (440 Hz), Split Point, Reverb, and MIDI Local Control.',
    tip: 'On real hardware, set Transpose = +1 to play Safed 1 fingerings in Kali 1 pitch!',
  },

  // Primary Mode Selectors (right of LCD)
  {
    id: 'song',
    label: 'SONG',
    shortLabel: 'SONG',
    group: 'mode',
    x: 1.56,
    z: -0.92,
    w: 0.25,
    d: 0.13,
    color: '#1e3a5f',
    shape: 'rect',
    mechanism: 'Switches the LCD & Numpad to select any of the 102 built-in songs for Y.E.S. lesson practice.',
    tip: 'Enter a 3-digit number (001–102) on the numpad.',
  },
  {
    id: 'voice',
    label: 'VOICE',
    shortLabel: 'VOIC',
    group: 'voice',
    x: 1.88,
    z: -0.92,
    w: 0.25,
    d: 0.13,
    color: '#7c2d12',
    shape: 'rect',
    mechanism: 'Assigns one of 375 AWM Stereo/XGlite voices (Grand Piano, Harmonium-like Reed, Sitar, Strings, Flute) to the keyboard.',
    tip: 'Click here in the studio to cycle synth voices.',
    action: 'voiceNext',
  },
  {
    id: 'style',
    label: 'STYLE',
    shortLabel: 'STYL',
    group: 'style',
    x: 2.2,
    z: -0.92,
    w: 0.25,
    d: 0.13,
    color: '#14532d',
    shape: 'rect',
    mechanism: 'Selects from 100 automatic rhythm & accompaniment styles (Ballad, Bossa, Waltz, Indian Percussion kits).',
    tip: 'Use with ACMP ON/OFF for instant band backing.',
  },
  {
    id: 'portable-grand',
    label: 'PORTABLE GRAND',
    shortLabel: 'GRND',
    group: 'voice',
    x: 2.66,
    z: -0.92,
    w: 0.34,
    d: 0.18,
    color: '#9ca3af',
    shape: 'rect',
    mechanism: 'Instant hardware reset back to Voice 001 Stereo Grand Piano, full-keyboard mode, and optimal piano EQ.',
    tip: 'Press anytime you want a clean Grand Piano sound immediately.',
    action: 'grand',
  },
  {
    id: 'sound-fx',
    label: 'SOUND EFFECT KIT',
    shortLabel: 'SFX',
    group: 'voice',
    x: 3.12,
    z: -0.92,
    w: 0.28,
    d: 0.14,
    color: '#2d323b',
    shape: 'rect',
    mechanism: 'Maps 40+ percussive hits and ambient sound effects across the 61 keys (Voice 134).',
    tip: 'Great for ear-training rhythm games with kids.',
    action: 'voicePrev',
  },

  // Numeric Keypad (0-9, +, -) — 12 buttons on right control deck
  ...([
    ['num-1', '1', 1.62, -0.62],
    ['num-2', '2', 1.92, -0.62],
    ['num-3', '3', 2.22, -0.62],
    ['num-4', '4', 1.62, -0.44],
    ['num-5', '5', 1.92, -0.44],
    ['num-6', '6', 2.22, -0.44],
    ['num-7', '7', 1.62, -0.26],
    ['num-8', '8', 1.92, -0.26],
    ['num-9', '9', 2.22, -0.26],
    ['num-minus', '-/NO', 2.58, -0.26],
    ['num-0', '0', 2.86, -0.26],
    ['num-plus', '+/YES', 3.14, -0.26],
  ] as const).map(([id, label, x, z]): PanelControlSpec => ({
    id,
    label: `KEY ${label}`,
    shortLabel: label,
    group: 'numpad',
    x,
    z,
    w: 0.21,
    d: 0.12,
    color: id === 'num-plus' || id === 'num-minus' ? '#364152' : '#252932',
    shape: 'rect',
    mechanism: `Direct numeric entry button (${label}) for rapidly selecting Voices, Songs, Styles, and Function values without endless scrolling.`,
    tip: 'Type three digits directly after pressing VOICE, SONG, or STYLE.',
    action: id === 'num-plus' ? 'voiceNext' : id === 'num-minus' ? 'voicePrev' : undefined,
  })),

  // Rear Panel Hardware Ports (visible when orbiting behind or clicking Rear Ports camera)
  {
    id: 'port-midi-in',
    label: 'MIDI IN (5-Pin DIN)',
    shortLabel: 'MIDI IN',
    group: 'rear',
    x: -1.45,
    z: -1.58,
    y: 0.22,
    w: 0.22,
    d: 0.12,
    color: '#17191f',
    shape: 'port',
    mechanism: '5-pin DIN serial opto-isolated input receiving MIDI Note/CC data from a computer or controller.',
    tip: 'Connect the cable labeled "OUT" on your USB-to-MIDI adapter here.',
  },
  {
    id: 'port-midi-out',
    label: 'MIDI OUT (5-Pin DIN)',
    shortLabel: 'MIDI OUT',
    group: 'rear',
    x: -1.05,
    z: -1.58,
    y: 0.22,
    w: 0.22,
    d: 0.12,
    color: '#17191f',
    shape: 'port',
    mechanism: '5-pin DIN output streaming every key press and velocity event from the PSR-E213 into Chrome/Edge Web MIDI.',
    tip: 'Connect the cable labeled "IN" on your USB-to-MIDI adapter here!',
  },
  {
    id: 'port-sustain',
    label: 'SUSTAIN (1/4" TS)',
    shortLabel: 'SUST',
    group: 'rear',
    x: -0.55,
    z: -1.58,
    y: 0.22,
    w: 0.18,
    d: 0.12,
    color: '#3f444f',
    shape: 'port',
    mechanism: '1/4-inch jack for a Yamaha FC4/FC5 damper sustain pedal sending MIDI CC64 messages.',
    tip: 'Essential for smooth Bollywood chord transitions without choppy gaps.',
  },
  {
    id: 'port-phones',
    label: 'PHONES / OUTPUT',
    shortLabel: 'PHONES',
    group: 'rear',
    x: -0.1,
    z: -1.58,
    y: 0.22,
    w: 0.18,
    d: 0.12,
    color: '#3f444f',
    shape: 'port',
    mechanism: '1/4-inch stereo TRS jack. Automatically mutes internal speakers when headphones are plugged in.',
    tip: 'Also connects to an audio interface for clean studio recording.',
  },
  {
    id: 'port-dc',
    label: 'DC IN 12V',
    shortLabel: '12V DC',
    group: 'rear',
    x: 0.45,
    z: -1.58,
    y: 0.22,
    w: 0.18,
    d: 0.12,
    color: '#1f232b',
    shape: 'port',
    mechanism: 'Center-positive 12V DC barrel socket for Yamaha PA-3C / PA-130 power adapter (alternative to 6x AA batteries).',
    tip: 'Always verify polarity and 12V rating before powering on.',
  },
];

export const FRONT_PANEL_COUNT = PANEL_CONTROLS.filter((c) => c.group !== 'rear').length;

export interface TourStep {
  id: number;
  title: string;
  controlId: string;
  camera: CameraPreset;
  body: string;
}

export const GUIDED_TOUR_STEPS: TourStep[] = [
  {
    id: 1,
    title: '61-Key Velocity Layout & Sargam Zones',
    controlId: 'portable-grand',
    camera: 'overview',
    body: 'All 61 keys span C2 to C7 (5 full octaves). Switch between Kali 1 (C# = Sa) for Bollywood singing keys or Safed 1 (C = Sa) for beginner white-key shapes.',
  },
  {
    id: 2,
    title: 'Power, Master Volume & Speaker Stage',
    controlId: 'volume',
    camera: 'panel',
    body: 'Start with Master Volume centered. The red Standby/On switch wakes the AWM tone engine and backlit amber-green LCD panel.',
  },
  {
    id: 3,
    title: 'Y.E.S. Education Suite & Waiting Mode',
    controlId: 'yes-waiting',
    camera: 'panel',
    body: 'The PSR-E213 includes Listen & Learn, Timing, and Waiting lessons. Waiting pauses every phrase until you play the glowing target key.',
  },
  {
    id: 4,
    title: 'Transport & Loop Controls',
    controlId: 'start-stop',
    camera: 'panel',
    body: 'Use Start/Stop, Pause, Rewind, and A-B Repeat to slow down difficult thumb-under crossovers and drill two bars on loop.',
  },
  {
    id: 5,
    title: 'Metronome, Tempo & Function Transpose',
    controlId: 'function',
    camera: 'panel',
    body: 'Function houses Transpose (+1 shifts Safed 1 white keys directly into Kali 1 pitch!), Split Point, Reverb, and MIDI Local settings.',
  },
  {
    id: 6,
    title: 'Voices, Styles & Direct Numpad',
    controlId: 'voice',
    camera: 'panel',
    body: 'Jump straight to 375 voices, 100 accompaniment styles, or Portable Grand Piano (001) using the right-hand numeric keypad.',
  },
  {
    id: 7,
    title: 'Rear 5-Pin MIDI & Sustain Ports',
    controlId: 'port-midi-out',
    camera: 'rear',
    body: 'Plug your USB-to-MIDI adapter’s IN cable into the keyboard’s MIDI OUT port, and connect a 1/4" sustain pedal for live Web MIDI tracking.',
  },
];

export interface SequenceStep {
  degreeOffset: number; // semitones relative to Sa (Kali 1 C#4 or Safed 1 C4)
  finger: FingerNumber;
  hand: HandSide;
  durationBeats: number;
  chordOffsets?: number[]; // optional left-hand chord semitones relative to Sa - 12
  crossover?: CrossoverKind;
  lyric?: string;
}

export interface TrainingItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'warmup' | 'alankar' | 'song';
  bpm: number;
  steps: SequenceStep[];
}

export const WARMUP_AND_ALANKARS: TrainingItem[] = [
  {
    id: 'warmup-5finger',
    title: '5-Finger Warmup',
    subtitle: 'Sa Re Ga Ma Pa · Relaxed arch',
    category: 'warmup',
    bpm: 78,
    steps: [
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 1, lyric: 'Sa' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Re' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Ga' },
      { degreeOffset: 5, finger: 4, hand: 'R', durationBeats: 1, lyric: 'Ma' },
      { degreeOffset: 7, finger: 5, hand: 'R', durationBeats: 1.5, lyric: 'Pa' },
      { degreeOffset: 5, finger: 4, hand: 'R', durationBeats: 1, lyric: 'Ma' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Ga' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Re' },
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 2, lyric: 'Sa' },
    ],
  },
  {
    id: 'alankar-full-scale',
    title: 'Bilawal Full Octave',
    subtitle: '1-2-3 thumb-under 1-2-3-4-5',
    category: 'alankar',
    bpm: 74,
    steps: [
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 1, chordOffsets: [0, 4, 7], lyric: 'Sa' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Re' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Ga' },
      { degreeOffset: 5, finger: 1, hand: 'R', durationBeats: 1, crossover: 'thumb-under', lyric: 'Ma' },
      { degreeOffset: 7, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Pa' },
      { degreeOffset: 9, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Dha' },
      { degreeOffset: 11, finger: 4, hand: 'R', durationBeats: 1, lyric: 'Ni' },
      { degreeOffset: 12, finger: 5, hand: 'R', durationBeats: 1.5, chordOffsets: [0, 4, 7], lyric: 'Sȧ' },
      { degreeOffset: 11, finger: 4, hand: 'R', durationBeats: 1, lyric: 'Ni' },
      { degreeOffset: 9, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Dha' },
      { degreeOffset: 7, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Pa' },
      { degreeOffset: 5, finger: 1, hand: 'R', durationBeats: 1, lyric: 'Ma' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, crossover: 'cross-over', lyric: 'Ga' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Re' },
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 2, chordOffsets: [0, 4, 7], lyric: 'Sa' },
    ],
  },
  {
    id: 'alankar-triplet',
    title: 'Alankar 1 · S R G, R G M',
    subtitle: 'Classic three-note Sargam wave',
    category: 'alankar',
    bpm: 84,
    steps: [
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 0.75, lyric: 'Sa' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 0.75, lyric: 'Re' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Ga' },
      { degreeOffset: 2, finger: 1, hand: 'R', durationBeats: 0.75, crossover: 'thumb-under', lyric: 'Re' },
      { degreeOffset: 4, finger: 2, hand: 'R', durationBeats: 0.75, lyric: 'Ga' },
      { degreeOffset: 5, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Ma' },
      { degreeOffset: 4, finger: 1, hand: 'R', durationBeats: 0.75, crossover: 'thumb-under', lyric: 'Ga' },
      { degreeOffset: 5, finger: 2, hand: 'R', durationBeats: 0.75, lyric: 'Ma' },
      { degreeOffset: 7, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Pa' },
      { degreeOffset: 5, finger: 1, hand: 'R', durationBeats: 0.75, crossover: 'thumb-under', lyric: 'Ma' },
      { degreeOffset: 7, finger: 2, hand: 'R', durationBeats: 0.75, lyric: 'Pa' },
      { degreeOffset: 9, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Dha' },
      { degreeOffset: 7, finger: 1, hand: 'R', durationBeats: 0.75, crossover: 'thumb-under', lyric: 'Pa' },
      { degreeOffset: 9, finger: 2, hand: 'R', durationBeats: 0.75, lyric: 'Dha' },
      { degreeOffset: 11, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Ni' },
      { degreeOffset: 9, finger: 2, hand: 'R', durationBeats: 0.75, lyric: 'Dha' },
      { degreeOffset: 11, finger: 3, hand: 'R', durationBeats: 0.75, lyric: 'Ni' },
      { degreeOffset: 12, finger: 4, hand: 'R', durationBeats: 2, lyric: 'Sȧ' },
    ],
  },
  {
    id: 'alankar-bhairav',
    title: 'Raga Bhairav Aroha',
    subtitle: 'Komal Re & Komal Dha signature',
    category: 'alankar',
    bpm: 68,
    steps: [
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 1.2, chordOffsets: [0, 4, 7], lyric: 'Sa' },
      { degreeOffset: 1, finger: 2, hand: 'R', durationBeats: 1.2, lyric: 're' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1.2, lyric: 'Ga' },
      { degreeOffset: 5, finger: 1, hand: 'R', durationBeats: 1.2, crossover: 'thumb-under', lyric: 'Ma' },
      { degreeOffset: 7, finger: 2, hand: 'R', durationBeats: 1.2, lyric: 'Pa' },
      { degreeOffset: 8, finger: 3, hand: 'R', durationBeats: 1.2, lyric: 'dha' },
      { degreeOffset: 11, finger: 4, hand: 'R', durationBeats: 1.2, lyric: 'Ni' },
      { degreeOffset: 12, finger: 5, hand: 'R', durationBeats: 2, chordOffsets: [0, 4, 7], lyric: 'Sȧ' },
    ],
  },
];

export const INDIAN_SONGS: TrainingItem[] = [
  {
    id: 'song-yaman',
    title: 'Raga Yaman · Evening Motif',
    subtitle: 'Tivra Ma′ · Gentle left-hand drone',
    category: 'song',
    bpm: 76,
    steps: [
      { degreeOffset: -1, finger: 1, hand: 'R', durationBeats: 1.2, chordOffsets: [0, 7], lyric: 'Nị' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1.2, lyric: 'Re' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1.2, lyric: 'Ga' },
      { degreeOffset: 6, finger: 1, hand: 'R', durationBeats: 1, crossover: 'thumb-under', lyric: 'Ma′' },
      { degreeOffset: 7, finger: 2, hand: 'R', durationBeats: 1.5, chordOffsets: [0, 7], lyric: 'Pa' },
      { degreeOffset: 6, finger: 1, hand: 'R', durationBeats: 1, lyric: 'Ma′' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, crossover: 'cross-over', lyric: 'Ga' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Re' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Ga' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Re' },
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 2.2, chordOffsets: [0, 4, 7], lyric: 'Sa' },
    ],
  },
  {
    id: 'song-jana-gana',
    title: 'Jana Gana Mana (Opening)',
    subtitle: 'Bilawal · Easy chords',
    category: 'song',
    bpm: 86,
    steps: [
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 1, chordOffsets: [0, 4, 7], lyric: 'Ja' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'na' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'ga' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'na' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'ma' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'na' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'a' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'dhi' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, chordOffsets: [0, 4, 7], lyric: 'na' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'ya' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'ka' },
      { degreeOffset: 5, finger: 4, hand: 'R', durationBeats: 2, chordOffsets: [5, 9, 12], lyric: 'ja' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'ya' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, chordOffsets: [0, 4, 7], lyric: 'he' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Bha' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'ra' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'ta' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, chordOffsets: [7, 11, 14], lyric: 'bha' },
      { degreeOffset: -1, finger: 1, hand: 'R', durationBeats: 1, lyric: 'gya' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'vi' },
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 2.2, chordOffsets: [0, 4, 7], lyric: 'dha' },
    ],
  },
  {
    id: 'song-bollywood-ballad',
    title: 'Bollywood Ballad Motif',
    subtitle: 'Romantic arpeggio phrase (Sa-Re-Ga-Pa)',
    category: 'song',
    bpm: 78,
    steps: [
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 1, chordOffsets: [0, 4, 7], lyric: 'Sa' },
      { degreeOffset: 4, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Ga' },
      { degreeOffset: 7, finger: 4, hand: 'R', durationBeats: 1.5, lyric: 'Pa' },
      { degreeOffset: 9, finger: 5, hand: 'R', durationBeats: 1, chordOffsets: [9, 12, 16], lyric: 'Dha' },
      { degreeOffset: 7, finger: 4, hand: 'R', durationBeats: 1.5, lyric: 'Pa' },
      { degreeOffset: 5, finger: 3, hand: 'R', durationBeats: 1, chordOffsets: [5, 9, 12], lyric: 'Ma' },
      { degreeOffset: 4, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Ga' },
      { degreeOffset: 2, finger: 1, hand: 'R', durationBeats: 1, crossover: 'thumb-under', lyric: 'Re' },
      { degreeOffset: 4, finger: 3, hand: 'R', durationBeats: 1, crossover: 'cross-over', chordOffsets: [0, 4, 7], lyric: 'Ga' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Re' },
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 2.4, chordOffsets: [0, 4, 7], lyric: 'Sa' },
    ],
  },
  {
    id: 'song-twinkle-sargam',
    title: 'Twinkle (Sargam Primer)',
    subtitle: 'Sa Sa Pa Pa Dha Dha Pa',
    category: 'song',
    bpm: 92,
    steps: [
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 1, chordOffsets: [0, 4, 7], lyric: 'Sa' },
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 1, lyric: 'Sa' },
      { degreeOffset: 7, finger: 4, hand: 'R', durationBeats: 1, lyric: 'Pa' },
      { degreeOffset: 7, finger: 4, hand: 'R', durationBeats: 1, lyric: 'Pa' },
      { degreeOffset: 9, finger: 5, hand: 'R', durationBeats: 1, chordOffsets: [5, 9, 12], lyric: 'Dha' },
      { degreeOffset: 9, finger: 5, hand: 'R', durationBeats: 1, lyric: 'Dha' },
      { degreeOffset: 7, finger: 4, hand: 'R', durationBeats: 2, chordOffsets: [0, 4, 7], lyric: 'Pa' },
      { degreeOffset: 5, finger: 3, hand: 'R', durationBeats: 1, chordOffsets: [5, 9, 12], lyric: 'Ma' },
      { degreeOffset: 5, finger: 3, hand: 'R', durationBeats: 1, lyric: 'Ma' },
      { degreeOffset: 4, finger: 2, hand: 'R', durationBeats: 1, chordOffsets: [0, 4, 7], lyric: 'Ga' },
      { degreeOffset: 4, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Ga' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, chordOffsets: [7, 11, 14], lyric: 'Re' },
      { degreeOffset: 2, finger: 2, hand: 'R', durationBeats: 1, lyric: 'Re' },
      { degreeOffset: 0, finger: 1, hand: 'R', durationBeats: 2.2, chordOffsets: [0, 4, 7], lyric: 'Sa' },
    ],
  },
];

export const VOICES = [
  { id: '001', name: 'Grand Piano', wave: 'triangle' as const, brightness: 2800 },
  { id: '018', name: 'Harmonium Reed', wave: 'sawtooth' as const, brightness: 1600 },
  { id: '049', name: 'Warm Strings', wave: 'sawtooth' as const, brightness: 1200 },
  { id: '074', name: 'Bansuri Flute', wave: 'sine' as const, brightness: 2200 },
  { id: '105', name: 'Sitar Pluck', wave: 'sawtooth' as const, brightness: 3400 },
];

export const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  player: { pos: [0.0, 4.75, 6.75], target: [0.0, 0.22, -0.45], label: 'Player' },
  overview: { pos: [-4.6, 4.5, 6.1], target: [0.0, 0.2, -0.35], label: 'Overview' },
  top: { pos: [0.0, 8.2, 1.35], target: [0.0, 0.1, -0.15], label: 'Top Keys' },
  panel: { pos: [0.0, 3.05, 2.25], target: [0.0, 0.55, -0.78], label: 'Panel' },
  hands: { pos: [0.35, 2.25, 3.25], target: [0.2, 0.35, 0.32], label: 'Hands' },
  rear: { pos: [-0.8, 1.85, -4.4], target: [-0.45, 0.3, -1.35], label: 'Rear Ports' },
};
