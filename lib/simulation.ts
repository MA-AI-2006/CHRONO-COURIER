import { CHARACTERS, COSMETICS, EQUIPMENT_CATALOG, WORLDS } from './crewData';
import { soundEngine } from './sound';
import {
  ActionState,
  AlertStage,
  CharacterId,
  EquipmentId,
  GameMode,
  GhostFrame,
  GhostRecording,
  KeycardColor,
  MissionDef,
  MissionRunResult,
  SaveData,
  TimelineEvent,
  Vec2,
} from './types';

export const TILE_SIZE = 52;
export const FIXED_DT = 1 / 60;

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  interact: boolean;
  ability: boolean;
  sprint: boolean;
  crouch: boolean; // Toggle/hold cover hiding [C]
  tool1: boolean; // Use Equipment Slot 1 [1]
  tool2: boolean; // Use Equipment Slot 2 [2]
}

export interface LiveEnemyState {
  id: string;
  x: number;
  y: number;
  angle: number; // radians
  disabled: boolean;
  stunTimer: number;
  empTimer: number;
  alertFactor: number; // 0..1
  investigateTarget: { x: number; y: number; timer: number } | null;
  patrolTimeOffset: number;
}

export interface LivePlatformState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
}

export interface LiveKeycardState {
  id: string;
  color: KeycardColor;
  x: number;
  y: number;
  holder: 'ground' | 'player' | `ghost_${number}`;
  transferable: boolean;
}

export interface LiveToolSlot {
  id: EquipmentId;
  chargesLeft: number;
  cooldownTimer: number;
  activeTimer: number;
}

export interface LiveSmokeCloud {
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
}

export interface LiveDecoyNode {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
}

export interface LiveShadowZone {
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface SimState {
  mission: MissionDef;
  mode: GameMode;
  saveData: SaveData;
  characterId: CharacterId;

  tick: number;
  maxTicks: number;
  loopIndex: number; // 0..maxLoops-1
  ghosts: GhostRecording[];
  currentFrames: GhostFrame[];
  currentEvents: TimelineEvent[];

  playerX: number;
  playerY: number;
  playerFacing: number;
  playerRadius: number;
  actionState: ActionState;
  carryingKeycard: KeycardColor | null;
  energy: number; // 0..100
  maxEnergy: number;
  abilityTimer: number;
  stabilityHp: number; // 0..100
  interactingId: string | null;
  interactProgress: number; // 0..1
  hiding: boolean;
  concealed: boolean;
  anchorTimer: number;

  // Equipment & Active Field Devices
  toolSlots: LiveToolSlot[];
  toolActiveTimers: Record<string, number>;
  smokeClouds: LiveSmokeCloud[];
  decoys: LiveDecoyNode[];
  shadowZones: LiveShadowZone[];
  empDoors: Map<string, number>;
  empLasers: Map<string, number>;
  patrolsRevealed: boolean;

  // Ghost runtime states (mirrors cloak/hiding/action for visual parity)
  ghostCloakTimers: number[];
  ghostAbilityTimers: number[];

  // Camera & Progressive Exploration
  camX: number;
  camY: number;
  camZoom: number;
  viewportW: number;
  viewportH: number;
  exploredTiles: Uint8Array; // 0 = fog, 1 = explored memory, 2 = active LOS

  // World state at current tick
  activePlates: Set<string>;
  completedTerminals: Set<string>;
  openDoors: Set<string>;
  collectedObjectives: Set<string>;
  collectedCollectibles: Set<string>;
  keycards: LiveKeycardState[];
  enemies: LiveEnemyState[];
  platforms: LivePlatformState[];
  activeLasers: Set<string>;
  activeForceFields: Set<string>;

  // Security & Stats
  suspicion: number; // 0..100
  alertStage: AlertStage;
  alarmsTriggered: number;
  cameraSpots: number;
  lockdownGraceTimer: number;
  paradoxesThisAttempt: number;

  // Context prompt & feedback
  contextPrompt: string | null;
  statusBanner: { text: string; color: string; timer: number } | null;

  // VFX & Transitions
  paradoxFreezeTimer: number; // >0 shows TIMELINE COLLAPSE
  rewindFlashTimer: number;
  screenShake: number;
  particles: Particle[];

  // Outcome
  finished: boolean;
  result: MissionRunResult | null;

  // Edge trigger tracking for discrete inputs
  prevCrouchPressed: boolean;
  prevTool1Pressed: boolean;
  prevTool2Pressed: boolean;
  prevAbilityPressed: boolean;
}

function buildInitialToolSlots(saveData: SaveData): LiveToolSlot[] {
  const chosen = (saveData.equippedTools && saveData.equippedTools.length > 0
    ? saveData.equippedTools
    : ['temporal_cloak', 'emp_device']
  ).slice(0, 2);

  return chosen.map((tid) => {
    const def = EQUIPMENT_CATALOG.find((e) => e.id === tid) || EQUIPMENT_CATALOG[0];
    return {
      id: def.id,
      chargesLeft: def.charges,
      cooldownTimer: 0,
      activeTimer: 0,
    };
  });
}

export function createInitialSimState(
  mission: MissionDef,
  mode: GameMode,
  saveData: SaveData,
  existingGhosts: GhostRecording[] = []
): SimState {
  const preGhosts =
    existingGhosts.length > 0
      ? existingGhosts
      : mission.preRecordedGhosts
      ? structuredClone(mission.preRecordedGhosts)
      : [];

  const spawnPx = (mission.spawn.x + 0.5) * TILE_SIZE;
  const spawnPy = (mission.spawn.y + 0.5) * TILE_SIZE;

  const state: SimState = {
    mission,
    mode,
    saveData,
    characterId: saveData.selectedCharacter,
    tick: 0,
    maxTicks: mission.loopDuration * 60,
    loopIndex: preGhosts.length,
    ghosts: preGhosts,
    currentFrames: [],
    currentEvents: [],

    playerX: spawnPx,
    playerY: spawnPy,
    playerFacing: 0,
    playerRadius: 14,
    actionState: 'idle',
    carryingKeycard: null,
    energy: 100,
    maxEnergy: 100,
    abilityTimer: 0,
    stabilityHp: 100,
    interactingId: null,
    interactProgress: 0,
    hiding: false,
    concealed: false,
    anchorTimer: 0,

    toolSlots: buildInitialToolSlots(saveData),
    toolActiveTimers: {},
    smokeClouds: [],
    decoys: [],
    shadowZones: [],
    empDoors: new Map(),
    empLasers: new Map(),
    patrolsRevealed: false,

    ghostCloakTimers: preGhosts.map(() => 0),
    ghostAbilityTimers: preGhosts.map(() => 0),

    camX: spawnPx,
    camY: spawnPy,
    camZoom: 1.24,
    viewportW: 1280,
    viewportH: 720,
    exploredTiles: new Uint8Array(mission.gridW * mission.gridH),

    activePlates: new Set(),
    completedTerminals: new Set(),
    openDoors: new Set(),
    collectedObjectives: new Set(),
    collectedCollectibles: new Set(
      mission.collectibles
        .filter((c) => saveData.collectedIds.includes(c.id))
        .map((c) => c.id)
    ),
    keycards: mission.keycards.map((k) => ({
      id: k.id,
      color: k.color,
      x: (k.x + 0.5) * TILE_SIZE,
      y: (k.y + 0.5) * TILE_SIZE,
      holder: 'ground',
      transferable: !!k.transferable,
    })),
    enemies: mission.enemies.map((e) => ({
      id: e.id,
      x: (e.x + 0.5) * TILE_SIZE,
      y: (e.y + 0.5) * TILE_SIZE,
      angle: (e.baseAngle * Math.PI) / 180,
      disabled: false,
      stunTimer: 0,
      empTimer: 0,
      alertFactor: 0,
      investigateTarget: null,
      patrolTimeOffset: 0,
    })),
    platforms: mission.platforms.map((p) => ({
      id: p.id,
      x: p.x * TILE_SIZE,
      y: p.y * TILE_SIZE,
      w: p.w * TILE_SIZE,
      h: p.h * TILE_SIZE,
      dx: 0,
      dy: 0,
    })),
    activeLasers: new Set(),
    activeForceFields: new Set(),

    suspicion: 0,
    alertStage: 'NORMAL',
    alarmsTriggered: 0,
    cameraSpots: 0,
    lockdownGraceTimer: 0,
    paradoxesThisAttempt: 0,

    contextPrompt: null,
    statusBanner: {
      text: `TIMELINE ${preGhosts.length + 1} / ${mission.maxLoops} ACTIVE`,
      color: '#22D3EE',
      timer: 2.2,
    },

    paradoxFreezeTimer: 0,
    rewindFlashTimer: 0,
    screenShake: 0,
    particles: [],

    finished: false,
    result: null,

    prevCrouchPressed: false,
    prevTool1Pressed: false,
    prevTool2Pressed: false,
    prevAbilityPressed: false,
  };

  updateCameraImmediate(state);
  revealVisibility(state, []);
  evaluateEnvironmentAtTick(state, 0, []);
  return state;
}

export function updateViewportSize(state: SimState, viewW: number, viewH: number) {
  state.viewportW = Math.max(320, viewW);
  state.viewportH = Math.max(240, viewH);
  // Responsive tactical zoom so facility rooms feel expansive yet readable on any screen
  const minDim = Math.min(state.viewportW, state.viewportH);
  const desiredZoom = minDim < 580 ? 0.96 : minDim < 820 ? 1.18 : 1.32;
  state.camZoom = desiredZoom;
}

function updateCameraImmediate(state: SimState) {
  const worldW = state.mission.gridW * TILE_SIZE;
  const worldH = state.mission.gridH * TILE_SIZE;
  const halfViewW = (state.viewportW / state.camZoom) * 0.5;
  const halfViewH = (state.viewportH / state.camZoom) * 0.5;

  if (worldW <= halfViewW * 2) {
    state.camX = worldW * 0.5;
  } else {
    state.camX = Math.max(halfViewW, Math.min(worldW - halfViewW, state.playerX));
  }

  if (worldH <= halfViewH * 2) {
    state.camY = worldH * 0.5;
  } else {
    state.camY = Math.max(halfViewH, Math.min(worldH - halfViewH, state.playerY));
  }
}

function updateCameraSmooth(state: SimState) {
  const worldW = state.mission.gridW * TILE_SIZE;
  const worldH = state.mission.gridH * TILE_SIZE;
  const halfViewW = (state.viewportW / state.camZoom) * 0.5;
  const halfViewH = (state.viewportH / state.camZoom) * 0.5;

  let targetX = state.playerX;
  let targetY = state.playerY;

  if (worldW <= halfViewW * 2) {
    targetX = worldW * 0.5;
  } else {
    targetX = Math.max(halfViewW, Math.min(worldW - halfViewW, targetX));
  }

  if (worldH <= halfViewH * 2) {
    targetY = worldH * 0.5;
  } else {
    targetY = Math.max(halfViewH, Math.min(worldH - halfViewH, targetY));
  }

  state.camX += (targetX - state.camX) * 0.12;
  state.camY += (targetY - state.camY) * 0.12;
}

function resetForNewLoop(state: SimState, keepCurrentAsGhost: boolean, bannerText: string) {
  if (keepCurrentAsGhost) {
    const lastFrame = state.currentFrames[state.currentFrames.length - 1] || {
      tick: state.tick,
      x: state.playerX,
      y: state.playerY,
      facing: state.playerFacing,
      interactingId: null,
      abilityActive: false,
      carryingKeycard: state.carryingKeycard,
      droppedAtPadId: null,
      actionState: 'idle' as ActionState,
      hiding: false,
      cloakActive: false,
    };

    if (state.currentFrames.length === 0) {
      state.currentFrames.push(lastFrame);
    }

    state.ghosts.push({
      runIndex: state.ghosts.length,
      characterId: state.characterId,
      frames: state.currentFrames,
      events: state.currentEvents,
      endTick: state.tick,
    });
    state.loopIndex = state.ghosts.length;
  }

  const m = state.mission;
  state.tick = 0;
  state.currentFrames = [];
  state.currentEvents = [];
  state.playerX = (m.spawn.x + 0.5) * TILE_SIZE;
  state.playerY = (m.spawn.y + 0.5) * TILE_SIZE;
  state.playerFacing = 0;
  state.actionState = 'idle';
  state.carryingKeycard = null;
  state.energy = state.maxEnergy;
  state.abilityTimer = 0;
  state.stabilityHp = 100;
  state.interactingId = null;
  state.interactProgress = 0;
  state.hiding = false;
  state.concealed = false;
  state.anchorTimer = 0;

  // Reset tool charges & temporary deployed devices for the fresh 30s loop
  state.toolSlots = buildInitialToolSlots(state.saveData);
  state.toolActiveTimers = {};
  state.smokeClouds = [];
  state.decoys = [];
  state.shadowZones = [];
  state.empDoors.clear();
  state.empLasers.clear();
  state.patrolsRevealed = false;
  state.ghostCloakTimers = state.ghosts.map(() => 0);
  state.ghostAbilityTimers = state.ghosts.map(() => 0);

  state.activePlates.clear();
  state.completedTerminals.clear();
  state.openDoors.clear();
  state.collectedObjectives.clear();
  state.keycards = m.keycards.map((k) => ({
    id: k.id,
    color: k.color,
    x: (k.x + 0.5) * TILE_SIZE,
    y: (k.y + 0.5) * TILE_SIZE,
    holder: 'ground',
    transferable: !!k.transferable,
  }));
  state.enemies = m.enemies.map((e) => ({
    id: e.id,
    x: (e.x + 0.5) * TILE_SIZE,
    y: (e.y + 0.5) * TILE_SIZE,
    angle: (e.baseAngle * Math.PI) / 180,
    disabled: false,
    stunTimer: 0,
    empTimer: 0,
    alertFactor: 0,
    investigateTarget: null,
    patrolTimeOffset: 0,
  }));
  state.platforms = m.platforms.map((p) => ({
    id: p.id,
    x: p.x * TILE_SIZE,
    y: p.y * TILE_SIZE,
    w: p.w * TILE_SIZE,
    h: p.h * TILE_SIZE,
    dx: 0,
    dy: 0,
  }));

  state.suspicion = 0;
  state.alertStage = 'NORMAL';
  state.lockdownGraceTimer = 0;
  state.rewindFlashTimer = 0.48;
  state.statusBanner = {
    text: bannerText,
    color: keepCurrentAsGhost ? '#22D3EE' : '#F59E0B',
    timer: 2.3,
  };
  updateCameraImmediate(state);
  soundEngine.playRewind();
}

export function triggerManualLockAndRewind(state: SimState) {
  if (state.finished || state.paradoxFreezeTimer > 0) return;
  if (state.loopIndex + 1 >= state.mission.maxLoops) {
    state.statusBanner = {
      text: 'FINAL TIMELINE — REACH EXIT OR PRESS R TO RETRY RUN',
      color: '#F59E0B',
      timer: 2.0,
    };
    return;
  }
  resetForNewLoop(
    state,
    true,
    `ECHO ${state.loopIndex + 1} LOCKED — TIMELINE ${state.loopIndex + 2} / ${state.mission.maxLoops}`
  );
}

export function triggerRetryCurrentLoop(state: SimState) {
  if (state.finished) return;
  resetForNewLoop(state, false, `TIMELINE ${state.loopIndex + 1} RESTARTED`);
}

export function getTileAt(mission: MissionDef, gx: number, gy: number): string {
  if (gy < 0 || gy >= mission.gridH || gx < 0 || gx >= mission.gridW) return '#';
  const row = mission.tiles[gy];
  if (!row || gx >= row.length) return '#';
  return row[gx];
}

function isTileSolid(tileChar: string): boolean {
  return tileChar === '#' || tileChar === 'G' || tileChar === 'T' || tileChar === 'D';
}

function isCoverPropTile(tileChar: string): boolean {
  return tileChar === 'T' || tileChar === 'D';
}

export function isNearCover(state: SimState, px: number, py: number): boolean {
  // Check adjacent 42px for solid cover props (museum displays, crates, consoles)
  const gx = Math.floor(px / TILE_SIZE);
  const gy = Math.floor(py / TILE_SIZE);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const ch = getTileAt(state.mission, gx + dx, gy + dy);
      if (isCoverPropTile(ch)) {
        const cx = (gx + dx + 0.5) * TILE_SIZE;
        const cy = (gy + dy + 0.5) * TILE_SIZE;
        if (Math.hypot(px - cx, py - cy) <= TILE_SIZE * 1.18) {
          return true;
        }
      }
    }
  }
  // Shadow zone or smoke cloud also grants concealment
  if (state.shadowZones.some((z) => Math.hypot(px - z.x, py - z.y) <= z.radius)) {
    return true;
  }
  if (state.smokeClouds.some((s) => Math.hypot(px - s.x, py - s.y) <= s.radius)) {
    return true;
  }
  return false;
}

export function isPointBlocked(
  state: SimState,
  px: number,
  py: number,
  radius: number
): boolean {
  const m = state.mission;
  const minGx = Math.floor((px - radius) / TILE_SIZE);
  const maxGx = Math.floor((px + radius) / TILE_SIZE);
  const minGy = Math.floor((py - radius) / TILE_SIZE);
  const maxGy = Math.floor((py + radius) / TILE_SIZE);

  for (let gy = minGy; gy <= maxGy; gy++) {
    for (let gx = minGx; gx <= maxGx; gx++) {
      const ch = getTileAt(m, gx, gy);
      if (isTileSolid(ch)) {
        const rx = gx * TILE_SIZE;
        const ry = gy * TILE_SIZE;
        const cx = Math.max(rx, Math.min(px, rx + TILE_SIZE));
        const cy = Math.max(ry, Math.min(py, ry + TILE_SIZE));
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy < radius * radius) return true;
      }
    }
  }

  for (const door of m.doors) {
    if (state.openDoors.has(door.id)) continue;
    const rx = door.x * TILE_SIZE;
    const ry = door.y * TILE_SIZE;
    const rw = door.w * TILE_SIZE;
    const rh = door.h * TILE_SIZE;
    const cx = Math.max(rx, Math.min(px, rx + rw));
    const cy = Math.max(ry, Math.min(py, ry + rh));
    const dx = px - cx;
    const dy = py - cy;
    if (dx * dx + dy * dy < radius * radius) return true;
  }

  for (const ff of m.forceFields) {
    if (!state.activeForceFields.has(ff.id)) continue;
    const rx = ff.x * TILE_SIZE;
    const ry = ff.y * TILE_SIZE;
    const rw = ff.w * TILE_SIZE;
    const rh = ff.h * TILE_SIZE;
    const cx = Math.max(rx, Math.min(px, rx + rw));
    const cy = Math.max(ry, Math.min(py, ry + rh));
    const dx = px - cx;
    const dy = py - cy;
    if (dx * dx + dy * dy < radius * radius) return true;
  }

  return false;
}

/**
 * Grid A* pathfinder used by security guards investigating alerts & decoys without walking through walls.
 */
export function findGridPath(
  state: SimState,
  startTile: Vec2,
  goalTile: Vec2
): Vec2[] {
  const m = state.mission;
  const sx = Math.max(0, Math.min(m.gridW - 1, Math.floor(startTile.x)));
  const sy = Math.max(0, Math.min(m.gridH - 1, Math.floor(startTile.y)));
  const gx = Math.max(0, Math.min(m.gridW - 1, Math.floor(goalTile.x)));
  const gy = Math.max(0, Math.min(m.gridH - 1, Math.floor(goalTile.y)));

  const isTileWalkable = (tx: number, ty: number): boolean => {
    const ch = getTileAt(m, tx, ty);
    if (isTileSolid(ch) || ch === ' ') return false;
    for (const door of m.doors) {
      if (state.openDoors.has(door.id)) continue;
      if (tx >= door.x && tx < door.x + door.w && ty >= door.y && ty < door.y + door.h) {
        return false;
      }
    }
    return true;
  };

  if (!isTileWalkable(gx, gy)) return [];

  const key = (x: number, y: number) => y * m.gridW + x;
  const open: number[] = [key(sx, sy)];
  const cameFrom = new Int32Array(m.gridW * m.gridH).fill(-1);
  const gScore = new Float32Array(m.gridW * m.gridH).fill(1e9);
  const fScore = new Float32Array(m.gridW * m.gridH).fill(1e9);
  const closed = new Uint8Array(m.gridW * m.gridH);

  const startKey = key(sx, sy);
  const goalKey = key(gx, gy);
  gScore[startKey] = 0;
  fScore[startKey] = Math.abs(gx - sx) + Math.abs(gy - sy);

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let iter = 0;
  while (open.length > 0 && iter < 400) {
    iter++;
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (fScore[open[i]] < fScore[open[bestIdx]]) bestIdx = i;
    }
    const curr = open.splice(bestIdx, 1)[0];
    if (curr === goalKey) {
      const path: Vec2[] = [];
      let trace = curr;
      while (trace !== -1 && trace !== startKey) {
        path.push({ x: trace % m.gridW, y: Math.floor(trace / m.gridW) });
        trace = cameFrom[trace];
      }
      return path.reverse();
    }
    closed[curr] = 1;
    const cx = curr % m.gridW;
    const cy = Math.floor(curr / m.gridW);

    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= m.gridW || ny < 0 || ny >= m.gridH) continue;
      const nk = key(nx, ny);
      if (closed[nk] || !isTileWalkable(nx, ny)) continue;
      const tentative = gScore[curr] + 1;
      if (tentative < gScore[nk]) {
        cameFrom[nk] = curr;
        gScore[nk] = tentative;
        fScore[nk] = tentative + Math.abs(gx - nx) + Math.abs(gy - ny);
        if (!open.includes(nk)) open.push(nk);
      }
    }
  }
  return [];
}

function segmentCircleHit(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(cx - x1, cy - y1) <= r;
  let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  return Math.hypot(cx - px, cy - py) <= r;
}

export function hasLineOfSight(
  state: SimState,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  // Smoke clouds block all security line of sight!
  for (const smoke of state.smokeClouds) {
    if (segmentCircleHit(x1, y1, x2, y2, smoke.x, smoke.y, smoke.radius * 0.9)) {
      return false;
    }
  }

  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.ceil(dist / 10);
  if (steps <= 1) return true;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    const gx = Math.floor(px / TILE_SIZE);
    const gy = Math.floor(py / TILE_SIZE);
    const ch = getTileAt(state.mission, gx, gy);
    // '#' wall and 'T'/'D' opaque cover props block vision; 'G' glass does NOT block vision
    if (ch === '#' || ch === 'T' || ch === 'D') return false;
    for (const door of state.mission.doors) {
      if (state.openDoors.has(door.id)) continue;
      const rx = door.x * TILE_SIZE;
      const ry = door.y * TILE_SIZE;
      if (
        px >= rx &&
        px <= rx + door.w * TILE_SIZE &&
        py >= ry &&
        py <= ry + door.h * TILE_SIZE
      ) {
        return false;
      }
    }
  }
  return true;
}

function revealVisibility(
  state: SimState,
  ghostPoses: { index: number; charId: CharacterId; frame: GhostFrame }[]
) {
  const m = state.mission;
  // Downgrade active LOS (2) to explored memory (1)
  for (let i = 0; i < state.exploredTiles.length; i++) {
    if (state.exploredTiles[i] === 2) state.exploredTiles[i] = 1;
  }

  const sources: Array<{ x: number; y: number; rTiles: number }> = [
    { x: state.playerX, y: state.playerY, rTiles: 7.5 },
  ];
  for (const g of ghostPoses) {
    sources.push({ x: g.frame.x, y: g.frame.y, rTiles: 4.5 });
  }

  for (const src of sources) {
    const r = Math.ceil(src.rTiles);
    const sgx = Math.floor(src.x / TILE_SIZE);
    const sgy = Math.floor(src.y / TILE_SIZE);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const gx = sgx + dx;
        const gy = sgy + dy;
        if (gx < 0 || gx >= m.gridW || gy < 0 || gy >= m.gridH) continue;
        if (dx * dx + dy * dy > src.rTiles * src.rTiles) continue;
        const tx = (gx + 0.5) * TILE_SIZE;
        const ty = (gy + 0.5) * TILE_SIZE;
        if (
          Math.hypot(tx - src.x, ty - src.y) <= TILE_SIZE * 1.4 ||
          hasLineOfSight(state, src.x, src.y, tx, ty)
        ) {
          state.exploredTiles[gy * m.gridW + gx] = 2;
        }
      }
    }
  }
}

export function getGhostPoseAtTick(
  ghost: GhostRecording,
  tick: number
): GhostFrame | null {
  if (ghost.frames.length === 0) return null;
  const idx = Math.min(tick, ghost.frames.length - 1);
  return ghost.frames[idx];
}

function completeTerminalAction(
  state: SimState,
  termId: string,
  actorLabel: string
): boolean {
  const term = state.mission.terminals.find((t) => t.id === termId);
  if (!term) return false;
  if (state.completedTerminals.has(term.id)) {
    return false;
  }

  state.completedTerminals.add(term.id);
  const tx = (term.x + 0.5) * TILE_SIZE;
  const ty = (term.y + 0.5) * TILE_SIZE;
  soundEngine.playTerminalComplete();
  spawnBurst(state, tx, ty, '#10B981', 16);

  if (term.action === 'reveal_patrols') {
    state.patrolsRevealed = true;
  } else if (term.action === 'silence_alarm') {
    state.suspicion = Math.max(0, state.suspicion - 70);
    state.alertStage = 'NORMAL';
    state.lockdownGraceTimer = 0;
  }

  let msg = `${actorLabel}: TERMINAL OVERRIDDEN`;
  if (term.action === 'disable_cameras') msg = `${actorLabel}: SECURITY CAMERA OFFLINE`;
  else if (term.action === 'disable_lasers') msg = `${actorLabel}: LASER GRID DISABLED`;
  else if (term.action === 'open_door' || term.action === 'unlock_vault')
    msg = `${actorLabel}: ACCESS GRANTED`;
  else if (term.action === 'silence_alarm') msg = `${actorLabel}: ALARM OVERRIDDEN`;
  else if (term.action === 'reveal_patrols') msg = `${actorLabel}: PATROL ROUTES MAPPED`;

  state.statusBanner = {
    text: msg,
    color: '#10B981',
    timer: 1.9,
  };
  return true;
}

function executeAbilityEffect(
  state: SimState,
  charId: CharacterId,
  ax: number,
  ay: number,
  isGhost: boolean,
  ghostIdx: number,
  actorLabel: string
) {
  const charDef = CHARACTERS.find((c) => c.id === charId) || CHARACTERS[0];
  soundEngine.playAbility();
  spawnBurst(state, ax, ay, charDef.primaryColor, 14);

  let dur = 2.0;
  if (charId === 'nova') dur = 1.5;
  else if (charId === 'volt') dur = 2.5;
  else if (charId === 'shade') dur = 3.5;
  else if (charId === 'echo') dur = 3.0;
  else if (charId === 'rook') dur = 2.5;
  else if (charId === 'patch') {
    dur = 2.0;
    for (const e of state.enemies) {
      if (Math.hypot(e.x - ax, e.y - ay) < 220) {
        e.stunTimer = Math.max(e.stunTimer, 3.2);
        spawnBurst(state, e.x, e.y, '#10B981', 10);
      }
    }
    state.statusBanner = {
      text: `${actorLabel}: EMP SHOCKWAVE`,
      color: '#10B981',
      timer: 1.5,
    };
  }

  if (isGhost) {
    state.ghostAbilityTimers[ghostIdx] = dur;
  } else {
    state.abilityTimer = dur;
  }
}

export function executeToolEffect(
  state: SimState,
  toolId: EquipmentId,
  ax: number,
  ay: number,
  facing: number,
  isGhost: boolean,
  ghostIdx: number,
  actorLabel: string
): boolean {
  const def = EQUIPMENT_CATALOG.find((e) => e.id === toolId);
  if (!def) return false;

  soundEngine.playAbility();

  if (toolId === 'temporal_cloak') {
    if (isGhost) {
      state.ghostCloakTimers[ghostIdx] = def.duration;
    } else {
      state.toolActiveTimers['temporal_cloak'] = def.duration;
    }
    spawnBurst(state, ax, ay, def.color, 14);
    state.statusBanner = {
      text: `${actorLabel}: TEMPORAL CLOAK ENGAGED`,
      color: '#22D3EE',
      timer: 1.6,
    };
    return true;
  }

  if (toolId === 'smoke_capsule') {
    state.smokeClouds.push({
      x: ax,
      y: ay,
      radius: 110,
      timer: def.duration,
      maxTimer: def.duration,
    });
    spawnBurst(state, ax, ay, '#CBD5E1', 22);
    // Guards nearby investigate the smoke plume
    for (const e of state.enemies) {
      const edef = state.mission.enemies.find((d) => d.id === e.id);
      if (edef && edef.waypoints && edef.waypoints.length >= 2) {
        if (Math.hypot(e.x - ax, e.y - ay) < 280) {
          e.investigateTarget = { x: ax, y: ay, timer: 5.0 };
        }
      }
    }
    state.statusBanner = {
      text: `${actorLabel}: SMOKE SCREEN DEPLOYED`,
      color: '#94A3B8',
      timer: 1.6,
    };
    return true;
  }

  if (toolId === 'emp_device') {
    const empRadius = 215;
    spawnBurst(state, ax, ay, '#38BDF8', 26);

    // Disable nearby enemies, cameras, turrets
    for (const e of state.enemies) {
      if (Math.hypot(e.x - ax, e.y - ay) <= empRadius) {
        e.empTimer = Math.max(e.empTimer, def.duration);
        spawnBurst(state, e.x, e.y, '#38BDF8', 10);
      }
    }

    // Disable nearby lasers
    for (const laser of state.mission.lasers) {
      if (
        segmentCircleHit(
          laser.x1 * TILE_SIZE,
          laser.y1 * TILE_SIZE,
          laser.x2 * TILE_SIZE,
          laser.y2 * TILE_SIZE,
          ax,
          ay,
          empRadius
        )
      ) {
        state.empLasers.set(laser.id, def.duration);
      }
    }

    // Temporarily override nearby electronic doors
    for (const door of state.mission.doors) {
      const dcx = (door.x + door.w * 0.5) * TILE_SIZE;
      const dcy = (door.y + door.h * 0.5) * TILE_SIZE;
      if (Math.hypot(dcx - ax, dcy - ay) <= empRadius) {
        state.empDoors.set(door.id, def.duration);
      }
    }

    state.statusBanner = {
      text: `${actorLabel}: ELECTRONIC SYSTEMS DISABLED`,
      color: '#38BDF8',
      timer: 1.8,
    };
    return true;
  }

  if (toolId === 'decoy_device') {
    const dx = ax + Math.cos(facing) * 68;
    const dy = ay + Math.sin(facing) * 68;
    const placeX = isPointBlocked(state, dx, dy, 10) ? ax : dx;
    const placeY = isPointBlocked(state, dx, dy, 10) ? ay : dy;
    state.decoys.push({
      x: placeX,
      y: placeY,
      timer: def.duration,
      maxTimer: def.duration,
    });
    spawnBurst(state, placeX, placeY, '#F59E0B', 14);
    for (const e of state.enemies) {
      if (e.disabled || e.empTimer > 0) continue;
      if (Math.hypot(e.x - placeX, e.y - placeY) < 320) {
        e.investigateTarget = { x: placeX, y: placeY, timer: def.duration };
      }
    }
    state.statusBanner = {
      text: `${actorLabel}: ACOUSTIC DECOY ACTIVE`,
      color: '#F59E0B',
      timer: 1.6,
    };
    return true;
  }

  if (toolId === 'hacking_kit') {
    if (!isGhost) {
      if (state.interactingId) {
        state.interactProgress = Math.min(1, state.interactProgress + 0.55);
        spawnBurst(state, ax, ay, '#10B981', 12);
        state.statusBanner = {
          text: `${actorLabel}: NEURAL HACK SURGE`,
          color: '#10B981',
          timer: 1.3,
        };
        return true;
      }
      // Or instant-hack nearby uncompleted terminal within 48px
      for (const term of state.mission.terminals) {
        if (state.completedTerminals.has(term.id)) continue;
        const tx = (term.x + 0.5) * TILE_SIZE;
        const ty = (term.y + 0.5) * TILE_SIZE;
        if (Math.hypot(ax - tx, ay - ty) < 52) {
          completeTerminalAction(state, term.id, actorLabel);
          return true;
        }
      }
    }
    spawnBurst(state, ax, ay, '#10B981', 8);
    return true;
  }

  if (toolId === 'security_keycard') {
    let unlockedAny = false;
    for (const door of state.mission.doors) {
      if (state.openDoors.has(door.id)) continue;
      const dcx = (door.x + door.w * 0.5) * TILE_SIZE;
      const dcy = (door.y + door.h * 0.5) * TILE_SIZE;
      if (Math.hypot(ax - dcx, ay - dcy) < 72) {
        state.completedTerminals.add(`key_unlock_${door.id}`);
        unlockedAny = true;
        spawnBurst(state, dcx, dcy, '#FBBF24', 16);
      }
    }
    state.statusBanner = {
      text: unlockedAny
        ? `${actorLabel}: MASTER KEYCARD ACCESS GRANTED`
        : `${actorLabel}: NO LOCKED DOOR IN RANGE`,
      color: unlockedAny ? '#10B981' : '#F59E0B',
      timer: 1.6,
    };
    return unlockedAny;
  }

  if (toolId === 'shadow_device') {
    state.shadowZones.push({
      x: ax,
      y: ay,
      radius: 82,
      timer: def.duration,
      maxTimer: def.duration,
    });
    spawnBurst(state, ax, ay, '#A855F7', 16);
    state.statusBanner = {
      text: `${actorLabel}: CONCEALMENT FIELD DEPLOYED`,
      color: '#C084FC',
      timer: 1.6,
    };
    return true;
  }

  if (toolId === 'temporal_anchor') {
    if (!isGhost) {
      state.anchorTimer = def.duration;
    }
    spawnBurst(state, ax, ay, '#EC4899', 16);
    state.statusBanner = {
      text: `${actorLabel}: TEMPORAL ANCHOR STABILIZED`,
      color: '#F472B6',
      timer: 1.6,
    };
    return true;
  }

  return false;
}

function evaluateEnvironmentAtTick(
  state: SimState,
  tick: number,
  ghostPoses: { index: number; charId: CharacterId; frame: GhostFrame }[]
) {
  const m = state.mission;
  const timeSec = tick * FIXED_DT;

  // 1. Replay discrete TimelineEvents recorded at this exact tick!
  for (const g of ghostPoses) {
    const rec = state.ghosts[g.index];
    const actorLabel = `T${g.index + 1}`;
    if (rec?.events && rec.events.length > 0) {
      for (const ev of rec.events) {
        if (ev.tick !== tick) continue;
        if (ev.type === 'interact_complete' && ev.targetId) {
          const term = m.terminals.find((t) => t.id === ev.targetId);
          if (term) {
            const tx = (term.x + 0.5) * TILE_SIZE;
            const ty = (term.y + 0.5) * TILE_SIZE;
            if (Math.hypot(g.frame.x - tx, g.frame.y - ty) <= 58) {
              const ok = completeTerminalAction(state, term.id, actorLabel);
              if (!ok && state.completedTerminals.has(term.id)) {
                state.statusBanner = {
                  text: `${actorLabel}: ${term.label.toUpperCase()} ALREADY OVERRIDDEN`,
                  color: '#94A3B8',
                  timer: 1.3,
                };
              }
            } else {
              state.statusBanner = {
                text: `${actorLabel}: INTERACTION BLOCKED — OUT OF RANGE`,
                color: '#F59E0B',
                timer: 1.5,
              };
            }
          }
        } else if (ev.type === 'collect_objective' && ev.targetId) {
          if (!state.collectedObjectives.has(ev.targetId)) {
            const obj = m.objectives.find((o) => o.id === ev.targetId);
            if (obj) {
              state.collectedObjectives.add(obj.id);
              soundEngine.playPickup(true);
              spawnBurst(state, (obj.x + 0.5) * TILE_SIZE, (obj.y + 0.5) * TILE_SIZE, '#F59E0B', 16);
              state.statusBanner = {
                text: `${actorLabel}: RELIC SECURED`,
                color: '#F59E0B',
                timer: 1.8,
              };
            }
          }
        } else if (ev.type === 'use_tool' && ev.toolId) {
          executeToolEffect(
            state,
            ev.toolId,
            g.frame.x,
            g.frame.y,
            g.frame.facing,
            true,
            g.index,
            actorLabel
          );
        } else if (ev.type === 'use_ability') {
          executeAbilityEffect(
            state,
            g.charId,
            g.frame.x,
            g.frame.y,
            true,
            g.index,
            actorLabel
          );
        } else if (ev.type === 'unlock_door' && ev.targetId) {
          state.completedTerminals.add(`key_unlock_${ev.targetId}`);
        }
      }
    } else if (g.frame.interactingId) {
      // Fallback compatibility for pre-recorded GhostChallenge ghosts without discrete events
      const term = m.terminals.find((t) => t.id === g.frame.interactingId);
      if (term && !state.completedTerminals.has(term.id)) {
        let count = 0;
        const gRec = state.ghosts[g.index];
        for (let k = tick; k >= 0; k--) {
          const kf = getGhostPoseAtTick(gRec, k);
          if (kf && kf.interactingId === term.id) count++;
          else break;
        }
        const gChar = CHARACTERS.find((c) => c.id === g.charId);
        const interactMult = gChar?.interactMult || 1;
        const neededTicks = Math.max(
          15,
          Math.floor((term.interactTime / interactMult) * 60)
        );
        if (count >= neededTicks) {
          completeTerminalAction(state, term.id, actorLabel);
        }
      }
    }

    // Proximity objective check for ghosts as fallback safety
    for (const obj of m.objectives) {
      if (state.collectedObjectives.has(obj.id)) continue;
      const ox = (obj.x + 0.5) * TILE_SIZE;
      const oy = (obj.y + 0.5) * TILE_SIZE;
      if (Math.hypot(g.frame.x - ox, g.frame.y - oy) < 28) {
        state.collectedObjectives.add(obj.id);
        soundEngine.playPickup(true);
      }
    }
  }

  // 2. Evaluate Pressure Plates (All timelines count!)
  const prevPlates = new Set(state.activePlates);
  state.activePlates.clear();

  for (const plate of m.plates) {
    const px = plate.x * TILE_SIZE;
    const py = plate.y * TILE_SIZE;
    const pw = (plate.w || 1) * TILE_SIZE;
    const ph = (plate.h || 1) * TILE_SIZE;
    let weight = 0;
    let hasHeavy = false;

    const inPlate = (x: number, y: number) =>
      x >= px - 5 && x <= px + pw + 5 && y >= py - 5 && y <= py + ph + 5;

    if (inPlate(state.playerX, state.playerY)) {
      const charDef = CHARACTERS.find((c) => c.id === state.characterId);
      const w = charDef?.heavyWeight ? 2 : 1;
      weight += w;
      if (charDef?.heavyWeight) hasHeavy = true;
    }

    for (const g of ghostPoses) {
      if (inPlate(g.frame.x, g.frame.y)) {
        const gChar = CHARACTERS.find((c) => c.id === g.charId);
        const w = gChar?.heavyWeight ? 2 : 1;
        weight += w;
        if (gChar?.heavyWeight) hasHeavy = true;
      }
    }

    const req = plate.heavyOnly ? 2 : plate.requiredCount || 1;
    if (weight >= req || (plate.heavyOnly && hasHeavy)) {
      state.activePlates.add(plate.id);
      if (!prevPlates.has(plate.id)) {
        soundEngine.playPlateToggle(true);
        state.statusBanner = {
          text: `ACCESS MECHANISM ENGAGED (${plate.label || plate.id.toUpperCase()})`,
          color: '#22D3EE',
          timer: 1.4,
        };
      }
    } else if (prevPlates.has(plate.id)) {
      soundEngine.playPlateToggle(false);
    }
  }

  // 3. Active signal set (active plates + completed terminals)
  const activeSignals = new Set<string>([
    ...state.activePlates,
    ...state.completedTerminals,
  ]);
  for (const plate of m.plates) {
    if (state.activePlates.has(plate.id)) {
      plate.linkedIds.forEach((id) => activeSignals.add(id));
    }
  }
  for (const term of m.terminals) {
    if (state.completedTerminals.has(term.id)) {
      term.linkedIds.forEach((id) => activeSignals.add(id));
    }
  }

  // 4. Evaluate Doors (including EMP-unlocked doors & Keycards)
  const prevDoors = new Set(state.openDoors);
  state.openDoors.clear();
  for (const door of m.doors) {
    let isOpen = !!door.openByDefault || (state.empDoors.get(door.id) || 0) > 0;
    if (state.completedTerminals.has(`key_unlock_${door.id}`)) {
      isOpen = true;
    } else if (door.requiresIds && door.requiresIds.length > 0) {
      if (door.requireMode === 'all') {
        isOpen = isOpen || door.requiresIds.every((id) => activeSignals.has(id));
      } else {
        isOpen = isOpen || door.requiresIds.some((id) => activeSignals.has(id));
      }
    } else if (activeSignals.has(door.id)) {
      isOpen = true;
    }

    if (door.keycardColor) {
      const dcx = (door.x + door.w / 2) * TILE_SIZE;
      const dcy = (door.y + door.h / 2) * TILE_SIZE;
      const proximity = Math.max(door.w, door.h) * TILE_SIZE * 0.8 + 28;
      if (
        state.carryingKeycard === door.keycardColor &&
        Math.hypot(state.playerX - dcx, state.playerY - dcy) < proximity
      ) {
        isOpen = true;
      }
      for (const g of ghostPoses) {
        if (
          g.frame.carryingKeycard === door.keycardColor &&
          Math.hypot(g.frame.x - dcx, g.frame.y - dcy) < proximity
        ) {
          isOpen = true;
        }
      }
      if (isOpen) {
        state.completedTerminals.add(`key_unlock_${door.id}`);
      }
    }

    if (isOpen) {
      state.openDoors.add(door.id);
      if (!prevDoors.has(door.id)) {
        soundEngine.playDoorOpen();
        if (tick > 2) {
          state.statusBanner = {
            text: door.isVault ? 'VAULT ACCESS GRANTED' : 'ACCESS GRANTED',
            color: '#10B981',
            timer: 1.4,
          };
        }
      }
    }
  }

  // 5. Lasers & Force Fields (respecting EMP!)
  state.activeLasers.clear();
  for (const laser of m.lasers) {
    const empDis = (state.empLasers.get(laser.id) || 0) > 0;
    const disabled =
      empDis ||
      activeSignals.has(laser.id) ||
      laser.linkedDisableIds.some((id) => activeSignals.has(id));
    if (disabled) continue;

    if (laser.cycleOn && laser.cycleOff) {
      const period = laser.cycleOn + laser.cycleOff;
      const t = (timeSec + (laser.phase || 0)) % period;
      if (t < laser.cycleOn) state.activeLasers.add(laser.id);
    } else {
      state.activeLasers.add(laser.id);
    }
  }

  state.activeForceFields.clear();
  for (const ff of m.forceFields) {
    const disabled =
      activeSignals.has(ff.id) ||
      ff.linkedDisableIds.some((id) => activeSignals.has(id));
    if (disabled) continue;

    if (ff.cycleOn && ff.cycleOff) {
      const period = ff.cycleOn + ff.cycleOff;
      const t = (timeSec + (ff.phase || 0)) % period;
      if (t < ff.cycleOn) state.activeForceFields.add(ff.id);
    } else {
      state.activeForceFields.add(ff.id);
    }
  }

  // 6. Moving Platforms
  for (let i = 0; i < m.platforms.length; i++) {
    const def = m.platforms[i];
    const plat = state.platforms[i];
    const prevX = plat.x;
    const prevY = plat.y;

    if (def.waypoints.length >= 2) {
      const p0 = def.waypoints[0];
      const p1 = def.waypoints[1];
      const dxPx = (p1.x - p0.x) * TILE_SIZE;
      const dyPx = (p1.y - p0.y) * TILE_SIZE;
      const distTiles = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const travelTime = Math.max(0.5, distTiles / Math.max(0.2, def.speed));

      let alpha = 0;
      if (def.mode === 'loop') {
        const cycle = travelTime * 2;
        const t = timeSec % cycle;
        alpha = t <= travelTime ? t / travelTime : 1 - (t - travelTime) / travelTime;
        alpha = 0.5 - 0.5 * Math.cos(alpha * Math.PI);
      } else {
        const triggered =
          def.linkedIds?.some((id) => activeSignals.has(id)) || activeSignals.has(def.id);
        const target = triggered ? 1 : 0;
        const step = FIXED_DT / travelTime;
        const currAlpha =
          Math.abs(dxPx) > Math.abs(dyPx)
            ? (plat.x - p0.x * TILE_SIZE) / (dxPx || 1)
            : (plat.y - p0.y * TILE_SIZE) / (dyPx || 1);
        alpha =
          currAlpha < target
            ? Math.min(target, currAlpha + step)
            : Math.max(target, currAlpha - step);
      }

      plat.x = p0.x * TILE_SIZE + dxPx * alpha;
      plat.y = p0.y * TILE_SIZE + dyPx * alpha;
    }

    plat.dx = plat.x - prevX;
    plat.dy = plat.y - prevY;
  }

  // 7. Update Enemy Positions, Investigation AI (Grid A*), Decoy Lures & Rotations
  for (let i = 0; i < m.enemies.length; i++) {
    const def = m.enemies[i];
    const enemy = state.enemies[i];

    const isDisabled =
      activeSignals.has(def.id) ||
      (def.linkedDisableIds?.some((id) => activeSignals.has(id)) ?? false);
    enemy.disabled = isDisabled;
    if (enemy.stunTimer > 0) enemy.stunTimer = Math.max(0, enemy.stunTimer - FIXED_DT);
    if (enemy.empTimer > 0) enemy.empTimer = Math.max(0, enemy.empTimer - FIXED_DT);

    if (enemy.disabled || enemy.stunTimer > 0 || enemy.empTimer > 0) continue;

    // Stationary cameras/turrets turn toward nearest active decoy if within range
    if (!def.waypoints || def.waypoints.length < 2) {
      const decoy = state.decoys.find((d) => Math.hypot(d.x - enemy.x, d.y - enemy.y) < 280);
      if (decoy) {
        const targetAng = Math.atan2(decoy.y - enemy.y, decoy.x - enemy.x);
        let diff = targetAng - enemy.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        enemy.angle += diff * Math.min(1, FIXED_DT * 4.5);
        continue;
      }

      if (def.rotSpeed) {
        const baseRad = (def.baseAngle * Math.PI) / 180;
        if (def.sweepArc && def.sweepArc > 0) {
          const halfArc = ((def.sweepArc / 2) * Math.PI) / 180;
          const omega = ((def.rotSpeed * Math.PI) / 180) / Math.max(0.2, halfArc);
          enemy.angle = baseRad + Math.sin(timeSec * omega) * halfArc;
        } else {
          enemy.angle = baseRad + ((def.rotSpeed * Math.PI) / 180) * timeSec;
        }
      }
      continue;
    }

    // Mobile guard/robot/drone/elite: investigate active target via Grid A* if triggered!
    if (enemy.investigateTarget && enemy.investigateTarget.timer > 0) {
      enemy.investigateTarget.timer -= FIXED_DT;
      const spd = (def.speed || 2.0) * TILE_SIZE * (state.alertStage === 'LOCKDOWN' ? 1.25 : 0.92);
      const distToTarget = Math.hypot(
        enemy.investigateTarget.x - enemy.x,
        enemy.investigateTarget.y - enemy.y
      );
      if (distToTarget > 20) {
        const path = findGridPath(
          state,
          { x: Math.floor(enemy.x / TILE_SIZE), y: Math.floor(enemy.y / TILE_SIZE) },
          {
            x: Math.floor(enemy.investigateTarget.x / TILE_SIZE),
            y: Math.floor(enemy.investigateTarget.y / TILE_SIZE),
          }
        );
        const wp =
          path.length > 0
            ? { x: (path[0].x + 0.5) * TILE_SIZE, y: (path[0].y + 0.5) * TILE_SIZE }
            : enemy.investigateTarget;
        const ang = Math.atan2(wp.y - enemy.y, wp.x - enemy.x);
        enemy.angle = ang;
        const nx = enemy.x + Math.cos(ang) * spd * FIXED_DT;
        const ny = enemy.y + Math.sin(ang) * spd * FIXED_DT;
        if (!isPointBlocked(state, nx, enemy.y, 10)) enemy.x = nx;
        if (!isPointBlocked(state, enemy.x, ny, 10)) enemy.y = ny;
      } else {
        // Scan around investigated point
        enemy.angle += 2.2 * FIXED_DT;
      }
      if (enemy.investigateTarget.timer <= 0) {
        enemy.investigateTarget = null;
      }
      continue;
    }

    // Normal Patrol Route
    const spd = (def.speed || 2.0) * TILE_SIZE;
    const pts = def.waypoints.map((w) => ({
      x: (w.x + 0.5) * TILE_SIZE,
      y: (w.y + 0.5) * TILE_SIZE,
    }));
    const segLens: number[] = [];
    let totalLen = 0;
    for (let s = 0; s < pts.length; s++) {
      const a = pts[s];
      const b = pts[(s + 1) % pts.length];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      segLens.push(len);
      totalLen += len;
    }
    if (totalLen > 1) {
      const d = (timeSec * spd) % totalLen;
      let acc = 0;
      for (let s = 0; s < pts.length; s++) {
        if (acc + segLens[s] >= d) {
          const a = pts[s];
          const b = pts[(s + 1) % pts.length];
          const frac = segLens[s] > 0 ? (d - acc) / segLens[s] : 0;
          enemy.x = a.x + (b.x - a.x) * frac;
          enemy.y = a.y + (b.y - a.y) * frac;
          enemy.angle = Math.atan2(b.y - a.y, b.x - a.x);
          break;
        }
        acc += segLens[s];
      }
    }
  }
}

export function stepSimulation(state: SimState, input: InputState): void {
  if (state.finished) return;

  // VFX & device timers
  if (state.rewindFlashTimer > 0) state.rewindFlashTimer = Math.max(0, state.rewindFlashTimer - FIXED_DT);
  if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - FIXED_DT * 24);
  if (state.statusBanner) {
    state.statusBanner.timer -= FIXED_DT;
    if (state.statusBanner.timer <= 0) state.statusBanner = null;
  }
  if (state.anchorTimer > 0) state.anchorTimer = Math.max(0, state.anchorTimer - FIXED_DT);

  // Decay active field equipment & temporary EMP timers
  for (const slot of state.toolSlots) {
    if (slot.cooldownTimer > 0) slot.cooldownTimer = Math.max(0, slot.cooldownTimer - FIXED_DT);
    if (slot.activeTimer > 0) slot.activeTimer = Math.max(0, slot.activeTimer - FIXED_DT);
  }
  for (const k of Object.keys(state.toolActiveTimers)) {
    if (state.toolActiveTimers[k] > 0) {
      state.toolActiveTimers[k] = Math.max(0, state.toolActiveTimers[k] - FIXED_DT);
    }
  }
  for (let i = state.smokeClouds.length - 1; i >= 0; i--) {
    state.smokeClouds[i].timer -= FIXED_DT;
    if (state.smokeClouds[i].timer <= 0) state.smokeClouds.splice(i, 1);
  }
  for (let i = state.decoys.length - 1; i >= 0; i--) {
    state.decoys[i].timer -= FIXED_DT;
    if (state.decoys[i].timer <= 0) state.decoys.splice(i, 1);
  }
  for (let i = state.shadowZones.length - 1; i >= 0; i--) {
    state.shadowZones[i].timer -= FIXED_DT;
    if (state.shadowZones[i].timer <= 0) state.shadowZones.splice(i, 1);
  }
  for (const [id, rem] of state.empDoors.entries()) {
    if (rem - FIXED_DT <= 0) state.empDoors.delete(id);
    else state.empDoors.set(id, rem - FIXED_DT);
  }
  for (const [id, rem] of state.empLasers.entries()) {
    if (rem - FIXED_DT <= 0) state.empLasers.delete(id);
    else state.empLasers.set(id, rem - FIXED_DT);
  }
  for (let i = 0; i < state.ghostCloakTimers.length; i++) {
    if (state.ghostCloakTimers[i] > 0) {
      state.ghostCloakTimers[i] = Math.max(0, state.ghostCloakTimers[i] - FIXED_DT);
    }
    if (state.ghostAbilityTimers[i] > 0) {
      state.ghostAbilityTimers[i] = Math.max(0, state.ghostAbilityTimers[i] - FIXED_DT);
    }
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * FIXED_DT;
    p.y += p.vy * FIXED_DT;
    p.life -= FIXED_DT;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  // Paradox freeze animation handling
  if (state.paradoxFreezeTimer > 0) {
    state.paradoxFreezeTimer -= FIXED_DT;
    if (state.paradoxFreezeTimer <= 0) {
      if (state.mode === 'perfect_heist') {
        finishMission(state, false, 'TIMELINE PARADOX — Perfect Heist allows zero paradoxes.');
        return;
      }
      resetForNewLoop(state, false, `TIMELINE ${state.loopIndex + 1} RESTORED AFTER PARADOX`);
    }
    return;
  }

  const m = state.mission;
  const charDef = CHARACTERS.find((c) => c.id === state.characterId) || CHARACTERS[0];
  const spdLvl = state.saveData.upgradeLevels['char_speed'] || 0;
  const intLvl = state.saveData.upgradeLevels['char_interact'] || 0;
  const stlLvl = state.saveData.upgradeLevels['char_stealth'] || 0;
  const stbLvl = state.saveData.upgradeLevels['char_stability'] || 0;
  const hasHackingKit = state.toolSlots.some((s) => s.id === 'hacking_kit');

  // Gather active ghost poses at current tick
  const ghostPoses: { index: number; charId: CharacterId; frame: GhostFrame }[] = [];
  for (let i = 0; i < state.ghosts.length; i++) {
    const frame = getGhostPoseAtTick(state.ghosts[i], state.tick);
    if (frame) {
      ghostPoses.push({ index: i, charId: state.ghosts[i].characterId, frame });
    }
  }

  // Moving platform carry
  let onPlatform = false;
  for (const plat of state.platforms) {
    if (
      state.playerX >= plat.x &&
      state.playerX <= plat.x + plat.w &&
      state.playerY >= plat.y &&
      state.playerY <= plat.y + plat.h
    ) {
      onPlatform = true;
      state.playerX += plat.dx;
      state.playerY += plat.dy;
      break;
    }
  }

  // Player Ability (Q) — edge triggered & recorded into TimelineEvents!
  if (input.ability && !state.prevAbilityPressed && state.abilityTimer <= 0 && state.energy >= 45) {
    state.energy -= 45;
    executeAbilityEffect(
      state,
      state.characterId,
      state.playerX,
      state.playerY,
      false,
      -1,
      `T${state.loopIndex + 1}`
    );
    state.currentEvents.push({
      tick: state.tick,
      type: 'use_ability',
      x: state.playerX,
      y: state.playerY,
      facing: state.playerFacing,
    });
  }
  state.prevAbilityPressed = input.ability;

  // Player Equipment Slots [1] & [2] — edge triggered & recorded into TimelineEvents!
  const handleToolSlotPress = (slotIdx: number, pressed: boolean, prevPressed: boolean): boolean => {
    if (pressed && !prevPressed && slotIdx < state.toolSlots.length) {
      const slot = state.toolSlots[slotIdx];
      const def = EQUIPMENT_CATALOG.find((e) => e.id === slot.id);
      if (def && slot.cooldownTimer <= 0 && (slot.chargesLeft > 0 || slot.chargesLeft === -1)) {
        const fired = executeToolEffect(
          state,
          slot.id,
          state.playerX,
          state.playerY,
          state.playerFacing,
          false,
          -1,
          `T${state.loopIndex + 1}`
        );
        if (fired) {
          if (slot.chargesLeft > 0) slot.chargesLeft -= 1;
          slot.cooldownTimer = def.cooldown;
          slot.activeTimer = def.duration;
          state.currentEvents.push({
            tick: state.tick,
            type: 'use_tool',
            toolId: slot.id,
            x: state.playerX,
            y: state.playerY,
            facing: state.playerFacing,
          });
        }
      }
    }
    return pressed;
  };
  state.prevTool1Pressed = handleToolSlotPress(0, input.tool1, state.prevTool1Pressed);
  state.prevTool2Pressed = handleToolSlotPress(1, input.tool2, state.prevTool2Pressed);

  // Player Cover / Hide toggle [C]
  const nearCover = isNearCover(state, state.playerX, state.playerY);
  if (input.crouch && !state.prevCrouchPressed) {
    if (!state.hiding && nearCover) {
      state.hiding = true;
      state.currentEvents.push({
        tick: state.tick,
        type: 'enter_cover',
        x: state.playerX,
        y: state.playerY,
        facing: state.playerFacing,
      });
      state.statusBanner = {
        text: 'CONCEALED BEHIND COVER',
        color: '#22D3EE',
        timer: 1.4,
      };
    } else if (state.hiding) {
      state.hiding = false;
      state.currentEvents.push({
        tick: state.tick,
        type: 'exit_cover',
        x: state.playerX,
        y: state.playerY,
        facing: state.playerFacing,
      });
    }
  }
  state.prevCrouchPressed = input.crouch;

  // Automatically stay concealed if inside a Shadow Zone or Smoke Cloud, or exit hiding if moved far from cover
  if (state.hiding && !nearCover) {
    state.hiding = false;
    state.currentEvents.push({
      tick: state.tick,
      type: 'exit_cover',
      x: state.playerX,
      y: state.playerY,
      facing: state.playerFacing,
    });
  }
  const inConcealZone =
    state.shadowZones.some((z) => Math.hypot(state.playerX - z.x, state.playerY - z.y) <= z.radius) ||
    state.smokeClouds.some((s) => Math.hypot(state.playerX - s.x, state.playerY - s.y) <= s.radius);
  state.concealed = state.hiding || inConcealZone;

  if (state.abilityTimer > 0) {
    state.abilityTimer = Math.max(0, state.abilityTimer - FIXED_DT);
  }
  const rechargeRate = 14 * (1 + stbLvl * 0.15);
  state.energy = Math.min(state.maxEnergy, state.energy + rechargeRate * FIXED_DT);

  // Tile modifiers under player
  const pGx = Math.floor(state.playerX / TILE_SIZE);
  const pGy = Math.floor(state.playerY / TILE_SIZE);
  const underTile = getTileAt(m, pGx, pGy);

  let moveSpeed = 175 * charDef.speedMult * (1 + spdLvl * 0.05);
  if (state.abilityTimer > 0 && state.characterId === 'nova') moveSpeed *= 1.45;
  if (state.abilityTimer > 0 && state.characterId === 'volt') moveSpeed *= 1.6;
  if (state.hiding) moveSpeed *= 0.55;
  const isSprinting = input.sprint && state.energy > 5 && !state.hiding && (input.up || input.down || input.left || input.right);
  if (isSprinting) {
    moveSpeed *= 1.26;
    state.energy = Math.max(0, state.energy - 20 * FIXED_DT);
  }
  if (underTile === 'Z') {
    moveSpeed *= 1.25;
  }
  if (underTile === 'X' && state.characterId !== 'echo' && state.anchorTimer <= 0) {
    moveSpeed *= 0.82;
  }

  // Movement Vector
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const isMoving = mx !== 0 || my !== 0;

  if (isMoving) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    state.playerFacing = Math.atan2(my, mx);
    soundEngine.playFootstep();

    const nextX = state.playerX + mx * moveSpeed * FIXED_DT;
    if (!isPointBlocked(state, nextX, state.playerY, state.playerRadius)) {
      state.playerX = nextX;
    }
    const nextY = state.playerY + my * moveSpeed * FIXED_DT;
    if (!isPointBlocked(state, state.playerX, nextY, state.playerRadius)) {
      state.playerY = nextY;
    }

    if (state.tick % 4 === 0 && state.saveData.settings.graphicsQuality !== 'low') {
      const trailCosm = COSMETICS.find(
        (c) => c.id === state.saveData.equippedCosmetics.ghost_trail
      );
      state.particles.push({
        x: state.playerX,
        y: state.playerY,
        vx: -mx * 18 + (Math.random() - 0.5) * 14,
        vy: -my * 18 + (Math.random() - 0.5) * 14,
        life: 0.35,
        maxLife: 0.35,
        color: trailCosm?.color || '#22D3EE',
        size: 3,
      });
    }
  }

  // Evaluate world interactions for this tick (including ghost events!)
  evaluateEnvironmentAtTick(state, state.tick, ghostPoses);

  // Player Keycard Pickup & Transfer Pad Drop
  for (const kc of state.keycards) {
    if (
      kc.holder === 'ground' &&
      !state.carryingKeycard &&
      Math.hypot(state.playerX - kc.x, state.playerY - kc.y) < 28
    ) {
      kc.holder = 'player';
      state.carryingKeycard = kc.color;
      soundEngine.playPickup(false);
      spawnBurst(state, kc.x, kc.y, '#F59E0B', 10);
      state.currentEvents.push({
        tick: state.tick,
        type: 'collect_keycard',
        targetId: kc.id,
        x: state.playerX,
        y: state.playerY,
        facing: state.playerFacing,
      });
    }
  }
  let droppedPadId: string | null = null;
  if (m.transferPads && state.carryingKeycard) {
    for (const pad of m.transferPads) {
      const px = (pad.x + 0.5) * TILE_SIZE;
      const py = (pad.y + 0.5) * TILE_SIZE;
      if (Math.hypot(state.playerX - px, state.playerY - py) < 24) {
        const kc = state.keycards.find((k) => k.holder === 'player');
        if (kc && kc.transferable) {
          kc.holder = 'ground';
          kc.x = px;
          kc.y = py;
          state.carryingKeycard = null;
          droppedPadId = pad.id;
          soundEngine.playPlateToggle(true);
          spawnBurst(state, px, py, '#A855F7', 12);
          state.currentEvents.push({
            tick: state.tick,
            type: 'drop_keycard',
            targetId: pad.id,
            x: px,
            y: py,
            facing: state.playerFacing,
          });
        }
      }
    }
  }

  // Ghosts picking up/dropping transferable keycards
  for (const g of ghostPoses) {
    if (g.frame.droppedAtPadId && m.transferPads) {
      const pad = m.transferPads.find((p) => p.id === g.frame.droppedAtPadId);
      const held = state.keycards.find((k) => k.holder === `ghost_${g.index}`);
      if (pad && held) {
        held.holder = 'ground';
        held.x = (pad.x + 0.5) * TILE_SIZE;
        held.y = (pad.y + 0.5) * TILE_SIZE;
      }
    }
    if (g.frame.carryingKeycard) {
      const avail = state.keycards.find(
        (k) =>
          k.holder === 'ground' &&
          k.color === g.frame.carryingKeycard &&
          Math.hypot(g.frame.x - k.x, g.frame.y - k.y) < 30
      );
      if (avail) avail.holder = `ghost_${g.index}`;
    }
  }

  // Context Prompt Discovery & Terminal Interaction (E / Space)
  let contextPrompt: string | null = null;
  let interactingTerminalId: string | null = null;

  for (const term of m.terminals) {
    if (state.completedTerminals.has(term.id)) continue;
    const tx = (term.x + 0.5) * TILE_SIZE;
    const ty = (term.y + 0.5) * TILE_SIZE;
    if (Math.hypot(state.playerX - tx, state.playerY - ty) < 44) {
      contextPrompt = `[E] Hold to Hack: ${term.label}`;
      if (input.interact) {
        interactingTerminalId = term.id;
        // Turn cleanly toward terminal
        state.playerFacing = Math.atan2(ty - state.playerY, tx - state.playerX);
        if (state.interactingId !== term.id) {
          state.interactingId = term.id;
          state.interactProgress = 0;
          state.currentEvents.push({
            tick: state.tick,
            type: 'interact_start',
            targetId: term.id,
            x: state.playerX,
            y: state.playerY,
            facing: state.playerFacing,
          });
        }
        const hackBonus = hasHackingKit ? 1.45 : 1.0;
        const rate =
          (charDef.interactMult *
            hackBonus *
            (1 + intLvl * 0.12) *
            (state.abilityTimer > 0 && state.characterId === 'rook' ? 1.3 : 1)) /
          Math.max(0.25, term.interactTime);
        state.interactProgress += rate * FIXED_DT;
        if (state.interactProgress >= 1) {
          completeTerminalAction(state, term.id, `T${state.loopIndex + 1}`);
          state.currentEvents.push({
            tick: state.tick,
            type: 'interact_complete',
            targetId: term.id,
            x: state.playerX,
            y: state.playerY,
            facing: state.playerFacing,
          });
          state.interactingId = null;
          state.interactProgress = 0;
        }
      }
      break;
    }
  }
  if (!interactingTerminalId) {
    state.interactingId = null;
    state.interactProgress = 0;
  }
  if (!contextPrompt && nearCover && !state.hiding) {
    contextPrompt = '[C] Take Cover';
  } else if (!contextPrompt && state.hiding) {
    contextPrompt = 'CONCEALED · [C] Exit Cover';
  }
  state.contextPrompt = contextPrompt;

  // Determine exact Animation ActionState for sprite frame rendering
  const cloakActive =
    (state.abilityTimer > 0 && state.characterId === 'shade') ||
    (state.toolActiveTimers['temporal_cloak'] || 0) > 0;

  let actionState: ActionState = 'idle';
  if (state.alertStage === 'LOCKDOWN') actionState = 'detected';
  else if (interactingTerminalId) actionState = 'interact';
  else if (state.concealed && !isMoving) actionState = 'hide';
  else if (isSprinting) actionState = 'run';
  else if (isMoving) actionState = 'walk';
  state.actionState = actionState;

  // Record rich frame for ghost playback
  state.currentFrames.push({
    tick: state.tick,
    x: state.playerX,
    y: state.playerY,
    facing: state.playerFacing,
    interactingId: interactingTerminalId,
    abilityActive: state.abilityTimer > 0,
    carryingKeycard: state.carryingKeycard,
    droppedAtPadId: droppedPadId,
    actionState,
    hiding: state.concealed,
    cloakActive,
  });

  // Collect Objectives & Collectibles
  for (const obj of m.objectives) {
    if (state.collectedObjectives.has(obj.id)) continue;
    const ox = (obj.x + 0.5) * TILE_SIZE;
    const oy = (obj.y + 0.5) * TILE_SIZE;
    if (Math.hypot(state.playerX - ox, state.playerY - oy) < 32) {
      state.collectedObjectives.add(obj.id);
      state.currentEvents.push({
        tick: state.tick,
        type: 'collect_objective',
        targetId: obj.id,
        x: state.playerX,
        y: state.playerY,
        facing: state.playerFacing,
      });
      soundEngine.playPickup(true);
      spawnBurst(state, ox, oy, '#F59E0B', 20);
      state.statusBanner = {
        text: `RELIC SECURED: ${obj.label.toUpperCase()}`,
        color: '#F59E0B',
        timer: 2.0,
      };
    }
  }

  for (const col of m.collectibles) {
    if (state.collectedCollectibles.has(col.id)) continue;
    if (col.requiresGhosts && state.ghosts.length < col.requiresGhosts) continue;
    const cx = (col.x + 0.5) * TILE_SIZE;
    const cy = (col.y + 0.5) * TILE_SIZE;
    if (Math.hypot(state.playerX - cx, state.playerY - cy) < 28) {
      state.collectedCollectibles.add(col.id);
      soundEngine.playPickup(true);
      spawnBurst(state, cx, cy, '#A855F7', 18);
      state.statusBanner = {
        text: `INTEL RECOVERED: ${col.title.toUpperCase()}`,
        color: '#A855F7',
        timer: 2.2,
      };
    }
  }

  // Void / Electric Hazard checks
  if (underTile === ' ' && !onPlatform) {
    state.screenShake = 8;
    soundEngine.playParadox();
    if (state.mode === 'perfect_heist') {
      finishMission(state, false, 'Fell into facility chasm.');
      return;
    }
    resetForNewLoop(state, false, 'FELL INTO CHASM — TIMELINE RESTORED');
    return;
  }
  if (underTile === 'E' && !onPlatform) {
    state.stabilityHp = Math.max(0, state.stabilityHp - 42 * FIXED_DT);
    state.suspicion = Math.min(100, state.suspicion + 35 * FIXED_DT);
    if (state.stabilityHp <= 0) {
      finishMission(state, false, 'Incapacitated by electrified containment floor.');
      return;
    }
  }

  // Laser Barrier hit check
  for (const laser of m.lasers) {
    if (!state.activeLasers.has(laser.id)) continue;
    if (
      segmentCircleHit(
        laser.x1 * TILE_SIZE,
        laser.y1 * TILE_SIZE,
        laser.x2 * TILE_SIZE,
        laser.y2 * TILE_SIZE,
        state.playerX,
        state.playerY,
        state.playerRadius - 2
      )
    ) {
      state.suspicion = 100;
      state.stabilityHp = Math.max(0, state.stabilityHp - 55 * FIXED_DT);
      state.screenShake = 6;
      if (state.alertStage !== 'LOCKDOWN') {
        state.alertStage = 'LOCKDOWN';
        state.alarmsTriggered++;
        soundEngine.playAlert('LOCKDOWN');
        state.statusBanner = {
          text: 'FACILITY LOCKDOWN — LASER TRIPPED',
          color: '#EF4444',
          timer: 2.0,
        };
      }
      if (state.mode === 'perfect_heist') {
        finishMission(state, false, 'Tripped security laser during Perfect Heist.');
        return;
      }
      if (state.stabilityHp <= 0) {
        finishMission(state, false, 'Neutralized by Meridian Laser Grid.');
        return;
      }
    }
  }

  // =========================================================================
  // REAL STEALTH & SECURITY DETECTION (Active Courier AND Ghosts!)
  // =========================================================================
  let maxSightRate = 0;
  const stealthMult = charDef.stealthMult * (1 - stlLvl * 0.1);
  // Ghosts are detectable in tactical missions (from m02 onward) unless cloaked or hidden in cover/smoke
  const ghostsDetectable = m.id !== 'm01';

  const checkActorVisibility = (
    enemy: LiveEnemyState,
    def: (typeof m.enemies)[number],
    ax: number,
    ay: number,
    isCloaked: boolean,
    isConcealed: boolean,
    rateScale: number
  ) => {
    const rangePx = def.fovRange * TILE_SIZE;
    const halfFov = ((def.fovAngle / 2) * Math.PI) / 180;
    const dx = ax - enemy.x;
    const dy = ay - enemy.y;
    const dist = Math.hypot(dx, dy);
    if (dist > rangePx) return 0;

    let angleDiff = Math.atan2(dy, dx) - enemy.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    if (Math.abs(angleDiff) > halfFov) return 0;

    if (!hasLineOfSight(state, enemy.x, enemy.y, ax, ay)) return 0;

    // Cloaking or Concealment cuts detection drastically (cloak: 85% slower, concealed behind cover/smoke: blocked unless point-blank!)
    if (isConcealed && dist > TILE_SIZE * 1.4) return 0;
    const cloakMult = isCloaked ? 0.15 : 1.0;

    const proximityBoost = 1 + (1 - dist / rangePx) * 1.05;
    return 78 * proximityBoost * stealthMult * cloakMult * rateScale;
  };

  for (let i = 0; i < m.enemies.length; i++) {
    const def = m.enemies[i];
    const enemy = state.enemies[i];
    enemy.alertFactor = Math.max(0, enemy.alertFactor - FIXED_DT * 0.8);
    if (enemy.disabled || enemy.stunTimer > 0 || enemy.empTimer > 0) continue;

    // 1. Check active player
    const pRate = checkActorVisibility(
      enemy,
      def,
      state.playerX,
      state.playerY,
      cloakActive,
      state.concealed,
      1.0
    );
    if (pRate > 0) {
      maxSightRate = Math.max(maxSightRate, pRate);
      enemy.alertFactor = 1;
      if (def.waypoints && def.waypoints.length >= 2) {
        enemy.investigateTarget = { x: state.playerX, y: state.playerY, timer: 4.5 };
      }
      if (def.kind === 'camera') {
        state.cameraSpots++;
      }
    }

    // 2. Check ghosts if detectable
    if (ghostsDetectable) {
      for (const g of ghostPoses) {
        const gCloak =
          !!g.frame.cloakActive ||
          (state.ghostCloakTimers[g.index] || 0) > 0 ||
          (g.charId === 'shade' && (state.ghostAbilityTimers[g.index] || 0) > 0);
        const gShadow =
          !!g.frame.hiding ||
          state.shadowZones.some((z) => Math.hypot(g.frame.x - z.x, g.frame.y - z.y) <= z.radius);
        const gRate = checkActorVisibility(
          enemy,
          def,
          g.frame.x,
          g.frame.y,
          gCloak,
          gShadow,
          0.65
        );
        if (gRate > 0) {
          maxSightRate = Math.max(maxSightRate, gRate);
          enemy.alertFactor = Math.max(enemy.alertFactor, 0.85);
          if (def.waypoints && def.waypoints.length >= 2 && !enemy.investigateTarget) {
            enemy.investigateTarget = { x: g.frame.x, y: g.frame.y, timer: 3.5 };
          }
        }
      }
    }
  }

  if (maxSightRate > 0) {
    state.suspicion = Math.min(100, state.suspicion + maxSightRate * FIXED_DT);
  } else {
    const drainRate = state.concealed ? 34 : 22;
    state.suspicion = Math.max(0, state.suspicion - drainRate * FIXED_DT);
  }

  const prevStage = state.alertStage;
  if (state.suspicion >= 90) {
    state.alertStage = 'LOCKDOWN';
    if (prevStage !== 'LOCKDOWN') {
      state.alarmsTriggered++;
      soundEngine.playAlert('LOCKDOWN');
      state.statusBanner = {
        text: 'FACILITY LOCKDOWN — EVADE OR OVERRIDE ALARM',
        color: '#EF4444',
        timer: 2.2,
      };
      if (state.mode === 'perfect_heist') {
        finishMission(state, false, 'Security Lockdown triggered during Perfect Heist.');
        return;
      }
    }
    state.lockdownGraceTimer += FIXED_DT;
    if (state.lockdownGraceTimer >= 3.8) {
      finishMission(state, false, 'Captured by Meridian Lockdown Response.');
      return;
    }
  } else if (state.suspicion >= 34) {
    state.alertStage = 'SUSPICIOUS';
    state.lockdownGraceTimer = Math.max(0, state.lockdownGraceTimer - FIXED_DT * 0.8);
    if (prevStage === 'NORMAL') {
      soundEngine.playAlert('SUSPICIOUS');
      state.statusBanner = {
        text: 'SECURITY EXPOSURE — BREAK LINE OF SIGHT',
        color: '#F59E0B',
        timer: 1.7,
      };
    }
  } else {
    state.alertStage = 'NORMAL';
    state.lockdownGraceTimer = 0;
  }

  soundEngine.setMusicContext(
    m.worldId,
    state.alertStage,
    state.maxTicks - state.tick < 7 * 60
  );

  // Paradox Collision Detection (Temporal Anchor or Echo Phase Shift protects!)
  const phaseShift =
    (state.abilityTimer > 0 && state.characterId === 'echo') || state.anchorTimer > 0;
  const paradoxDist = Math.max(14, 21 - stbLvl * 1.5);
  if (state.tick > 45 && !phaseShift) {
    for (const g of ghostPoses) {
      const d = Math.hypot(state.playerX - g.frame.x, state.playerY - g.frame.y);
      if (d < paradoxDist) {
        state.paradoxesThisAttempt++;
        state.paradoxFreezeTimer = 0.78;
        state.screenShake = 14;
        soundEngine.playParadox();
        spawnBurst(state, state.playerX, state.playerY, '#EF4444', 28);
        return;
      }
    }
  }

  // Update Camera & Progressive Exploration Fog-of-War
  updateCameraSmooth(state);
  revealVisibility(state, ghostPoses);

  // Check Win Condition: all required objectives + all objective terminals + player in Exit Zone
  const reqObjsDone = m.objectives
    .filter((o) => o.requiredForWin)
    .every((o) => state.collectedObjectives.has(o.id));
  const reqTermsDone = m.terminals
    .filter((t) => t.isObjective)
    .every((t) => state.completedTerminals.has(t.id));

  if (reqObjsDone && reqTermsDone) {
    const ex = m.exitZone.x * TILE_SIZE;
    const ey = m.exitZone.y * TILE_SIZE;
    const ew = m.exitZone.w * TILE_SIZE;
    const eh = m.exitZone.h * TILE_SIZE;
    if (
      state.playerX >= ex &&
      state.playerX <= ex + ew &&
      state.playerY >= ey &&
      state.playerY <= ey + eh
    ) {
      finishMission(state, true);
      return;
    }
  }

  // Advance Tick (Temporal Anchor halves effective timer progression)
  let tickStep = 1;
  if (underTile === 'X' && state.characterId !== 'echo' && state.anchorTimer <= 0) {
    tickStep = state.tick % 3 === 0 ? 2 : 1;
  }
  state.tick += tickStep;
  if (state.anchorTimer > 0 && state.tick % 2 === 0) {
    state.maxTicks = Math.min(m.loopDuration * 60 + 180, state.maxTicks + 1);
  }

  // Check 30s Timer Expiry
  if (state.tick >= state.maxTicks) {
    if (state.loopIndex + 1 < m.maxLoops) {
      resetForNewLoop(
        state,
        true,
        `30.00s EXPIRED — ECHO ${state.loopIndex + 1} RECORDED`
      );
    } else {
      finishMission(
        state,
        false,
        'All 4 Timelines expired before reaching extraction.'
      );
    }
  }
}

function spawnBurst(
  state: SimState,
  x: number,
  y: number,
  color: string,
  count: number
) {
  if (state.saveData.settings.graphicsQuality === 'low') return;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 45 + Math.random() * 90;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0.4 + Math.random() * 0.25,
      maxLife: 0.65,
      color,
      size: 2.5 + Math.random() * 2,
    });
  }
}

function finishMission(state: SimState, success: boolean, reason?: string) {
  state.finished = true;
  const m = state.mission;
  const timeRemaining = Math.max(0, (state.maxTicks - state.tick) * FIXED_DT);
  const loopsUsed = state.loopIndex + 1;

  if (!success) {
    soundEngine.playMissionFail();
    state.result = {
      success: false,
      reason: reason || 'Mission Failed',
      missionId: m.id,
      mode: state.mode,
      loopsUsed,
      timeRemaining,
      paradoxesThisAttempt: state.paradoxesThisAttempt,
      alarmsTriggered: state.alarmsTriggered,
      cameraSpots: state.cameraSpots > 0 ? 1 : 0,
      collectiblesFound: [],
      secondaryCompleted: [],
      stars: 0,
      grade: 'C',
      score: 0,
      creditsEarned: 25,
      xpEarned: 30,
      shardsEarned: 0,
      newUnlocks: [],
    };
    return;
  }

  soundEngine.playMissionComplete();

  const secondaryCompleted: string[] = [];
  for (const sec of m.secondaryObjectives) {
    if (sec.type === 'no_alarm' && state.alarmsTriggered === 0) {
      secondaryCompleted.push(sec.id);
    } else if (sec.type === 'no_paradox' && state.paradoxesThisAttempt === 0) {
      secondaryCompleted.push(sec.id);
    } else if (sec.type === 'max_loops' && loopsUsed <= (sec.threshold || 3)) {
      secondaryCompleted.push(sec.id);
    } else if (sec.type === 'time_remaining' && timeRemaining >= (sec.threshold || 5)) {
      secondaryCompleted.push(sec.id);
    } else if (sec.type === 'no_camera_spot' && state.cameraSpots === 0) {
      secondaryCompleted.push(sec.id);
    } else if (
      sec.type === 'collect_intel' &&
      m.collectibles.some((c) => state.collectedCollectibles.has(c.id))
    ) {
      secondaryCompleted.push(sec.id);
    }
  }

  const stars =
    1 +
    (secondaryCompleted.length >= 1 ? 1 : 0) +
    (secondaryCompleted.length >= m.secondaryObjectives.length && m.secondaryObjectives.length > 0
      ? 1
      : 0);

  const score = Math.round(
    1000 +
      timeRemaining * 45 +
      secondaryCompleted.length * 350 -
      state.paradoxesThisAttempt * 150 -
      state.alarmsTriggered * 200
  );

  const grade: 'S' | 'A' | 'B' | 'C' =
    stars === 3 && state.paradoxesThisAttempt === 0 && state.alarmsTriggered === 0
      ? 'S'
      : stars >= 2
      ? 'A'
      : stars === 1
      ? 'B'
      : 'C';

  const worldIdx = WORLDS.findIndex((w) => w.id === m.worldId) + 1;
  const creditsEarned = 140 + worldIdx * 45 + stars * 40 + secondaryCompleted.length * 25;
  const xpEarned = 120 + worldIdx * 40 + stars * 35;
  const newlyCollected = m.collectibles
    .filter(
      (c) =>
        state.collectedCollectibles.has(c.id) &&
        !state.saveData.collectedIds.includes(c.id)
    )
    .map((c) => c.id);

  const shardsEarned =
    (m.isFinale ? 2 : stars === 3 ? 1 : 0) + newlyCollected.length;

  state.result = {
    success: true,
    missionId: m.id,
    mode: state.mode,
    loopsUsed,
    timeRemaining,
    paradoxesThisAttempt: state.paradoxesThisAttempt,
    alarmsTriggered: state.alarmsTriggered,
    cameraSpots: state.cameraSpots,
    collectiblesFound: newlyCollected,
    secondaryCompleted,
    stars,
    grade,
    score: Math.max(100, score),
    creditsEarned,
    xpEarned,
    shardsEarned,
    newUnlocks: [],
  };
}
