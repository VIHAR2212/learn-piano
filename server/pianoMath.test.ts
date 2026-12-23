import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PIANO_MENTOR_SYSTEM_INSTRUCTION,
  classifyAttachmentMime,
  extractJsonFromText,
  formatPreAnalysisSummary,
  midiToNoteName,
  midiToSargam,
  normalizeSongSheet,
  noteNameToMidi,
} from './pianoMath.ts';

test('midiToNoteName and noteNameToMidi round-trip across PSR-E213 range', () => {
  assert.equal(midiToNoteName(36), 'C2');
  assert.equal(midiToNoteName(60), 'C4');
  assert.equal(midiToNoteName(61), 'C#4');
  assert.equal(midiToNoteName(96), 'C7');
  assert.equal(noteNameToMidi('C#4'), 61);
  assert.equal(noteNameToMidi('Db4'), 61);
  assert.equal(noteNameToMidi('F#3'), 54);
  assert.equal(noteNameToMidi('invalid'), null);
});

test('midiToSargam maps Kali 1 (61) and Safed 1 (60) accurately', () => {
  assert.equal(midiToSargam(61, 61), 'Sa');
  assert.equal(midiToSargam(60, 61), 'Ni');
  assert.equal(midiToSargam(62, 61), 'r');
  assert.equal(midiToSargam(60, 60), 'Sa');
  assert.equal(midiToSargam(64, 60), 'Ga');
  assert.equal(midiToSargam(67, 60), 'Pa');
});

test('classifyAttachmentMime normalizes audio aliases and blocks unsupported types', () => {
  assert.deepEqual(classifyAttachmentMime('audio/x-m4a', 'song.m4a'), { kind: 'audio', mimeType: 'audio/mp4' });
  assert.deepEqual(classifyAttachmentMime('application/octet-stream', 'clip.mp3'), { kind: 'audio', mimeType: 'audio/mpeg' });
  assert.deepEqual(classifyAttachmentMime('application/pdf', 'sheet.pdf'), { kind: 'document', mimeType: 'application/pdf' });
  assert.deepEqual(classifyAttachmentMime('image/jpg', 'notes.jpg'), { kind: 'image', mimeType: 'image/jpeg' });
  assert.deepEqual(classifyAttachmentMime('text/plain', 'sargam.txt'), { kind: 'text', mimeType: 'text/plain' });
  assert.equal(classifyAttachmentMime('application/x-msdownload', 'evil.exe'), null);
});

test('normalizeSongSheet validates, clamps MIDI to 36..96, and collects chordsUsed', () => {
  const raw = {
    title: 'Garba Hook',
    scale: 'C# Major · Bilawal / Kali 1',
    saRoot: 61,
    bpm: 240,
    timeSignature: '6/8 (Garba)',
    psrSetup: { voiceCode: '074', voiceName: 'Bansuri Flute', styleSuggestion: '094 World', acmpTip: 'Split ON' },
    chordsUsed: [],
    sections: [
      {
        name: 'Mukhda / Verse',
        bars: [
          {
            lyricOrCue: 'Bar 1 · Opening Hook',
            rightHandNotes: [
              { note: 'C#4', sargam: 'wrong', midi: 61, beat: 0, duration: 0.5 },
              { note: 'C9', sargam: 'Sa', midi: 120, beat: 0.5, duration: 0.5 },
            ],
            leftHandChord: { name: 'C# Major', keys: ['C#3', 'F3', 'G#3'], midi: [49, 53, 56] },
            playingTip: 'Accent beat 1 and beat 4.',
          },
        ],
      },
    ],
  };

  const sheet = normalizeSongSheet(raw, 61);
  assert.equal(sheet.bpm, 200);
  assert.equal(sheet.sections[0].bars[0].rightHandNotes[0].sargam, 'Sa');
  assert.equal(sheet.sections[0].bars[0].rightHandNotes[1].midi, 96);
  assert.equal(sheet.chordsUsed.length, 1);
  assert.equal(sheet.chordsUsed[0].name, 'C# Major');
  assert.equal(sheet.chordsUsed[0].sargam, 'Sa + Ga + Pa');
});

test('extractJsonFromText parses fenced JSON and rejects empty text', () => {
  const parsed = extractJsonFromText('```json\n{"title":"Test"}\n```') as { title: string };
  assert.equal(parsed.title, 'Test');
  assert.throws(() => extractJsonFromText('   '));
});

test('system instruction includes exact domain lock refusal and curriculum pillars', () => {
  assert.match(PIANO_MENTOR_SYSTEM_INSTRUCTION, /I am strictly locked to piano, keyboard, and music learning\./);
  assert.match(PIANO_MENTOR_SYSTEM_INSTRUCTION, /Alfred \/ Faber/);
  assert.match(PIANO_MENTOR_SYSTEM_INSTRUCTION, /Trinity Electronic Keyboard/);
  assert.match(PIANO_MENTOR_SYSTEM_INSTRUCTION, /Hanon Exercises 1–20/);
  assert.match(PIANO_MENTOR_SYSTEM_INSTRUCTION, /6\/8/);
  assert.match(PIANO_MENTOR_SYSTEM_INSTRUCTION, /Kali 1/);
  assert.match(PIANO_MENTOR_SYSTEM_INSTRUCTION, /Safed 1/);
});

test('formatPreAnalysisSummary includes BPM and dominant pitch classes', () => {
  const summary = formatPreAnalysisSummary({
    durationSec: 42.3,
    estimatedBpm: 118,
    onsetCount: 64,
    topPitchClasses: [{ note: 'C#', energy: 0.92 }, { note: 'G#', energy: 0.71 }],
    sampleNotes: [{ time: 0.5, midi: 61, note: 'C#4' }],
  });
  assert.match(summary, /42\.3s/);
  assert.match(summary, /118 BPM/);
  assert.match(summary, /C# \(92%\)/);
  assert.match(summary, /0\.50s:C#4/);
});
