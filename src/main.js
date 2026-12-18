import * as THREE from 'three';
import { Input } from './engine/input.js';
import { ThirdPersonCamera } from './engine/camera.js';
import { PALETTES, makeCharacter } from './engine/voxel.js';
import { Player } from './game/player.js';
import { Level } from './game/level.js';
import { LEVELS } from './game/levels.js';
import { HUD } from './game/hud.js';
import { sfx, setVolumes, initAudio } from './game/audio.js';
import { Music } from './game/music.js';
import { loadSettings, saveSettings } from './game/settings.js';
import { setConeColorblind } from './game/npc.js';
import {
  REWARDS,
  createRun,
  chooseRewards,
  addReward,
  rewardSpeedMult,
  rewardDetectMult,
  rewardRangeMult,
  rewardGrace,
  hasPaper,
  paperCooldown,
  activeRewards,
} from './game/rewards.js';
import { rankFor, isBetterRank, normalizeProgress } from './game/run.js';
import { stepPaperBall } from './game/paperball.js';
import { NOISE, movementNoiseRadius } from './game/noise.js';

const STORAGE_KEY = 'voxel-school-escape-progress-v2';
const LEGACY_STORAGE_KEY = 'voxel-school-escape-progress-v1';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 160);
const input = new Input(canvas);
const camRig = new ThirdPersonCamera(camera, input);
const player = new Player();

const topCamera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 140);
topCamera.up.set(0, 0, -1);
let activeCamera = camera;
let viewMode = 'third';

function fitTopCamera(def) {
  const f = def.floor;
  const aspect = Math.max(0.1, window.innerWidth / window.innerHeight);
  const pad = 2.6;
  const needW = f.w + pad * 2;
  const needH = f.d + pad * 2;
  let worldH = needH;
  let worldW = worldH * aspect;
  if (worldW < needW) {
    worldW = needW;
    worldH = worldW / aspect;
  }
  topCamera.left = -worldW / 2;
  topCamera.right = worldW / 2;
  topCamera.top = worldH / 2;
  topCamera.bottom = -worldH / 2;
  topCamera.position.set(f.x, 48, f.z);
  topCamera.lookAt(f.x, 0, f.z);
  topCamera.updateProjectionMatrix();
}

let mode = 'menu';
let currentIndex = 0;
let scene = null;
let level = null;
let world = null;
let menuStudent = null;
let menuClock = 0;
let wasSpotted = false;
let lastPauseTime = 0;
let run = createRun();
let pendingNext = -1;
let transitionTimer = 0;
let paperCooldownLeft = 0;
let paperBall = null;
let bossWait = 0;
let heartbeatTimer = 0;
let audioUnlocked = false;
let introTimer = 0;
let bustedTimer = 0;
let settingsReturn = 'menu';
let settings = loadSettings(typeof localStorage !== 'undefined' ? localStorage : null);
const tmpVec = new THREE.Vector3();
const PAPER_GEO = new THREE.BoxGeometry(0.16, 0.16, 0.16);
const PAPER_MAT = new THREE.MeshLambertMaterial({ color: '#f4f1e8' });

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeProgress(JSON.parse(raw));
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const migrated = normalizeProgress(JSON.parse(legacy));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    // Storage may be unavailable; start fresh.
  }
  return { unlocked: 1, bestRank: null, bestTime: null };
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage may be unavailable (private mode); progress just won't persist.
  }
}

let progress = loadProgress();

const hud = new HUD({
  onAction: (action, data) => handleAction(action, data),
});

function applySettings() {
  setVolumes({
    master: settings.master,
    sfx: settings.sfx,
    music: settings.music,
    muted: settings.muted,
  });
  camRig.sensitivity = settings.sensitivity;
  camRig.invertY = settings.invertY;
  setConeColorblind(settings.colorblindCones);
  player.reduceMotion = settings.reduceMotion;
  const shadowOn = settings.shadows !== 'off';
  if (renderer.shadowMap.enabled !== shadowOn) {
    renderer.shadowMap.enabled = shadowOn;
    if (scene) {
      scene.traverse((o) => {
        if (o.isMesh && o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) m.needsUpdate = true;
        }
      });
    }
  }
  if (scene) {
    scene.traverse((o) => {
      if (o.isLight && o.shadow) {
        const size = settings.shadows === 'low' ? 1024 : 2048;
        if (o.shadow.mapSize.x !== size) {
          o.shadow.mapSize.set(size, size);
          if (o.shadow.map) {
            o.shadow.map.dispose();
            o.shadow.map = null;
          }
        }
      }
    });
  }
}

applySettings();

input.onLockLost = () => {
  if (mode === 'playing' && viewMode === 'third') pause();
};

function handleAction(action, data) {
  switch (action) {
    case 'start': {
      const i = Number(data.level) || 0;
      if (i < progress.unlocked) startLevel(i);
      break;
    }
    case 'resume':
      resume();
      break;
    case 'retry':
      run.restarts += 1;
      startLevel(currentIndex, { keepRun: true });
      break;
    case 'next':
      startLevel(Math.min(currentIndex + 1, LEVELS.length - 1), { keepRun: true });
      break;
    case 'reward': {
      const id = data.reward;
      if (!REWARDS[id] || mode !== 'reward') break;
      addReward(run, id);
      run.pendingToast = `${REWARDS[id].name} acquired`;
      Music.stinger('reward');
      hud.setRewards(activeRewards(run));
      hud.setPaperUnlocked(hasPaper(run));
      beginTransition(currentIndex + 1);
      break;
    }
    case 'quit-run':
      if (mode === 'paused') {
        lastPauseTime = performance.now();
        hud.showQuitConfirm(LEVELS[currentIndex]);
      }
      break;
    case 'menu':
      showMenu();
      break;
    case 'again':
      startLevel(0);
      break;
    case 'toggle-view':
      toggleView();
      break;
    case 'settings':
      settingsReturn = mode === 'paused' ? 'paused' : 'menu';
      hud.showSettings(settings);
      break;
    case 'settings-back':
      if (settingsReturn === 'paused' && mode === 'paused') hud.showPause(LEVELS[currentIndex]);
      else showMenu();
      break;
    case 'setting-change': {
      const { key, value } = data;
      if (key === 'master' || key === 'music' || key === 'sfx') {
        settings[key] = Math.min(1, Math.max(0, Number(value) / 100));
      } else if (key === 'sensitivity') {
        settings.sensitivity = Math.min(2.5, Math.max(0.3, Number(value) / 100));
      } else if (key === 'invertY' || key === 'colorblindCones' || key === 'reduceMotion') {
        settings[key] = !!value;
      } else if (key === 'shadows') {
        settings.shadows = value;
      }
      saveSettings(localStorage, settings);
      applySettings();
      break;
    }
    default:
      break;
  }
}

function addLights(targetScene, def) {
  const mood = def.mood;
  const hemi = new THREE.HemisphereLight(
    mood.hemiSky || '#ffffff',
    mood.hemiGround || '#7a7a6a',
    mood.hemiIntensity ?? 1.3
  );
  targetScene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff6e0', mood.sunIntensity ?? 2.1);
  sun.position.set(10, 30, 13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 80;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  targetScene.add(sun);
  targetScene.add(sun.target);
}

function clearPaperBall() {
  if (!paperBall) return;
  if (scene) scene.remove(paperBall.mesh);
  paperBall = null;
}

function disposeLevel() {
  clearPaperBall();
  if (level) {
    level.dispose();
    level = null;
  }
  scene = null;
}

function startLevel(index, { keepRun = false } = {}) {
  if (index < 0 || index >= LEVELS.length || index >= progress.unlocked) return;
  const previousIndex = currentIndex;
  if (!keepRun) run = createRun({ practice: index > 0 });
  currentIndex = index;
  const def = LEVELS[index];

  disposeLevel();
  scene = new THREE.Scene();
  scene.background = new THREE.Color(def.mood.sky);
  addLights(scene, def);

  level = new Level(def);
  scene.add(level.group);
  world = level.getWorld();

  player.spawn(def.spawn);
  player.speedMult = rewardSpeedMult(run);
  player.setHidden(false);
  scene.add(player.group);
  applySettings();

  const rangeMult = rewardRangeMult(run);
  if (rangeMult !== 1) {
    for (const npc of level.npcs) {
      npc.range *= rangeMult;
      npc.cone.range = npc.range;
    }
  }
  run.grace = rewardGrace(run);
  run.hallPassLeft = run.rewards.hallpass || 0;
  run.levelTime = 0;
  paperCooldownLeft = 0;
  bossWait = 0;

  viewMode = 'third';
  activeCamera = camera;
  fitTopCamera(def);
  input.allowLock = true;
  camRig.dist = def.camDist ?? 7.4;
  camRig.reset(
    def.spawn.yaw + Math.PI + (def.camYawOffset ?? 0),
    def.camPitch ?? 0.95
  );
  input.reset();
  input.enabled = false;
  wasSpotted = false;
  heartbeatTimer = 0;
  Music.play(def.id);
  const skipIntro = (keepRun && previousIndex === index) || settings.reduceMotion;

  hud.hideScreen();
  hud.showHud(def);
  hud.setViewMode('third');
  hud.setRewards(activeRewards(run));
  hud.setPaperUnlocked(hasPaper(run));
  hud.update({
    suspicion: 0,
    hasKey: false,
    paperUnlocked: hasPaper(run),
    paperCooldown: 0,
  });
  if (run.pendingToast) {
    hud.showToast(run.pendingToast);
    run.pendingToast = null;
  } else if (run.grace > 0) {
    hud.showToast(`HEAD START — ${run.grace.toFixed(0)}S`, 1200);
  }

  if (skipIntro) {
    mode = 'playing';
    hud.setIntro(false);
    input.enabled = true;
    input.requestLock();
  } else {
    mode = 'intro';
    introTimer = 2.5;
    hud.setIntro(true);
    camRig.initialized = true;
    camRig.lerpRate = 1.15;
    const f = def.floor;
    const span = Math.max(f.w, f.d);
    camRig.pos.set(f.x, Math.max(15, span * 0.62), f.z + span * 0.12);
    camera.position.copy(camRig.pos);
    camera.lookAt(player.x, 1, player.z);
  }
  sfx('ui');
}

function updateIntro(dt) {
  introTimer -= dt;
  camRig.update(dt, player, level.tallCover);
  level.updateCutaway(camera.position, player, dt);
  const skip = input.keys.size > 0 || input.pressed.size > 0;
  if (introTimer <= 0 || skip) {
    mode = 'playing';
    camRig.lerpRate = 9;
    hud.setIntro(false);
    input.reset();
    input.enabled = true;
    input.requestLock();
  }
}

function beginTransition(index) {
  if (index < 0 || index >= LEVELS.length) return;
  pendingNext = index;
  transitionTimer = 1.05;
  mode = 'transition';
  input.enabled = false;
  input.releaseLock();
  input.reset();
  hud.hideHud();
  hud.showTransition(LEVELS[index]);
  sfx('ui');
}

function throwPaper() {
  if (!scene || !level) return;
  const yaw = player.yaw;
  const mesh = new THREE.Mesh(PAPER_GEO, PAPER_MAT);
  mesh.castShadow = true;
  const startY = player.y + 1.05;
  mesh.position.set(player.x, startY, player.z);
  scene.add(mesh);
  paperBall = {
    mesh,
    x: player.x,
    z: player.z,
    y: startY,
    vx: Math.sin(yaw) * 8.5,
    vz: Math.cos(yaw) * 8.5,
    vy: 2.4,
    life: 1.2,
  };
  paperCooldownLeft = paperCooldown(run);
  sfx('ui');
}

function updatePaperBall(dt) {
  if (!paperBall || !level) return;
  const b = paperBall;
  const step = stepPaperBall(b, dt, level.tallCover);
  b.x = step.ball.x;
  b.y = step.ball.y;
  b.z = step.ball.z;
  b.vx = step.ball.vx;
  b.vy = step.ball.vy;
  b.vz = step.ball.vz;
  b.life = step.ball.life;
  b.mesh.position.set(b.x, b.y, b.z);
  b.mesh.rotation.x += dt * 9;
  b.mesh.rotation.z += dt * 6;
  if (step.landed) {
    const x = step.x;
    const z = step.z;
    scene.remove(b.mesh);
    paperBall = null;
    level.distract(x, z, 6.5);
    const distToPlayer = Math.hypot(player.x - x, player.z - z);
    sfx('land', Math.max(0.12, 1 - distToPlayer / 14));
  }
}

function buildMenuScene() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b2a44');

  const hemi = new THREE.HemisphereLight('#dcebff', '#2a3346', 1.25);
  scene.add(hemi);

  const key = new THREE.DirectionalLight('#fff3d6', 2.4);
  key.position.set(4, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -6;
  key.shadow.camera.right = 6;
  key.shadow.camera.top = 6;
  key.shadow.camera.bottom = -6;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 30;
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key);

  const platform = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.5, 4.4),
    new THREE.MeshLambertMaterial({ color: '#2d4263' })
  );
  platform.position.y = -0.25;
  platform.receiveShadow = true;
  scene.add(platform);

  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.16, 4.8),
    new THREE.MeshLambertMaterial({ color: '#3f5a82' })
  );
  edge.position.y = -0.44;
  edge.receiveShadow = true;
  scene.add(edge);

  const deco = makeCharacter(PALETTES.teacher);
  deco.position.set(-1.9, 0, -1.2);
  deco.rotation.y = 0.8;
  scene.add(deco);

  menuStudent = makeCharacter(PALETTES.student);
  scene.add(menuStudent);
  menuClock = 0;
}

function showMenu() {
  mode = 'menu';
  viewMode = 'third';
  activeCamera = camera;
  world = null;
  run = createRun();
  pendingNext = -1;
  input.allowLock = true;
  input.enabled = false;
  input.releaseLock();
  input.reset();
  disposeLevel();
  buildMenuScene();
  hud.hideHud();
  hud.hideScreen();
  hud.setRewards([]);
  hud.setPaperUnlocked(false);
  Music.play('menu');
  hud.showMenu(LEVELS, progress);
}

function pause() {
  if (mode !== 'playing') return;
  mode = 'paused';
  lastPauseTime = performance.now();
  input.enabled = false;
  input.releaseLock();
  input.reset();
  sfx('ui');
  hud.showPause(LEVELS[currentIndex]);
}

function resume() {
  if (mode !== 'paused') return;
  mode = 'playing';
  input.reset();
  input.enabled = true;
  hud.hideScreen();
  if (viewMode === 'third') input.requestLock();
  sfx('ui');
}

function toggleView() {
  if (mode !== 'playing') return;
  if (viewMode === 'third') {
    viewMode = 'top';
    activeCamera = topCamera;
    input.allowLock = false;
    input.releaseLock();
    input.consumeMouse();
    fitTopCamera(LEVELS[currentIndex]);
    if (level) level.resetCutaway();
  } else {
    viewMode = 'third';
    activeCamera = camera;
    input.allowLock = true;
    input.consumeMouse();
    input.requestLock();
  }
  hud.setViewMode(viewMode);
  sfx('ui');
}

function caught() {
  if (mode !== 'playing') return;
  if (run.hallPassLeft > 0) {
    run.hallPassLeft -= 1;
    run.usedHallPass = true;
    run.grace = Math.max(run.grace, 1.6);
    for (const npc of level.npcs) npc.resetToCalm();
    wasSpotted = false;
    const def = LEVELS[currentIndex];
    player.x = def.spawn.x;
    player.z = def.spawn.z;
    player.y = 0;
    player.vy = 0;
    player.velX = 0;
    player.velZ = 0;
    player.animSpeed = 0;
    player.prone = false;
    player.seated = false;
    player.yaw = def.spawn.yaw;
    bossWait = 0;
    camRig.dist = def.camDist ?? 7.4;
    camRig.reset(
      def.spawn.yaw + Math.PI + (def.camYawOffset ?? 0),
      def.camPitch ?? 0.95
    );
    clearPaperBall();
    Music.stinger('hallpass');
    hud.showToast('HALL PASS USED — ONE FREE SAVE', 2200);
    sfx('alert');
    return;
  }
  run.caught += 1;
  mode = 'busted';
  bustedTimer = 0.6;
  clearPaperBall();
  input.enabled = false;
  input.releaseLock();
  input.reset();
  Music.stinger('caught');
  Music.stop(0.9);
  sfx('caught');
  hud.hideHud();
  hud.showBusted();
}

function completeLevel() {
  if (mode !== 'playing') return;
  const def = LEVELS[currentIndex];
  const isLast = currentIndex === LEVELS.length - 1;
  const clearTime = run.levelTime;
  run.levelTimes.push({ name: def.name, time: clearTime });
  if (progress.unlocked < currentIndex + 2) {
    progress.unlocked = Math.min(LEVELS.length, currentIndex + 2);
    saveProgress();
  }
  input.enabled = false;
  input.releaseLock();
  input.reset();
  hud.hideHud();
  clearPaperBall();
  Music.stinger('clear');
  Music.play('results');
  if (isLast) {
    mode = 'win';
    if (run.practice) {
      sfx('complete');
      hud.showPracticeClear(def, clearTime);
      return;
    }
    sfx('win');
    const total = run.gameTime;
    const rank = rankFor({ time: total, caught: run.caught, restarts: run.restarts });
    const bestRank = isBetterRank(rank, progress.bestRank) ? rank : progress.bestRank;
    const bestTime =
      progress.bestTime == null || total < progress.bestTime ? total : progress.bestTime;
    if (bestRank !== progress.bestRank || bestTime !== progress.bestTime) {
      progress.bestRank = bestRank;
      progress.bestTime = bestTime;
      saveProgress();
    }
    hud.showWin({
      time: total,
      rank,
      caught: run.caught,
      restarts: run.restarts,
      activeList: activeRewards(run),
    });
  } else {
    mode = 'reward';
    sfx('complete');
    const next = LEVELS[currentIndex + 1];
    const choices = chooseRewards(run.rewards, 3);
    hud.showRewards(def, next, choices, activeRewards(run), clearTime, run.practice);
  }
}

function updatePlaying(dt) {
  if (input.pressedOnce('KeyR')) {
    run.restarts += 1;
    startLevel(currentIndex, { keepRun: true });
    return;
  }

  run.gameTime += dt;
  run.levelTime += dt;

  if (input.pressedOnce('KeyV')) toggleView();

  if (run.grace > 0) run.grace = Math.max(0, run.grace - dt);
  paperCooldownLeft = Math.max(0, paperCooldownLeft - dt);
  updatePaperBall(dt);
  if (hasPaper(run) && input.pressedOnce('KeyQ') && paperCooldownLeft <= 0) throwPaper();

  const def = LEVELS[currentIndex];

  if (viewMode === 'top') {
    // Top view: north is up, WASD is screen-relative.
    player.update(dt, input, 0, world);
    input.consumeMouse();
  } else {
    player.update(dt, input, camRig.yaw, world);
    camRig.update(dt, player, level.tallCover);
    level.updateCutaway(camera.position, player, dt);
  }

  if (player.stepped) {
    const radius = movementNoiseRadius({
      prone: player.prone,
      sneaking: player.sneaking,
      speed: player.speed,
    });
    if (radius > 0) {
      level.emitNoise(player.x, player.z, radius, 'step');
      sfx('step', radius >= 3 ? 0.5 : 0.28);
    } else {
      sfx('step', 0.1);
    }
  }
  if (player.landedThisFrame) {
    level.emitNoise(player.x, player.z, NOISE.land, 'land');
  }

  // items (keycard / boss keys)
  let nearestItem = null;
  let nearestDist = 1.7;
  for (const item of level.items) {
    const d = Math.hypot(player.x - item.x, player.z - item.z);
    const vertical = Math.abs(player.y + 1.0 - item.y);
    if (d < nearestDist && vertical < 1.35) {
      nearestItem = item;
      nearestDist = d;
    }
  }
  const interactPressed = input.pressedOnce('KeyE');
  if (nearestItem && interactPressed) {
    level.collectItem(nearestItem);
    if (nearestItem.type === 'keycard') player.hasKey = true;
    else player.keys += 1;
    nearestItem = null;
    sfx('pickup');
    Music.stinger('key');
  } else if (interactPressed && level.chatCandidate && !player.seated) {
    level.chatCandidate.startChat();
    level.chatTarget = level.chatCandidate;
    level.chatCandidate = null;
    sfx('ui');
  }

  const ex = def.exit;
  const requiredKeys = ex.requiresKeys ?? 0;
  const distExit = Math.hypot(player.x - ex.x, player.z - ex.z);
  const exitLocked = (!!ex.requiresKey && !player.hasKey) || player.keys < requiredKeys;
  const atExit = distExit < ex.radius && player.y < 1.2;
  if (atExit && !exitLocked) {
    completeLevel();
    return;
  }

  // Safety net: if the player slips past the doorway and leaves the building
  // floor, finish the level instead of letting them wander into empty space.
  const floor = def.floor;
  const outMargin = 0.9;
  const outside =
    player.x < floor.x - floor.w / 2 - outMargin ||
    player.x > floor.x + floor.w / 2 + outMargin ||
    player.z < floor.z - floor.d / 2 - outMargin ||
    player.z > floor.z + floor.d / 2 + outMargin;
  if (outside) {
    if (!exitLocked) {
      completeLevel();
      return;
    }
    player.x = Math.min(
      floor.x + floor.w / 2 - 0.6,
      Math.max(floor.x - floor.w / 2 + 0.6, player.x)
    );
    player.z = Math.min(
      floor.z + floor.d / 2 - 0.6,
      Math.max(floor.z - floor.d / 2 + 0.6, player.z)
    );
  }

  level.update(dt, {
    player,
    tallCover: level.tallCover,
    lowCover: level.lowCover,
    colliders: level.colliders,
    grace: run.grace > 0,
    detectionMult: rewardDetectMult(run),
  });

  for (const npc of level.npcs) {
    if (npc.caughtPlayer) {
      caught();
      return;
    }
  }

  if (run.grace <= 0) {
    let bossBelowPlayer = false;
    for (const npc of level.npcs) {
      const d = Math.hypot(player.x - npc.x, player.z - npc.z);
      const chaserTouching = npc.chasing || npc.boss;
      if (chaserTouching && d < 0.85 && player.y < 1.15) {
        caught();
        return;
      }
      if (npc.boss && d < 1.25 && player.y >= 1.15) bossBelowPlayer = true;
    }
    if (bossBelowPlayer) {
      bossWait += dt;
      if (bossWait >= 1.5) {
        caught();
        return;
      }
    } else {
      bossWait = 0;
    }
  } else {
    bossWait = 0;
  }

  let maxSusp = 0;
  for (const npc of level.npcs) {
    if (npc.suspicion > maxSusp) maxSusp = npc.suspicion;
  }
  if (maxSusp > run.maxSuspicion) run.maxSuspicion = maxSusp;
  if (maxSusp > 0.22 && !wasSpotted) {
    sfx('alert');
    Music.stinger('spotted');
    wasSpotted = true;
  } else if (maxSusp < 0.05) {
    wasSpotted = false;
  }

  let intensity = 0;
  if (level.npcs.some((n) => n.state === 'chase' || n.chasing)) intensity = 3;
  else if (maxSusp > 0.6 || level.npcs.some((n) => n.state === 'alert')) intensity = 2;
  else if (
    level.npcs.some((n) => n.state === 'suspicious' || n.state === 'investigate') ||
    maxSusp > 0.05
  ) {
    intensity = 1;
  }
  Music.setIntensity(intensity);

  if (maxSusp > 0.3) {
    heartbeatTimer -= dt;
    if (heartbeatTimer <= 0) {
      const rate = 60 + 80 * Math.min(1, (maxSusp - 0.3) / 0.7);
      sfx('heartbeat', 0.45 + 0.55 * Math.min(1, maxSusp));
      heartbeatTimer = 60 / rate;
    }
  } else {
    heartbeatTimer = 0;
  }
  const climbTarget = player.prone ? null : player.getClimbTarget(world);
  let prompt = '';
  let promptLocked = false;
  if (player.seated) {
    prompt = 'Safe while seated — move when the teacher faces the board';
  } else if (nearestItem) {
    prompt =
      nearestItem.type === 'keycard'
        ? 'Press E to take the keycard'
        : `Press E to take a key (${player.keys}/${requiredKeys})`;
  } else if (atExit && exitLocked) {
    prompt =
      def.lockText ||
      (ex.requiresKeys ? `Locked — ${requiredKeys} keys needed` : 'Locked — find the keycard');
    promptLocked = true;
  } else if (climbTarget) {
    prompt = 'SPACE to climb';
  } else if (level.chatCandidate) {
    prompt = 'Press E to talk';
  } else if (level.chatTarget) {
    prompt = 'Move away to end the conversation';
  }

  let hidden = false;
  if (!player.seated && run.grace <= 0) {
    const elev = 1 + 0.15 * Math.min(Math.max(player.y, 0), 2);
    let inRange = 0;
    let seen = 0;
    for (const npc of level.npcs) {
      const d = Math.hypot(npc.x - player.x, npc.z - player.z);
      if (d <= npc.range * elev) {
        inRange += 1;
        if (npc.brain.visible) seen += 1;
      }
    }
    hidden = inRange > 0 && seen === 0;
  }
  player.setHidden(hidden);

  const indicators = [];
  if (viewMode === 'third' && level) {
    activeCamera.updateMatrixWorld();
    for (let i = 0; i < level.npcs.length; i++) {
      const npc = level.npcs[i];
      const st = npc.state;
      const active =
        npc.suspicion > 0.2 ||
        st === 'suspicious' ||
        st === 'investigate' ||
        st === 'alert' ||
        st === 'chase';
      if (!active) continue;
      tmpVec.set(npc.x, 2.8, npc.z).project(activeCamera);
      const behind = tmpVec.z > 1;
      let nx = tmpVec.x;
      let ny = tmpVec.y;
      if (behind) {
        nx = -nx;
        ny = -ny;
        if (Math.abs(nx) + Math.abs(ny) < 0.02) ny = 1;
      }
      if (!behind && Math.abs(nx) < 0.93 && Math.abs(ny) < 0.88) continue;
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);
      let scale = 1;
      if (ax > 0.0001 || ay > 0.0001) {
        scale = Math.min(
          ax > 0.0001 ? 0.86 / ax : Infinity,
          ay > 0.0001 ? 0.8 / ay : Infinity
        );
      } else {
        nx = 0;
        ny = 1;
        scale = 0.8;
      }
      const sx = 0.5 + nx * scale * 0.5;
      const sy = 0.5 - ny * scale * 0.5;
      const alertState = st === 'alert' || st === 'chase';
      indicators.push({
        id: `npc-${i}`,
        sx,
        sy,
        symbol: alertState ? '!' : '?',
        color: alertState ? '#ff4d4d' : st === 'investigate' ? '#ff9e3d' : '#ffe066',
      });
    }
  }
  hud.updateIndicators(indicators);

  hud.update({
    suspicion: maxSusp,
    hasKey: player.hasKey,
    showKeys: requiredKeys > 0,
    keys: player.keys,
    keysTotal: requiredKeys,
    stateChip: player.prone ? 'CRAWLING' : player.y > 0.2 ? 'ON TOP' : '',
    prompt,
    promptLocked,
    showLockHint: viewMode === 'third' && !input.locked,
    paperUnlocked: hasPaper(run),
    paperCooldown: paperCooldownLeft,
    hidden,
  });
}

function updateMenu(dt) {
  menuClock += dt;
  if (menuStudent) {
    menuStudent.rotation.y = Math.sin(menuClock * 0.7) * 0.8 + 0.3;
    menuStudent.position.y = Math.abs(Math.sin(menuClock * 2.4)) * 0.05;
    const { armL, armR } = menuStudent.userData.parts;
    armL.rotation.x = Math.sin(menuClock * 1.9) * 0.18;
    armR.rotation.x = -Math.sin(menuClock * 1.9) * 0.18;
  }
  camera.position.set(Math.sin(menuClock * 0.25) * 0.6, 2.7, 6.6);
  camera.lookAt(-1.55, 1.15, 0);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    settings.muted = !settings.muted;
    saveSettings(localStorage, settings);
    applySettings();
    if (mode === 'playing') hud.showToast(settings.muted ? 'MUTED' : 'SOUND ON', 900);
    return;
  }
  if (e.code !== 'Escape') return;
  if (mode === 'playing') {
    pause();
  } else if (mode === 'paused' && performance.now() - lastPauseTime > 300) {
    resume();
  }
});

input.onPause = () => {
  if (mode === 'playing') pause();
  else if (mode === 'paused' && performance.now() - lastPauseTime > 300) resume();
};

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (level) fitTopCamera(LEVELS[currentIndex]);
});

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (input.pollGamepad) input.pollGamepad(dt);

  if (mode === 'playing' && level) {
    updatePlaying(dt);
  } else if (mode === 'intro' && level) {
    updateIntro(dt);
  } else if (mode === 'busted') {
    bustedTimer -= dt;
    if (bustedTimer <= 0) {
      mode = 'caught';
      hud.hideScreen();
      hud.showCaught(LEVELS[currentIndex]);
    }
  } else if (mode === 'transition') {
    transitionTimer -= dt;
    if (transitionTimer <= 0) {
      const next = pendingNext;
      pendingNext = -1;
      if (next >= 0) startLevel(next, { keepRun: true });
    }
  } else if (mode === 'menu') {
    updateMenu(dt);
  }

  let shakeX = 0;
  let shakeY = 0;
  if (mode === 'busted' && !settings.reduceMotion) {
    const s = Math.max(0, bustedTimer / 0.6);
    shakeX = (Math.random() - 0.5) * 0.3 * s;
    shakeY = (Math.random() - 0.5) * 0.22 * s;
    activeCamera.position.x += shakeX;
    activeCamera.position.y += shakeY;
  }
  if (scene) renderer.render(scene, activeCamera);
  if (shakeX || shakeY) {
    activeCamera.position.x -= shakeX;
    activeCamera.position.y -= shakeY;
  }
  input.clearFrame();
  requestAnimationFrame(frame);
}

function unlockAudio() {
  const ctx = initAudio();
  if (!ctx) return;
  Music.init(ctx);
  if (!audioUnlocked) {
    audioUnlocked = true;
    if (mode === 'menu') Music.play('menu');
    else if (level) Music.play(LEVELS[currentIndex].id);
  }
}

window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

showMenu();
requestAnimationFrame(frame);
