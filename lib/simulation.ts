import { CHARACTERS, COSMETICS, WORLDS } from './crewData';
import { soundEngine } from './sound';
import {
  AlertStage,
  CharacterId,
  GameMode,
  GhostFrame,
  GhostRecording,
  KeycardColor,
  MissionDef,
  MissionRunResult,
  SaveData,
} from './types';

export const TILE_SIZE = 44;
export const FIXED_DT = 1 / 60;

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  interact: boolean;
  ability: boolean;
  sprint: boolean;
}

export interface LiveEnemyState {
  id: string;
  x: number;
  y: number;
  angle: number; // radians
  disabled: boolean;
  stunTimer: number;
  alertFactor: number; // 0..1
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

  playerX: number;
  playerY: number;
  playerFacing: number;
  playerRadius: number;
  carryingKeycard: KeycardColor | null;
  energy: number; // 0..100
  maxEnergy: number;
  abilityTimer: number;
  stabilityHp: number; // 0..100
  interactingId: string | null;
  interactProgress: number; // 0..1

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

  // VFX & Transitions
  paradoxFreezeTimer: number; // >0 shows TIMELINE COLLAPSE
  rewindFlashTimer: number;
  screenShake: number;
  particles: Particle[];
  statusBanner: { text: string; color: string; timer: number } | null;

  // Outcome
  finished: boolean;
  result: MissionRunResult | null;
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

    playerX: spawnPx,
    playerY: spawnPy,
    playerFacing: 0,
    playerRadius: 13,
    carryingKeycard: null,
    energy: 100,
    maxEnergy: 100,
    abilityTimer: 0,
    stabilityHp: 100,
    interactingId: null,
    interactProgress: 0,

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
      alertFactor: 0,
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

    paradoxFreezeTimer: 0,
    rewindFlashTimer: 0,
    screenShake: 0,
    particles: [],
    statusBanner: {
      text: `TIMELINE ${preGhosts.length + 1} / ${mission.maxLoops} ACTIVE`,
      color: '#22D3EE',
      timer: 2.2,
    },

    finished: false,
    result: null,
  };

  evaluateEnvironmentAtTick(state, 0, []);
  return state;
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
    };

    state.ghosts.push({
      runIndex: state.ghosts.length,
      characterId: state.characterId,
      frames: state.currentFrames,
      endTick: state.tick,
    });
    // Ensure last frame has clean pose
    if (state.currentFrames.length === 0) {
      state.currentFrames.push(lastFrame);
    }
    state.loopIndex = state.ghosts.length;
  }

  const m = state.mission;
  state.tick = 0;
  state.currentFrames = [];
  state.playerX = (m.spawn.x + 0.5) * TILE_SIZE;
  state.playerY = (m.spawn.y + 0.5) * TILE_SIZE;
  state.playerFacing = 0;
  state.carryingKeycard = null;
  state.energy = state.maxEnergy;
  state.abilityTimer = 0;
  state.stabilityHp = 100;
  state.interactingId = null;
  state.interactProgress = 0;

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
    alertFactor: 0,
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
  state.rewindFlashTimer = 0.45;
  state.statusBanner = {
    text: bannerText,
    color: keepCurrentAsGhost ? '#22D3EE' : '#F59E0B',
    timer: 2.3,
  };
  soundEngine.playRewind();
}

export function triggerManualLockAndRewind(state: SimState) {
  if (state.finished || state.paradoxFreezeTimer > 0) return;
  if (state.loopIndex + 1 >= state.mission.maxLoops) {
    // On final loop, pressing F resets current run if needed? Let R reset current run, F says final timeline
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
  resetForNewLoop(
    state,
    false,
    `TIMELINE ${state.loopIndex + 1} RESTARTED`
  );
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

function isPointBlocked(state: SimState, px: number, py: number, radius: number): boolean {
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

  // Closed doors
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

  // Active Force Fields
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

function hasLineOfSight(
  state: SimState,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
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
    // '#' wall and 'T'/'D' opaque props block vision; 'G' glass does NOT block vision!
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

export function getGhostPoseAtTick(
  ghost: GhostRecording,
  tick: number
): GhostFrame | null {
  if (ghost.frames.length === 0) return null;
  const idx = Math.min(tick, ghost.frames.length - 1);
  return ghost.frames[idx];
}

function evaluateEnvironmentAtTick(
  state: SimState,
  tick: number,
  ghostPoses: { index: number; charId: CharacterId; frame: GhostFrame }[]
) {
  const m = state.mission;
  const timeSec = tick * FIXED_DT;

  // 1. Evaluate Pressure Plates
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
      x >= px - 4 && x <= px + pw + 4 && y >= py - 4 && y <= py + ph + 4;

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
      }
    } else if (prevPlates.has(plate.id)) {
      soundEngine.playPlateToggle(false);
    }
  }

  // 2. Ghosts completing terminals & collecting objectives
  for (const g of ghostPoses) {
    if (g.frame.interactingId) {
      const term = m.terminals.find((t) => t.id === g.frame.interactingId);
      if (term && !state.completedTerminals.has(term.id)) {
        // Check how many consecutive ticks this ghost has been interacting near this terminal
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
          state.completedTerminals.add(term.id);
          soundEngine.playTerminalComplete();
        }
      }
    }

    // Ghost pickup objectives
    for (const obj of m.objectives) {
      if (state.collectedObjectives.has(obj.id)) continue;
      const ox = (obj.x + 0.5) * TILE_SIZE;
      const oy = (obj.y + 0.5) * TILE_SIZE;
      if (Math.hypot(g.frame.x - ox, g.frame.y - oy) < 26) {
        state.collectedObjectives.add(obj.id);
        soundEngine.playPickup(true);
      }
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

  // 4. Evaluate Doors
  const prevDoors = new Set(state.openDoors);
  state.openDoors.clear();
  for (const door of m.doors) {
    let isOpen = !!door.openByDefault;
    if (door.requiresIds && door.requiresIds.length > 0) {
      if (door.requireMode === 'all') {
        isOpen = door.requiresIds.every((id) => activeSignals.has(id));
      } else {
        isOpen = door.requiresIds.some((id) => activeSignals.has(id));
      }
    } else if (activeSignals.has(door.id)) {
      isOpen = true;
    }

    if (door.keycardColor) {
      // Check if player or any ghost near door has matching keycard
      const dcx = (door.x + door.w / 2) * TILE_SIZE;
      const dcy = (door.y + door.h / 2) * TILE_SIZE;
      const proximity = Math.max(door.w, door.h) * TILE_SIZE * 0.8 + 26;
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
      // Once unlocked by keycard, keep vault/keycard door open if signal? Wait: keep open while holder nearby or permanent once unlocked! Let's make keycard doors stay open once unlocked in this run via a terminal or keep open if activeSignals has door.id
      if (isOpen) {
        state.completedTerminals.add(`key_unlock_${door.id}`);
      }
      if (state.completedTerminals.has(`key_unlock_${door.id}`)) {
        isOpen = true;
      }
    }

    if (isOpen) {
      state.openDoors.add(door.id);
      if (!prevDoors.has(door.id)) soundEngine.playDoorOpen();
    }
  }

  // 5. Lasers & Force Fields
  state.activeLasers.clear();
  for (const laser of m.lasers) {
    const disabled =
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
        // Smooth ease in-out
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

  // 7. Update Enemy Positions & Rotations deterministically
  for (let i = 0; i < m.enemies.length; i++) {
    const def = m.enemies[i];
    const enemy = state.enemies[i];

    const isDisabled =
      activeSignals.has(def.id) ||
      (def.linkedDisableIds?.some((id) => activeSignals.has(id)) ?? false);
    enemy.disabled = isDisabled;
    if (enemy.stunTimer > 0) {
      enemy.stunTimer = Math.max(0, enemy.stunTimer - FIXED_DT);
    }

    if (enemy.disabled || enemy.stunTimer > 0) continue;

    if (def.waypoints && def.waypoints.length >= 2) {
      const spd = (def.speed || 2.0) * TILE_SIZE;
      // Compute total path length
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
    } else if (def.rotSpeed) {
      const baseRad = (def.baseAngle * Math.PI) / 180;
      if (def.sweepArc && def.sweepArc > 0) {
        const halfArc = ((def.sweepArc / 2) * Math.PI) / 180;
        const omega = ((def.rotSpeed * Math.PI) / 180) / Math.max(0.2, halfArc);
        enemy.angle = baseRad + Math.sin(timeSec * omega) * halfArc;
      } else {
        enemy.angle = baseRad + ((def.rotSpeed * Math.PI) / 180) * timeSec;
      }
    }
  }
}

export function stepSimulation(state: SimState, input: InputState): void {
  if (state.finished) return;

  // VFX timers
  if (state.rewindFlashTimer > 0) state.rewindFlashTimer = Math.max(0, state.rewindFlashTimer - FIXED_DT);
  if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - FIXED_DT * 24);
  if (state.statusBanner) {
    state.statusBanner.timer -= FIXED_DT;
    if (state.statusBanner.timer <= 0) state.statusBanner = null;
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

  // Gather active ghost poses at current tick
  const ghostPoses: { index: number; charId: CharacterId; frame: GhostFrame }[] = [];
  for (let i = 0; i < state.ghosts.length; i++) {
    const frame = getGhostPoseAtTick(state.ghosts[i], state.tick);
    if (frame) {
      ghostPoses.push({ index: i, charId: state.ghosts[i].characterId, frame });
    }
  }

  // Check if player stands on a moving platform -> carry player before input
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

  // Player Ability (Q)
  if (input.ability && state.abilityTimer <= 0 && state.energy >= 45) {
    state.energy -= 45;
    soundEngine.playAbility();
    if (state.characterId === 'nova') state.abilityTimer = 1.5;
    else if (state.characterId === 'volt') state.abilityTimer = 2.5;
    else if (state.characterId === 'shade') state.abilityTimer = 3.5;
    else if (state.characterId === 'echo') state.abilityTimer = 3.0;
    else if (state.characterId === 'rook') state.abilityTimer = 2.5;
    else if (state.characterId === 'patch') {
      state.abilityTimer = 2.0;
      // EMP Pulse stuns enemies within 220px for 3s
      for (const e of state.enemies) {
        if (Math.hypot(e.x - state.playerX, e.y - state.playerY) < 220) {
          e.stunTimer = 3.2;
          spawnBurst(state, e.x, e.y, '#10B981', 10);
        }
      }
    }
    spawnBurst(state, state.playerX, state.playerY, charDef.primaryColor, 14);
  }

  if (state.abilityTimer > 0) {
    state.abilityTimer = Math.max(0, state.abilityTimer - FIXED_DT);
  }
  const rechargeRate = 14 * (1 + stbLvl * 0.15);
  state.energy = Math.min(state.maxEnergy, state.energy + rechargeRate * FIXED_DT);

  // Tile modifiers under player
  const pGx = Math.floor(state.playerX / TILE_SIZE);
  const pGy = Math.floor(state.playerY / TILE_SIZE);
  const underTile = getTileAt(m, pGx, pGy);

  let moveSpeed = 165 * charDef.speedMult * (1 + spdLvl * 0.05);
  if (state.abilityTimer > 0 && state.characterId === 'nova') moveSpeed *= 1.45;
  if (state.abilityTimer > 0 && state.characterId === 'volt') moveSpeed *= 1.6;
  if (input.sprint && state.energy > 5 && (input.up || input.down || input.left || input.right)) {
    moveSpeed *= 1.24;
    state.energy = Math.max(0, state.energy - 22 * FIXED_DT);
  }
  if (underTile === 'Z') {
    // Gravity zone: floaty rapid drift
    moveSpeed *= 1.25;
  }
  if (underTile === 'X' && state.characterId !== 'echo') {
    // Unstable chrono zone slows/jerks slightly unless Echo
    moveSpeed *= 0.82;
  }

  // Movement Vector
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    state.playerFacing = Math.atan2(my, mx);
    soundEngine.playFootstep();

    // Axis-separated collision sliding
    const nextX = state.playerX + mx * moveSpeed * FIXED_DT;
    if (!isPointBlocked(state, nextX, state.playerY, state.playerRadius)) {
      state.playerX = nextX;
    }
    const nextY = state.playerY + my * moveSpeed * FIXED_DT;
    if (!isPointBlocked(state, state.playerX, nextY, state.playerRadius)) {
      state.playerY = nextY;
    }

    // Subtle trail particle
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

  // Evaluate world interactions for this tick
  evaluateEnvironmentAtTick(state, state.tick, ghostPoses);

  // Player Keycard Pickup & Transfer Pad Drop
  for (const kc of state.keycards) {
    if (
      kc.holder === 'ground' &&
      !state.carryingKeycard &&
      Math.hypot(state.playerX - kc.x, state.playerY - kc.y) < 24
    ) {
      kc.holder = 'player';
      state.carryingKeycard = kc.color;
      soundEngine.playPickup(false);
      spawnBurst(state, kc.x, kc.y, '#F59E0B', 10);
    }
  }
  let droppedPadId: string | null = null;
  if (m.transferPads && state.carryingKeycard) {
    for (const pad of m.transferPads) {
      const px = (pad.x + 0.5) * TILE_SIZE;
      const py = (pad.y + 0.5) * TILE_SIZE;
      if (Math.hypot(state.playerX - px, state.playerY - py) < 22) {
        const kc = state.keycards.find((k) => k.holder === 'player');
        if (kc && kc.transferable) {
          kc.holder = 'ground';
          kc.x = px;
          kc.y = py;
          state.carryingKeycard = null;
          droppedPadId = pad.id;
          soundEngine.playPlateToggle(true);
          spawnBurst(state, px, py, '#A855F7', 12);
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
          Math.hypot(g.frame.x - k.x, g.frame.y - k.y) < 28
      );
      if (avail) avail.holder = `ghost_${g.index}`;
    }
  }

  // Player Terminal Interaction (E / Space)
  let interactingTerminalId: string | null = null;
  if (input.interact) {
    for (const term of m.terminals) {
      if (state.completedTerminals.has(term.id)) continue;
      const tx = (term.x + 0.5) * TILE_SIZE;
      const ty = (term.y + 0.5) * TILE_SIZE;
      if (Math.hypot(state.playerX - tx, state.playerY - ty) < 38) {
        interactingTerminalId = term.id;
        if (state.interactingId !== term.id) {
          state.interactingId = term.id;
          state.interactProgress = 0;
        }
        const rate =
          (charDef.interactMult * (1 + intLvl * 0.12) * (state.abilityTimer > 0 && state.characterId === 'rook' ? 1.3 : 1)) /
          Math.max(0.25, term.interactTime);
        state.interactProgress += rate * FIXED_DT;
        if (state.interactProgress >= 1) {
          state.completedTerminals.add(term.id);
          state.interactingId = null;
          state.interactProgress = 0;
          soundEngine.playTerminalComplete();
          spawnBurst(state, tx, ty, '#10B981', 16);
          state.statusBanner = {
            text: `${term.label.toUpperCase()} OVERRIDDEN`,
            color: '#10B981',
            timer: 1.6,
          };
        }
        break;
      }
    }
  }
  if (!interactingTerminalId) {
    state.interactingId = null;
    state.interactProgress = 0;
  }

  // Record frame for current player BEFORE checking objectives/paradox
  state.currentFrames.push({
    tick: state.tick,
    x: state.playerX,
    y: state.playerY,
    facing: state.playerFacing,
    interactingId: interactingTerminalId,
    abilityActive: state.abilityTimer > 0,
    carryingKeycard: state.carryingKeycard,
    droppedAtPadId: droppedPadId,
  });

  // Collect Objectives & Collectibles
  for (const obj of m.objectives) {
    if (state.collectedObjectives.has(obj.id)) continue;
    const ox = (obj.x + 0.5) * TILE_SIZE;
    const oy = (obj.y + 0.5) * TILE_SIZE;
    if (Math.hypot(state.playerX - ox, state.playerY - oy) < 28) {
      state.collectedObjectives.add(obj.id);
      soundEngine.playPickup(true);
      spawnBurst(state, ox, oy, '#F59E0B', 20);
      state.statusBanner = {
        text: `ACQUIRED: ${obj.label.toUpperCase()}`,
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
    if (Math.hypot(state.playerX - cx, state.playerY - cy) < 26) {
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
      state.stabilityHp = Math.max(0, state.stabilityHp - 60 * FIXED_DT);
      state.screenShake = 6;
      if (state.alertStage !== 'LOCKDOWN') {
        state.alertStage = 'LOCKDOWN';
        state.alarmsTriggered++;
        soundEngine.playAlert('LOCKDOWN');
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

  // Enemy Vision Cone Detection
  let maxSightRate = 0;
  const cloakActive = state.abilityTimer > 0 && state.characterId === 'shade';
  const stealthMult = charDef.stealthMult * (1 - stlLvl * 0.1);

  for (let i = 0; i < m.enemies.length; i++) {
    const def = m.enemies[i];
    const enemy = state.enemies[i];
    enemy.alertFactor = Math.max(0, enemy.alertFactor - FIXED_DT * 0.8);
    if (enemy.disabled || enemy.stunTimer > 0) continue;

    const rangePx = def.fovRange * TILE_SIZE;
    const halfFov = ((def.fovAngle / 2) * Math.PI) / 180;

    // Check player
    if (!cloakActive) {
      const dx = state.playerX - enemy.x;
      const dy = state.playerY - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= rangePx) {
        let angleDiff = Math.atan2(dy, dx) - enemy.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        if (Math.abs(angleDiff) <= halfFov && hasLineOfSight(state, enemy.x, enemy.y, state.playerX, state.playerY)) {
          const proximityBoost = 1 + (1 - dist / rangePx) * 1.1;
          const rate = 85 * proximityBoost * stealthMult;
          maxSightRate = Math.max(maxSightRate, rate);
          enemy.alertFactor = 1;
          if (def.kind === 'camera') {
            state.cameraSpots++;
          }
        }
      }
    }
  }

  if (maxSightRate > 0) {
    state.suspicion = Math.min(100, state.suspicion + maxSightRate * FIXED_DT);
  } else {
    state.suspicion = Math.max(0, state.suspicion - 20 * FIXED_DT);
  }

  const prevStage = state.alertStage;
  if (state.suspicion >= 90) {
    state.alertStage = 'LOCKDOWN';
    if (prevStage !== 'LOCKDOWN') {
      state.alarmsTriggered++;
      soundEngine.playAlert('LOCKDOWN');
      if (state.mode === 'perfect_heist') {
        finishMission(state, false, 'Security Lockdown triggered during Perfect Heist.');
        return;
      }
    }
    state.lockdownGraceTimer += FIXED_DT;
    if (state.lockdownGraceTimer >= 2.2) {
      finishMission(state, false, 'Captured by Meridian Lockdown Response.');
      return;
    }
  } else if (state.suspicion >= 34) {
    state.alertStage = 'SUSPICIOUS';
    state.lockdownGraceTimer = Math.max(0, state.lockdownGraceTimer - FIXED_DT);
    if (prevStage === 'NORMAL') soundEngine.playAlert('SUSPICIOUS');
  } else {
    state.alertStage = 'NORMAL';
    state.lockdownGraceTimer = 0;
  }

  soundEngine.setMusicContext(
    m.worldId,
    state.alertStage,
    state.maxTicks - state.tick < 7 * 60
  );

  // Paradox Collision Detection (after 0.75s grace period at start of loop)
  const phaseShift = state.abilityTimer > 0 && state.characterId === 'echo';
  const paradoxDist = Math.max(15, 22 - stbLvl * 1.5);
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

  // Advance Tick (with slight acceleration in Chrono Unstable Zone)
  const tickStep = underTile === 'X' && state.characterId !== 'echo' ? (state.tick % 3 === 0 ? 2 : 1) : 1;
  state.tick += tickStep;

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

  // Evaluate Secondary Objectives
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
    (secondaryCompleted.length >= m.secondaryObjectives.length && m.secondaryObjectives.length > 0 ? 1 : 0);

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
