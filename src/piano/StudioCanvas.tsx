import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildPsrE213,
  FallingNoteItem,
  HandRig,
  PsrE213Assembly,
} from './buildPsrE213';
import {
  CAMERA_PRESETS,
  CameraPreset,
  CrossoverKind,
  FINGER_INFO,
  FingerNumber,
  LabelMode,
  ScaleMode,
} from './constants';
import { LcdState } from './threeTextures';

export type HandsMode = 'on' | 'tips' | 'off';

export interface StudioSceneState {
  activeKeys: Set<number>;
  targetMidi: number | null;
  targetFinger: FingerNumber;
  targetChordMidis: number[];
  prevMidi: number | null;
  crossoverKind?: CrossoverKind;
  wrongMidi: number | null;
  scale: ScaleMode;
  labelMode: LabelMode;
  handsMode: HandsMode;
  showGlowBeams: boolean;
  showCrossoverArcs: boolean;
  showHighway: boolean;
  fallingNotes: FallingNoteItem[];
  playheadBeat: number;
  inspectedControlId: string | null;
  volume: number;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  lcd: LcdState;
}

interface StudioCanvasProps {
  sceneState: StudioSceneState;
  onKeyDown: (midi: number) => void;
  onKeyUp: (midi: number) => void;
  onControlClick: (controlId: string) => void;
}

// Reusable scratch objects outside render loop to avoid GC churn
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _colorTmp = new THREE.Color();
const _emissiveTmp = new THREE.Color();

export function StudioCanvas({
  sceneState,
  onKeyDown,
  onKeyUp,
  onControlClick,
}: StudioCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<StudioSceneState>(sceneState);
  const callbacksRef = useRef({ onKeyDown, onKeyUp, onControlClick });
  const assemblyRef = useRef<PsrE213Assembly | null>(null);
  const lastLabelKeyRef = useRef<string>('');
  const lastLcdKeyRef = useRef<string>('');
  const lastCamTriggerRef = useRef<number>(-1);
  const [webglLost, setWebglLost] = useState(false);

  useEffect(() => {
    stateRef.current = sceneState;
  }, [sceneState]);

  useEffect(() => {
    callbacksRef.current = { onKeyDown, onKeyUp, onControlClick };
  }, [onKeyDown, onKeyUp, onControlClick]);

  // Synchronize labels, LCD, and volume knob without re-creating renderer
  useEffect(() => {
    const asm = assemblyRef.current;
    if (!asm) return;
    const labelKey = `${sceneState.scale}|${sceneState.labelMode}`;
    if (labelKey !== lastLabelKeyRef.current) {
      lastLabelKeyRef.current = labelKey;
      asm.updateLabels(sceneState.scale, sceneState.labelMode);
    }
  }, [sceneState.scale, sceneState.labelMode]);

  useEffect(() => {
    const asm = assemblyRef.current;
    if (!asm) return;
    const lcdKey = JSON.stringify(sceneState.lcd);
    if (lcdKey !== lastLcdKeyRef.current) {
      lastLcdKeyRef.current = lcdKey;
      asm.lcd.draw(sceneState.lcd);
    }
  }, [sceneState.lcd]);

  useEffect(() => {
    const asm = assemblyRef.current;
    if (!asm) return;
    asm.setVolumeKnobAngle(sceneState.volume);
  }, [sceneState.volume]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090b0e);
    scene.fog = new THREE.FogExp2(0x090b0e, 0.032);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    const initialPreset = CAMERA_PRESETS.player;
    camera.position.set(...initialPreset.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Studio environment map reflections calibrated so silver-blue faceplate isn't blown out
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.52;
    pmremGenerator.dispose();

    // Balanced obsidian-stage 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0xc8daf5, 0x201c18, 0.5);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff2e0, 1.25);
    keyLight.position.set(4.5, 8.2, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    const d = 7.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7aa2f7, 0.5);
    rimLight.position.set(-5.0, 4.2, -5.8);
    scene.add(rimLight);

    // Build exact 3D Yamaha PSR-E213
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const assembly = buildPsrE213(maxAniso);
    assemblyRef.current = assembly;
    scene.add(assembly.root);

    // Apply initial textures & LCD
    const initS = stateRef.current;
    lastLabelKeyRef.current = `${initS.scale}|${initS.labelMode}`;
    assembly.updateLabels(initS.scale, initS.labelMode);
    lastLcdKeyRef.current = JSON.stringify(initS.lcd);
    assembly.lcd.draw(initS.lcd);
    assembly.setVolumeKnobAngle(initS.volume);
    lastCamTriggerRef.current = initS.cameraTrigger;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.1;
    controls.maxDistance = 13.5;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.target.set(...initialPreset.target);
    controls.update();

    let camAnimating = false;
    controls.addEventListener('start', () => {
      camAnimating = false;
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting on layer 1 for keys & 34 panel buttons + rear ports
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let draggingMidi: number | null = null;
    let pointerDown = false;
    let movedDuringPointer = false;
    let downX = 0;
    let downY = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickTarget = () => {
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(assembly.raycastTargets, false);
      return hits.length > 0 ? hits[0].object : null;
    };

    const handlePointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      updatePointer(ev);
      downX = ev.clientX;
      downY = ev.clientY;
      movedDuringPointer = false;
      const hit = pickTarget();
      if (!hit) return;

      if (hit.userData.kind === 'key') {
        ev.stopPropagation();
        controls.enabled = false;
        pointerDown = true;
        const midi = hit.userData.midi as number;
        draggingMidi = midi;
        callbacksRef.current.onKeyDown(midi);
      } else if (hit.userData.kind === 'control') {
        const cid = hit.userData.controlId as string;
        const ctrl = assembly.controls.get(cid);
        if (ctrl) ctrl.pressedAmount = 1;
        callbacksRef.current.onControlClick(cid);
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) {
        movedDuringPointer = true;
      }
      if (pointerDown) {
        updatePointer(ev);
        const hit = pickTarget();
        if (hit && hit.userData.kind === 'key') {
          const midi = hit.userData.midi as number;
          if (midi !== draggingMidi) {
            if (draggingMidi !== null) callbacksRef.current.onKeyUp(draggingMidi);
            draggingMidi = midi;
            callbacksRef.current.onKeyDown(midi);
          }
        }
      } else if (!movedDuringPointer) {
        updatePointer(ev);
        const hit = pickTarget();
        renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      }
    };

    const handlePointerUp = () => {
      if (pointerDown) {
        if (draggingMidi !== null) {
          callbacksRef.current.onKeyUp(draggingMidi);
          draggingMidi = null;
        }
        pointerDown = false;
        controls.enabled = true;
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Helper for damping each articulated semi-transparent hand
    const updateHand = (
      hand: HandRig,
      targetMidi: number | null,
      activeFinger: FingerNumber | null,
      dt: number,
      mode: HandsMode
    ) => {
      const visible = mode !== 'off';
      hand.root.visible = visible;
      if (!visible) return;
      const showSkeleton = mode === 'on';
      hand.bodyGroup.visible = showSkeleton;

      let tx = hand.restingX;
      let ty = 0.56;
      let tz = 0.96;

      if (targetMidi !== null) {
        const kr = assembly.keys.get(targetMidi);
        if (kr) {
          const fingerNum = activeFinger ?? 2;
          const fj = hand.fingers[fingerNum];
          tx = kr.x - fj.baseOffsetX;
          tz = kr.isBlack ? 0.58 : 0.94;
          ty = kr.isBlack ? 0.68 : 0.56;
        }
      }

      hand.root.position.x = THREE.MathUtils.damp(hand.root.position.x, tx, 11, dt);
      hand.root.position.y = THREE.MathUtils.damp(hand.root.position.y, ty, 11, dt);
      hand.root.position.z = THREE.MathUtils.damp(hand.root.position.z, tz, 11, dt);

      ([1, 2, 3, 4, 5] as FingerNumber[]).forEach((fn) => {
        const fj = hand.fingers[fn];
        fj.boneGroup.visible = showSkeleton;
        fj.distBone.visible = showSkeleton;
        const isActive = activeFinger === fn && targetMidi !== null;
        const targetCurl = isActive ? 0.34 : 0.04;
        fj.curl = THREE.MathUtils.damp(fj.curl, targetCurl, 14, dt);
        fj.root.rotation.x = -fj.curl * 0.52;
        fj.distal.rotation.x = -fj.curl * 0.85;
        fj.tipMat.emissiveIntensity = THREE.MathUtils.damp(
          fj.tipMat.emissiveIntensity,
          isActive ? 1.15 : 0.32,
          12,
          dt
        );
        fj.tipMat.opacity = THREE.MathUtils.damp(
          fj.tipMat.opacity,
          isActive ? 0.92 : showSkeleton ? 0.68 : 0.8,
          12,
          dt
        );
      });
    };

    // Animation loop paced properly for both GPU and software WebGL
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const s = stateRef.current;

      // Trigger smooth camera transition on preset change
      if (s.cameraTrigger !== lastCamTriggerRef.current) {
        lastCamTriggerRef.current = s.cameraTrigger;
        camAnimating = true;
      }

      if (camAnimating) {
        const p = CAMERA_PRESETS[s.cameraPreset];
        _targetPos.set(p.pos[0], p.pos[1], p.pos[2]);
        _targetLook.set(p.target[0], p.target[1], p.target[2]);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 6.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 6.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 6.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6.5, dt);
        if (
          camera.position.distanceTo(_targetPos) < 0.025 &&
          controls.target.distanceTo(_targetLook) < 0.025
        ) {
          camAnimating = false;
        }
      }
      controls.update();

      // Update 61 keys (rotation + target/active/wrong glow color)
      const targetColorHex = FINGER_INFO[s.targetFinger]?.color ?? '#f59e0b';
      assembly.keys.forEach((kr) => {
        const isActive = s.activeKeys.has(kr.midi);
        const isTarget = s.targetMidi === kr.midi;
        const isChord = s.targetChordMidis.includes(kr.midi);
        const isWrong = s.wrongMidi === kr.midi;

        kr.targetAngle = isActive ? (kr.isBlack ? 0.075 : 0.068) : 0;
        kr.currentAngle = THREE.MathUtils.damp(kr.currentAngle, kr.targetAngle, 22, dt);
        kr.pivot.rotation.x = kr.currentAngle;

        if (isWrong) {
          _colorTmp.set('#ef4444');
          _emissiveTmp.set('#b91c1c');
          kr.bodyMat.color.lerp(_colorTmp, 0.45);
          kr.bodyMat.emissive.copy(_emissiveTmp);
          kr.bodyMat.emissiveIntensity = 0.65;
        } else if (isActive) {
          _colorTmp.set('#ff6a00');
          _emissiveTmp.set('#c2410c');
          kr.bodyMat.color.lerp(_colorTmp, 0.55);
          kr.bodyMat.emissive.copy(_emissiveTmp);
          kr.bodyMat.emissiveIntensity = 0.48;
        } else if (isTarget) {
          _colorTmp.set(targetColorHex);
          _emissiveTmp.set(targetColorHex);
          kr.bodyMat.color.lerp(_colorTmp, 0.42);
          kr.bodyMat.emissive.copy(_emissiveTmp);
          kr.bodyMat.emissiveIntensity = 0.35;
        } else if (isChord) {
          _colorTmp.set('#00d2ff');
          _emissiveTmp.set('#0284c7');
          kr.bodyMat.color.lerp(_colorTmp, 0.34);
          kr.bodyMat.emissive.copy(_emissiveTmp);
          kr.bodyMat.emissiveIntensity = 0.28;
        } else {
          kr.bodyMat.color.lerp(kr.baseColor, 0.25);
          kr.bodyMat.emissive.setHex(0x000000);
          kr.bodyMat.emissiveIntensity = 0;
        }
      });

      // Update panel button press animations & highlight inspected control
      assembly.controls.forEach((ctrl) => {
        if (ctrl.id !== 'volume' && !ctrl.id.startsWith('port-')) {
          ctrl.pressedAmount = THREE.MathUtils.damp(ctrl.pressedAmount, 0, 14, dt);
          ctrl.mesh.position.y = ctrl.restY - ctrl.pressedAmount * 0.025;
        }
        const isInspected = s.inspectedControlId === ctrl.id;
        ctrl.mat.emissive.setHex(isInspected ? 0x10b981 : 0x000000);
        ctrl.mat.emissiveIntensity = isInspected ? 0.55 : 0;
      });

      // Target key glow beam
      if (s.showGlowBeams && s.targetMidi !== null) {
        const kr = assembly.keys.get(s.targetMidi);
        if (kr) {
          assembly.glowBeam.visible = true;
          assembly.glowBeam.position.set(kr.x, 1.05, kr.isBlack ? 0.52 : 0.98);
          const bMat = assembly.glowBeam.material as THREE.MeshBasicMaterial;
          bMat.color.set(targetColorHex);
        } else {
          assembly.glowBeam.visible = false;
        }
      } else {
        assembly.glowBeam.visible = false;
      }

      // Left-hand chord glow beams
      for (let i = 0; i < assembly.chordBeams.length; i++) {
        const cm = s.targetChordMidis[i];
        const beam = assembly.chordBeams[i];
        if (s.showGlowBeams && cm !== undefined) {
          const kr = assembly.keys.get(cm);
          if (kr) {
            beam.visible = true;
            beam.position.set(kr.x, 0.9, kr.isBlack ? 0.52 : 0.98);
          } else {
            beam.visible = false;
          }
        } else {
          beam.visible = false;
        }
      }

      // Inspected hardware control glow beam
      if (s.showGlowBeams && s.inspectedControlId) {
        const ctrl = assembly.controls.get(s.inspectedControlId);
        if (ctrl && !ctrl.id.startsWith('port-')) {
          assembly.buttonBeam.visible = true;
          assembly.buttonBeam.position.set(ctrl.worldPos.x, ctrl.restY + 0.8, ctrl.worldPos.z);
        } else {
          assembly.buttonBeam.visible = false;
        }
      } else {
        assembly.buttonBeam.visible = false;
      }

      // Articulated 3D hands
      const leftTarget = s.targetChordMidis[0] ?? null;
      const rightPressed = Array.from(s.activeKeys).find((m) => m >= 58) ?? null;
      const leftPressed = Array.from(s.activeKeys).find((m) => m < 58) ?? null;
      updateHand(
        assembly.hands.R,
        s.targetMidi ?? rightPressed,
        s.targetMidi !== null ? s.targetFinger : rightPressed !== null ? 2 : null,
        dt,
        s.handsMode
      );
      updateHand(
        assembly.hands.L,
        leftTarget ?? leftPressed,
        leftTarget !== null ? 5 : leftPressed !== null ? 3 : null,
        dt,
        s.handsMode
      );

      // Crossover arc arrows
      assembly.updateCrossoverArc(
        s.prevMidi,
        s.targetMidi,
        s.crossoverKind,
        s.showCrossoverArcs
      );

      // Falling 3D note highway
      assembly.updateFallingNotes(s.fallingNotes, s.playheadBeat, s.showHighway);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      assembly.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      assemblyRef.current = null;
    };
  }, []);

  if (webglLost) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#090b0e] text-slate-300">
        <div className="max-w-md border border-white/10 bg-[#12161d] p-6 text-center">
          <p className="font-display text-base font-semibold text-white">3D Viewport Paused</p>
          <p className="mt-2 text-sm text-slate-400">
            WebGL context was lost. Refresh the studio to restore the 3D Yamaha PSR-E213 view.
          </p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="h-full w-full select-none touch-none" />;
}
