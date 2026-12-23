import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  Hand,
  Headphones,
  Keyboard,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Usb,
  Volume2,
  X,
} from 'lucide-react';
import { DualHandHud } from './components/DualHandHud';
import { audioEngine } from './piano/audioEngine';
import { FallingNoteItem } from './piano/buildPsrE213';
import {
  CAMERA_PRESETS,
  CameraPreset,
  COMPUTER_KEY_MAP,
  FINGER_INFO,
  FRONT_PANEL_COUNT,
  getSaBaseMidi,
  GUIDED_TOUR_STEPS,
  INDIAN_SONGS,
  LabelMode,
  MIDI_MAX,
  MIDI_MIN,
  midiToSargam,
  midiToWestern,
  PANEL_CONTROLS,
  PracticeMode,
  ScaleMode,
  TrainingItem,
  VOICES,
  WARMUP_AND_ALANKARS,
} from './piano/constants';
import { micPitchDetector, midiManager } from './piano/midiAndMic';
import { HandsMode, StudioCanvas, StudioSceneState } from './piano/StudioCanvas';

type DockTab = 'practice' | 'guides' | 'hardware' | 'input';

interface EarChallenge {
  refMidi: number;
  targetMidi: number;
  direction: 'higher' | 'lower' | 'same';
  answered: 'correct' | 'wrong' | null;
}

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1.0] as const;

export default function App() {
  const [powerOn, setPowerOn] = useState(true);
  const [scale, setScale] = useState<ScaleMode>('kali1');
  const [labelMode, setLabelMode] = useState<LabelMode>('dual');
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('songs');
  const [selectedDrillId, setSelectedDrillId] = useState<string>(WARMUP_AND_ALANKARS[1].id);
  const [selectedSongId, setSelectedSongId] = useState<string>(INDIAN_SONGS[0].id);

  const [waitMode, setWaitMode] = useState(true);
  const [speed, setSpeed] = useState<number>(0.75);
  const [isPlaying, setIsPlaying] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [playheadBeat, setPlayheadBeat] = useState(0);

  const [voiceIndex, setVoiceIndex] = useState(0);
  const [bpm, setBpm] = useState(76);
  const [volume, setVolume] = useState(0.72);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [beat, setBeat] = useState(0);

  const [handsMode, setHandsMode] = useState<HandsMode>('on');
  const [showGlowBeams, setShowGlowBeams] = useState(true);
  const [showCrossoverArcs, setShowCrossoverArcs] = useState(true);
  const [showHighway, setShowHighway] = useState(true);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('player');
  const [cameraTrigger, setCameraTrigger] = useState(0);

  const [dockTab, setDockTab] = useState<DockTab>('practice');
  const [dockOpen, setDockOpen] = useState(true);

  const [inspectedControlId, setInspectedControlId] = useState<string | null>(null);
  const [inspectMode, setInspectMode] = useState(false);
  const [tourStepIdx, setTourStepIdx] = useState<number | null>(null);

  const [activeKeys, setActiveKeys] = useState<Set<number>>(() => new Set());
  const [lastPlayedMidi, setLastPlayedMidi] = useState<number | null>(null);
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [statusNote, setStatusNote] = useState<string>('');

  const [midiStatus, setMidiStatus] = useState<string>('Not connected');
  const [midiConnected, setMidiConnected] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [micDetectedMidi, setMicDetectedMidi] = useState<number | null>(null);

  // Ear Hunt state
  const [earChallenge, setEarChallenge] = useState<EarChallenge | null>(null);
  const [earStreak, setEarStreak] = useState(0);

  const wrongTimerRef = useRef<number | null>(null);
  const lastMicMidiRef = useRef<number | null>(null);

  const currentItem: TrainingItem | null = useMemo(() => {
    if (practiceMode === 'alankar') {
      return WARMUP_AND_ALANKARS.find((d) => d.id === selectedDrillId) ?? WARMUP_AND_ALANKARS[0];
    }
    if (practiceMode === 'songs') {
      return INDIAN_SONGS.find((s) => s.id === selectedSongId) ?? INDIAN_SONGS[0];
    }
    return null;
  }, [practiceMode, selectedDrillId, selectedSongId]);

  const saBase = getSaBaseMidi(scale);

  // Build timeline & falling 3D note list for the active drill/song
  const { fallingNotes, stepStartBeats, totalBeats } = useMemo(() => {
    if (!currentItem) {
      return { fallingNotes: [] as FallingNoteItem[], stepStartBeats: [] as number[], totalBeats: 0 };
    }
    const items: FallingNoteItem[] = [];
    const starts: number[] = [];
    let cursor = 0;

    currentItem.steps.forEach((st, idx) => {
      starts.push(cursor);
      const melodyMidi = Math.max(MIDI_MIN, Math.min(MIDI_MAX, saBase + st.degreeOffset));
      items.push({
        id: `m-${idx}`,
        midi: melodyMidi,
        startBeat: cursor,
        durationBeats: st.durationBeats,
        isChord: false,
        finger: st.finger,
      });
      if (st.chordOffsets) {
        st.chordOffsets.forEach((co, ci) => {
          const chordMidi = Math.max(MIDI_MIN, Math.min(MIDI_MAX, saBase - 12 + co));
          items.push({
            id: `c-${idx}-${ci}`,
            midi: chordMidi,
            startBeat: cursor,
            durationBeats: st.durationBeats * 1.4,
            isChord: true,
            finger: ci === 0 ? 5 : ci === 1 ? 3 : 1,
          });
        });
      }
      cursor += st.durationBeats;
    });

    return { fallingNotes: items, stepStartBeats: starts, totalBeats: cursor };
  }, [currentItem, saBase]);

  // Reset step & playhead when switching sequence or mode
  useEffect(() => {
    setStepIndex(0);
    setPlayheadBeat(0);
    setIsPlaying(false);
    if (currentItem) setBpm(currentItem.bpm);
  }, [currentItem]);

  // Keep audio engine synced
  useEffect(() => {
    audioEngine.setVolume(powerOn ? volume : 0);
  }, [volume, powerOn]);

  useEffect(() => {
    audioEngine.setVoiceIndex(voiceIndex);
  }, [voiceIndex]);

  useEffect(() => {
    if (metronomeOn && powerOn) {
      audioEngine.startMetronome(Math.round(bpm * speed), (b) => setBeat(b));
    } else {
      audioEngine.stopMetronome();
    }
    return () => audioEngine.stopMetronome();
  }, [metronomeOn, bpm, speed, powerOn]);

  const jumpCamera = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraTrigger((t) => t + 1);
  }, []);

  // Derive target note & finger coaching data
  const activeStep = currentItem?.steps[stepIndex] ?? null;
  const prevStep = currentItem && stepIndex > 0 ? currentItem.steps[stepIndex - 1] : null;
  const targetMidi =
    practiceMode === 'alankar' || practiceMode === 'songs'
      ? activeStep
        ? Math.max(MIDI_MIN, Math.min(MIDI_MAX, saBase + activeStep.degreeOffset))
        : null
      : practiceMode === 'ear' && earChallenge?.answered
      ? earChallenge.targetMidi
      : null;

  const prevMidi =
    prevStep && (practiceMode === 'alankar' || practiceMode === 'songs')
      ? Math.max(MIDI_MIN, Math.min(MIDI_MAX, saBase + prevStep.degreeOffset))
      : null;

  const targetChordMidis = useMemo(() => {
    if (!activeStep?.chordOffsets || (practiceMode !== 'alankar' && practiceMode !== 'songs')) {
      return [];
    }
    return activeStep.chordOffsets.map((co) => Math.max(MIDI_MIN, Math.min(MIDI_MAX, saBase - 12 + co)));
  }, [activeStep, practiceMode, saBase]);

  // Generate new Ear Hunt challenge
  const startNewEarChallenge = useCallback(() => {
    const base = getSaBaseMidi(scale);
    const allowedOffsets = [0, 2, 4, 5, 7, 9, 11, 12];
    const refOffset = allowedOffsets[Math.floor(Math.random() * 5) + 1];
    let tgtOffset = allowedOffsets[Math.floor(Math.random() * allowedOffsets.length)];
    // Occasionally test same pitch
    if (Math.random() < 0.16) tgtOffset = refOffset;
    const refMidi = base + refOffset;
    const targetMidiVal = base + tgtOffset;
    const direction =
      targetMidiVal > refMidi ? 'higher' : targetMidiVal < refMidi ? 'lower' : 'same';

    setEarChallenge({ refMidi, targetMidi: targetMidiVal, direction, answered: null });
    audioEngine.noteOn(refMidi, 0.85, 0.65);
    window.setTimeout(() => {
      audioEngine.noteOn(targetMidiVal, 0.85, 0.8);
    }, 760);
  }, [scale]);

  const replayEarChallenge = useCallback(() => {
    if (!earChallenge) {
      startNewEarChallenge();
      return;
    }
    audioEngine.noteOn(earChallenge.refMidi, 0.85, 0.65);
    window.setTimeout(() => {
      audioEngine.noteOn(earChallenge.targetMidi, 0.85, 0.8);
    }, 760);
  }, [earChallenge, startNewEarChallenge]);

  const answerEarHunt = useCallback(
    (guess: 'higher' | 'lower' | 'same') => {
      if (!earChallenge || earChallenge.answered) return;
      const correct = guess === earChallenge.direction;
      setEarChallenge({ ...earChallenge, answered: correct ? 'correct' : 'wrong' });
      setEarStreak((s) => (correct ? s + 1 : 0));
      setStatusNote(
        correct
          ? `Exact ear! ${midiToSargam(earChallenge.targetMidi, scale).full} (${midiToWestern(earChallenge.targetMidi)})`
          : `It moved ${earChallenge.direction} → ${midiToSargam(earChallenge.targetMidi, scale).full}`
      );
      audioEngine.noteOn(earChallenge.targetMidi, 0.85, 0.65);
    },
    [earChallenge, scale]
  );

  // Start ear challenge when entering Ear Hunt mode
  useEffect(() => {
    if (practiceMode === 'ear' && !earChallenge && powerOn) {
      startNewEarChallenge();
    }
  }, [practiceMode, earChallenge, powerOn, startNewEarChallenge]);

  // Sequence playback loop (supports both free-flow demo and Wait: ON mode)
  useEffect(() => {
    if (!isPlaying || !currentItem || !powerOn) return;
    const beatsPerSec = (bpm * speed) / 60;
    let last = performance.now();
    let raf = 0;

    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      setPlayheadBeat((prev) => {
        const currentStart = stepStartBeats[stepIndex] ?? 0;
        if (waitMode) {
          // Glide falling notes down to hit line, then hold cleanly until played
          const next = Math.min(currentStart, prev + dt * beatsPerSec);
          return next;
        }
        const next = prev + dt * beatsPerSec;
        if (next >= totalBeats) {
          // Loop cleanly
          setStepIndex(0);
          return 0;
        }
        // Advance active step index and trigger audio notes automatically
        let idx = stepIndex;
        while (idx + 1 < stepStartBeats.length && next >= stepStartBeats[idx + 1]) {
          idx++;
        }
        if (idx !== stepIndex) {
          const st = currentItem.steps[idx];
          const mm = Math.max(MIDI_MIN, Math.min(MIDI_MAX, saBase + st.degreeOffset));
          audioEngine.noteOn(mm, 0.8, (st.durationBeats / beatsPerSec) * 0.92);
          if (st.chordOffsets) {
            st.chordOffsets.forEach((co) => {
              audioEngine.noteOn(
                Math.max(MIDI_MIN, Math.min(MIDI_MAX, saBase - 12 + co)),
                0.45,
                (st.durationBeats / beatsPerSec) * 1.1
              );
            });
          }
          setStepIndex(idx);
          setLastPlayedMidi(mm);
        }
        return next;
      });
      raf = requestAnimationFrame(loop);
    };

    // Play the opening note immediately when demo starts without waitMode
    if (!waitMode && currentItem.steps[stepIndex]) {
      const st = currentItem.steps[stepIndex];
      const mm = Math.max(MIDI_MIN, Math.min(MIDI_MAX, saBase + st.degreeOffset));
      audioEngine.noteOn(mm, 0.8, (st.durationBeats / beatsPerSec) * 0.9);
      setLastPlayedMidi(mm);
    }

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, currentItem, bpm, speed, waitMode, stepIndex, stepStartBeats, totalBeats, saBase, powerOn]);

  // Unified Note On handler (mouse click, laptop keyboard, Web MIDI, mic match)
  const handleNoteOn = useCallback(
    (midi: number, velocity = 0.85, fromSource: 'user' | 'midi' = 'user') => {
      if (midi < MIDI_MIN || midi > MIDI_MAX) return;
      if (powerOn) audioEngine.noteOn(midi, velocity);
      setLastPlayedMidi(midi);
      setActiveKeys((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });

      // Check training progress in Alankars / Songs mode
      if (
        (practiceMode === 'alankar' || practiceMode === 'songs') &&
        currentItem &&
        activeStep
      ) {
        const expected = Math.max(MIDI_MIN, Math.min(MIDI_MAX, saBase + activeStep.degreeOffset));
        if (midi === expected) {
          setWrongMidi(null);
          const nextIdx = (stepIndex + 1) % currentItem.steps.length;
          const completedPhrase = nextIdx === 0;
          setStepIndex(nextIdx);
          setPlayheadBeat(stepStartBeats[nextIdx] ?? 0);
          setStatusNote(
            completedPhrase
              ? `Phrase complete! Repeating ${currentItem.title}`
              : `${midiToSargam(midi, scale).full} matched`
          );
        } else if (waitMode || fromSource === 'midi') {
          setWrongMidi(midi);
          if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
          wrongTimerRef.current = window.setTimeout(() => setWrongMidi(null), 420);
        }
      }

      // Allow clicking keys directly to answer Ear Hunt
      if (practiceMode === 'ear' && earChallenge && !earChallenge.answered) {
        if (midi === earChallenge.targetMidi) {
          answerEarHunt(earChallenge.direction);
        } else if (midi > earChallenge.refMidi) {
          answerEarHunt('higher');
        } else if (midi < earChallenge.refMidi) {
          answerEarHunt('lower');
        } else {
          answerEarHunt('same');
        }
      }
    },
    [
      powerOn,
      practiceMode,
      currentItem,
      activeStep,
      saBase,
      stepIndex,
      stepStartBeats,
      scale,
      waitMode,
      earChallenge,
      answerEarHunt,
    ]
  );

  const handleNoteOff = useCallback((midi: number) => {
    audioEngine.noteOff(midi);
    setActiveKeys((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  // Front-panel button & rear-port click handler
  const handleControlClick = useCallback(
    (controlId: string) => {
      const spec = PANEL_CONTROLS.find((c) => c.id === controlId);
      if (!spec) return;
      audioEngine.playButtonTick();
      setInspectedControlId(controlId);

      if (inspectMode) {
        setStatusNote(`Inspecting ${spec.label}`);
        return;
      }

      switch (spec.action) {
        case 'power':
          setPowerOn((p) => !p);
          audioEngine.stopAll();
          setIsPlaying(false);
          break;
        case 'grand':
          setVoiceIndex(0);
          setStatusNote('Portable Grand (Voice 001)');
          break;
        case 'voiceNext':
          setVoiceIndex((v) => (v + 1) % VOICES.length);
          break;
        case 'voicePrev':
          setVoiceIndex((v) => (v - 1 + VOICES.length) % VOICES.length);
          break;
        case 'metronome':
          setMetronomeOn((m) => !m);
          break;
        case 'tempoDown':
          setBpm((b) => Math.max(40, b - 5));
          break;
        case 'tempoUp':
          setBpm((b) => Math.min(180, b + 5));
          break;
        case 'playPause':
        case 'demo':
          if (practiceMode === 'free') setPracticeMode('songs');
          setIsPlaying((p) => !p);
          break;
        case 'stop':
          setIsPlaying(false);
          setStepIndex(0);
          setPlayheadBeat(0);
          audioEngine.stopAll();
          break;
        case 'yes':
          setWaitMode((w) => !w);
          break;
        case 'volUp':
          setVolume((v) => (v >= 0.95 ? 0.35 : Math.min(1, +(v + 0.15).toFixed(2))));
          break;
        default:
          setStatusNote(spec.label);
      }
    },
    [inspectMode, practiceMode]
  );

  // Computer keyboard playback & shortcuts
  useEffect(() => {
    const heldCodes = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'Escape') {
        setInspectedControlId(null);
        setTourStepIdx(null);
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        if (currentItem) setIsPlaying((p) => !p);
        return;
      }
      if (e.code === 'Backquote' && !e.repeat) {
        setDockOpen((o) => !o);
        return;
      }
      const midi = COMPUTER_KEY_MAP[e.code];
      if (midi !== undefined && !heldCodes.has(e.code)) {
        heldCodes.add(e.code);
        handleNoteOn(midi, 0.84, 'user');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const midi = COMPUTER_KEY_MAP[e.code];
      if (midi !== undefined) {
        heldCodes.delete(e.code);
        handleNoteOff(midi);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleNoteOn, handleNoteOff, currentItem]);

  // Web MIDI connect toggle
  const handleConnectMidi = useCallback(async () => {
    const ok = await midiManager.connect({
      onNoteOn: (midi, vel) => handleNoteOn(midi, vel, 'midi'),
      onNoteOff: (midi) => handleNoteOff(midi),
      onSustain: (down) => audioEngine.setSustain(down),
      onStatus: (msg, dev) => {
        setMidiStatus(msg);
        setMidiConnected(Boolean(dev));
      },
    });
    if (!ok) setMidiConnected(false);
  }, [handleNoteOn, handleNoteOff]);

  // Microphone pitch detection toggle
  const handleToggleMic = useCallback(async () => {
    if (micActive) {
      micPitchDetector.stop();
      setMicActive(false);
      setMicDetectedMidi(null);
      if (lastMicMidiRef.current !== null) {
        handleNoteOff(lastMicMidiRef.current);
        lastMicMidiRef.current = null;
      }
      return;
    }
    const ok = await micPitchDetector.start({
      onPitch: (midi) => {
        setMicDetectedMidi(midi);
        if (midi !== lastMicMidiRef.current) {
          if (lastMicMidiRef.current !== null) handleNoteOff(lastMicMidiRef.current);
          lastMicMidiRef.current = midi;
          if (midi !== null) handleNoteOn(midi, 0.72, 'midi');
        }
      },
      onError: (msg) => {
        setStatusNote(msg);
        setMicActive(false);
      },
    });
    setMicActive(ok);
  }, [micActive, handleNoteOn, handleNoteOff]);

  // Clean up hardware listeners on unmount
  useEffect(() => {
    return () => {
      midiManager.disconnect();
      micPitchDetector.stop();
      audioEngine.stopMetronome();
      audioEngine.stopAll();
    };
  }, []);

  // Guided Tour activation helper
  const goToTourStep = useCallback(
    (idx: number) => {
      const clamped = ((idx % GUIDED_TOUR_STEPS.length) + GUIDED_TOUR_STEPS.length) % GUIDED_TOUR_STEPS.length;
      const step = GUIDED_TOUR_STEPS[clamped];
      setTourStepIdx(clamped);
      setInspectedControlId(step.controlId);
      jumpCamera(step.camera);
    },
    [jumpCamera]
  );

  const inspectedSpec = inspectedControlId
    ? PANEL_CONTROLS.find((c) => c.id === inspectedControlId) ?? null
    : null;
  const activeTourStep = tourStepIdx !== null ? GUIDED_TOUR_STEPS[tourStepIdx] : null;
  const currentVoice = VOICES[voiceIndex] ?? VOICES[0];

  // Dynamic LCD readout synchronized with 3D screen texture
  const lcdState = useMemo(() => {
    const noteMidi = lastPlayedMidi ?? targetMidi;
    const noteText =
      noteMidi !== null
        ? `${midiToSargam(noteMidi, scale).full}  ·  ${midiToWestern(noteMidi)}`
        : 'PLAY ANY KEY';
    const subText =
      activeTourStep
        ? `Tour ${activeTourStep.id}/7: ${activeTourStep.title}`
        : statusNote || (currentItem ? currentItem.title : 'Free Play · 61 Keys');
    return {
      powerOn,
      voiceId: currentVoice.id,
      voiceName: currentVoice.name,
      scale,
      bpm: Math.round(bpm * speed),
      modeLabel:
        practiceMode === 'free'
          ? 'FREE PLAY'
          : practiceMode === 'alankar'
          ? 'ALANKAR'
          : practiceMode === 'ear'
          ? 'EAR HUNT'
          : waitMode
          ? 'SONG · WAIT'
          : 'SONG · DEMO',
      noteText,
      subText,
      beat,
      metronomeOn,
    };
  }, [
    powerOn,
    currentVoice,
    scale,
    bpm,
    speed,
    practiceMode,
    waitMode,
    lastPlayedMidi,
    targetMidi,
    activeTourStep,
    statusNote,
    currentItem,
    beat,
    metronomeOn,
  ]);

  const sceneState: StudioSceneState = useMemo(
    () => ({
      activeKeys,
      targetMidi,
      targetFinger: activeStep?.finger ?? 1,
      targetChordMidis,
      prevMidi,
      crossoverKind: activeStep?.crossover,
      wrongMidi,
      scale,
      labelMode,
      handsMode,
      showGlowBeams,
      showCrossoverArcs,
      showHighway: showHighway && (practiceMode === 'alankar' || practiceMode === 'songs'),
      fallingNotes,
      playheadBeat,
      inspectedControlId,
      volume,
      cameraPreset,
      cameraTrigger,
      lcd: lcdState,
    }),
    [
      activeKeys,
      targetMidi,
      activeStep,
      targetChordMidis,
      prevMidi,
      wrongMidi,
      scale,
      labelMode,
      handsMode,
      showGlowBeams,
      showCrossoverArcs,
      showHighway,
      practiceMode,
      fallingNotes,
      playheadBeat,
      inspectedControlId,
      volume,
      cameraPreset,
      cameraTrigger,
      lcdState,
    ]
  );

  const lastNoteLabel = lastPlayedMidi !== null ? midiToSargam(lastPlayedMidi, scale).full : '—';
  const lastWesternLabel = lastPlayedMidi !== null ? midiToWestern(lastPlayedMidi) : '';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0e] text-[#eceef2]">
      {/* Dedicated Full-Viewport WebGL Mount */}
      <div className="absolute inset-0 z-0">
        <StudioCanvas
          sceneState={sceneState}
          onKeyDown={(m) => handleNoteOn(m, 0.85, 'user')}
          onKeyUp={handleNoteOff}
          onControlClick={handleControlClick}
        />
      </div>

      {/* Minimal Top Bar — 3 Clean Zones, No Backdrop Blur */}
      <header className="pointer-events-none absolute top-0 right-0 left-0 z-20 flex items-center justify-between gap-6 px-5 py-3.5">
        <div className="pointer-events-auto flex items-center gap-4">
          <span className="font-display text-[15px] font-semibold tracking-tight text-white whitespace-nowrap shrink-0 rounded-md border border-white/10 bg-[#090b0e]/90 px-3 py-1">
            PSR-E213 Studio
          </span>
        </div>

        <div className="hidden items-center gap-2.5 rounded-md border border-white/10 bg-[#090b0e]/92 px-3.5 py-1.5 text-xs text-slate-300 md:flex">
          <span className="font-semibold text-[#ff8a3d]">
            {scale === 'kali1' ? 'Kali 1 (C# = Sa)' : 'Safed 1 (C = Sa)'}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono-tech text-slate-100">{currentVoice.name}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono-tech text-sky-300">
            {lastNoteLabel} {lastWesternLabel}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleConnectMidi}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              midiConnected
                ? 'border border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                : 'border border-white/15 bg-[#090b0e]/92 text-white hover:bg-[#191f2a]'
            }`}
          >
            <Usb className="h-3.5 w-3.5" />
            <span>{midiConnected ? 'MIDI Connected' : 'Connect MIDI'}</span>
          </button>
        </div>
      </header>

      {/* Top Right SVG Dual-Hand Coaching Overlay (over open obsidian space, never blocks keys or coaching strip) */}
      {dockOpen && handsMode !== 'off' && (practiceMode === 'alankar' || practiceMode === 'songs') && (
        <div className="absolute top-[58px] right-5 z-20 hidden lg:block">
          <DualHandHud
            targetFinger={activeStep?.finger ?? null}
            activeLeftChord={targetChordMidis.length > 0}
            crossoverKind={activeStep?.crossover}
          />
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-none absolute right-0 bottom-3 left-0 z-20 flex flex-col items-center px-3">
        {/* Contextual Coaching Strip (only rendered when actively coaching/inspecting) */}
        {dockOpen && (activeTourStep || (inspectMode && inspectedSpec) || (!activeTourStep && practiceMode === 'ear' && earChallenge) || (currentItem && activeStep && (practiceMode === 'alankar' || practiceMode === 'songs'))) && (
          <div className="pointer-events-auto mb-2 flex w-full max-w-[1060px] items-center justify-between gap-4 rounded-lg border border-white/10 bg-[#0d1016]/96 px-4 py-2 text-xs text-slate-200">
            {activeTourStep ? (
              <>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-[11px] font-semibold text-amber-400">
                      Step {activeTourStep.id} / {GUIDED_TOUR_STEPS.length}
                    </span>
                    <span className="truncate font-semibold text-white">{activeTourStep.title}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-slate-300">{activeTourStep.body}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => goToTourStep(activeTourStep.id - 2)}
                    className="rounded border border-white/10 bg-[#1a202c] p-1.5 hover:bg-[#252d3d] cursor-pointer"
                    aria-label="Previous tour step"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goToTourStep(activeTourStep.id)}
                    className="rounded border border-white/10 bg-[#1a202c] p-1.5 hover:bg-[#252d3d] cursor-pointer"
                    aria-label="Next tour step"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTourStepIdx(null); setInspectedControlId(null); }}
                    className="ml-1 rounded p-1.5 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Close tour"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            ) : inspectMode && inspectedSpec ? (
              <>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-emerald-300">{inspectedSpec.label}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400">{inspectedSpec.mechanism}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-300">Tip: {inspectedSpec.tip}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedControlId(null)}
                  className="rounded p-1 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Clear selection"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </>
            ) : practiceMode === 'ear' && earChallenge ? (
              <>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-white">Ear Hunt</span>
                  <span className="text-slate-400">Did the second note move right (higher), left (lower), or stay same?</span>
                  <span className="font-mono-tech text-amber-300">Streak {earStreak}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={replayEarChallenge}
                    className="rounded border border-white/10 bg-[#1a202c] px-2.5 py-1 hover:bg-[#252d3d] cursor-pointer whitespace-nowrap"
                  >
                    Replay
                  </button>
                  {earChallenge.answered ? (
                    <button
                      type="button"
                      onClick={startNewEarChallenge}
                      className="rounded bg-amber-600 px-3 py-1 font-medium text-white hover:bg-amber-500 cursor-pointer whitespace-nowrap"
                    >
                      {earChallenge.answered === 'correct' ? 'Correct · Next' : `Was ${earChallenge.direction} · Next`}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => answerEarHunt('lower')}
                        className="rounded border border-white/10 bg-[#1a202c] px-2.5 py-1 hover:bg-[#252d3d] cursor-pointer whitespace-nowrap"
                      >
                        Lower ←
                      </button>
                      <button
                        type="button"
                        onClick={() => answerEarHunt('same')}
                        className="rounded border border-white/10 bg-[#1a202c] px-2.5 py-1 hover:bg-[#252d3d] cursor-pointer whitespace-nowrap"
                      >
                        Same
                      </button>
                      <button
                        type="button"
                        onClick={() => answerEarHunt('higher')}
                        className="rounded border border-white/10 bg-[#1a202c] px-2.5 py-1 hover:bg-[#252d3d] cursor-pointer whitespace-nowrap"
                      >
                        Higher →
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : currentItem && activeStep && targetMidi !== null ? (
              <>
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <span className="font-semibold text-white whitespace-nowrap">{currentItem.title}</span>
                  <span className="text-slate-600">·</span>
                  <span className="font-mono-tech text-slate-300">
                    Next: <strong className="text-amber-300">{midiToSargam(targetMidi, scale).full}</strong> ({midiToWestern(targetMidi)})
                  </span>
                  <span className="text-slate-600">·</span>
                  <span
                    className="font-mono-tech font-semibold"
                    style={{ color: FINGER_INFO[activeStep.finger].color }}
                  >
                    Finger {activeStep.finger} ({FINGER_INFO[activeStep.finger].name})
                  </span>
                  {activeStep.crossover && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="font-medium text-sky-300">
                        {activeStep.crossover === 'thumb-under' ? 'Thumb-Under' : 'Cross-Over'}
                      </span>
                    </>
                  )}
                </div>
                <div className="font-mono-tech text-[11px] text-slate-400 shrink-0">
                  {stepIndex + 1} / {currentItem.steps.length}
                </div>
              </>
            ) : null}
          </div>
        )}

        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={() => setDockOpen((o) => !o)}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1.5 rounded-t-md border border-b-0 border-white/12 bg-[#12161d]/95 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {/* Main Bottom Dock Container */}
        {dockOpen && (
          <div className="pointer-events-auto w-full max-w-[1060px] rounded-xl border border-white/12 bg-[#0d1016]/96 px-3.5 py-2.5 shadow-2xl">
            {/* Tab Bar */}
            <div className="mb-2 flex items-center justify-between gap-4 border-b border-white/8 pb-2">
              <div className="flex items-center gap-1">
                {([
                  { id: 'practice', label: 'Practice', icon: Music2 },
                  { id: 'guides', label: 'Scale & Guides', icon: Hand },
                  { id: 'hardware', label: 'Hardware', icon: Compass },
                  { id: 'input', label: 'Input & View', icon: SlidersHorizontal },
                ] as const).map((t) => {
                  const Icon = t.icon;
                  const active = dockTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDockTab(t.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-amber-500/18 text-amber-300'
                          : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="hidden items-center gap-2 text-[11px] text-slate-400 sm:flex">
                <Keyboard className="h-3.5 w-3.5" />
                <span>Keys A–L play C4–D5</span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-tech text-slate-300">{Math.round(bpm * speed)} BPM</span>
              </div>
            </div>

            {/* Tab Content Row */}
            <div className="dock-scroll flex items-center gap-2.5 overflow-x-auto pb-0.5 text-xs">
              {dockTab === 'practice' && (
                <>
                  {/* Mode Switcher */}
                  <div className="flex items-center gap-1 rounded-md bg-[#1a202b] p-0.5 shrink-0">
                    {([
                      { id: 'free', label: 'Free Play' },
                      { id: 'alankar', label: 'Alankars' },
                      { id: 'ear', label: 'Ear Hunt' },
                      { id: 'songs', label: 'Songs' },
                    ] as const).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setPracticeMode(m.id);
                          setTourStepIdx(null);
                          setInspectMode(false);
                        }}
                        className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                          practiceMode === m.id
                            ? 'bg-amber-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Drill or Song Picker */}
                  {practiceMode === 'alankar' && (
                    <select
                      value={selectedDrillId}
                      onChange={(e) => setSelectedDrillId(e.target.value)}
                      className="rounded-md border border-white/12 bg-[#1a202b] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-400 shrink-0"
                    >
                      {WARMUP_AND_ALANKARS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))}
                    </select>
                  )}

                  {practiceMode === 'songs' && (
                    <select
                      value={selectedSongId}
                      onChange={(e) => setSelectedSongId(e.target.value)}
                      className="rounded-md border border-white/12 bg-[#1a202b] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-400 shrink-0"
                    >
                      {INDIAN_SONGS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  )}

                  {(practiceMode === 'alankar' || practiceMode === 'songs') && (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#ff6a00] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#e55f00] shrink-0 cursor-pointer"
                      >
                        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        <span>{isPlaying ? 'Pause' : 'Demo'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setStepIndex(0);
                          setPlayheadBeat(0);
                          audioEngine.stopAll();
                        }}
                        className="rounded-md border border-white/12 bg-[#1a202b] p-1.5 text-slate-200 hover:bg-[#232b3a] shrink-0 cursor-pointer"
                        aria-label="Reset sequence"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setWaitMode((w) => !w)}
                        className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          waitMode
                            ? 'border-sky-500/40 bg-sky-950/70 text-sky-200'
                            : 'border-white/12 bg-[#1a202b] text-slate-300'
                        }`}
                      >
                        Wait: {waitMode ? 'ON' : 'OFF'}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {SPEED_OPTIONS.map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => setSpeed(sp)}
                            className={`rounded px-1.5 py-1 font-mono-tech text-[11px] cursor-pointer ${
                              speed === sp
                                ? 'bg-white/18 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {sp}x
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {practiceMode === 'ear' && (
                    <button
                      type="button"
                      onClick={startNewEarChallenge}
                      className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500 shrink-0 cursor-pointer"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      <span>New Pair</span>
                    </button>
                  )}

                  <div className="ml-auto flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setMetronomeOn((m) => !m)}
                      className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                        metronomeOn
                          ? 'border-emerald-500/40 bg-emerald-950/70 text-emerald-200'
                          : 'border-white/12 bg-[#1a202b] text-slate-300'
                      }`}
                    >
                      Metronome {metronomeOn ? 'ON' : 'OFF'}
                    </button>
                    <label className="flex items-center gap-1.5 text-slate-400">
                      <Volume2 className="h-3.5 w-3.5" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        className="w-16 accent-amber-500 cursor-pointer"
                        aria-label="Master Volume"
                      />
                    </label>
                  </div>
                </>
              )}

              {dockTab === 'guides' && (
                <>
                  <div className="flex items-center gap-1 rounded-md bg-[#1a202b] p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setScale('kali1')}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                        scale === 'kali1' ? 'bg-amber-600 text-white' : 'text-slate-300'
                      }`}
                    >
                      Kali 1 (C# = Sa)
                    </button>
                    <button
                      type="button"
                      onClick={() => setScale('safed1')}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                        scale === 'safed1' ? 'bg-amber-600 text-white' : 'text-slate-300'
                      }`}
                    >
                      Safed 1 (C = Sa)
                    </button>
                  </div>

                  <div className="flex items-center gap-1 rounded-md bg-[#1a202b] p-0.5 shrink-0">
                    {(['dual', 'sargam', 'western', 'off'] as LabelMode[]).map((lm) => (
                      <button
                        key={lm}
                        type="button"
                        onClick={() => setLabelMode(lm)}
                        className={`rounded px-2 py-1 text-[11px] font-medium capitalize whitespace-nowrap cursor-pointer ${
                          labelMode === lm ? 'bg-white/18 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {lm}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setHandsMode((m) => (m === 'on' ? 'tips' : m === 'tips' ? 'off' : 'on'))
                      }
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                        handsMode !== 'off'
                          ? 'border-[#ff6a00]/45 bg-[#ff6a00]/15 text-[#ffaa66]'
                          : 'border-white/12 bg-[#1a202b] text-slate-400'
                      }`}
                    >
                      3D Hands: {handsMode === 'on' ? 'ON' : handsMode === 'tips' ? 'Tips Only' : 'OFF'}
                    </button>
                    {[
                      { label: 'Glow Beams', val: showGlowBeams, set: setShowGlowBeams },
                      { label: 'Crossover Arcs', val: showCrossoverArcs, set: setShowCrossoverArcs },
                      { label: 'Falling Notes', val: showHighway, set: setShowHighway },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => opt.set(!opt.val)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                          opt.val
                            ? 'border-[#ff6a00]/45 bg-[#ff6a00]/15 text-[#ffaa66]'
                            : 'border-white/12 bg-[#1a202b] text-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="ml-auto flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] text-slate-400">Voice:</span>
                    <select
                      value={voiceIndex}
                      onChange={(e) => setVoiceIndex(Number(e.target.value))}
                      className="rounded-md border border-white/12 bg-[#1a202b] px-2 py-1 text-xs text-slate-100 outline-none"
                    >
                      {VOICES.map((v, i) => (
                        <option key={v.id} value={i}>
                          {v.id} · {v.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {dockTab === 'hardware' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectMode(false);
                      goToTourStep(0);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>Start 7-Step Tour</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !inspectMode;
                      setInspectMode(next);
                      setTourStepIdx(null);
                      if (next) jumpCamera('panel');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      inspectMode
                        ? 'border-emerald-500/50 bg-emerald-950/80 text-emerald-200'
                        : 'border-white/12 bg-[#1a202b] text-slate-200'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Inspect {FRONT_PANEL_COUNT} Buttons</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInspectMode(true);
                      setTourStepIdx(null);
                      setInspectedControlId('port-midi-out');
                      jumpCamera('rear');
                    }}
                    className="rounded-md border border-white/12 bg-[#1a202b] px-3 py-1.5 text-xs text-slate-200 hover:bg-[#232b3a] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Rear 5-Pin MIDI Ports
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPowerOn((p) => !p);
                      if (powerOn) audioEngine.stopAll();
                    }}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      powerOn
                        ? 'border-amber-500/35 bg-amber-950/40 text-amber-200'
                        : 'border-red-500/40 bg-red-950/60 text-red-200'
                    }`}
                  >
                    Power: {powerOn ? 'ON' : 'STANDBY'}
                  </button>

                  <span className="ml-auto text-[11px] text-slate-400 whitespace-nowrap">
                    Click any front button or rear jack on the 3D keyboard
                  </span>
                </>
              )}

              {dockTab === 'input' && (
                <>
                  <button
                    type="button"
                    onClick={handleConnectMidi}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      midiConnected
                        ? 'border-emerald-500/40 bg-emerald-950/70 text-emerald-200'
                        : 'border-white/12 bg-[#1a202b] text-slate-200 hover:bg-[#242c3b]'
                    }`}
                  >
                    <Usb className="h-3.5 w-3.5" />
                    <span>{midiConnected ? 'MIDI Active' : 'Connect MIDI'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      micActive
                        ? 'border-amber-500/40 bg-amber-950/70 text-amber-200'
                        : 'border-white/12 bg-[#1a202b] text-slate-200 hover:bg-[#242c3b]'
                    }`}
                  >
                    {micActive ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                    <span>
                      {micActive
                        ? micDetectedMidi !== null
                          ? `Mic: ${midiToSargam(micDetectedMidi, scale).full}`
                          : 'Mic Listening'
                        : 'Mic Pitch'}
                    </span>
                  </button>

                  <span className="text-[11px] text-slate-400 whitespace-nowrap">{midiStatus}</span>

                  <div className="ml-auto flex items-center gap-1 shrink-0">
                    {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((pk) => (
                      <button
                        key={pk}
                        type="button"
                        onClick={() => jumpCamera(pk)}
                        className={`rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                          cameraPreset === pk
                            ? 'bg-amber-600 text-white'
                            : 'bg-[#1a202b] text-slate-300 hover:text-white'
                        }`}
                      >
                        {CAMERA_PRESETS[pk].label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
