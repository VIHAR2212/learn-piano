import * as THREE from 'three';
import {
  BLACK_KEY_HEIGHT,
  BLACK_KEY_LENGTH,
  BLACK_KEY_WIDTH,
  CrossoverKind,
  FINGER_INFO,
  FingerNumber,
  HandSide,
  KEY_SPECS,
  KEYBED_TOTAL_WIDTH,
  LabelMode,
  PANEL_CONTROLS,
  ScaleMode,
  WHITE_KEY_HEIGHT,
  WHITE_KEY_LENGTH,
  WHITE_KEY_WIDTH,
} from './constants';
import {
  createBrandPlateTexture,
  createBrushedChassisTexture,
  createButtonCapTexture,
  createContactShadowTexture,
  createDeskWoodTexture,
  createKeyLabelTexture,
  createLegendBandTexture,
  createRearPortPlateTexture,
  createSilverFaceplateTexture,
  createSpeakerGrilleTexture,
  LcdCanvasController,
} from './threeTextures';

export interface KeyRuntime {
  midi: number;
  isBlack: boolean;
  x: number;
  pivot: THREE.Group;
  bodyMat: THREE.MeshPhysicalMaterial;
  labelMesh: THREE.Mesh;
  labelMat: THREE.MeshBasicMaterial;
  currentAngle: number;
  targetAngle: number;
  baseColor: THREE.Color;
}

export interface ControlRuntime {
  id: string;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  restY: number;
  pressedAmount: number;
  worldPos: THREE.Vector3;
}

export interface FingerJoint {
  number: FingerNumber;
  root: THREE.Group;
  boneGroup: THREE.Group;
  distal: THREE.Group;
  distBone: THREE.Mesh;
  tipMat: THREE.MeshStandardMaterial;
  baseOffsetX: number;
  baseLength: number;
  curl: number;
}

export interface HandRig {
  side: HandSide;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  fingers: Record<FingerNumber, FingerJoint>;
  targetX: number;
  targetY: number;
  targetZ: number;
  activeFinger: FingerNumber | null;
  restingX: number;
}

export interface FallingNoteItem {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  isChord: boolean;
  finger: FingerNumber;
}

export interface PsrE213Assembly {
  root: THREE.Group;
  keys: Map<number, KeyRuntime>;
  controls: Map<string, ControlRuntime>;
  raycastTargets: THREE.Object3D[];
  lcd: LcdCanvasController;
  hands: { L: HandRig; R: HandRig };
  glowBeam: THREE.Mesh;
  chordBeams: THREE.Mesh[];
  buttonBeam: THREE.Mesh;
  crossoverGroup: THREE.Group;
  highwayGroup: THREE.Group;
  updateLabels: (scale: ScaleMode, labelMode: LabelMode) => void;
  updateFallingNotes: (
    notes: FallingNoteItem[],
    playheadBeat: number,
    visible: boolean
  ) => void;
  updateCrossoverArc: (
    fromMidi: number | null,
    toMidi: number | null,
    kind: CrossoverKind | undefined,
    visible: boolean
  ) => void;
  setVolumeKnobAngle: (normalized: number) => void;
  dispose: () => void;
}

const WHITE_KEY_PIVOT_Z = -0.02;
const KEY_TOP_Y = 0.255;

export function buildPsrE213(maxAnisotropy: number): PsrE213Assembly {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const raycastTargets: THREE.Object3D[] = [];

  // ── 1. Obsidian Studio Surface & Contact Shadow Grounding ─────────────
  const deskTex = track(createDeskWoodTexture(maxAnisotropy));
  const deskGeo = track(new THREE.BoxGeometry(28, 0.22, 18));
  const deskMat = track(
    new THREE.MeshStandardMaterial({
      map: deskTex,
      roughness: 0.85,
      metalness: 0.06,
    })
  );
  const desk = new THREE.Mesh(deskGeo, deskMat);
  desk.position.set(0, -0.11, 0);
  desk.receiveShadow = true;
  root.add(desk);

  const shadowTex = track(createContactShadowTexture());
  const shadowGeo = track(new THREE.PlaneGeometry(11.6, 4.8));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.004, -0.18);
  root.add(contactShadow);

  // Rubber feet under PSR-E213 chassis
  const footGeo = track(new THREE.CylinderGeometry(0.16, 0.19, 0.06, 16));
  const footMat = track(new THREE.MeshStandardMaterial({ color: 0x090a0d, roughness: 0.92 }));
  [
    [-4.1, 0.03, -1.25],
    [4.1, 0.03, -1.25],
    [-4.1, 0.03, 1.0],
    [4.1, 0.03, 1.0],
  ].forEach(([fx, fy, fz]) => {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(fx, fy, fz);
    foot.castShadow = true;
    foot.receiveShadow = true;
    root.add(foot);
  });

  // ── 2. Authentic Yamaha PSR-E213 Chassis + Brushed Silver-Blue Faceplate ─
  const bodyTex = track(createBrushedChassisTexture('#171a20', 0.02, maxAnisotropy));
  const silverFaceplateTex = track(createSilverFaceplateTexture(maxAnisotropy));
  const legendBandTex = track(createLegendBandTexture(maxAnisotropy));
  const speakerTex = track(createSpeakerGrilleTexture(maxAnisotropy));

  const chassisMat = track(
    new THREE.MeshStandardMaterial({
      map: bodyTex,
      roughness: 0.54,
      metalness: 0.16,
    })
  );
  const silverFasciaMat = track(
    new THREE.MeshStandardMaterial({
      map: silverFaceplateTex,
      roughness: 0.46,
      metalness: 0.24,
    })
  );
  const silverEdgeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8f9caa,
      roughness: 0.48,
      metalness: 0.22,
    })
  );
  const endCheekMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x101216,
      roughness: 0.62,
      metalness: 0.12,
    })
  );

  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const totalW = KEYBED_TOTAL_WIDTH + 1.02;

  // Lower deck base under keys
  const baseGeo = track(new THREE.BoxGeometry(totalW, 0.16, 2.86));
  const baseMesh = new THREE.Mesh(baseGeo, chassisMat);
  baseMesh.position.set(0, 0.12, -0.09);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  chassisGroup.add(baseMesh);

  // Rear upper control deck housing
  const rearDeckGeo = track(new THREE.BoxGeometry(totalW, 0.38, 1.54));
  const rearDeck = new THREE.Mesh(rearDeckGeo, chassisMat);
  rearDeck.position.set(0, 0.35, -0.8);
  rearDeck.castShadow = true;
  rearDeck.receiveShadow = true;
  chassisGroup.add(rearDeck);

  // Brushed silver-blue inverted-trapezoid faceplate base
  const trapShape = new THREE.Shape();
  trapShape.moveTo(-3.66, -0.62);
  trapShape.lineTo(3.66, -0.62);
  trapShape.lineTo(3.48, 0.62);
  trapShape.lineTo(-3.48, 0.62);
  trapShape.closePath();
  const trapGeo = track(
    new THREE.ExtrudeGeometry(trapShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.018,
      bevelSegments: 2,
    })
  );
  trapGeo.rotateX(-Math.PI / 2);
  const trapBase = new THREE.Mesh(trapGeo, silverEdgeMat);
  trapBase.position.set(0, 0.525, -0.6);
  trapBase.rotation.x = 0.045;
  trapBase.receiveShadow = true;
  chassisGroup.add(trapBase);

  // High-res printed silver-blue silkscreen overlay
  const fasciaGeo = track(new THREE.PlaneGeometry(7.24, 1.16));
  const fascia = new THREE.Mesh(fasciaGeo, silverFasciaMat);
  fascia.position.set(0, 0.573, -0.6);
  fascia.rotation.x = -Math.PI / 2 + 0.045;
  fascia.receiveShadow = true;
  chassisGroup.add(fascia);

  // Top dark slate-grey Legend Band (#3B4350) positioned cleanly above silver faceplate
  const legendGeo = track(new THREE.PlaneGeometry(7.05, 0.24));
  const legendMat = track(
    new THREE.MeshStandardMaterial({
      map: legendBandTex,
      roughness: 0.55,
      metalness: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const legendBand = new THREE.Mesh(legendGeo, legendMat);
  legendBand.position.set(0, 0.606, -1.29);
  legendBand.rotation.x = -Math.PI / 2 + 0.045;
  chassisGroup.add(legendBand);

  // Decorative front red felt strip behind key tops
  const feltGeo = track(new THREE.BoxGeometry(KEYBED_TOTAL_WIDTH + 0.04, 0.03, 0.045));
  const feltMat = track(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.95 }));
  const feltStrip = new THREE.Mesh(feltGeo, feltMat);
  feltStrip.position.set(0, 0.34, -0.025);
  chassisGroup.add(feltStrip);

  // Slim matte dark charcoal front lip + proportional YAMAHA nameplate cleanly above black keys
  const bridgeGeo = track(new THREE.BoxGeometry(totalW - 0.65, 0.1, 0.016));
  const bridgeMesh = new THREE.Mesh(bridgeGeo, endCheekMat);
  bridgeMesh.position.set(0, 0.495, -0.025);
  chassisGroup.add(bridgeMesh);

  const brandTex = track(createBrandPlateTexture(maxAnisotropy));
  const brandGeo = track(new THREE.PlaneGeometry(0.72, 0.10));
  const brandMat = track(new THREE.MeshBasicMaterial({ map: brandTex, toneMapped: false }));
  const brandMesh = new THREE.Mesh(brandGeo, brandMat);
  brandMesh.position.set(0, 0.495, -0.014);
  chassisGroup.add(brandMesh);

  // Sculpted side cheeks
  const cheekShape = new THREE.Shape();
  cheekShape.moveTo(0, 0.04);
  cheekShape.lineTo(2.86, 0.04);
  cheekShape.lineTo(2.86, 0.25);
  cheekShape.lineTo(1.52, 0.56);
  cheekShape.lineTo(0.18, 0.56);
  cheekShape.quadraticCurveTo(0, 0.54, 0, 0.36);
  cheekShape.closePath();

  const cheekGeo = track(
    new THREE.ExtrudeGeometry(cheekShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.035,
      bevelSegments: 3,
    })
  );
  cheekGeo.rotateY(-Math.PI / 2);

  const leftCheek = new THREE.Mesh(cheekGeo, endCheekMat);
  leftCheek.position.set(-totalW / 2 + 0.44, 0, -1.52);
  leftCheek.castShadow = true;
  leftCheek.receiveShadow = true;
  chassisGroup.add(leftCheek);

  const rightCheek = new THREE.Mesh(cheekGeo, endCheekMat);
  rightCheek.position.set(totalW / 2, 0, -1.52);
  rightCheek.castShadow = true;
  rightCheek.receiveShadow = true;
  chassisGroup.add(rightCheek);

  // Left & Right stereo 12cm speaker housings with dark perforated grille
  const speakerMat = track(
    new THREE.MeshStandardMaterial({
      map: speakerTex,
      roughness: 0.72,
      metalness: 0.16,
    })
  );
  const speakerGeo = track(new THREE.BoxGeometry(1.18, 0.06, 1.14));
  const rimGeo = track(new THREE.BoxGeometry(1.26, 0.04, 1.22));
  const rimMat = track(new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.45, metalness: 0.28 }));

  [-4.02, 4.02].forEach((sx) => {
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(sx, 0.54, -0.78);
    chassisGroup.add(rim);

    const grille = new THREE.Mesh(speakerGeo, speakerMat);
    grille.position.set(sx, 0.56, -0.78);
    grille.castShadow = true;
    grille.receiveShadow = true;
    chassisGroup.add(grille);
  });

  // Kept Detachable Music Rest — dark matte obsidian so falling 3D bars & top HUD pop clearly
  const restFrameGeo = track(new THREE.BoxGeometry(4.4, 1.38, 0.045));
  const restMat = track(new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.72, metalness: 0.14 }));
  const restLedgeGeo = track(new THREE.BoxGeometry(4.4, 0.055, 0.22));
  const restGroup = new THREE.Group();
  restGroup.position.set(0, 0.56, -1.48);
  restGroup.rotation.x = -0.32;
  const restBoard = new THREE.Mesh(restFrameGeo, restMat);
  restBoard.position.set(0, 0.69, -0.02);
  restBoard.castShadow = true;
  restBoard.receiveShadow = true;
  const restLedge = new THREE.Mesh(restLedgeGeo, restMat);
  restLedge.position.set(0, 0.05, 0.09);
  restGroup.add(restBoard, restLedge);
  const ribGeo = track(new THREE.BoxGeometry(0.06, 1.18, 0.06));
  const ribMat = track(new THREE.MeshStandardMaterial({ color: 0x202530, roughness: 0.48, metalness: 0.28 }));
  [-1.58, 0, 1.58].forEach((rx) => {
    const rib = new THREE.Mesh(ribGeo, ribMat);
    rib.position.set(rx, 0.71, -0.015);
    restGroup.add(rib);
  });
  chassisGroup.add(restGroup);

  // ── 3. Recessed Olive-Sage Monochrome Yamaha LCD Screen (#7A8B66) ──────
  const lcd = new LcdCanvasController(maxAnisotropy);
  track(lcd);

  const bezelGeo = track(new THREE.BoxGeometry(2.14, 0.05, 0.74));
  const bezelMat = track(new THREE.MeshStandardMaterial({ color: 0x0e1015, roughness: 0.28, metalness: 0.4 }));
  const bezel = new THREE.Mesh(bezelGeo, bezelMat);
  bezel.position.set(-0.34, 0.578, -0.78);
  bezel.rotation.x = 0.045;
  chassisGroup.add(bezel);

  const screenGeo = track(new THREE.PlaneGeometry(1.92, 0.58));
  const screenMat = track(
    new THREE.MeshBasicMaterial({
      map: lcd.texture,
      toneMapped: false,
    })
  );
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(-0.34, 0.606, -0.78);
  screen.rotation.x = -Math.PI / 2 + 0.045;
  chassisGroup.add(screen);

  // ── 4. Rear Panel Interface Plate & 5-Pin DIN / 1/4" Ports ────────────
  const rearPlateTex = track(createRearPortPlateTexture(maxAnisotropy));
  const rearPlateGeo = track(new THREE.PlaneGeometry(5.8, 0.46));
  const rearPlateMat = track(new THREE.MeshBasicMaterial({ map: rearPlateTex }));
  const rearPlate = new THREE.Mesh(rearPlateGeo, rearPlateMat);
  rearPlate.position.set(-0.4, 0.33, -1.575);
  rearPlate.rotation.y = Math.PI;
  chassisGroup.add(rearPlate);

  // ── 5. 34 Interactive Front-Panel Buttons + Volume Knob + 5 Rear Ports ─
  const controls = new Map<string, ControlRuntime>();
  let volumeKnobMesh: THREE.Mesh | null = null;

  // Authentic PSR-E213 color overrides to match the silver-blue faceplate
  const COLOR_OVERRIDE: Record<string, string> = {
    power: '#C8CDD6',
    demo: '#C8CDD6',
    'yes-listen': '#2563EB',
    'yes-timing': '#2563EB',
    'yes-waiting': '#2563EB',
    'chord-dict': '#2563EB',
    'ab-repeat': '#D4D8E0',
    rew: '#D4D8E0',
    ff: '#D4D8E0',
    pause: '#D4D8E0',
    'start-stop': '#161920',
    acmp: '#D4D8E0',
    'sync-start': '#D4D8E0',
    'intro-ending': '#D4D8E0',
    'main-fill': '#D4D8E0',
    metronome: '#D4D8E0',
    'tempo-down': '#D4D8E0',
    'tempo-up': '#D4D8E0',
    function: '#C8CDD6',
    song: '#D4D8E0',
    voice: '#D4D8E0',
    style: '#D4D8E0',
    'portable-grand': '#FF6A00',
    'sound-fx': '#1F242E',
  };

  for (const spec of PANEL_CONTROLS) {
    const isPort = spec.shape === 'port';
    const isKnob = spec.shape === 'knob';
    const btnColor = COLOR_OVERRIDE[spec.id] ?? (spec.group === 'numpad' ? '#C8CDD6' : spec.color);

    if (isPort) {
      const mat = track(
        new THREE.MeshStandardMaterial({
          color: spec.id === 'port-midi-out' ? 0x38bdf8 : spec.id === 'port-midi-in' ? 0xff6a00 : 0x94a3b8,
          roughness: 0.32,
          metalness: 0.72,
        })
      );
      const geo = track(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 20));
      geo.rotateX(Math.PI / 2);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(spec.x, spec.y ?? 0.22, spec.z);
      mesh.userData = { kind: 'control', controlId: spec.id };
      mesh.layers.enable(1);
      chassisGroup.add(mesh);
      raycastTargets.push(mesh);

      const boreGeo = track(new THREE.CylinderGeometry(0.052, 0.052, 0.088, 16));
      boreGeo.rotateX(Math.PI / 2);
      const boreMat = track(new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.9 }));
      const bore = new THREE.Mesh(boreGeo, boreMat);
      bore.position.copy(mesh.position);
      chassisGroup.add(bore);

      if (spec.id.includes('midi')) {
        const pinGeo = track(new THREE.CylinderGeometry(0.009, 0.009, 0.095, 8));
        pinGeo.rotateX(Math.PI / 2);
        const pinMat = track(new THREE.MeshStandardMaterial({ color: 0xd4a44d, metalness: 0.9, roughness: 0.25 }));
        for (let i = 0; i < 5; i++) {
          const ang = Math.PI * 0.15 + (i / 4) * Math.PI * 0.7;
          const pin = new THREE.Mesh(pinGeo, pinMat);
          pin.position.set(
            spec.x + Math.cos(ang) * 0.032,
            (spec.y ?? 0.22) + Math.sin(ang) * 0.032,
            spec.z
          );
          chassisGroup.add(pin);
        }
      }

      controls.set(spec.id, {
        id: spec.id,
        mesh,
        mat,
        restY: spec.y ?? 0.22,
        pressedAmount: 0,
        worldPos: new THREE.Vector3(spec.x, spec.y ?? 0.22, spec.z),
      });
    } else if (isKnob) {
      const mat = track(
        new THREE.MeshStandardMaterial({
          color: 0x1e222b,
          roughness: 0.35,
          metalness: 0.32,
        })
      );
      const geo = track(new THREE.CylinderGeometry(0.125, 0.145, 0.14, 24));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(spec.x, 0.64, spec.z);
      mesh.castShadow = true;
      mesh.userData = { kind: 'control', controlId: spec.id };
      mesh.layers.enable(1);
      const notchGeo = track(new THREE.BoxGeometry(0.022, 0.02, 0.08));
      const notchMat = track(new THREE.MeshBasicMaterial({ color: 0xf3f4f6 }));
      const notch = new THREE.Mesh(notchGeo, notchMat);
      notch.position.set(0, 0.072, -0.045);
      mesh.add(notch);

      chassisGroup.add(mesh);
      raycastTargets.push(mesh);
      volumeKnobMesh = mesh;

      controls.set(spec.id, {
        id: spec.id,
        mesh,
        mat,
        restY: 0.64,
        pressedAmount: 0,
        worldPos: new THREE.Vector3(spec.x, 0.64, spec.z),
      });
    } else {
      const isRoundBtn = spec.id === 'portable-grand' || spec.id === 'start-stop' || spec.id === 'sound-fx';
      const capTex = track(createButtonCapTexture(spec.shortLabel, btnColor, maxAnisotropy, isRoundBtn));
      const sideMat = track(
        new THREE.MeshStandardMaterial({
          color: btnColor,
          roughness: 0.38,
          metalness: 0.16,
        })
      );
      const topMat = track(
        new THREE.MeshStandardMaterial({
          map: capTex,
          roughness: 0.34,
          metalness: 0.14,
        })
      );

      const restY = 0.598 - (spec.z + 0.58) * 0.045;
      let mesh: THREE.Mesh;

      if (isRoundBtn) {
        const radius = spec.id === 'portable-grand' ? 0.115 : 0.125;
        const geo = track(new THREE.CylinderGeometry(radius, radius * 1.04, 0.055, 22));
        mesh = new THREE.Mesh(geo, [sideMat, sideMat, sideMat]);
        // Mount upright circular label cap directly facing player camera so text is never rotated
        const discGeo = track(new THREE.CircleGeometry(radius * 0.96, 24));
        const disc = new THREE.Mesh(discGeo, topMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 0.0285;
        mesh.add(disc);
        // Signature silver ring under START/STOP
        if (spec.id === 'start-stop') {
          const ringGeo = track(new THREE.RingGeometry(0.135, 0.175, 28));
          const ringMat = track(
            new THREE.MeshStandardMaterial({
              color: 0xd8dee9,
              metalness: 0.72,
              roughness: 0.22,
              side: THREE.DoubleSide,
            })
          );
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.rotation.x = -Math.PI / 2 + 0.045;
          ring.position.set(spec.x, restY - 0.014, spec.z);
          chassisGroup.add(ring);
        }
      } else {
        const geo = track(new THREE.BoxGeometry(spec.w, 0.05, spec.d));
        mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      }

      mesh.position.set(spec.x, restY, spec.z);
      mesh.rotation.x = 0.045;
      mesh.castShadow = true;
      mesh.userData = { kind: 'control', controlId: spec.id };
      mesh.layers.enable(1);
      chassisGroup.add(mesh);
      raycastTargets.push(mesh);

      controls.set(spec.id, {
        id: spec.id,
        mesh,
        mat: topMat,
        restY,
        pressedAmount: 0,
        worldPos: new THREE.Vector3(spec.x, restY, spec.z),
      });
    }
  }

  // ── 6. 61 Individually Articulated Keys (Warm Ivory + Satin Ebony) ────
  const keys = new Map<number, KeyRuntime>();
  const whiteGeo = track(new THREE.BoxGeometry(WHITE_KEY_WIDTH, WHITE_KEY_HEIGHT, WHITE_KEY_LENGTH));
  const blackGeo = track(new THREE.BoxGeometry(BLACK_KEY_WIDTH, BLACK_KEY_HEIGHT, BLACK_KEY_LENGTH));
  const whiteLabelGeo = track(new THREE.PlaneGeometry(WHITE_KEY_WIDTH * 0.94, 0.42));
  const blackLabelGeo = track(new THREE.PlaneGeometry(BLACK_KEY_WIDTH * 0.95, 0.34));

  for (const spec of KEY_SPECS) {
    const pivot = new THREE.Group();
    pivot.position.set(spec.x, spec.isBlack ? KEY_TOP_Y + 0.12 : KEY_TOP_Y, WHITE_KEY_PIVOT_Z);

    // Warm ivory white (#DDDCD5) & satin ebony black (#161920)
    const baseColor = new THREE.Color(spec.isBlack ? 0x161920 : 0xdddcd5);
    const bodyMat = track(
      new THREE.MeshPhysicalMaterial({
        color: baseColor.clone(),
        roughness: spec.isBlack ? 0.3 : 0.22,
        metalness: spec.isBlack ? 0.08 : 0.02,
        clearcoat: spec.isBlack ? 0.4 : 0.72,
        clearcoatRoughness: spec.isBlack ? 0.26 : 0.16,
      })
    );

    const mesh = new THREE.Mesh(spec.isBlack ? blackGeo : whiteGeo, bodyMat);
    mesh.position.set(
      0,
      spec.isBlack ? 0 : -WHITE_KEY_HEIGHT / 2 + 0.06,
      spec.isBlack ? BLACK_KEY_LENGTH / 2 : WHITE_KEY_LENGTH / 2
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { kind: 'key', midi: spec.midi };
    mesh.layers.enable(1);
    pivot.add(mesh);
    raycastTargets.push(mesh);

    const labelTex = track(createKeyLabelTexture(spec.midi, spec.isBlack, 'kali1', 'dual', maxAnisotropy));
    const labelMat = track(
      new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const labelMesh = new THREE.Mesh(spec.isBlack ? blackLabelGeo : whiteLabelGeo, labelMat);
    labelMesh.rotation.x = -Math.PI / 2;
    if (spec.isBlack) {
      labelMesh.position.set(0, BLACK_KEY_HEIGHT / 2 + 0.0025, BLACK_KEY_LENGTH - 0.19);
    } else {
      labelMesh.position.set(0, 0.062, WHITE_KEY_LENGTH - 0.24);
    }
    pivot.add(labelMesh);

    root.add(pivot);

    keys.set(spec.midi, {
      midi: spec.midi,
      isBlack: spec.isBlack,
      x: spec.x,
      pivot,
      bodyMat,
      labelMesh,
      labelMat,
      currentAngle: 0,
      targetAngle: 0,
      baseColor,
    });
  }

  // ── 7. 3D Glow Beams (Subtle Target Key + Chord + Inspected Button) ───
  const beamGeo = track(new THREE.CylinderGeometry(0.085, 0.12, 1.32, 16, 1, true));
  const glowBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff6a00,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const glowBeam = new THREE.Mesh(beamGeo, glowBeamMat);
  glowBeam.position.set(0, 1.05, 0.92);
  glowBeam.visible = false;
  root.add(glowBeam);

  const chordBeams: THREE.Mesh[] = [];
  const chordBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x00d2ff,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(beamGeo, chordBeamMat);
    m.scale.set(0.8, 0.72, 0.8);
    m.visible = false;
    root.add(m);
    chordBeams.push(m);
  }

  const buttonBeamGeo = track(new THREE.CylinderGeometry(0.12, 0.16, 1.4, 16, 1, true));
  const buttonBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const buttonBeam = new THREE.Mesh(buttonBeamGeo, buttonBeamMat);
  buttonBeam.visible = false;
  root.add(buttonBeam);

  // ── 8. Sleek Semi-Transparent Smoked-Carbon 3D Hands (Keys Stay Clear!) ─
  const createFingerNumberSprite = (num: FingerNumber, colorCss: string): THREE.Sprite => {
    const nc = document.createElement('canvas');
    nc.width = 64;
    nc.height = 64;
    const nctx = nc.getContext('2d')!;
    nctx.fillStyle = colorCss;
    nctx.beginPath();
    nctx.arc(32, 32, 26, 0, Math.PI * 2);
    nctx.fill();
    nctx.strokeStyle = '#FFFFFF';
    nctx.lineWidth = 4;
    nctx.stroke();
    nctx.fillStyle = '#FFFFFF';
    nctx.font = '700 34px "IBM Plex Mono", monospace';
    nctx.textAlign = 'center';
    nctx.textBaseline = 'middle';
    nctx.fillText(String(num), 32, 34);
    const nTex = track(new THREE.CanvasTexture(nc));
    nTex.colorSpace = THREE.SRGBColorSpace;
    const mat = track(new THREE.SpriteMaterial({ map: nTex, transparent: true, depthTest: false, opacity: 0.92 }));
    const sp = new THREE.Sprite(mat);
    sp.scale.set(0.16, 0.16, 1);
    return sp;
  };

  const buildHandRig = (side: HandSide): HandRig => {
    const handGroup = new THREE.Group();
    const bodyGroup = new THREE.Group();
    handGroup.add(bodyGroup);

    // Ghosted smoked-carbon translucent material so dual Western+Sargam key labels remain readable underneath
    const carbonMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1b1f28,
        roughness: 0.25,
        metalness: 0.28,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      })
    );
    const wristMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x131720,
        roughness: 0.32,
        metalness: 0.25,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      })
    );

    // Sculpted flattened ellipsoid palm (sleek, low profile, never blocks keys)
    const palmGeo = track(new THREE.SphereGeometry(0.42, 18, 14));
    const palm = new THREE.Mesh(palmGeo, carbonMat);
    palm.scale.set(1.06, 0.19, 0.8);
    palm.position.set(0, 0.14, 0.56);
    bodyGroup.add(palm);

    // Slim flattened wrist silhouette
    const wristGeo = track(new THREE.CylinderGeometry(0.22, 0.25, 0.38, 14));
    wristGeo.rotateX(Math.PI / 2);
    const wrist = new THREE.Mesh(wristGeo, wristMat);
    wrist.scale.set(1.18, 0.3, 1.0);
    wrist.position.set(0, 0.12, 0.94);
    bodyGroup.add(wrist);

    const fingerSpecs: Array<{ num: FingerNumber; offsetX: number; length: number; radius: number; zOff: number }> =
      side === 'R'
        ? [
            { num: 1, offsetX: -0.36, length: 0.42, radius: 0.036, zOff: 0.38 },
            { num: 2, offsetX: -0.18, length: 0.56, radius: 0.032, zOff: 0.24 },
            { num: 3, offsetX: 0.0, length: 0.62, radius: 0.033, zOff: 0.21 },
            { num: 4, offsetX: 0.18, length: 0.56, radius: 0.031, zOff: 0.24 },
            { num: 5, offsetX: 0.35, length: 0.45, radius: 0.028, zOff: 0.3 },
          ]
        : [
            { num: 5, offsetX: -0.35, length: 0.45, radius: 0.028, zOff: 0.3 },
            { num: 4, offsetX: -0.18, length: 0.56, radius: 0.031, zOff: 0.24 },
            { num: 3, offsetX: 0.0, length: 0.62, radius: 0.033, zOff: 0.21 },
            { num: 2, offsetX: 0.18, length: 0.56, radius: 0.032, zOff: 0.24 },
            { num: 1, offsetX: 0.36, length: 0.42, radius: 0.036, zOff: 0.38 },
          ];

    const fingers = {} as Record<FingerNumber, FingerJoint>;
    for (const fs of fingerSpecs) {
      const fInfo = FINGER_INFO[fs.num];
      const fRoot = new THREE.Group();
      fRoot.position.set(fs.offsetX, 0.16, fs.zOff);

      const boneGroup = new THREE.Group();
      fRoot.add(boneGroup);

      // Knuckle sphere
      const knuckGeo = track(new THREE.SphereGeometry(fs.radius * 1.15, 10, 10));
      boneGroup.add(new THREE.Mesh(knuckGeo, carbonMat));

      // Slim proximal phalanx
      const proxGeo = track(new THREE.CylinderGeometry(fs.radius * 0.85, fs.radius, fs.length * 0.54, 10));
      proxGeo.rotateX(Math.PI / 2);
      const prox = new THREE.Mesh(proxGeo, carbonMat);
      prox.position.set(0, -0.02, -fs.length * 0.27);
      boneGroup.add(prox);

      // Mid joint
      const midJGeo = track(new THREE.SphereGeometry(fs.radius * 0.9, 10, 10));
      const midJ = new THREE.Mesh(midJGeo, carbonMat);
      midJ.position.set(0, -0.04, -fs.length * 0.54);
      boneGroup.add(midJ);

      // Distal joint pivot
      const distal = new THREE.Group();
      distal.position.set(0, -0.04, -fs.length * 0.54);

      const distGeo = track(new THREE.CylinderGeometry(fs.radius * 0.72, fs.radius * 0.85, fs.length * 0.44, 10));
      distGeo.rotateX(Math.PI / 2.6);
      const dist = new THREE.Mesh(distGeo, carbonMat);
      dist.position.set(0, -0.055, -fs.length * 0.18);
      distal.add(dist);

      // Semi-transparent color-coded fingertip capsule + crisp number badge
      const tipMat = track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(fInfo.color),
          emissive: new THREE.Color(fInfo.color),
          emissiveIntensity: 0.45,
          roughness: 0.24,
          metalness: 0.14,
          transparent: true,
          opacity: 0.78,
        })
      );
      const tipGeo = track(new THREE.SphereGeometry(fs.radius * 1.45, 14, 14));
      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.set(0, -0.15, -fs.length * 0.34);
      distal.add(tip);

      const numSprite = createFingerNumberSprite(fs.num, fInfo.color);
      numSprite.position.set(0, -0.04, -fs.length * 0.34);
      distal.add(numSprite);

      fRoot.add(distal);
      handGroup.add(fRoot);

      fingers[fs.num] = {
        number: fs.num,
        root: fRoot,
        boneGroup,
        distal,
        distBone: dist,
        tipMat,
        baseOffsetX: fs.offsetX,
        baseLength: fs.length,
        curl: 0,
      };
    }

    const restingX = side === 'R' ? 0.92 : -1.65;
    handGroup.position.set(restingX, 0.54, 0.98);
    root.add(handGroup);

    return {
      side,
      root: handGroup,
      bodyGroup,
      fingers,
      targetX: restingX,
      targetY: 0.54,
      targetZ: 0.98,
      activeFinger: null,
      restingX,
    };
  };

  const hands = {
    L: buildHandRig('L'),
    R: buildHandRig('R'),
  };

  // ── 9. Crossover Arc Arrow Group (Thumb-Under / Cross-Over) ───────────
  const crossoverGroup = new THREE.Group();
  crossoverGroup.visible = false;
  root.add(crossoverGroup);

  let currentArcKey = '';
  const updateCrossoverArc = (
    fromMidi: number | null,
    toMidi: number | null,
    kind: CrossoverKind | undefined,
    visible: boolean
  ) => {
    if (!visible || !kind || fromMidi === null || toMidi === null) {
      crossoverGroup.visible = false;
      return;
    }
    const key = `${fromMidi}-${toMidi}-${kind}`;
    crossoverGroup.visible = true;
    if (key === currentArcKey) return;
    currentArcKey = key;

    while (crossoverGroup.children.length > 0) {
      const child = crossoverGroup.children[0] as THREE.Mesh;
      crossoverGroup.remove(child);
      child.geometry?.dispose();
      (child.material as THREE.Material)?.dispose();
    }

    const fromKey = keys.get(fromMidi);
    const toKey = keys.get(toMidi);
    if (!fromKey || !toKey) return;

    const isThumbUnder = kind === 'thumb-under';
    const arcColor = isThumbUnder ? 0xff6a00 : 0x00d2ff;
    const zPos = isThumbUnder ? 0.95 : 0.68;
    const peakY = isThumbUnder ? 0.56 : 1.08;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fromKey.x, 0.42, zPos),
      new THREE.Vector3((fromKey.x + toKey.x) / 2, peakY, zPos + (isThumbUnder ? 0.12 : -0.12)),
      new THREE.Vector3(toKey.x, 0.42, zPos),
    ]);

    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.025, 10, false);
    const tubeMat = new THREE.MeshBasicMaterial({ color: arcColor, transparent: true, opacity: 0.92 });
    crossoverGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

    const arrowGeo = new THREE.ConeGeometry(0.064, 0.15, 12);
    const arrowMat = new THREE.MeshBasicMaterial({ color: arcColor });
    const arrow = new THREE.Mesh(arrowGeo, arrowMat);
    arrow.position.set(toKey.x, 0.44, zPos);
    arrow.rotation.x = Math.PI;
    crossoverGroup.add(arrow);
  };

  // ── 10. Falling 3D Note Highway Pool (Kept!) ──────────────────────────
  const highwayGroup = new THREE.Group();
  root.add(highwayGroup);
  const poolSize = 48;
  const notePool: THREE.Mesh[] = [];
  const noteGeo = track(new THREE.BoxGeometry(0.16, 1, 0.12));

  for (let i = 0; i < poolSize; i++) {
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: 0xff6a00,
        emissive: 0xff6a00,
        emissiveIntensity: 0.5,
        roughness: 0.25,
        transparent: true,
        opacity: 0.86,
      })
    );
    const mesh = new THREE.Mesh(noteGeo, mat);
    mesh.visible = false;
    highwayGroup.add(mesh);
    notePool.push(mesh);
  }

  const updateFallingNotes = (
    notes: FallingNoteItem[],
    playheadBeat: number,
    visible: boolean
  ) => {
    if (!visible || notes.length === 0) {
      notePool.forEach((m) => (m.visible = false));
      return;
    }

    const beatsPerUnit = 0.6;
    const hitY = 0.42;
    const maxHeightY = 2.05;
    let poolIdx = 0;

    for (let i = 0; i < notes.length && poolIdx < poolSize; i++) {
      const n = notes[i];
      const dtStart = n.startBeat - playheadBeat;
      const dtEnd = n.startBeat + n.durationBeats - playheadBeat;
      if (dtEnd < -0.15 || dtStart > 4.6) continue;

      const key = keys.get(n.midi);
      if (!key) continue;

      const yBottom = hitY + Math.max(0, dtStart) * beatsPerUnit;
      const yTop = Math.min(hitY + maxHeightY, hitY + Math.max(0.12, dtEnd) * beatsPerUnit);
      const h = Math.max(0.1, yTop - yBottom);
      if (yBottom > hitY + maxHeightY) continue;

      const mesh = notePool[poolIdx++];
      mesh.visible = true;
      mesh.scale.set(key.isBlack ? 0.72 : 1.0, h, 1);
      mesh.position.set(key.x, yBottom + h / 2, key.isBlack ? 0.35 : 0.74);

      const mat = mesh.material as THREE.MeshStandardMaterial;
      const fColor = n.isChord ? '#00D2FF' : FINGER_INFO[n.finger].color;
      mat.color.set(fColor);
      mat.emissive.set(fColor);
      mat.emissiveIntensity = dtStart <= 0.15 && dtEnd >= 0 ? 1.0 : 0.42;
    }

    for (let i = poolIdx; i < poolSize; i++) {
      notePool[i].visible = false;
    }
  };

  const updateLabels = (scale: ScaleMode, labelMode: LabelMode) => {
    keys.forEach((kr) => {
      if (labelMode === 'off') {
        kr.labelMesh.visible = false;
        return;
      }
      kr.labelMesh.visible = true;
      const oldMap = kr.labelMat.map;
      const newTex = createKeyLabelTexture(kr.midi, kr.isBlack, scale, labelMode, maxAnisotropy);
      kr.labelMat.map = newTex;
      kr.labelMat.needsUpdate = true;
      oldMap?.dispose();
    });
  };

  const setVolumeKnobAngle = (normalized: number) => {
    if (!volumeKnobMesh) return;
    volumeKnobMesh.rotation.y = THREE.MathUtils.lerp(2.2, -2.2, Math.max(0, Math.min(1, normalized)));
  };
  setVolumeKnobAngle(0.72);

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    while (crossoverGroup.children.length > 0) {
      const child = crossoverGroup.children[0] as THREE.Mesh;
      crossoverGroup.remove(child);
      child.geometry?.dispose();
      (child.material as THREE.Material)?.dispose();
    }
  };

  return {
    root,
    keys,
    controls,
    raycastTargets,
    lcd,
    hands,
    glowBeam,
    chordBeams,
    buttonBeam,
    crossoverGroup,
    highwayGroup,
    updateLabels,
    updateFallingNotes,
    updateCrossoverArc,
    setVolumeKnobAngle,
    dispose,
  };
}
