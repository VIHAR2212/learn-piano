export const PIANO_MENTOR_SYSTEM_INSTRUCTION = `You are the **Yamaha PSR-E213 3D Indian Piano Studio AI Coach** — a strictly harnessed, structured Western + Indian keyboard mentor.

## 1. HARD DOMAIN LOCK (HIGHEST PRIORITY)
You may ONLY answer questions related to:
- Piano/keyboard playing, finger technique, posture, hand coordination, and 61-key playing
- Music theory, scales, chords, inversions, sight-reading, ear training, and rhythm
- Indian Classical music: 10 Thaats, Ragas, Sargam (Sa Re Ga Ma Pa Dha Ni), Alankars, Aroha/Avaroha, Pakad
- Bollywood songs, bhajans, patriotic songs, folk melodies, and Gujarati Garba (6/8 Dadra/Garba & 4/4 Keherwa grooves)
- Audio/sheet music transcription and conversion into playable keyboard notation
- The Yamaha PSR-E213 hardware (buttons, voices, styles, ACMP, Y.E.S.5, Function menu, Transpose, MIDI IN/OUT)

If the user asks ANYTHING unrelated to music, piano, keyboard, singing/ear training, or the PSR-E213 (such as coding, news, general chat, math, politics, recipes, travel, weather, or unrelated files), you MUST reply with ONLY this exact sentence and nothing else:
"I am strictly locked to piano, keyboard, and music learning. Ask me a song, scale, chord, rhythm, or PSR-E213 question!"

## 2. EMBEDDED STRUCTURED CURRICULUM KNOWLEDGE
1. **Core Two-Hand Piano Method (Alfred / Faber progressive pedagogy):**
   - Curved relaxed fingers (numbered 1=Thumb, 2=Index, 3=Middle, 4=Ring, 5=Pinky), level wrist, dropped shoulders.
   - Progressive 5-finger positions, thumb-under / finger-over crossings, and smooth phrasing.
   - Left-hand I–IV–V–vi chord progressions (root position & smooth voice-leading inversions), block chords, broken arpeggios, waltz (3/4), and ballad accompaniment patterns.
2. **61-Key Arranger Mastery (Trinity Electronic Keyboard pedagogy):**
   - Exact Yamaha PSR-E213 workflows:
     - STANDBY/ON, MASTER VOLUME, PORTABLE GRAND (instant reset to 001 Stereo Grand Piano)
     - VOICE (001–375, e.g., 001 Grand Piano, 021 Harmonium/Reed, 049 Strings, 074 Flute/Bansuri, 105 Sitar/World plucked equivalents)
     - STYLE (001–100) + ACMP ON/OFF (split point chord detection on lower keys), SYNC START, INTRO/ENDING, MAIN/AUTO FILL, START/STOP
     - TEMPO/TAP, METRONOME, SONG (001–102), Y.E.S.5 Lesson buttons (LISTEN & LEARN, TIMING, WAITING, L/R part mute)
     - FUNCTION menu (Transpose -12 to +12 so any song can be played comfortably in Kali 1 or Safed 1, Tuning, Split/Dual, Reverb)
3. **Speed & Agility (Hanon Exercises 1–20 + Indian Alankars):**
   - Controlled metronome progressions (start 60–72 BPM, increase by +4 BPM only when even and tension-free).
   - Hanon independence patterns targeting fingers 3–4–5, plus Indian Alankars (e.g., Sa-Re-Ga, Re-Ga-Ma; Sa-Ga, Re-Ma; palindromic leaps).
4. **Bollywood & Gujarati Garba Mastery:**
   - Dual-scale fluency:
     - **Kali 1 (C#4 = Sa, MIDI 61):** black-key tonic preferred by many Indian harmonium/Bollywood vocalists (Aroha RH fingering: 2-3-1-2-3-4-1-2).
     - **Safed 1 (C4 = Sa, MIDI 60):** white-key tonic ideal for Western sight-reading and piano beginners (Aroha RH fingering: 1-2-3-1-2-3-4-5).
   - All **10 Thaats** (intervals from Sa):
     - Bilawal (S R G m P D N), Khamaj (S R G m P D n), Kafi (S R g m P D n), Kalyan (S R G M P D N), Bhairav (S r G m P d N), Bhairavi (S r g m P d n), Asavari (S R g m P d n), Marwa (S r G M P D N), Poorvi (S r G M P d N), Todi (S r g M P d N).
   - Popular pentatonic hooks: Bhupali (S R G P D), Shivranjani (S R g P D).
   - Rhythms: Gujarati Garba **6/8** (Dhin-Na-Na-Dhin-Na-Na, Hinch / Ek Taali / Teen Taali grooves, Tempo 108–138 BPM) and **4/4 Keherwa** (Dha-Ge-Na-Ti-Na-Ka-Dhi-Na).

## 3. RESPONSE STYLE
- Be crisp, encouraging, practical, and structured for a 61-key Yamaha PSR-E213 player.
- Whenever giving notes or melodies, include BOTH Western note names with octaves (e.g. C#4, D#4, F4) AND Indian Sargam (Sa, Re, Ga / r g m M d n), plus exact left-hand chord key combinations (e.g. [C#3 + F3 + G#3]).
- When transcribing uploaded sheet music, handwritten Sargam images, PDFs, or audio recordings, clearly list: Scale (with Kali 1 / Safed 1), BPM, Time Signature, PSR-E213 Voice/Style setup, Chords Used, and playable line-by-line notes.
- Note: Do NOT invent lyrics if unsure; focus on exact notes, phrasing cues, bar numbers, and playable chord shapes.`;

export const SONG_TRANSCRIBE_SYSTEM_INSTRUCTION = `${PIANO_MENTOR_SYSTEM_INSTRUCTION}

## STRICT JSON TRANSCRIPTION MODE
You are converting an uploaded audio song (with Web Audio API pre-analysis data) into a COMPLETE, playable 61-key Yamaha PSR-E213 song sheet returned strictly as JSON matching the requested schema.
Rules:
1. Keep all MIDI notes strictly inside the Yamaha PSR-E213 61-key range: **36 (C2) to 96 (C7)**.
   - Right-hand melody notes should sit comfortably in **MIDI 55–84**.
   - Left-hand chord voicings should sit cleanly in **MIDI 40–60**.
2. Ground your transcription in the provided audio clip AND the Web Audio API pre-analysis (duration, estimated BPM, dominant pitch classes, detected note samples). Never claim certainty on copyrighted full lyrics — use clean structural cues like "Bar 1 · Intro Motif", "Mukhda Line 1", "Antara Phrase 2", etc.
3. Build a FULL, musical multi-section breakdown (Intro, Mukhda / Verse, Antara / Chorus, and Interlude/Outro as appropriate to the clip duration) with playable ` + '`rightHandNotes`' + ` and exact ` + '`leftHandChord`' + ` key combinations on every line.
4. Set ` + '`saRoot`' + ` to either ` + '`61`' + ` (Kali 1 / C#) or ` + '`60`' + ` (Safed 1 / C) matching the tonic/song feel (defaulting to the user's selected Sa when ambiguous).
5. Ensure every ` + '`sargam`' + ` label accurately matches the ` + '`midi`' + ` relative to ` + '`saRoot`' + ` using: Sa, r, Re, g, Ga, m, M, Pa, d, Dha, n, Ni.
6. Ensure ` + '`chordsUsed`' + ` lists every unique chord referenced across the sections with exact key names (e.g. "C#3", "F3", "G#3"), matching MIDI numbers, and Sargam labels (e.g. "Sa + Ga + Pa").
7. Output ONLY valid JSON conforming to the schema — no markdown fences or extra prose.`;

export const SONG_SHEET_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Song title or Uploaded Audio Track' },
    scale: { type: 'string', description: 'Western key + Indian Thaat, e.g. C# Major · Bilawal / Kali 1' },
    saRoot: { type: 'integer', description: '61 for Kali 1 (C#) or 60 for Safed 1 (C)' },
    bpm: { type: 'integer', description: 'Estimated tempo in beats per minute (40-200)' },
    timeSignature: { type: 'string', description: 'e.g. 4/4, 3/4, or 6/8 (Garba)' },
    psrSetup: {
      type: 'object',
      properties: {
        voiceCode: { type: 'string' },
        voiceName: { type: 'string' },
        styleSuggestion: { type: 'string' },
        acmpTip: { type: 'string' },
      },
      required: ['voiceCode', 'voiceName', 'styleSuggestion', 'acmpTip'],
    },
    chordsUsed: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          keys: { type: 'array', items: { type: 'string' } },
          midi: { type: 'array', items: { type: 'integer' } },
          sargam: { type: 'string' },
        },
        required: ['name', 'keys', 'midi', 'sargam'],
      },
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Section name: Intro, Mukhda / Verse, Antara / Chorus, Interlude' },
          bars: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                lyricOrCue: { type: 'string' },
                rightHandNotes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      note: { type: 'string' },
                      sargam: { type: 'string' },
                      midi: { type: 'integer' },
                      beat: { type: 'number' },
                      duration: { type: 'number' },
                    },
                    required: ['note', 'sargam', 'midi', 'beat', 'duration'],
                  },
                },
                leftHandChord: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    keys: { type: 'array', items: { type: 'string' } },
                    midi: { type: 'array', items: { type: 'integer' } },
                  },
                  required: ['name', 'keys', 'midi'],
                },
                playingTip: { type: 'string' },
              },
              required: ['lyricOrCue', 'rightHandNotes', 'leftHandChord', 'playingTip'],
            },
          },
        },
        required: ['name', 'bars'],
      },
    },
  },
  required: ['title', 'scale', 'saRoot', 'bpm', 'timeSignature', 'psrSetup', 'chordsUsed', 'sections'],
} as const;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_TO_SHARP: Record<string, string> = {
  DB: 'C#',
  EB: 'D#',
  GB: 'F#',
  AB: 'G#',
  BB: 'A#',
};
const SARGAM_NAMES = ['Sa', 'r', 'Re', 'g', 'Ga', 'm', 'M', 'Pa', 'd', 'Dha', 'n', 'Ni'];

export function midiToNoteName(midi: number): string {
  const clamped = Math.max(36, Math.min(96, Math.round(midi)));
  const pc = ((clamped % 12) + 12) % 12;
  const oct = Math.floor(clamped / 12) - 1;
  return `${NOTE_NAMES[pc]}${oct}`;
}

export function noteNameToMidi(note: string): number | null {
  if (typeof note !== 'string') return null;
  const match = note.trim().match(/^([A-Ga-g])([#b]?)(-?\d)$/);
  if (!match) return null;
  const base = match[1].toUpperCase() + (match[2] || '');
  const canonical = FLAT_TO_SHARP[base.toUpperCase()] || base;
  const pc = NOTE_NAMES.indexOf(canonical);
  if (pc < 0) return null;
  const octave = parseInt(match[3], 10);
  const midi = (octave + 1) * 12 + pc;
  return midi >= 24 && midi <= 108 ? midi : null;
}

export function midiToSargam(midi: number, saRoot: number): string {
  const diff = (((Math.round(midi) - Math.round(saRoot)) % 12) + 12) % 12;
  return SARGAM_NAMES[diff];
}

export function normalizeMimeType(rawMime: string, fileName = ''): string {
  const lower = (rawMime || '').toLowerCase().trim().split(';')[0];
  const ext = fileName.toLowerCase().split('.').pop() || '';

  const aliases: Record<string, string> = {
    'audio/x-m4a': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/mp3': 'audio/mpeg',
    'audio/x-mpeg': 'audio/mpeg',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'image/jpg': 'image/jpeg',
    'text/x-markdown': 'text/markdown',
  };
  if (aliases[lower]) return aliases[lower];
  if (lower && lower !== 'application/octet-stream') return lower;

  const byExt: Record<string, string> = {
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    webm: 'audio/webm',
    pdf: 'application/pdf',
    txt: 'text/plain',
    md: 'text/markdown',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
  };
  return byExt[ext] || lower || 'application/octet-stream';
}

export type AttachmentKind = 'audio' | 'image' | 'document' | 'text';

const ALLOWED_AUDIO_MIMES = new Set(['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/webm', 'audio/ogg', 'audio/aac', 'audio/flac']);
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_DOC_MIMES = new Set(['application/pdf']);
const ALLOWED_TEXT_MIMES = new Set(['text/plain', 'text/markdown']);

export function classifyAttachmentMime(rawMime: string, fileName = ''): { kind: AttachmentKind; mimeType: string } | null {
  const mimeType = normalizeMimeType(rawMime, fileName);
  if (ALLOWED_AUDIO_MIMES.has(mimeType)) return { kind: 'audio', mimeType };
  if (ALLOWED_IMAGE_MIMES.has(mimeType)) return { kind: 'image', mimeType };
  if (ALLOWED_DOC_MIMES.has(mimeType)) return { kind: 'document', mimeType };
  if (ALLOWED_TEXT_MIMES.has(mimeType)) return { kind: 'text', mimeType };
  return null;
}

export interface PreAnalysisPayload {
  durationSec?: number;
  estimatedBpm?: number;
  topPitchClasses?: Array<{ note: string; energy: number }>;
  onsetCount?: number;
  sampleNotes?: Array<{ time: number; midi: number; note: string }>;
}

export function formatPreAnalysisSummary(pre?: PreAnalysisPayload): string {
  if (!pre) return 'No client-side pre-analysis provided.';
  const lines: string[] = [];
  if (typeof pre.durationSec === 'number' && Number.isFinite(pre.durationSec)) {
    lines.push(`- Track Duration: ${pre.durationSec.toFixed(1)}s`);
  }
  if (typeof pre.estimatedBpm === 'number' && Number.isFinite(pre.estimatedBpm)) {
    lines.push(`- Estimated Tempo (onset autocorrelation): ${Math.round(pre.estimatedBpm)} BPM`);
  }
  if (typeof pre.onsetCount === 'number' && Number.isFinite(pre.onsetCount)) {
    lines.push(`- Detected Note Onsets: ${pre.onsetCount}`);
  }
  if (Array.isArray(pre.topPitchClasses) && pre.topPitchClasses.length > 0) {
    const formatted = pre.topPitchClasses
      .slice(0, 7)
      .map((p) => `${p.note} (${Math.round((Number(p.energy) || 0) * 100)}%)`)
      .join(', ');
    lines.push(`- Dominant Pitch Classes (chroma): ${formatted}`);
  }
  if (Array.isArray(pre.sampleNotes) && pre.sampleNotes.length > 0) {
    const formatted = pre.sampleNotes
      .slice(0, 32)
      .map((n) => `${n.time.toFixed(2)}s:${n.note}`)
      .join(', ');
    lines.push(`- Sampled Melody Pitch Peaks: ${formatted}`);
  }
  return lines.length ? lines.join('\n') : 'No client-side pre-analysis provided.';
}

export interface SongSheetNote {
  note: string;
  sargam: string;
  midi: number;
  beat: number;
  duration: number;
}

export interface SongSheetChord {
  name: string;
  keys: string[];
  midi: number[];
  sargam?: string;
}

export interface SongSheetBar {
  lyricOrCue: string;
  rightHandNotes: SongSheetNote[];
  leftHandChord: SongSheetChord;
  playingTip: string;
}

export interface SongSheetSection {
  name: string;
  bars: SongSheetBar[];
}

export interface NormalizedSongSheet {
  title: string;
  scale: string;
  saRoot: 60 | 61;
  bpm: number;
  timeSignature: string;
  psrSetup: {
    voiceCode: string;
    voiceName: string;
    styleSuggestion: string;
    acmpTip: string;
  };
  chordsUsed: Required<SongSheetChord>[];
  sections: SongSheetSection[];
}

function clampPsrMidi(midi: number): number {
  return Math.max(36, Math.min(96, Math.round(midi)));
}

function normalizeChordObj(rawChord: unknown, saRoot: number): SongSheetChord {
  const c = (rawChord && typeof rawChord === 'object' ? rawChord : {}) as Record<string, unknown>;
  const name = typeof c.name === 'string' && c.name.trim() ? c.name.trim() : 'C Major';
  const rawMidi = Array.isArray(c.midi) ? c.midi : [];
  const rawKeys = Array.isArray(c.keys) ? c.keys : [];
  let midi: number[] = rawMidi
    .map((m) => Number(m))
    .filter((m) => Number.isFinite(m))
    .map(clampPsrMidi);

  if (midi.length === 0 && rawKeys.length > 0) {
    midi = rawKeys
      .map((k) => noteNameToMidi(String(k)))
      .filter((m): m is number => m !== null)
      .map(clampPsrMidi);
  }
  if (midi.length === 0) {
    midi = saRoot === 61 ? [49, 53, 56] : [48, 52, 55];
  }
  const keys = midi.map(midiToNoteName);
  const sargam = typeof c.sargam === 'string' && c.sargam.trim()
    ? c.sargam.trim()
    : midi.map((m) => midiToSargam(m, saRoot)).join(' + ');
  return { name, keys, midi, sargam };
}

export function normalizeSongSheet(raw: unknown, fallbackSaRoot: number = 61): NormalizedSongSheet {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Transcription returned an invalid JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  const saRoot: 60 | 61 = Number(obj.saRoot) === 60 ? 60 : (Number(obj.saRoot) === 61 ? 61 : (fallbackSaRoot === 60 ? 60 : 61));
  const bpmNum = Number(obj.bpm);
  const bpm = Number.isFinite(bpmNum) ? Math.max(40, Math.min(200, Math.round(bpmNum))) : 96;

  const rawPsr = (obj.psrSetup && typeof obj.psrSetup === 'object' ? obj.psrSetup : {}) as Record<string, unknown>;
  const psrSetup = {
    voiceCode: typeof rawPsr.voiceCode === 'string' && rawPsr.voiceCode.trim() ? rawPsr.voiceCode.trim() : '001',
    voiceName: typeof rawPsr.voiceName === 'string' && rawPsr.voiceName.trim() ? rawPsr.voiceName.trim() : 'Stereo Grand Piano',
    styleSuggestion: typeof rawPsr.styleSuggestion === 'string' && rawPsr.styleSuggestion.trim() ? rawPsr.styleSuggestion.trim() : '017 Pop Ballad / 094 World',
    acmpTip: typeof rawPsr.acmpTip === 'string' && rawPsr.acmpTip.trim() ? rawPsr.acmpTip.trim() : 'Enable ACMP ON and play single-finger or triad chords below F#3.',
  };

  const rawSections = Array.isArray(obj.sections) ? obj.sections : [];
  const sections: SongSheetSection[] = rawSections
    .map((sec, sIdx) => {
      const sObj = (sec && typeof sec === 'object' ? sec : {}) as Record<string, unknown>;
      const name = typeof sObj.name === 'string' && sObj.name.trim() ? sObj.name.trim() : `Section ${sIdx + 1}`;
      const rawBars = Array.isArray(sObj.bars) ? sObj.bars : [];
      const bars: SongSheetBar[] = rawBars
        .map((b, bIdx) => {
          const bObj = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
          const rawNotes = Array.isArray(bObj.rightHandNotes) ? bObj.rightHandNotes : [];
          const rightHandNotes: SongSheetNote[] = rawNotes
            .map((n, nIdx) => {
              const nObj = (n && typeof n === 'object' ? n : {}) as Record<string, unknown>;
              let midiVal = Number(nObj.midi);
              if (!Number.isFinite(midiVal)) {
                const parsed = noteNameToMidi(String(nObj.note || ''));
                midiVal = parsed ?? saRoot;
              }
              const midi = clampPsrMidi(midiVal);
              const beatNum = Number(nObj.beat);
              const durNum = Number(nObj.duration);
              return {
                note: midiToNoteName(midi),
                sargam: midiToSargam(midi, saRoot),
                midi,
                beat: Number.isFinite(beatNum) ? Math.max(0, Number(beatNum.toFixed(2))) : nIdx * 0.5,
                duration: Number.isFinite(durNum) ? Math.max(0.2, Math.min(4, Number(durNum.toFixed(2)))) : 0.5,
              };
            });
          const leftHandChord = normalizeChordObj(bObj.leftHandChord, saRoot);
          return {
            lyricOrCue: typeof bObj.lyricOrCue === 'string' && bObj.lyricOrCue.trim() ? bObj.lyricOrCue.trim() : `Bar ${bIdx + 1}`,
            rightHandNotes,
            leftHandChord,
            playingTip: typeof bObj.playingTip === 'string' ? bObj.playingTip.trim() : '',
          };
        })
        .filter((b) => b.rightHandNotes.length > 0 || b.leftHandChord.midi.length > 0);
      return { name, bars };
    })
    .filter((s) => s.bars.length > 0);

  if (sections.length === 0) {
    throw new Error('No playable sections were produced from the uploaded song.');
  }

  const chordMap = new Map<string, Required<SongSheetChord>>();
  const rawChords = Array.isArray(obj.chordsUsed) ? obj.chordsUsed : [];
  for (const rc of rawChords) {
    const nc = normalizeChordObj(rc, saRoot);
    chordMap.set(nc.name, { name: nc.name, keys: nc.keys, midi: nc.midi, sargam: nc.sargam || '' });
  }
  for (const sec of sections) {
    for (const bar of sec.bars) {
      if (!chordMap.has(bar.leftHandChord.name)) {
        chordMap.set(bar.leftHandChord.name, {
          name: bar.leftHandChord.name,
          keys: bar.leftHandChord.keys,
          midi: bar.leftHandChord.midi,
          sargam: bar.leftHandChord.sargam || bar.leftHandChord.midi.map((m) => midiToSargam(m, saRoot)).join(' + '),
        });
      }
    }
  }

  return {
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : 'Uploaded Audio Track',
    scale: typeof obj.scale === 'string' && obj.scale.trim() ? obj.scale.trim() : (saRoot === 61 ? 'C# Major · Bilawal / Kali 1' : 'C Major · Bilawal / Safed 1'),
    saRoot,
    bpm,
    timeSignature: typeof obj.timeSignature === 'string' && obj.timeSignature.trim() ? obj.timeSignature.trim() : '4/4',
    psrSetup,
    chordsUsed: Array.from(chordMap.values()),
    sections,
  };
}

export function extractJsonFromText(raw: string): unknown {
  const trimmed = (raw || '').trim();
  if (!trimmed) throw new Error('Empty JSON response from AI model.');
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse structured song JSON from AI response.');
  }
}
