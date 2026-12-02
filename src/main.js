import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createOctopusTextures } from './textures.js';
import { OctopusRig } from './octopus.js';
import { EngineeringOverlay } from './overlay.js';
import { MechanicalAudioEngine } from './audio.js';

/**
 * Mode metadata & target kinematic states
 */
export const MODES = {
  HOLDING: {
    id: 'HOLDING',
    title: 'HOLDING',
    subtitle: 'STATION KEEPING  ·  0.0 M/S',
    logMsg: 'SYS-01 // NEUTRAL BUOYANCY · 8-ARM SINUSOIDAL POSTURE ACTIVE',
    state: { mantleOpen: 0, opticsExtend: 0, armR2Explode: 0, fullTeardown: 0, jettingFactor: 0, departingFactor: 0 },
    camPos: [0.15, 1.15, 13.4],
    camTarget: [0, 0.15, 0],
  },
  JETTING: {
    id: 'JETTING',
    title: 'JETTING',
    subtitle: 'VECTOR THRUST  ·  3.4 M/S',
    logMsg: 'SYS-02 // SIPHON JET PROPULSION · MANTLE PITCH −52° · BUNDLED RECOVERY',
    state: { mantleOpen: 0, opticsExtend: 0, armR2Explode: 0, fullTeardown: 0, jettingFactor: 1, departingFactor: 0 },
    camPos: [0.1, 0.55, 12.8],
    camTarget: [-0.2, 0.12, 0],
  },
  OPTICS_OPEN: {
    id: 'OPTICS_OPEN',
    title: 'OPTICS OPEN',
    subtitle: 'TELE-BARREL  ·  +48.0 MM',
    logMsg: 'SYS-03 // STEREO TELE-BARREL EXTENDED · 8-BLADE IRIS DILATED F/1.4',
    state: { mantleOpen: 0, opticsExtend: 1, armR2Explode: 0, fullTeardown: 0, jettingFactor: 0, departingFactor: 0 },
    camPos: [3.15, 1.02, 7.8],
    camTarget: [0.28, 0.42, 0.35],
  },
  MANTLE_OPEN: {
    id: 'MANTLE_OPEN',
    title: 'MANTLE OPEN',
    subtitle: '8 PETALS  ·  CORE EXPOSED',
    logMsg: 'SYS-04 // DORSAL CERAMIC PETALS DEPLOYED 66° · REACTOR MANIFOLD ELEVATED',
    state: { mantleOpen: 1, opticsExtend: 0.25, armR2Explode: 0, fullTeardown: 0, jettingFactor: 0, departingFactor: 0 },
    camPos: [0.15, 2.75, 11.8],
    camTarget: [0, 0.55, 0],
  },
  ARM_R2_APART: {
    id: 'ARM_R2_APART',
    title: 'ARM R2 APART',
    subtitle: 'ARM R2  ·  48 LINKS APART',
    logMsg: 'SYS-05 // LIMB R2 AXIAL DISASSEMBLY · OUTER SHELLS & SUCTION WHEELS SEPARATED',
    state: { mantleOpen: 0, opticsExtend: 0, armR2Explode: 1, fullTeardown: 0, jettingFactor: 0, departingFactor: 0 },
    camPos: [-1.45, 0.98, 12.8],
    camTarget: [-1.2, 0.12, 0.1],
  },
  TEARDOWN: {
    id: 'TEARDOWN',
    title: 'TEARDOWN',
    subtitle: 'SUBSYSTEMS ×6  ·  100% APART',
    logMsg: 'SYS-06 // FULL 600-PART ARCHITECTURAL TEARDOWN · ALL ACTUATORS ISOLATED',
    state: { mantleOpen: 0.9, opticsExtend: 1, armR2Explode: 1, fullTeardown: 1, jettingFactor: 0, departingFactor: 0 },
    camPos: [0.2, 2.15, 17.2],
    camTarget: [0, 0.32, 0],
  },
  DEPARTING: {
    id: 'DEPARTING',
    title: 'DEPARTING',
    subtitle: 'VECTOR +64°  ·  RELEASED',
    logMsg: 'SYS-07 // HORIZONTAL ESCAPE TRAVERSE · 5.2 HZ TRAILING ARM PROPULSION',
    state: { mantleOpen: 0, opticsExtend: 0, armR2Explode: 0, fullTeardown: 0, jettingFactor: 0, departingFactor: 1 },
    camPos: [0.25, 0.65, 13.2],
    camTarget: [0.2, 0.12, 0],
  },
};

/**
 * 22-Second Auto-Director Tour Timeline (mirrors and upgrades the attached reference video)
 */
const TOUR_SCHEDULE = [
  { tStart: 0.0, tEnd: 2.2, mode: 'JETTING' },
  { tStart: 2.2, tEnd: 3.4, mode: 'HOLDING' },
  { tStart: 3.4, tEnd: 5.8, mode: 'OPTICS_OPEN' },
  { tStart: 5.8, tEnd: 8.4, mode: 'MANTLE_OPEN' },
  { tStart: 8.4, tEnd: 11.0, mode: 'ARM_R2_APART' },
  { tStart: 11.0, tEnd: 14.4, mode: 'TEARDOWN' },
  { tStart: 14.4, tEnd: 16.2, mode: 'HOLDING' },
  { tStart: 16.2, tEnd: 19.2, mode: 'DEPARTING' },
  { tStart: 19.2, tEnd: 21.0, mode: 'JETTING' },
  { tStart: 21.0, tEnd: 22.0, mode: 'HOLDING' },
];
const TOUR_DURATION = 22.0;

// Pre-allocated scratch vectors for camera interpolation & raycasting
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _pointerNDC = new THREE.Vector2();

// Application initialization
const viewportEl = document.getElementById('viewport');
const hudCanvas = document.getElementById('hud-canvas');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewportEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();

// Studio IBL Environment via RoomEnvironment
const pmremGenerator = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.65;
roomEnv.dispose();
pmremGenerator.dispose();

// Camera & OrbitControls (with horizontal view offset so subject centers in stage left of dock)
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.2, 100);
camera.position.set(0.15, 1.15, 13.4);

function applyCameraStageOffset() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dockEl = document.querySelector('.control-dock');
  const dockW = dockEl ? dockEl.offsetWidth : 314;
  camera.aspect = W / H;
  // Shift projection center left by dockW/2 so the 3D subject sits centered in the open stage
  camera.setViewOffset(W, H, dockW * 0.5, 0, W, H);
  camera.updateProjectionMatrix();
}
applyCameraStageOffset();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxDistance = 22;
controls.minDistance = 2.6;
controls.target.set(0, 0.05, 0);

// User manual drag tracking (pauses automatic camera position override while user drags)
let userInteracting = false;
let lastUserInteractionTime = -999;
controls.addEventListener('start', () => {
  userInteracting = true;
});
controls.addEventListener('end', () => {
  userInteracting = false;
  lastUserInteractionTime = performance.now() * 0.001;
});

// Studio 3-Point Lighting + Contact Shadow Floor
const keyLight = new THREE.DirectionalLight('#fff8ef', 1.85);
keyLight.position.set(5.5, 9.5, 7.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1.5;
keyLight.shadow.camera.far = 26;
const sBound = 6.2;
keyLight.shadow.camera.left = -sBound;
keyLight.shadow.camera.right = sBound;
keyLight.shadow.camera.top = sBound;
keyLight.shadow.camera.bottom = -sBound;
keyLight.shadow.bias = -0.0005;
keyLight.shadow.normalBias = 0.025;
scene.add(keyLight);

// Cool rim light to separate white ceramic shells from light studio background
const rimLight = new THREE.DirectionalLight('#c7dcff', 1.25);
rimLight.position.set(-6.0, 4.0, -6.5);
scene.add(rimLight);

// Warm ventral fill light so underside crimson suction wheels read clearly
const ventralFill = new THREE.DirectionalLight('#ffd8bf', 0.75);
ventralFill.position.set(0, -6.0, 3.5);
scene.add(ventralFill);

const hemiLight = new THREE.HemisphereLight('#ffffff', '#d8d2c7', 0.55);
scene.add(hemiLight);

// Invisible Shadow-Catcher Floor Plane
const shadowFloorMat = new THREE.ShadowMaterial({ opacity: 0.14 });
const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), shadowFloorMat);
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.position.y = -2.25;
shadowFloor.receiveShadow = true;
scene.add(shadowFloor);

// Build Textures, 600-Part Octopus Rig, 2D/3D Engineering Overlay & Audio Engine
const textures = createOctopusTextures();
const rig = new OctopusRig(textures);
scene.add(rig.root);

const overlay = new EngineeringOverlay(hudCanvas);
overlay.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, 2));

const audio = new MechanicalAudioEngine();

// Active state management
let currentModeKey = 'HOLDING';
let targetState = { ...MODES.HOLDING.state };
let manualOverrideActive = false;
let autoTourActive = true; // Starts in Auto-Director Tour by default so user immediately sees all modes!
let autoTourTime = 0;
let turntableActive = false;
let simTime = 0;

// Background studio gradient textures
function createStudioBackground(theme) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(512, 460, 60, 512, 512, 720);

  if (theme === 'alabaster') {
    gr.addColorStop(0, '#fbfaf7');
    gr.addColorStop(0.55, '#f2efe8');
    gr.addColorStop(1, '#e2ddd2');
    shadowFloorMat.opacity = 0.13;
    renderer.toneMappingExposure = 1.02;
  } else if (theme === 'graphite') {
    gr.addColorStop(0, '#2e3239');
    gr.addColorStop(0.55, '#1b1e23');
    gr.addColorStop(1, '#0c0e11');
    shadowFloorMat.opacity = 0.38;
    renderer.toneMappingExposure = 0.95;
  } else {
    // blueprint
    gr.addColorStop(0, '#0f2542');
    gr.addColorStop(0.6, '#09182e');
    gr.addColorStop(1, '#040c18');
    shadowFloorMat.opacity = 0.35;
    renderer.toneMappingExposure = 1.0;
  }

  g.fillStyle = gr;
  g.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let bgTex = createStudioBackground('alabaster');
scene.background = bgTex;

// UI DOM References
const domModeTitle = document.getElementById('hud-mode-title');
const domModeSubtitle = document.getElementById('hud-mode-subtitle');
const domLogMessage = document.getElementById('hud-log-msg');
const domLogTimestamp = document.getElementById('hud-log-time');
const domTourBtn = document.getElementById('btn-auto-tour');
const domTourProgress = document.getElementById('tour-progress-fill');

const sliderExplode = document.getElementById('slider-explode');
const sliderMantle = document.getElementById('slider-mantle');
const sliderOptics = document.getElementById('slider-optics');
const sliderWave = document.getElementById('slider-wave');

const valExplode = document.getElementById('val-explode');
const valMantle = document.getElementById('val-mantle');
const valOptics = document.getElementById('val-optics');
const valWave = document.getElementById('val-wave');

function appendLog(msg) {
  if (domLogMessage) domLogMessage.textContent = msg;
  if (domLogTimestamp) {
    const mins = String(Math.floor(simTime / 60)).padStart(2, '0');
    const secs = (simTime % 60).toFixed(2).padStart(5, '0');
    domLogTimestamp.textContent = `T+${mins}:${secs}`;
  }
}

export function applyOperatingMode(modeKey, fromTour = false) {
  const m = MODES[modeKey];
  if (!m) return;

  if (!fromTour) {
    autoTourActive = false;
    lastUserInteractionTime = -999;
    updateTourButtonUI();
  }

  manualOverrideActive = false;
  const changed = currentModeKey !== modeKey;
  currentModeKey = modeKey;
  targetState = { ...m.state };

  // Update Left Status Block with smooth blur transition
  if (changed && domModeTitle) {
    domModeTitle.classList.add('transitioning');
    setTimeout(() => {
      domModeTitle.textContent = m.title;
      if (domModeSubtitle) domModeSubtitle.textContent = m.subtitle;
      domModeTitle.classList.remove('transitioning');
    }, 90);
    audio.playModeTransition(modeKey);
  } else if (domModeTitle) {
    domModeTitle.textContent = m.title;
    if (domModeSubtitle) domModeSubtitle.textContent = m.subtitle;
  }

  appendLog(m.logMsg);
  overlay.setMode(modeKey, simTime);

  // Update active button state in Right Dock
  document.querySelectorAll('[data-mode-btn]').forEach((btn) => {
    const active = btn.getAttribute('data-mode-btn') === modeKey;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function updateTourButtonUI() {
  if (!domTourBtn) return;
  domTourBtn.classList.toggle('active', autoTourActive);
  domTourBtn.setAttribute('aria-pressed', String(autoTourActive));
  const labelSpan = domTourBtn.querySelector('.tour-btn-text');
  if (labelSpan) {
    labelSpan.textContent = autoTourActive ? 'AUTO TOUR: RUNNING' : 'AUTO TOUR: PAUSED';
  }
}

function syncSlidersToRigState() {
  if (manualOverrideActive) return;
  const s = rig.state;
  const expPct = Math.round(Math.max(s.fullTeardown, s.armR2Explode * 0.5) * 100);
  const mantleDeg = Math.round(s.mantleOpen * 66);
  const opticsMm = Math.round(s.opticsExtend * 48);

  if (sliderExplode) sliderExplode.value = expPct;
  if (valExplode) valExplode.textContent = `${expPct}%`;

  if (sliderMantle) sliderMantle.value = mantleDeg;
  if (valMantle) valMantle.textContent = `${mantleDeg}°`;

  if (sliderOptics) sliderOptics.value = opticsMm;
  if (valOptics) valOptics.textContent = `${opticsMm} mm`;
}

// Bind UI Controls
function initUIEvents() {
  // 1. Mode Matrix Buttons
  document.querySelectorAll('[data-mode-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mKey = btn.getAttribute('data-mode-btn');
      applyOperatingMode(mKey, false);
    });
  });

  // 2. Auto-Director Tour Button
  if (domTourBtn) {
    domTourBtn.addEventListener('click', () => {
      autoTourActive = !autoTourActive;
      manualOverrideActive = false;
      if (autoTourActive) {
        autoTourTime = 0;
      }
      audio.playClick(980, 0.035);
      updateTourButtonUI();
    });
  }

  // 3. Display & Diagnostic Toggles
  const btnLabels = document.getElementById('toggle-labels');
  if (btnLabels) {
    btnLabels.addEventListener('click', () => {
      overlay.showLabels = !overlay.showLabels;
      btnLabels.classList.toggle('active', overlay.showLabels);
      btnLabels.setAttribute('aria-pressed', String(overlay.showLabels));
      audio.playClick(780, 0.03);
    });
  }

  const btnTurntable = document.getElementById('toggle-turntable');
  if (btnTurntable) {
    btnTurntable.addEventListener('click', () => {
      turntableActive = !turntableActive;
      btnTurntable.classList.toggle('active', turntableActive);
      btnTurntable.setAttribute('aria-pressed', String(turntableActive));
      audio.playClick(780, 0.03);
    });
  }

  const btnRings = document.getElementById('toggle-rings');
  if (btnRings) {
    btnRings.addEventListener('click', () => {
      overlay.showOrbitRings = !overlay.showOrbitRings;
      btnRings.classList.toggle('active', overlay.showOrbitRings);
      btnRings.setAttribute('aria-pressed', String(overlay.showOrbitRings));
      audio.playClick(780, 0.03);
    });
  }

  const btnXray = document.getElementById('toggle-xray');
  if (btnXray) {
    btnXray.addEventListener('click', () => {
      const next = !rig.state.xrayMode;
      rig.setXrayMode(next);
      btnXray.classList.toggle('active', next);
      btnXray.setAttribute('aria-pressed', String(next));
      audio.playClick(820, 0.03);
      appendLog(next ? 'DIAG // X-RAY WIREFRAME OVERLAY ENABLED' : 'DIAG // SOLID PBR ARMOR SHADING RESTORED');
    });
  }

  const btnAudio = document.getElementById('toggle-audio');
  if (btnAudio) {
    btnAudio.addEventListener('click', () => {
      const active = audio.toggle();
      btnAudio.classList.toggle('active', active);
      btnAudio.setAttribute('aria-pressed', String(active));
      appendLog(active ? 'AUDIO // WEBAUDIO MECHANICAL FOLEY SYNTHESIZER ONLINE' : 'AUDIO // FOLEY SYNTHESIZER MUTED');
    });
  }

  // Video Recorder button (records composite WebGL + HUD stream in-browser)
  const btnExportVideo = document.getElementById('btn-export-video');
  const exportBtnText = document.getElementById('export-btn-text');
  let activeRecorder = null;
  if (btnExportVideo) {
    btnExportVideo.addEventListener('click', () => {
      if (activeRecorder && activeRecorder.state === 'recording') {
        activeRecorder.stop();
        return;
      }
      startBrowserVideoExport(btnExportVideo, exportBtnText, (rec) => {
        activeRecorder = rec;
      });
    });
  }

  // 4. Studio Environment Switcher (Alabaster Lab | Graphite Bay | Blueprint HUD)
  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme-btn');
      document.body.setAttribute('data-theme', theme);
      overlay.theme = theme;
      if (bgTex) bgTex.dispose();
      bgTex = createStudioBackground(theme);
      scene.background = bgTex;

      document.querySelectorAll('[data-theme-btn]').forEach((b) => {
        const isAct = b.getAttribute('data-theme-btn') === theme;
        b.classList.toggle('active', isAct);
      });
      audio.playClick(860, 0.03);
      appendLog(`STUDIO // LIGHTING BAY SWITCHED TO ${theme.toUpperCase()}`);
    });
  });

  // 5. Manual Engineering Sliders
  if (sliderExplode) {
    sliderExplode.addEventListener('input', (e) => {
      autoTourActive = false;
      manualOverrideActive = true;
      updateTourButtonUI();
      const v = Number(e.target.value) / 100;
      targetState.fullTeardown = v;
      targetState.armR2Explode = v;
      rig.state.fullTeardown = v;
      rig.state.armR2Explode = v;
      if (valExplode) valExplode.textContent = `${Math.round(v * 100)}%`;
    });
  }

  if (sliderMantle) {
    sliderMantle.addEventListener('input', (e) => {
      autoTourActive = false;
      manualOverrideActive = true;
      updateTourButtonUI();
      const deg = Number(e.target.value);
      const norm = deg / 66;
      targetState.mantleOpen = norm;
      rig.state.mantleOpen = norm;
      if (valMantle) valMantle.textContent = `${deg}°`;
    });
  }

  if (sliderOptics) {
    sliderOptics.addEventListener('input', (e) => {
      autoTourActive = false;
      manualOverrideActive = true;
      updateTourButtonUI();
      const mm = Number(e.target.value);
      const norm = mm / 48;
      targetState.opticsExtend = norm;
      rig.state.opticsExtend = norm;
      if (valOptics) valOptics.textContent = `${mm} mm`;
    });
  }

  if (sliderWave) {
    sliderWave.addEventListener('input', (e) => {
      const mult = Number(e.target.value);
      rig.state.waveSpeed = mult;
      if (valWave) valWave.textContent = `${mult.toFixed(1)}×`;
    });
  }

  // 6. Subsystem Isolation Matrix (01..06)
  document.querySelectorAll('[data-sub-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subKey = btn.getAttribute('data-sub-btn');
      const nextKey = rig.state.highlightSub === subKey ? null : subKey;
      rig.setHighlightSubsystem(nextKey);

      document.querySelectorAll('[data-sub-btn]').forEach((b) => {
        const isAct = b.getAttribute('data-sub-btn') === nextKey;
        b.classList.toggle('active', isAct);
      });

      audio.playClick(920, 0.035);
      if (nextKey) {
        const subTitle = btn.querySelector('.sub-name')?.textContent || nextKey.toUpperCase();
        appendLog(`ISOLATE // SUBSYSTEM [${subTitle}] HIGHLIGHTED · OUTER SHELLS GHOSTED`);
      } else {
        appendLog('ISOLATE // ALL 6 SUBSYSTEMS RESTORED TO FULL PBR OPACITY');
      }
    });
  });

  // 7. Keyboard Shortcuts (Instant, zero-latency response)
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const modeKeys = ['HOLDING', 'JETTING', 'OPTICS_OPEN', 'MANTLE_OPEN', 'ARM_R2_APART', 'TEARDOWN', 'DEPARTING'];
    if (e.key >= '1' && e.key <= '7') {
      applyOperatingMode(modeKeys[Number(e.key) - 1], false);
    } else if (e.code === 'Space') {
      e.preventDefault();
      domTourBtn?.click();
    } else if (e.key === 'l' || e.key === 'L') {
      btnLabels?.click();
    } else if (e.key === 't' || e.key === 'T') {
      btnTurntable?.click();
    } else if (e.key === 'x' || e.key === 'X') {
      btnXray?.click();
    } else if (e.key === 'Escape' && rig.state.highlightSub) {
      rig.setHighlightSubsystem(null);
      document.querySelectorAll('[data-sub-btn]').forEach((b) => b.classList.remove('active'));
    }
  });

  // 8. 3D Viewport Click-to-Inspect Raycasting
  const raycaster = new THREE.Raycaster();
  let pointerDownPos = { x: 0, y: 0 };
  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moveDist > 5) return; // Ignore orbit drags

    _pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    _pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(_pointerNDC, camera);
    const hits = raycaster.intersectObjects(rig.root.children, true);
    if (hits.length > 0) {
      const hitSub = hits[0].object.userData?.subsystem;
      if (hitSub) {
        const subBtn = document.querySelector(`[data-sub-btn="${hitSub}"]`);
        subBtn?.click();
      }
    }
  });
}

initUIEvents();

// Responsive Resize Handler
window.addEventListener('resize', () => {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  applyCameraStageOffset();
  renderer.setSize(W, H);
  renderer.setPixelRatio(dpr);
  overlay.resize(W, H, dpr);
});

/**
 * Steps the entire simulation and renders one frame at deterministic time `t` (in seconds).
 * Used both by live 60fps requestAnimationFrame and headless video frame capture.
 */
export function renderFrameAt(t, dt = 1 / 60, isDeterministicCapture = false) {
  simTime = t;

  // 1. Evaluate Auto-Director Tour Schedule
  if (autoTourActive || isDeterministicCapture) {
    const tourClock = isDeterministicCapture ? (t % TOUR_DURATION) : (autoTourTime % TOUR_DURATION);
    if (domTourProgress) {
      domTourProgress.style.transform = `scaleX(${(tourClock / TOUR_DURATION).toFixed(4)})`;
    }

    let scheduledMode = 'HOLDING';
    for (const slot of TOUR_SCHEDULE) {
      if (tourClock >= slot.tStart && tourClock < slot.tEnd) {
        scheduledMode = slot.mode;
        break;
      }
    }
    if (scheduledMode !== currentModeKey) {
      applyOperatingMode(scheduledMode, true);
    }
  }

  // 2. Smoothly Interpolate Kinematic Parameters toward Target Mode State
  const damp = isDeterministicCapture ? 1 - Math.exp(-5.8 * dt) : 1 - Math.exp(-5.2 * dt);
  if (!manualOverrideActive) {
    rig.state.mantleOpen = THREE.MathUtils.lerp(rig.state.mantleOpen, targetState.mantleOpen, damp);
    rig.state.opticsExtend = THREE.MathUtils.lerp(rig.state.opticsExtend, targetState.opticsExtend, damp);
    rig.state.armR2Explode = THREE.MathUtils.lerp(rig.state.armR2Explode, targetState.armR2Explode, damp);
    rig.state.fullTeardown = THREE.MathUtils.lerp(rig.state.fullTeardown, targetState.fullTeardown, damp);
    rig.state.jettingFactor = THREE.MathUtils.lerp(rig.state.jettingFactor, targetState.jettingFactor, damp);
    rig.state.departingFactor = THREE.MathUtils.lerp(rig.state.departingFactor, targetState.departingFactor, damp);
    syncSlidersToRigState();
  }

  // 3. Update 600-Part 3D Octopus Rig Kinematics
  rig.update(t);

  // 4. Camera Choreography & OrbitControls (with automatic stage aspect-ratio compensation)
  const activeModeObj = MODES[currentModeKey] || MODES.HOLDING;
  const userCooldownPassed = (t - lastUserInteractionTime) > 3.5;

  if (!userInteracting && (autoTourActive || isDeterministicCapture || userCooldownPassed)) {
    const camDamp = isDeterministicCapture ? 1 - Math.exp(-4.8 * dt) : 1 - Math.exp(-4.2 * dt);
    _camGoalPos.fromArray(activeModeObj.camPos);
    _camGoalTarget.fromArray(activeModeObj.camTarget);

    // Automatically scale camera distance when open stage left of dock is narrower than 16:10
    const dockEl = document.querySelector('.control-dock');
    const dockW = dockEl ? dockEl.offsetWidth : 314;
    const stageW = Math.max(360, window.innerWidth - dockW);
    const stageAspect = stageW / Math.max(360, window.innerHeight);
    const aspectScale = Math.max(1.0, 1.52 / stageAspect);
    _camGoalPos.multiplyScalar(aspectScale);

    // Subtle organic camera drift or turntable orbit
    if (turntableActive) {
      const angle = t * 0.45;
      const rad = Math.hypot(_camGoalPos.x, _camGoalPos.z);
      _camGoalPos.x = Math.sin(angle) * rad;
      _camGoalPos.z = Math.cos(angle) * rad;
    } else {
      _camGoalPos.x += Math.sin(t * 0.45) * 0.18;
      _camGoalPos.y += Math.cos(t * 0.35) * 0.1;
    }

    camera.position.lerp(_camGoalPos, camDamp);
    controls.target.lerp(_camGoalTarget, camDamp);
  }

  controls.update();

  // 5. Update Timestamped Operation Log Counter
  if (domLogTimestamp) {
    const mins = String(Math.floor(t / 60)).padStart(2, '0');
    const secs = (t % 60).toFixed(2).padStart(5, '0');
    domLogTimestamp.textContent = `T+${mins}:${secs}`;
  }

  // 6. Render 3D WebGL Scene + 2D Projected Engineering HUD Overlay
  renderer.render(scene, camera);
  overlay.render(t, camera, rig);
  if (compositeCanvas) {
    updateCompositeCanvas();
  }
}

// Composite canvas for in-browser MediaRecorder video export
let compositeCanvas = null;
let compositeCtx = null;

function updateCompositeCanvas() {
  if (!compositeCanvas) return;
  const W = renderer.domElement.width;
  const H = renderer.domElement.height;
  if (compositeCanvas.width !== W || compositeCanvas.height !== H) {
    compositeCanvas.width = W;
    compositeCanvas.height = H;
  }
  compositeCtx.clearRect(0, 0, W, H);
  compositeCtx.drawImage(renderer.domElement, 0, 0, W, H);
  compositeCtx.drawImage(hudCanvas, 0, 0, W, H);

  // Draw crisp HUD typography onto the exported video stream
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = W / dpr;
  const cssH = H / dpr;
  const m = MODES[currentModeKey] || MODES.HOLDING;
  const isLight = overlay.theme === 'alabaster';

  compositeCtx.save();
  compositeCtx.scale(dpr, dpr);

  // Top-left identity tag
  compositeCtx.fillStyle = isLight ? 'rgba(246, 243, 236, 0.9)' : 'rgba(20, 22, 27, 0.9)';
  compositeCtx.fillRect(24, 20, 390, 48);
  compositeCtx.fillStyle = isLight ? '#c84317' : '#ff6734';
  compositeCtx.fillRect(24, 20, 4, 48);
  compositeCtx.fillStyle = isLight ? '#16181d' : '#f3f0e8';
  compositeCtx.font = '700 14px "Inter", sans-serif';
  compositeCtx.fillText('OCTO-SYNTH MK.IX // BIOMECHANICAL LAB', 40, 41);
  compositeCtx.fillStyle = isLight ? '#4a4e58' : '#b5bac4';
  compositeCtx.font = '500 10.5px "JBMono", monospace';
  compositeCtx.fillText('600-PART ARTICULATED RIG · 3D CAD TEARDOWN', 40, 58);

  // Bottom-left operating mode badge
  compositeCtx.fillStyle = isLight ? 'rgba(246, 243, 236, 0.9)' : 'rgba(20, 22, 27, 0.9)';
  compositeCtx.fillRect(24, cssH - 114, 290, 68);
  compositeCtx.fillStyle = isLight ? '#c84317' : '#ff6734';
  compositeCtx.font = '800 34px "Inter", sans-serif';
  compositeCtx.fillText(m.title, 36, cssH - 74);
  compositeCtx.fillStyle = isLight ? '#4a4e58' : '#b5bac4';
  compositeCtx.font = '600 11.5px "JBMono", monospace';
  compositeCtx.fillText(m.subtitle, 36, cssH - 55);

  // Bottom operation log bar
  compositeCtx.fillStyle = isLight ? 'rgba(246, 243, 236, 0.94)' : 'rgba(20, 22, 27, 0.94)';
  compositeCtx.fillRect(0, cssH - 34, cssW, 34);
  compositeCtx.fillStyle = isLight ? '#c84317' : '#ff6734';
  compositeCtx.beginPath();
  compositeCtx.arc(28, cssH - 17, 3.5, 0, Math.PI * 2);
  compositeCtx.fill();
  compositeCtx.fillStyle = isLight ? '#16181d' : '#f3f0e8';
  compositeCtx.font = '700 11px "JBMono", monospace';
  compositeCtx.fillText('OPERATION LOG', 40, cssH - 13);
  compositeCtx.fillStyle = isLight ? '#4a4e58' : '#b5bac4';
  compositeCtx.font = '500 11px "JBMono", monospace';
  compositeCtx.fillText(m.logMsg, 145, cssH - 13);

  compositeCtx.restore();
}

function startBrowserVideoExport(btn, labelEl, setRec) {
  if (!compositeCanvas) {
    compositeCanvas = document.createElement('canvas');
    compositeCtx = compositeCanvas.getContext('2d');
  }
  updateCompositeCanvas();
  const stream = compositeCanvas.captureStream(30);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const chunks = [];
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12000000 });
  setRec(rec);

  btn.classList.add('active');
  if (labelEl) labelEl.textContent = 'RECORDING TOUR... (CLICK TO STOP)';
  appendLog('EXPORT // RECORDING 22S CHOREOGRAPHED TOUR TO HIGH-BITRATE WEBM');

  autoTourActive = true;
  autoTourTime = 0;
  updateTourButtonUI();

  rec.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  rec.onstop = () => {
    btn.classList.remove('active');
    if (labelEl) labelEl.textContent = 'EXPORT SHOWCASE VIDEO (WEBM)';
    setRec(null);
    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'octo-synth-mk9-showcase.webm';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    appendLog('EXPORT // SHOWCASE VIDEO SAVED (octo-synth-mk9-showcase.webm)');
  };

  rec.start(200);
  setTimeout(() => {
    if (rec.state === 'recording') rec.stop();
  }, 22200);
}

// Expose deterministic frame stepper for automated 1080p video capture
window.renderAtTime = (tSeconds) => {
  // For deterministic video capture, integrate from previous simTime in small steps
  const step = 1 / 60;
  if (tSeconds < simTime) {
    simTime = 0;
  }
  while (simTime + step < tSeconds) {
    simTime += step;
    renderFrameAt(simTime, step, true);
  }
  renderFrameAt(tSeconds, step, true);
};

// Standard Live 60fps Animation Loop (disabled only if ?capture=1 is passed)
const urlParams = new URLSearchParams(window.location.search);
const isCaptureMode = urlParams.get('capture') === '1';

let lastFrameMs = performance.now();
function animate(nowMs) {
  if (isCaptureMode) return;
  requestAnimationFrame(animate);
  const dt = Math.min((nowMs - lastFrameMs) * 0.001, 0.05);
  lastFrameMs = nowMs;
  simTime += dt;
  if (autoTourActive) {
    autoTourTime += dt;
  }
  renderFrameAt(simTime, dt, false);
}

// Start in JETTING mode at t=0 so the opening matches the reference video's dramatic launch
applyOperatingMode('JETTING', true);
if (!isCaptureMode) {
  requestAnimationFrame(animate);
} else {
  window.renderAtTime(0);
}
