import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import { buildWorld, FLOOR_HEIGHT, MIN_FLOOR, MAX_FLOOR, UNIT_WINGS, getFloorElevation } from './world.js';
import { createAtmosphere } from './atmosphere.js';
import { createCrowdManager } from './crowd.js';
import { createAmbientAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const IS_TOUR_AUTO = params.get('tour') === '1';
const IS_CROWD_MODE = params.get('crowd') === '1';

const canvas = document.getElementById('scene-canvas');
const loader = document.getElementById('loader');
const toastEl = document.getElementById('toast');
const timeSlider = document.getElementById('time-slider');
const timeClock = document.getElementById('time-clock');
const timePhase = document.getElementById('time-phase');
const walkHint = document.getElementById('walk-hint');
const zonePills = Array.from(document.querySelectorAll('.zone-pill'));

const bubbleEl = document.getElementById('robot-bubble');
const bubbleStateEl = document.getElementById('bubble-state');
const bubbleTextEl = document.getElementById('bubble-text');
const bubbleActionsEl = document.getElementById('bubble-actions');

const chatPanel = document.getElementById('chat-panel');
const chatMessages = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatSend = document.getElementById('chat-send');

const liftOverlay = document.getElementById('lift-overlay');
const liftFloorEl = document.getElementById('lift-floor');

const tourHud = document.getElementById('tour-hud');
const tourTitle = document.getElementById('tour-title');
const tourDesc = document.getElementById('tour-desc');
const tourProgressFill = document.getElementById('tour-progress-fill');

const bookModal = document.getElementById('book-modal');
const bookForm = document.getElementById('book-form');
const bookStatus = document.getElementById('book-status');

const crowdHud = document.getElementById('crowd-hud');
const crowdDetail = document.getElementById('crowd-detail');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.25, 2800);

const world = buildWorld(scene);
const atmosphere = createAtmosphere(scene, world.refs, renderer);

// Lightweight Rock-Solid 60 FPS Post-Processing Pipeline:
// RenderPass -> Half-Res UnrealBloomPass -> OutputPass -> FXAA -> Subtle Vignette (zero SSAOPass/RectAreaLight hitching!)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

// Tightened architectural bloom (ONLY lamps & headlights glow — white walls never bloom!)
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth / 2)), Math.max(1, Math.floor(window.innerHeight / 2))),
  0.18, 0.32, 1.32
);
composer.addPass(bloomPass);

composer.addPass(new OutputPass());

const fxaaPass = new ShaderPass(FXAAShader);
const prInit = renderer.getPixelRatio();
fxaaPass.uniforms.resolution.value.set(1 / (window.innerWidth * prInit), 1 / (window.innerHeight * prInit));
composer.addPass(fxaaPass);

const vignettePass = new ShaderPass(VignetteShader);
vignettePass.uniforms.offset.value = 1.04;
vignettePass.uniforms.darkness.value = 0.38;
composer.addPass(vignettePass);

// Adaptive quality guard (Prompt 90): steps down pixel ratio gracefully on slow laptops/phones
let _aqFrames = 0; let _aqTime = 0; let _aqStepped = false;
function checkAdaptiveQuality(dt) {
  if (_aqStepped) return;
  _aqFrames++; _aqTime += dt;
  if (_aqFrames >= 90) {
    const fps = _aqFrames / Math.max(0.001, _aqTime);
    if (fps < 42 && renderer.getPixelRatio() > 1.0) {
      const nextPr = Math.max(1.0, renderer.getPixelRatio() - 0.25);
      renderer.setPixelRatio(nextPr);
      renderer.setSize(window.innerWidth, window.innerHeight);
      composer.setSize(window.innerWidth, window.innerHeight);
      fxaaPass.uniforms.resolution.value.set(1 / (window.innerWidth * nextPr), 1 / (window.innerHeight * nextPr));
      _aqStepped = true;
    }
    _aqFrames = 0; _aqTime = 0;
  }
}

// Pre-compile all materials & shaders ONCE at boot to eliminate mid-frame stalls when switching rooms/floors!
renderer.compile(scene, camera);

const ambientAudio = createAmbientAudio();
const btnAudio = document.getElementById('btn-audio');
const audioIconOff = document.getElementById('audio-icon-off');
const audioIconOn = document.getElementById('audio-icon-on');
btnAudio?.addEventListener('click', () => {
  const on = ambientAudio.toggle();
  btnAudio.setAttribute('aria-pressed', String(on));
  audioIconOff?.classList.toggle('hidden', on);
  audioIconOn?.classList.toggle('hidden', !on);
  showToast(on ? 'Ambient sound enabled' : 'Ambient sound muted', 1800);
});

// Helper to coordinate indoor env, high-detail 2 BHK culling & ambient audio crossfade
function updatePerformanceZone() {
  atmosphere.setIndoorEnv(player.floor === 'flat');
  const nearFlat = tourActive || player.floor === 'flat' || player.floor === 'lift' || currentLiftY > 22;
  if (world.setFlatDetailVisible) world.setFlatDetailVisible(nearFlat);
  ambientAudio.setMode((player.floor === 'flat' || player.floor === 'lift' || player.zone === 'lobby') ? 'indoor' : 'outside');
}

function syncTimeUI(t) {
  const { clock, phase } = atmosphere.applyTimeOfDay(t);
  timeClock.textContent = clock;
  timePhase.textContent = phase;
  timeSlider.value = String(t);
}
// Crisp coastal daylight default matching the Reel's landing hero!
syncTimeUI(0.28);

const heroOverlay = document.getElementById('hero-overlay');
const flatRoomsRail = document.getElementById('flat-rooms-rail');
const roomPills = Array.from(document.querySelectorAll('.room-pill'));

function hideHero() {
  if (heroOverlay) heroOverlay.classList.add('hidden');
}
document.getElementById('hero-walk-in').addEventListener('click', () => {
  hideHero();
  goToZone('lobby');
  setTimeout(openChatPanel, 300);
});
document.getElementById('hero-tour').addEventListener('click', () => {
  hideHero();
  startTour();
});
document.getElementById('hero-explore').addEventListener('click', () => {
  hideHero();
  showToast('WASD to walk · Drag to look · Click the doors to enter');
});

// Tara quick suggestion chips
document.querySelectorAll('.tara-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    chatInput.value = chip.dataset.msg || '';
    chatForm.dispatchEvent(new Event('submit', { cancelable: true }));
  });
});

// Global dynamic floor & wing state (synced across exterior tower click, Glass Lift, 2 BHK Flat & Balcony!)
let selectedFloor = 12;
let selectedWing = 'A';
let displayFloorY = getFloorElevation(selectedFloor);
let displayWingYaw = UNIT_WINGS[selectedWing].yaw;
const hudFloorLabel = document.getElementById('hud-floor-label');
const wingChips = Array.from(document.querySelectorAll('.wing-chip'));

const WING_BALCONY_VIEW = {
  A: { yaw: 0.42, pitch: -0.05, label: 'Sea-Facing Balcony' },
  B: { yaw: 1.27, pitch: -0.10, label: 'Building & Metro Balcony' },
  C: { yaw: 1.04, pitch: -0.08, label: 'Park & Bay Balcony' },
};

function syncFloorUI() {
  const unit = world.getFloorUnit(selectedFloor, selectedWing);
  const shortTag = selectedWing === 'A' ? 'Sea' : (selectedWing === 'B' ? 'Metro' : 'Park');
  if (hudFloorLabel) hudFloorLabel.textContent = `Floor ${selectedFloor} · Unit ${selectedWing} (${shortTag})`;
  wingChips.forEach((c) => c.classList.toggle('active', c.dataset.wing === selectedWing));
  // Sync Sea Balcony vs Metro Balcony active pill highlight when on balcony
  const onBalcony = document.querySelector('.zone-pill[data-zone="balcony"]')?.classList.contains('active');
  if (onBalcony) {
    roomPills.forEach((p) => {
      if (p.dataset.balconyWing) p.classList.toggle('active', p.dataset.balconyWing === selectedWing);
      else p.classList.remove('active');
    });
  }
  // Sync EMI calculator slider with ~80% LTV of selected floor + wing price!
  const loanInput = document.getElementById('emi-loan');
  if (loanInput) {
    const loanLakhs = Math.round((unit.priceCr * 100 * 0.8) / 5) * 5;
    loanInput.value = String(Math.min(800, Math.max(100, loanLakhs)));
    if (typeof updateEmiCalc === 'function') updateEmiCalc();
  }
  ambientAudio.setElevationMix(selectedFloor);
}

function setFloorAndWing(floorNum, wingKey = selectedWing, silent = false) {
  selectedFloor = Math.min(MAX_FLOOR, Math.max(MIN_FLOOR, Math.round(floorNum)));
  const wingChanged = UNIT_WINGS[wingKey] && wingKey !== selectedWing;
  if (UNIT_WINGS[wingKey]) selectedWing = wingKey;
  syncFloorUI();
  // Frame the exact hero view whenever switching wings while standing on the balcony!
  const onBalcony = player.floor === 'flat' && document.querySelector('.zone-pill[data-zone="balcony"]')?.classList.contains('active');
  if (wingChanged && onBalcony) {
    const bv = WING_BALCONY_VIEW[selectedWing] || WING_BALCONY_VIEW.A;
    player.pos.set(-11.4, EYE_HEIGHT, 3.8);
    player.yaw = bv.yaw;
    player.pitch = bv.pitch;
    applyCameraTransform();
  }
  const unit = world.getFloorUnit(selectedFloor, selectedWing);
  if (!silent && (player.floor === 'flat')) {
    const bLabel = (WING_BALCONY_VIEW[selectedWing] || WING_BALCONY_VIEW.A).label;
    showToast(`Floor ${unit.floor} &middot; ${unit.unitLabel} — ${bLabel} (${unit.facing}) &middot; <strong>${unit.priceLabel}</strong>`, 2800);
  }
}

document.getElementById('btn-floor-up')?.addEventListener('click', () => setFloorAndWing(selectedFloor + 1));
document.getElementById('btn-floor-down')?.addEventListener('click', () => setFloorAndWing(selectedFloor - 1));
wingChips.forEach((c) => c.addEventListener('click', () => setFloorAndWing(selectedFloor, c.dataset.wing)));

// Flat room-switcher pills (Living room, Kitchen, Bedroom 1, Bedroom 2, Balcony)
function goToRoom(room) {
  player.floor = 'flat';
  player.liftRiding = false;
  liftOverlay.classList.add('hidden');
  const ty = getFloorElevation(selectedFloor);
  currentLiftY = ty;
  displayFloorY = ty;
  displayWingYaw = UNIT_WINGS[selectedWing].yaw;
  world.setApartmentState(displayFloorY, displayWingYaw);
  world.setInsideFloorMode(true, displayFloorY);
  atmosphere.updateShadowTarget(displayFloorY);
  roomPills.forEach((p) => p.classList.toggle('active', p.dataset.room === room));
  if (room === 'living') {
    player.pos.set(-2.2, EYE_HEIGHT, -0.8); player.yaw = 0.85; player.pitch = -0.06;
    setActiveZonePill('flat');
    showToast(`Floor ${selectedFloor} · Click the sofa to switch colors`);
  } else if (room === 'kitchen') {
    player.pos.set(1.8, EYE_HEIGHT, -1.6); player.yaw = -1.1; player.pitch = -0.06;
    setActiveZonePill('flat');
  } else if (room === 'bedroom1') {
    player.pos.set(2.4, EYE_HEIGHT, 2.6); player.yaw = -1.92; player.pitch = -0.08;
    setActiveZonePill('flat');
  } else if (room === 'bedroom2') {
    player.pos.set(-5.8, EYE_HEIGHT, 2.6); player.yaw = -1.88; player.pitch = -0.08;
    setActiveZonePill('flat');
  } else if (room === 'balcony' || room === 'balcony-sea' || room === 'balcony-metro' || room === 'balcony-park') {
    if (room === 'balcony-sea') selectedWing = 'A';
    else if (room === 'balcony-metro') selectedWing = 'B';
    else if (room === 'balcony-park') selectedWing = 'C';
    displayWingYaw = UNIT_WINGS[selectedWing].yaw;
    world.setApartmentState(displayFloorY, displayWingYaw);
    const bv = WING_BALCONY_VIEW[selectedWing] || WING_BALCONY_VIEW.A;
    player.pos.set(-11.4, EYE_HEIGHT, 3.8); player.yaw = bv.yaw; player.pitch = bv.pitch;
    setActiveZonePill('balcony');
    const unit = world.getFloorUnit(selectedFloor, selectedWing);
    showToast(`Floor ${selectedFloor} · ${bv.label} (${unit.facing}) · <strong>${unit.priceLabel}</strong>`, 2600);
  }
  syncFloorUI();
  applyCameraTransform();
}
roomPills.forEach((p) => p.addEventListener('click', () => {
  if (p.dataset.balconyWing) {
    selectedWing = p.dataset.balconyWing;
    goToRoom(p.dataset.balconyWing === 'B' ? 'balcony-metro' : (p.dataset.balconyWing === 'C' ? 'balcony-park' : 'balcony-sea'));
  } else {
    goToRoom(p.dataset.room);
  }
}));

let toastTimer = null;
function showToast(htmlText, duration = 2600) {
  toastEl.innerHTML = htmlText;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
}

const EYE_HEIGHT = 1.68;
const PLAYER_RADIUS = 0.48;

const player = {
  pos: new THREE.Vector3(-18.5, 11.2, 58.0),
  yaw: -0.34, // Hero tower on LEFT, starry indigo sky center, tall glowing Mumbai towers RIGHT!
  pitch: 0.25,
  floor: 'ground',
  zone: 'outside',
  liftRiding: false,
  liftDir: 1,
  liftProgress: 0,
};

let currentLiftY = 0;
let targetEntranceOpen = 0;
let targetLiftDoorOpen = 1;

const _camWorldVec = new THREE.Vector3();
function applyCameraTransform() {
  if (player.floor === 'flat') {
    world.localFlatToWorld(player.pos, _camWorldVec);
    camera.position.copy(_camWorldVec);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw + world.getApartmentYaw();
    camera.rotation.x = player.pitch;
    camera.rotation.z = 0;
  } else {
    camera.position.copy(player.pos);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;
    camera.rotation.z = 0;
  }
}

function collidesAt(nx, nz, colliders) {
  // Smaller human shoulder radius indoors (0.28m) so 0.96m-1.04m doorways are smooth to walk through in both directions!
  const r = player.floor === 'flat' ? 0.28 : PLAYER_RADIUS;
  for (const b of colliders) {
    if (nx + r > b.minX && nx - r < b.maxX && nz + r > b.minZ && nz - r < b.maxZ) return true;
  }
  if (player.floor === 'flat' && world.isDoorBlocking && world.isDoorBlocking(nx, nz, r)) return true;
  return false;
}

function moveWithCollision(dx, dz) {
  if (player.liftRiding || IS_CROWD_MODE || tourActive) return;
  const colliders = player.floor === 'flat' ? world.collidersFlat : world.collidersGround;
  let nx = player.floor === 'ground' ? THREE.MathUtils.clamp(player.pos.x + dx, -48, 38) : THREE.MathUtils.clamp(player.pos.x + dx, -13.3, 8.0);
  if (!collidesAt(nx, player.pos.z, colliders)) player.pos.x = nx;
  let nz = player.floor === 'ground' ? THREE.MathUtils.clamp(player.pos.z + dz, -16, 108) : THREE.MathUtils.clamp(player.pos.z + dz, -12.8, 7.1);
  if (!collidesAt(player.pos.x, nz, colliders)) player.pos.z = nz;
}

function setActiveZonePill(zoneName) {
  player.zone = zoneName;
  for (const pill of zonePills) pill.classList.toggle('active', pill.dataset.zone === zoneName);
  // Auto-collapse Connectivity HUD indoors; keep expanded outdoors!
  const connWrap = document.getElementById('conn-chips');
  if (connWrap) connWrap.classList.toggle('collapsed', zoneName !== 'outside');
  const hints = {
    outside: 'WASD to walk · Drag to look · Enter the doors or tap Lobby',
    lobby: 'Click the receptionist to talk · Glass lift is behind the desk',
    lift: 'Rising in the panoramic glass lift — look out at the sea',
    flat: 'WASD to walk · Click the sofa to change its colour',
    balcony: 'Drag the time-of-day slider for sunset and Mumbai night lights',
  };
  if (hints[zoneName]) walkHint.textContent = hints[zoneName];
}

function goToZone(zone) {
  hideHero();
  doorHintEl?.classList.add('hidden');
  document.getElementById('unit-card')?.classList.add('hidden');
  if (typeof clearLandmarkFocus === 'function') clearLandmarkFocus();
  if (tourActive) stopTour();
  player.liftRiding = false;
  liftOverlay.classList.add('hidden');
  if (flatRoomsRail) flatRoomsRail.classList.toggle('hidden', !(zone === 'flat' || zone === 'balcony'));
  if (zone === 'outside') {
    world.setInsideFloorMode(false);
    player.floor = 'ground'; player.pos.set(-18.5, 11.2, 58.0); player.yaw = -0.34; player.pitch = 0.25;
    currentLiftY = 0; atmosphere.updateShadowTarget(0); setActiveZonePill('outside');
  } else if (zone === 'lobby') {
    world.setInsideFloorMode(false);
    player.floor = 'ground'; player.pos.set(0, 1.95, 9.8); player.yaw = 0; player.pitch = 0.14;
    currentLiftY = 0; atmosphere.updateShadowTarget(0); setActiveZonePill('lobby'); greetIfFirstTime();
  } else if (zone === 'lift') {
    startLiftRide(player.floor === 'flat' ? -1 : 1);
  } else if (zone === 'flat') {
    goToRoom('living');
    return;
  } else if (zone === 'balcony') {
    goToRoom('balcony');
    return;
  }
  applyCameraTransform();
}

function startLiftRide(direction = 1) {
  if (tourActive) stopTour();
  world.setInsideFloorMode(false);
  const topY = getFloorElevation(selectedFloor);
  player.liftRiding = true; player.liftDir = direction; player.liftProgress = 0; player.floor = 'lift';
  setActiveZonePill('lift'); chatPanel.classList.add('hidden'); bubbleEl.classList.add('hidden');
  world.robot.setState('guiding');
  player.pos.set(0, (direction === 1 ? 0 : topY) + EYE_HEIGHT, -11.7);
  player.yaw = direction === 1 ? 2.65 : 0; player.pitch = -0.08;
  targetLiftDoorOpen = 0; liftOverlay.classList.remove('hidden');
}

for (const pill of zonePills) pill.addEventListener('click', () => goToZone(pill.dataset.zone));

const doorHintEl = document.getElementById('door-hint');
let hoveredDoorId = null;
function toggleDoorById(id) {
  const d = (world.doors || []).find((x) => x.id === id);
  if (!d) return;
  const open = d.toggle();
  ambientAudio.playDoorSound(open);
  showToast(`${d.label} ${open ? 'opened' : 'closed'}`, 1600);
}
document.getElementById('btn-doors-all')?.addEventListener('click', () => {
  const anyClosed = (world.doors || []).some((d) => !d.isOpen());
  for (const d of (world.doors || [])) d.setOpen(anyClosed);
  ambientAudio.playDoorSound(anyClosed);
  showToast(anyClosed ? 'All doors opened' : 'All doors closed', 1800);
});
window.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyE' || player.floor !== 'flat') return;
  if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  // Find nearest door within 3.2m
  let best = null; let bestDist = 3.2;
  for (const d of (world.doors || [])) {
    const dist = Math.hypot(player.pos.x - d.group.position.x, player.pos.z - d.group.position.z);
    if (dist < bestDist) { bestDist = dist; best = d; }
  }
  if (best) toggleDoorById(best.id);
});

const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

let isDragging = false; let lastPointerPos = { x: 0, y: 0 }; let dragDistance = 0;
const crowdOrbit = { target: new THREE.Vector3(0, 0.8, 3.2), yaw: 0.28, pitch: 0.98, distance: 23.5 };
function updateCrowdCamera() {
  camera.position.set(
    crowdOrbit.target.x + Math.sin(crowdOrbit.yaw) * Math.cos(crowdOrbit.pitch) * crowdOrbit.distance,
    crowdOrbit.target.y + Math.sin(crowdOrbit.pitch) * crowdOrbit.distance,
    crowdOrbit.target.z + Math.cos(crowdOrbit.yaw) * Math.cos(crowdOrbit.pitch) * crowdOrbit.distance
  );
  camera.lookAt(crowdOrbit.target);
}

canvas.addEventListener('pointerdown', (e) => {
  if (tourActive) return;
  isDragging = true; dragDistance = 0; lastPointerPos = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointermove', (e) => {
  if (!isDragging || tourActive) return;
  const dx = e.clientX - lastPointerPos.x; const dy = e.clientY - lastPointerPos.y;
  dragDistance += Math.hypot(dx, dy); lastPointerPos = { x: e.clientX, y: e.clientY };
  if (IS_CROWD_MODE) {
    crowdOrbit.yaw -= dx * 0.0055;
    crowdOrbit.pitch = THREE.MathUtils.clamp(crowdOrbit.pitch + dy * 0.0045, 0.42, 1.42);
    updateCrowdCamera();
  } else {
    player.yaw -= dx * 0.0042;
    player.pitch = THREE.MathUtils.clamp(player.pitch - dy * 0.0036, -0.78, 0.72);
  }
});
window.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (dragDistance < 7) handleSceneClick(e.clientX, e.clientY);
});
canvas.addEventListener('wheel', (e) => {
  if (!IS_CROWD_MODE) return;
  e.preventDefault();
  crowdOrbit.distance = THREE.MathUtils.clamp(crowdOrbit.distance + e.deltaY * 0.015, 11, 40);
  updateCrowdCamera();
}, { passive: false });

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function handleSceneClick(clientX, clientY) {
  if (tourActive) return;
  ndc.x = (clientX / window.innerWidth) * 2 - 1; ndc.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  if (IS_CROWD_MODE && crowdManager) {
    const hits = raycaster.intersectObjects(crowdManager.getPickMeshes(), false);
    if (hits.length > 0 && hits[0].object.userData.crowdLeadId) crowdManager.handleClick(hits[0].object.userData.crowdLeadId);
    return;
  }
  const hits = raycaster.intersectObjects(world.interactiveObjects, false);
  if (hits.length) {
    const action = hits[0].object.userData.action;
    if (action === 'sofa') {
      const swatch = world.cycleSofaColor();
      showToast(`<span class="swatch-dot" style="background:${swatch.hex}"></span>Sofa fabric: <strong>${swatch.name}</strong>`);
    } else if (action === 'door' && hits[0].object.userData.doorId) toggleDoorById(hits[0].object.userData.doorId);
    else if (action === 'talk' && player.floor === 'ground') openChatPanel();
    else if (action === 'enter') goToZone('lobby');
    else if (action === 'lift') startLiftRide(player.floor === 'flat' ? -1 : 1);
    return;
  }
  // Interactive 3D Floor Selector raycast on Skyline Homes tower when outdoors!
  if (player.zone === 'outside' && world.floorPickMeshes) {
    const fHits = raycaster.intersectObjects(world.floorPickMeshes, false);
    if (fHits.length > 0 && fHits[0].object.userData.floorNum) {
      openUnitCard(world.getFloorUnit(fHits[0].object.userData.floorNum, selectedWing));
    }
  }
}

// Hover highlight for main tower floors (outdoors) AND interactive 2 BHK doors (indoors)!
canvas.addEventListener('pointermove', (e) => {
  if (isDragging || tourActive || IS_CROWD_MODE) {
    if (world.setHoveredFloor) world.setHoveredFloor(null);
    doorHintEl?.classList.add('hidden');
    return;
  }
  ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  if (player.floor === 'flat' && world.doorHitMeshes) {
    const dHits = raycaster.intersectObjects(world.doorHitMeshes, false);
    if (dHits.length && dHits[0].object.userData.doorId) {
      const d = (world.doors || []).find((x) => x.id === dHits[0].object.userData.doorId);
      hoveredDoorId = d ? d.id : null;
      if (d && doorHintEl) {
        doorHintEl.textContent = `Click or press E to ${d.isOpen() ? 'Close' : 'Open'} ${d.label}`;
        doorHintEl.classList.remove('hidden');
      }
      canvas.style.cursor = 'pointer';
      return;
    }
    hoveredDoorId = null;
    doorHintEl?.classList.add('hidden');
    canvas.style.cursor = 'grab';
    return;
  }
  doorHintEl?.classList.add('hidden');
  if (player.zone !== 'outside' || !world.floorPickMeshes) {
    if (world.setHoveredFloor) world.setHoveredFloor(null);
    return;
  }
  const fHits = raycaster.intersectObjects(world.floorPickMeshes, false);
  world.setHoveredFloor(fHits.length ? fHits[0].object : null);
  canvas.style.cursor = fHits.length ? 'pointer' : 'grab';
});

// Unit Selector Floating Card Logic
const unitCard = document.getElementById('unit-card');
let selectedUnit = null;
function openUnitCard(unit) {
  selectedUnit = unit;
  document.getElementById('uc-floor').textContent = `Floor ${unit.floor}`;
  document.getElementById('uc-type').textContent = unit.type;
  document.getElementById('uc-facing').textContent = unit.facing;
  document.getElementById('uc-price').textContent = unit.priceLabel;
  const stEl = document.getElementById('uc-status');
  stEl.textContent = unit.status;
  stEl.className = `unit-status ${unit.status.toLowerCase()}`;
  unitCard?.classList.remove('hidden');
  // Sync EMI calculator slider with ~80% LTV of selected unit price!
  const loanLakhs = Math.round(unit.priceCr * 100 * 0.8 / 5) * 5;
  const loanInput = document.getElementById('emi-loan');
  if (loanInput) { loanInput.value = String(Math.min(800, Math.max(100, loanLakhs))); updateEmiCalc(); }
}
document.getElementById('btn-unit-close')?.addEventListener('click', () => unitCard?.classList.add('hidden'));
document.getElementById('btn-uc-inspect')?.addEventListener('click', () => {
  unitCard?.classList.add('hidden');
  if (selectedUnit) setFloorAndWing(selectedUnit.floor, selectedUnit.wing || selectedWing, true);
  goToZone('flat');
});
document.getElementById('btn-uc-book')?.addEventListener('click', () => {
  unitCard?.classList.add('hidden');
  if (selectedUnit) {
    const sel = document.getElementById('bk-flat');
    if (sel) sel.value = selectedUnit.type.startsWith('3 BHK') ? '3 BHK Sea-Facing' : '2 BHK Sea-Facing';
    const tm = document.getElementById('bk-time');
    if (tm && !tm.value) tm.value = `Saturday, 11:00 AM (Floor ${selectedUnit.floor})`;
  }
  openBookModal();
});

// 2D Floor Plan & EMI Calculator Modal Logic
const planModal = document.getElementById('plan-modal');
document.getElementById('btn-plan')?.addEventListener('click', () => { updateEmiCalc(); planModal?.classList.remove('hidden'); });
document.getElementById('btn-plan-close')?.addEventListener('click', () => planModal?.classList.add('hidden'));
planModal?.addEventListener('click', (e) => { if (e.target === planModal) planModal.classList.add('hidden'); });
document.querySelectorAll('.modal-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.modal-tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.getElementById('tab-floorplan')?.classList.toggle('hidden', tab.dataset.tab !== 'floorplan');
    document.getElementById('tab-emi')?.classList.toggle('hidden', tab.dataset.tab !== 'emi');
  });
});
function formatINRShort(rupees) {
  if (rupees >= 1e7) return `₹${(rupees / 1e7).toFixed(2)} Cr`;
  return `₹${Math.round(rupees).toLocaleString('en-IN')}`;
}
function updateEmiCalc() {
  const loanLakhs = Number(document.getElementById('emi-loan')?.value || 400);
  const annualRate = Number(document.getElementById('emi-rate')?.value || 8.5);
  const years = Number(document.getElementById('emi-tenure')?.value || 20);
  const P = loanLakhs * 1e5;
  const r = annualRate / 12 / 100;
  const n = years * 12;
  const emi = r > 0 ? (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1) : P / n;
  const total = emi * n;
  const interest = total - P;
  document.getElementById('emi-loan-val').textContent = formatINRShort(P);
  document.getElementById('emi-rate-val').textContent = `${annualRate.toFixed(1)}%`;
  document.getElementById('emi-tenure-val').textContent = `${years} Years`;
  document.getElementById('emi-monthly').textContent = `₹${Math.round(emi).toLocaleString('en-IN')}`;
  document.getElementById('emi-interest').textContent = formatINRShort(interest);
  document.getElementById('emi-total').textContent = formatINRShort(total);
}
['emi-loan', 'emi-rate', 'emi-tenure'].forEach((id) => document.getElementById(id)?.addEventListener('input', updateEmiCalc));
updateEmiCalc();

const joy = document.getElementById('mobile-joystick'); const knob = document.getElementById('mobile-knob');
const joyVec = { x: 0, y: 0 }; let joyActiveId = null; let joyCenter = { x: 0, y: 0 };
joy.addEventListener('pointerdown', (e) => {
  e.stopPropagation(); const r = joy.getBoundingClientRect();
  joyActiveId = e.pointerId; joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; joy.setPointerCapture(e.pointerId);
});
joy.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyActiveId) return;
  let dx = e.clientX - joyCenter.x; let dy = e.clientY - joyCenter.y;
  const d = Math.hypot(dx, dy); if (d > 34) { dx = (dx / d) * 34; dy = (dy / d) * 34; }
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyVec.x = dx / 34; joyVec.y = dy / 34;
});
const resetJoy = (e) => {
  if (e.pointerId !== joyActiveId) return;
  joyActiveId = null; joyVec.x = 0; joyVec.y = 0; knob.style.transform = 'translate(-50%, -50%)';
};
joy.addEventListener('pointerup', resetJoy); joy.addEventListener('pointercancel', resetJoy);

let hasGreeted = false; let chatHistory = []; let visitorLeadId = null; let currentBubbleVisible = false;
function showRobotBubble(stateLabel, text, { offerLift = false, offerBook = false } = {}) {
  currentBubbleVisible = true;
  bubbleStateEl.textContent = stateLabel; bubbleTextEl.textContent = text; bubbleActionsEl.innerHTML = '';
  if (offerLift) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bubble-btn'; b.textContent = 'Take the glass lift';
    b.addEventListener('click', () => startLiftRide(1)); bubbleActionsEl.appendChild(b);
  }
  if (offerBook) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bubble-btn'; b.textContent = 'Book a visit';
    b.addEventListener('click', openBookModal); bubbleActionsEl.appendChild(b);
  }
}
function appendChatMessage(role, text) {
  const div = document.createElement('div'); div.className = `chat-msg ${role === 'user' ? 'user' : 'bot'}`; div.textContent = text;
  chatMessages.appendChild(div); chatMessages.scrollTop = chatMessages.scrollHeight;
}
function greetIfFirstTime() {
  if (hasGreeted) return; hasGreeted = true; world.robot.setState('welcoming');
  const g = 'Namaste, I am Tara at Skyline Homes in Worli. Are you looking for a 2 BHK or 3 BHK sea-facing flat?';
  showRobotBubble('Tara', g, { offerLift: true }); appendChatMessage('bot', g); chatHistory.push({ role: 'receptionist', text: g });
  setTimeout(() => { if (world.robot.getState() === 'welcoming') world.robot.setState('idle'); }, 3600);
}
function openChatPanel() {
  if (player.floor !== 'ground') goToZone('lobby');
  greetIfFirstTime(); chatPanel.classList.remove('hidden'); chatInput.focus(); world.robot.setState('listening');
}
document.getElementById('btn-talk').addEventListener('click', () => { if (chatPanel.classList.contains('hidden')) openChatPanel(); else chatPanel.classList.add('hidden'); });
document.getElementById('btn-chat-close').addEventListener('click', () => { chatPanel.classList.add('hidden'); if (world.robot.getState() === 'listening') world.robot.setState('idle'); });
chatInput.addEventListener('input', () => { if (chatInput.value.trim()) world.robot.setState('listening'); });

function executeTaraAction(action) {
  if (!action || typeof action !== 'object') return;
  if (action.type === 'startTour') {
    hideHero(); startTour();
  } else if (action.type === 'setTime' && Number.isFinite(action.time)) {
    const t = THREE.MathUtils.clamp(action.time, 0, 1);
    timeSlider.value = String(t);
    syncTimeUI(t);
  } else if (action.type === 'toggleDoors') {
    const open = Boolean(action.open);
    for (const d of (world.doors || [])) d.setOpen(open);
    ambientAudio.playDoorSound(open);
  } else if (action.type === 'focusLandmark' && action.landmark) {
    hideHero(); focusLandmark(action.landmark);
  } else if (action.type === 'openModal') {
    if (action.modal === 'book') {
      openBookModal();
    } else if (action.modal === 'emi' || action.modal === 'plan') {
      updateEmiCalc();
      planModal?.classList.remove('hidden');
      const targetTab = action.modal === 'emi' ? 'emi' : 'floorplan';
      document.querySelectorAll('.modal-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === targetTab));
      document.getElementById('tab-floorplan')?.classList.toggle('hidden', targetTab !== 'floorplan');
      document.getElementById('tab-emi')?.classList.toggle('hidden', targetTab !== 'emi');
    }
  } else if (action.type === 'setFloor' && action.floor) {
    setFloorAndWing(action.floor, action.wing || selectedWing, false);
  } else if (action.type === 'goToRoom' && action.room) {
    hideHero();
    if (action.floor || action.wing) setFloorAndWing(action.floor || selectedFloor, action.wing || selectedWing, true);
    if (player.floor !== 'flat') goToZone('flat');
    goToRoom(action.room);
  } else if (action.type === 'goToZone' && action.zone) {
    hideHero(); goToZone(action.zone);
  }
}

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault(); const message = chatInput.value.trim(); if (!message) return;
  chatInput.value = ''; chatSend.disabled = true; appendChatMessage('user', message);
  world.robot.setState('thinking'); showRobotBubble('Thinking...', 'One moment, let me check that for you.');
  try {
    const res = await fetch('/api/chat', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        leadId: visitorLeadId, name: 'Lobby Visitor', phone: '', message,
        history: chatHistory.slice(-8), currentFloor: selectedFloor, currentWing: selectedWing,
      }),
    });
    const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Could not reach the receptionist.');
    visitorLeadId = data.leadId || visitorLeadId;
    chatHistory.push({ role: 'visitor', text: message }, { role: 'receptionist', text: data.reply });
    appendChatMessage('bot', data.reply); world.robot.setState('talking');
    showRobotBubble('Tara', data.reply, { offerLift: Boolean(data.offerLift), offerBook: Boolean(data.offerBook) });
    if (data.action) executeTaraAction(data.action);
    setTimeout(() => { if (world.robot.getState() === 'talking') world.robot.setState('idle'); }, Math.min(7000, Math.max(2500, data.reply.length * 45)));
  } catch (err) {
    const fb = err.message || 'Please try again in a moment.';
    appendChatMessage('bot', fb); world.robot.setState('idle'); showRobotBubble('Front Desk', fb, { offerLift: true, offerBook: true });
  } finally { chatSend.disabled = false; }
});

const anchorVec = new THREE.Vector3();
function updateBubblePosition() {
  if (!currentBubbleVisible || IS_CROWD_MODE || player.floor !== 'ground' || player.liftRiding) { bubbleEl.classList.add('hidden'); return; }
  world.robot.bubbleAnchor.getWorldPosition(anchorVec);
  if (camera.position.distanceTo(anchorVec) > 15.5) { bubbleEl.classList.add('hidden'); return; }
  anchorVec.project(camera);
  if (anchorVec.z > 1) { bubbleEl.classList.add('hidden'); return; }
  bubbleEl.style.left = `${THREE.MathUtils.clamp((anchorVec.x * 0.5 + 0.5) * window.innerWidth, 155, window.innerWidth - 155)}px`;
  bubbleEl.style.top = `${THREE.MathUtils.clamp((-anchorVec.y * 0.5 + 0.5) * window.innerHeight, 110, window.innerHeight - 160)}px`;
  bubbleEl.classList.remove('hidden');
}

let _timeRafPending = false;
let _pendingTimeVal = 0.28;
timeSlider.addEventListener('input', () => {
  _pendingTimeVal = parseFloat(timeSlider.value);
  if (!_timeRafPending) {
    _timeRafPending = true;
    requestAnimationFrame(() => { _timeRafPending = false; syncTimeUI(_pendingTimeVal); });
  }
});

function openBookModal() { bookStatus.textContent = ''; bookStatus.className = 'form-status'; bookModal.classList.remove('hidden'); }
document.getElementById('btn-book').addEventListener('click', openBookModal);
document.getElementById('btn-book-cancel').addEventListener('click', () => bookModal.classList.add('hidden'));
bookModal.addEventListener('click', (e) => { if (e.target === bookModal) bookModal.classList.add('hidden'); });
bookForm.addEventListener('submit', async (e) => {
  e.preventDefault(); const btn = document.getElementById('btn-book-submit'); btn.disabled = true;
  bookStatus.className = 'form-status'; bookStatus.textContent = 'Saving your visit request...';
  const payload = {
    name: document.getElementById('bk-name').value.trim(),
    phone: document.getElementById('bk-phone').value.trim(),
    time: document.getElementById('bk-time').value.trim(),
    flatType: document.getElementById('bk-flat').value,
    floor: selectedFloor,
    unitWing: selectedWing,
    leadId: visitorLeadId,
  };
  try {
    const res = await fetch('/api/bookings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Could not save visit.');
    const code = data.confirmationCode ? ` (${data.confirmationCode})` : '';
    bookStatus.textContent = `Visit confirmed${code}. The owner has received your request.`;
    showToast(`Visit requested${code} for <strong>${payload.time}</strong>`);
    setTimeout(() => { bookModal.classList.add('hidden'); bookForm.reset(); }, 1800);
  } catch (err) { bookStatus.className = 'form-status err'; bookStatus.textContent = err.message; }
  finally { btn.disabled = false; }
});

let tourActive = false; let tourElapsed = 0; let tourSofaSwapped = 0; const TOUR_DURATION = 60.0;
const lerp3 = (a, b, t) => new THREE.Vector3(THREE.MathUtils.lerp(a[0], b[0], t), THREE.MathUtils.lerp(a[1], b[1], t), THREE.MathUtils.lerp(a[2], b[2], t));
const smooth = (t) => { const c = THREE.MathUtils.clamp(t, 0, 1); return c * c * (3 - 2 * c); };

function startTour() {
  if (IS_CROWD_MODE) return;
  tourActive = true; tourElapsed = 0; tourSofaSwapped = 0;
  chatPanel.classList.add('hidden'); bookModal.classList.add('hidden'); walkHint.classList.add('hidden');
  tourHud.classList.remove('hidden'); document.getElementById('main-bottom').style.opacity = '0.35'; syncTimeUI(0.32);
}
function stopTour() {
  tourActive = false; tourHud.classList.add('hidden'); liftOverlay.classList.add('hidden');
  document.getElementById('main-bottom').style.opacity = '1'; walkHint.classList.remove('hidden');
}
document.getElementById('btn-tour').addEventListener('click', startTour);
document.getElementById('btn-tour-stop').addEventListener('click', () => { stopTour(); goToZone('balcony'); });

function updateTour(dt) {
  tourElapsed += dt;
  tourProgressFill.style.width = `${Math.min(1, tourElapsed / TOUR_DURATION) * 100}%`;
  const pos = new THREE.Vector3(); const look = new THREE.Vector3();
  if (tourElapsed < 10) {
    const u = smooth(tourElapsed / 10);
    pos.copy(lerp3([-20, 10, 74], [0, 2.2, 16.5], u)); look.copy(lerp3([0, 42, 0], [0, 3.0, 2], u));
    targetEntranceOpen = tourElapsed > 7 ? 1 : 0; currentLiftY = 0; atmosphere.updateShadowTarget(0); player.floor = 'ground';
    tourTitle.textContent = 'Worli Seafront Arrival'; tourDesc.textContent = 'Skyline Homes rising beside the Arabian Sea and Bandra–Worli Sea Link.'; bubbleEl.classList.add('hidden');
  } else if (tourElapsed < 19) {
    const u = smooth((tourElapsed - 10) / 9);
    targetEntranceOpen = u < 0.45 ? 1 : 0; pos.copy(lerp3([0, 2.0, 12.2], [1.6, 1.85, 4.4], u)); look.copy(lerp3([0, 2.2, 0], [0, 1.8, -0.55], u));
    tourTitle.textContent = 'The Grand Lobby'; tourDesc.textContent = 'Double-height marble atrium with your live concierge greeting guests in English, Hindi, or Hinglish.';
    if (tourElapsed > 12.5 && tourElapsed < 18.5) { world.robot.setState('welcoming'); currentBubbleVisible = true; showRobotBubble('Receptionist', 'Welcome to Skyline Homes. Let me take you up in our panoramic glass lift to view the sea-facing 2 BHK.'); }
  } else if (tourElapsed < 29) {
    const u = smooth((tourElapsed - 19) / 10);
    currentLiftY = u * FLOOR_HEIGHT; targetLiftDoorOpen = u < 0.14 ? (1 - u / 0.14) : (u > 0.9 ? (u - 0.9) / 0.1 : 0);
    pos.set(0, currentLiftY + 1.85, -11.4); look.set(-18, currentLiftY + 1.2, -32);
    liftOverlay.classList.remove('hidden'); liftFloorEl.textContent = currentLiftY < 2 ? 'G' : String(Math.min(12, Math.round((currentLiftY / FLOOR_HEIGHT) * 12)));
    atmosphere.updateShadowTarget(currentLiftY > 24 ? FLOOR_HEIGHT : 0); player.floor = 'lift'; bubbleEl.classList.add('hidden');
    tourTitle.textContent = 'Panoramic Glass Lift'; tourDesc.textContent = 'Ascending toward the sky as Worli and the Arabian Sea unfold below.';
  } else if (tourElapsed < 40) {
    world.setApartmentState(FLOOR_HEIGHT, 0);
    world.setInsideFloorMode(true, FLOOR_HEIGHT);
    liftOverlay.classList.add('hidden'); player.floor = 'flat'; currentLiftY = FLOOR_HEIGHT; targetLiftDoorOpen = 1; atmosphere.updateShadowTarget(FLOOR_HEIGHT);
    const u = smooth((tourElapsed - 29) / 11);
    pos.copy(lerp3([-7.1, FLOOR_HEIGHT + 1.75, -0.2], [-2.2, FLOOR_HEIGHT + 1.75, -1.5], u)); look.copy(lerp3([-3.2, FLOOR_HEIGHT + 0.85, -3.2], [-4.8, FLOOR_HEIGHT + 0.7, -3.0], u));
    if (tourElapsed > 34 && tourSofaSwapped === 0) { tourSofaSwapped = 1; const sw = world.cycleSofaColor(); showToast(`<span class="swatch-dot" style="background:${sw.hex}"></span>Sofa fabric: <strong>${sw.name}</strong>`, 2000); }
    if (tourElapsed > 37 && tourSofaSwapped === 1) { tourSofaSwapped = 2; const sw = world.cycleSofaColor(); showToast(`<span class="swatch-dot" style="background:${sw.hex}"></span>Sofa fabric: <strong>${sw.name}</strong>`, 2000); }
    tourTitle.textContent = 'Sea-Facing Living Room'; tourDesc.textContent = 'Bespoke furnished 2 BHK interiors — click the sofa any time to explore fabrics.';
  } else if (tourElapsed < 48) {
    const u = smooth((tourElapsed - 40) / 8);
    if (u < 0.5) { const k = smooth(u * 2); pos.copy(lerp3([2.4, FLOOR_HEIGHT + 1.85, -7.2], [2.4, FLOOR_HEIGHT + 1.75, 0.2], k)); look.copy(lerp3([6.4, FLOOR_HEIGHT + 1.2, -5.2], [5.8, FLOOR_HEIGHT + 1.0, 4.2], k)); tourTitle.textContent = 'Modular Kitchen & Dining'; tourDesc.textContent = 'Open quartz island counter flowing seamlessly into the dining suite.'; }
    else { const k = smooth((u - 0.5) * 2); pos.copy(lerp3([-1.2, FLOOR_HEIGHT + 1.8, 1.8], [-7.5, FLOOR_HEIGHT + 1.8, 3.8], k)); look.copy(lerp3([-2.0, FLOOR_HEIGHT + 1.1, 4.5], [-10.0, FLOOR_HEIGHT + 1.3, 1.5], k)); tourTitle.textContent = 'Two Private Bedrooms'; tourDesc.textContent = 'Calm linen suites designed around panoramic sea and skyline vistas.'; }
  } else if (tourElapsed < TOUR_DURATION) {
    const u = smooth((tourElapsed - 48) / 12);
    pos.copy(lerp3([-9.0, FLOOR_HEIGHT + 1.75, -1.0], [-12.0, FLOOR_HEIGHT + 1.72, 2.2], u)); look.copy(lerp3([-48, FLOOR_HEIGHT - 8, -42], [-102, FLOOR_HEIGHT - 28, -96], u));
    syncTimeUI(THREE.MathUtils.lerp(0.32, 0.94, u)); tourTitle.textContent = 'From Morning to Night'; tourDesc.textContent = 'Golden hour softens into Mumbai’s glowing skyline and illuminated Sea Link.';
  } else {
    stopTour(); selectedFloor = 12; selectedWing = 'A';
    if (flatRoomsRail) flatRoomsRail.classList.remove('hidden');
    goToRoom('balcony'); showToast('Tour complete — use ▲/▼ to switch floors or book a visit', 4000); return;
  }
  camera.position.copy(pos); camera.lookAt(look);
}

let crowdManager = null;
function renderCrowdStats(stats) {
  if (!stats) return;
  document.getElementById('c-total').textContent = stats.totalLeads ?? 0;
  document.getElementById('c-pending').textContent = stats.pending ?? 0;
  document.getElementById('c-hot').textContent = stats.hot ?? 0;
  document.getElementById('c-warm').textContent = stats.warm ?? 0;
  document.getElementById('c-cold').textContent = stats.cold ?? 0;
}
function showCrowdDetail(lead) {
  crowdDetail.classList.remove('hidden');
  document.getElementById('cd-name').textContent = lead.name || 'Guest';
  const badge = document.getElementById('cd-badge');
  const label = lead.status === 'pending' ? 'WAITING' : (lead.score || lead.status.toUpperCase());
  badge.textContent = label;
  badge.style.background = label === 'HOT' ? '#dc2626' : (label === 'WARM' ? '#ea580c' : (label === 'COLD' ? '#2563eb' : '#64748b'));
  document.getElementById('cd-phone').textContent = lead.phone || 'No phone provided';
  document.getElementById('cd-msg').textContent = lead.message || '';
  document.getElementById('cd-reply').textContent = lead.reply || (lead.status === 'pending' ? 'Waiting for receptionist answer...' : '');
}
const landmarkPinsContainer = document.getElementById('landmark-pins');
const connectivityBar = document.getElementById('connectivity-bar');
const connChipsWrap = document.getElementById('conn-chips');
const btnBackTower = document.getElementById('btn-back-tower');
const connChipButtons = Array.from(document.querySelectorAll('.conn-chip[data-landmark]'));
let activeLandmark = null;
let landmarkFly = null;
const lmPinEls = [];

if (world.landmarks && landmarkPinsContainer) {
  for (const lm of world.landmarks) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'lm-pin hidden';
    el.innerHTML = `${lm.name} <span>${lm.time}</span>`;
    el.addEventListener('click', (e) => { e.stopPropagation(); focusLandmark(lm.id); });
    landmarkPinsContainer.appendChild(el);
    lmPinEls.push({ lm, el });
  }
}

document.getElementById('btn-conn-toggle')?.addEventListener('click', () => {
  connChipsWrap?.classList.toggle('collapsed');
});

function clearLandmarkFocus() {
  activeLandmark = null;
  landmarkFly = null;
  if (world.highlightLandmark) world.highlightLandmark(null);
  connChipButtons.forEach((b) => b.classList.remove('active'));
  lmPinEls.forEach(({ el }) => el.classList.remove('active'));
  btnBackTower?.classList.add('hidden');
}

function focusLandmark(id) {
  const lm = (world.landmarks || []).find((l) => l.id === id);
  if (!lm) return;
  hideHero();
  if (tourActive) stopTour();
  player.liftRiding = false;
  liftOverlay.classList.add('hidden');
  chatPanel.classList.add('hidden');
  if (flatRoomsRail) flatRoomsRail.classList.add('hidden');
  activeLandmark = lm;
  if (world.highlightLandmark) world.highlightLandmark(id);
  connChipButtons.forEach((b) => b.classList.toggle('active', b.dataset.landmark === id));
  lmPinEls.forEach(({ lm: item, el }) => el.classList.toggle('active', item.id === id));
  btnBackTower?.classList.remove('hidden');
  // Smooth camera glide from current viewpoint to frame the selected landmark & its golden connectivity path
  const startLook = new THREE.Vector3();
  camera.getWorldDirection(startLook).multiplyScalar(32).add(camera.position);
  landmarkFly = {
    t: 0,
    dur: 1.35,
    fromPos: camera.position.clone(),
    toPos: new THREE.Vector3(...lm.camPos),
    fromLook: startLook,
    toLook: new THREE.Vector3(...lm.lookAt),
  };
  atmosphere.updateShadowTarget(0);
  showToast(`<strong>${lm.name}</strong> &middot; ${lm.time} from Skyline Homes`, 3200);
}

let hoveredLandmarkId = null;
connChipButtons.forEach((btn) => {
  btn.addEventListener('click', () => focusLandmark(btn.dataset.landmark));
  btn.addEventListener('mouseenter', () => {
    hoveredLandmarkId = btn.dataset.landmark;
    if (!activeLandmark && world.highlightLandmark) world.highlightLandmark(hoveredLandmarkId);
  });
  btn.addEventListener('mouseleave', () => {
    hoveredLandmarkId = null;
    if (!activeLandmark && world.highlightLandmark) world.highlightLandmark(null);
  });
});
btnBackTower?.addEventListener('click', () => {
  clearLandmarkFocus();
  goToZone('outside');
});

const lmVec = new THREE.Vector3();
function updateLandmarkPins() {
  // Fix 3D pin occlusion bleed-through: only show the ACTIVE or HOVERED landmark pin (never cluttering through the main building!)
  const targetPinId = activeLandmark ? activeLandmark.id : hoveredLandmarkId;
  const showPins = !IS_CROWD_MODE && !tourActive && !player.liftRiding && Boolean(targetPinId);
  if (connectivityBar) connectivityBar.classList.toggle('hidden', IS_CROWD_MODE || tourActive);
  if (!showPins) {
    for (const { el } of lmPinEls) el.classList.add('hidden');
    return;
  }
  for (const { lm, el } of lmPinEls) {
    if (lm.id !== targetPinId) { el.classList.add('hidden'); continue; }
    lmVec.set(lm.pinPos[0], lm.pinPos[1], lm.pinPos[2]);
    lmVec.project(camera);
    const inFront = lmVec.z > -1 && lmVec.z < 1;
    const x = (lmVec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-lmVec.y * 0.5 + 0.5) * window.innerHeight;
    if (!inFront || x < 24 || x > window.innerWidth - 24 || y < 56 || y > window.innerHeight - 84) {
      el.classList.add('hidden');
    } else {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.classList.remove('hidden');
    }
  }
}

async function initCrowdMode() {
  hideHero();
  world.setCeilingVisible(false); crowdHud.classList.remove('hidden');
  document.getElementById('main-bottom').style.display = 'none';
  document.getElementById('main-actions').style.display = 'none';
  walkHint.classList.add('hidden'); bubbleEl.classList.add('hidden');
  targetEntranceOpen = 1; syncTimeUI(0.32); updateCrowdCamera();
  crowdManager = createCrowdManager(scene, showCrowdDetail);
  try {
    const res = await fetch('/api/leads'); const data = await res.json();
    for (const lead of (data.leads || [])) crowdManager.addOrUpdateLead(lead, true);
    renderCrowdStats(data.stats);
  } catch (err) { console.error(err); }
  const sse = new EventSource('/api/events');
  sse.addEventListener('snapshot', (e) => renderCrowdStats(JSON.parse(e.data).stats));
  sse.addEventListener('lead_created', (e) => { const d = JSON.parse(e.data); crowdManager.addOrUpdateLead(d.lead, false); renderCrowdStats(d.stats); });
  sse.addEventListener('lead_updated', (e) => { const d = JSON.parse(e.data); crowdManager.addOrUpdateLead(d.lead, false); renderCrowdStats(d.stats); });
}

let lastTime = performance.now(); let elapsed = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000); lastTime = now; elapsed += dt;
  checkAdaptiveQuality(dt);
  if (atmosphere.updateSkyDrift) atmosphere.updateSkyDrift(elapsed);

  if (IS_CROWD_MODE) {
    if (crowdManager) crowdManager.update(dt, elapsed);
    world.update(dt, elapsed, camera.position, 1, 1, 0);
    composer.render(); return;
  }
  if (tourActive) {
    updateTour(dt);
    world.update(dt, elapsed, camera.position, targetEntranceOpen, targetLiftDoorOpen, currentLiftY);
    updatePerformanceZone();
    updateLandmarkPins();
    // Sync door proximity prompt cleanly (always hidden outside 2 BHK flat!)
  if (doorHintEl) {
    if (player.floor !== 'flat') {
      doorHintEl.classList.add('hidden');
    } else if (hoveredDoorId == null) {
      doorHintEl.classList.add('hidden');
    }
  }
  updateBubblePosition(); composer.render(); return;
  }
  if (activeLandmark && landmarkFly) {
    landmarkFly.t = Math.min(1, landmarkFly.t + dt / landmarkFly.dur);
    const k = smooth(landmarkFly.t);
    camera.position.lerpVectors(landmarkFly.fromPos, landmarkFly.toPos, k);
    const curLook = new THREE.Vector3().lerpVectors(landmarkFly.fromLook, landmarkFly.toLook, k);
    camera.lookAt(curLook);
    world.update(dt, elapsed, camera.position, targetEntranceOpen, targetLiftDoorOpen, currentLiftY);
    updatePerformanceZone();
    updateLandmarkPins();
    // Sync door proximity prompt cleanly (always hidden outside 2 BHK flat!)
  if (doorHintEl) {
    if (player.floor !== 'flat') {
      doorHintEl.classList.add('hidden');
    } else if (hoveredDoorId == null) {
      doorHintEl.classList.add('hidden');
    }
  }
  updateBubblePosition(); composer.render(); return;
  }
  if (player.liftRiding) {
    player.liftProgress += dt / 6.5;
    const topY = getFloorElevation(selectedFloor);
    if (player.liftProgress >= 1) {
      player.liftProgress = 1; player.liftRiding = false; targetLiftDoorOpen = 1; liftOverlay.classList.add('hidden');
      if (player.liftDir === 1) {
        if (flatRoomsRail) flatRoomsRail.classList.remove('hidden');
        goToRoom('living');
      } else {
        world.setInsideFloorMode(false);
        if (flatRoomsRail) flatRoomsRail.classList.add('hidden');
        player.floor = 'ground'; currentLiftY = 0; player.pos.set(0, EYE_HEIGHT, 4.2); player.yaw = 0; player.pitch = 0.02;
        atmosphere.updateShadowTarget(0); setActiveZonePill('lobby');
      }
      applyCameraTransform();
    } else {
      const eased = smooth(player.liftProgress);
      currentLiftY = player.liftDir === 1 ? eased * topY : (1 - eased) * topY;
      player.pos.y = currentLiftY + EYE_HEIGHT;
      const fCur = currentLiftY < 4 ? 'G' : String(Math.max(1, Math.min(selectedFloor, Math.round((currentLiftY / topY) * selectedFloor))));
      liftFloorEl.textContent = fCur;
      atmosphere.updateShadowTarget(currentLiftY > 24 ? currentLiftY : 0);
      applyCameraTransform();
    }
  } else {
    // Smooth live floor elevation & wing rotation inside 2 BHK Flat & Balcony!
    if (player.floor === 'flat') {
      const targetY = getFloorElevation(selectedFloor);
      const targetYaw = UNIT_WINGS[selectedWing].yaw;
      const prevY = displayFloorY;
      displayFloorY = THREE.MathUtils.lerp(displayFloorY, targetY, Math.min(1, dt * 4.5));
      displayWingYaw = THREE.MathUtils.lerp(displayWingYaw, targetYaw, Math.min(1, dt * 5.0));
      if (Math.abs(displayFloorY - prevY) > 0.01) atmosphere.updateShadowTarget(displayFloorY);
      world.setApartmentState(displayFloorY, displayWingYaw);
      currentLiftY = displayFloorY;
    }
    const fIn = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - joyVec.y;
    const sIn = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joyVec.x;
    if (Math.abs(fIn) > 0.01 || Math.abs(sIn) > 0.01) {
      const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 7.8 : 4.8;
      const mx = (-Math.sin(player.yaw) * fIn + Math.cos(player.yaw) * sIn);
      const mz = (-Math.cos(player.yaw) * fIn - Math.sin(player.yaw) * sIn);
      const len = Math.hypot(mx, mz) || 1;
      moveWithCollision((mx / len) * speed * dt, (mz / len) * speed * dt);
    }
    if (player.floor === 'ground') {
      targetEntranceOpen = (Math.abs(player.pos.x) < 6 && player.pos.z > 8.5 && player.pos.z < 19.5) ? 1 : 0;
      if (player.pos.z < 12.6 && player.zone === 'outside') { setActiveZonePill('lobby'); greetIfFirstTime(); }
      else if (player.pos.z > 14.5 && player.zone === 'lobby') setActiveZonePill('outside');
      if (Math.abs(player.pos.x) < 2.1 && player.pos.z < -9.5) startLiftRide(1);
    } else if (player.floor === 'flat') {
      if (player.pos.x < -9.5 && player.zone !== 'balcony') setActiveZonePill('balcony');
      else if (player.pos.x >= -9.5 && player.zone !== 'flat') setActiveZonePill('flat');
      if (Math.abs(player.pos.x) < 2.1 && player.pos.z < -10.5) startLiftRide(-1);
    }
    applyCameraTransform();
  }
  world.update(dt, elapsed, camera.position, targetEntranceOpen, targetLiftDoorOpen, currentLiftY, player.floor === 'flat' || player.zone === 'lobby');
  updatePerformanceZone();
  updateLandmarkPins();
  // Sync door proximity prompt cleanly (always hidden outside 2 BHK flat!)
  if (doorHintEl) {
    if (player.floor !== 'flat') {
      doorHintEl.classList.add('hidden');
    } else if (hoveredDoorId == null) {
      doorHintEl.classList.add('hidden');
    }
  }
  updateBubblePosition(); composer.render();
}

window.addEventListener('resize', () => {
  const w = window.innerWidth; const h = window.innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h); composer.setSize(w, h);
  bloomPass.setSize(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
  const pr = renderer.getPixelRatio();
  fxaaPass.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
});

async function boot() {
  syncFloorUI();
  if (IS_CROWD_MODE) await initCrowdMode();
  else { setActiveZonePill('outside'); applyCameraTransform(); if (IS_TOUR_AUTO) { hideHero(); startTour(); } }
  setTimeout(() => loader.classList.add('hidden'), 320);
  requestAnimationFrame(animate);
}
boot();
