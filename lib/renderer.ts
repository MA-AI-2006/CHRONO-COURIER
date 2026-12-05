import { CHARACTERS, COSMETICS, WORLDS } from './crewData';
import {
  getGhostPoseAtTick,
  getTileAt,
  hasLineOfSight,
  isNearCover,
  SimState,
  TILE_SIZE,
} from './simulation';
import { ActionState, EnemyDef } from './types';

/**
 * Raycast-clipped vision cone polygon so security sightlines respect walls, cover props, closed doors, and smoke clouds.
 */
function buildClippedVisionCone(
  state: SimState,
  ox: number,
  oy: number,
  angle: number,
  fovDeg: number,
  rangePx: number
): Array<{ x: number; y: number }> {
  const half = ((fovDeg / 2) * Math.PI) / 180;
  const rays = 24;
  const pts: Array<{ x: number; y: number }> = [{ x: ox, y: oy }];

  for (let i = 0; i <= rays; i++) {
    const a = angle - half + (i / rays) * (half * 2);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    let hitX = ox + cos * rangePx;
    let hitY = oy + sin * rangePx;

    // Step along ray in 10px increments to clip cleanly at first obstacle/smoke
    const steps = Math.ceil(rangePx / 12);
    for (let s = 1; s <= steps; s++) {
      const dist = Math.min(rangePx, s * 12);
      const px = ox + cos * dist;
      const py = oy + sin * dist;

      // Smoke cloud check
      let blocked = false;
      for (const sm of state.smokeClouds) {
        if (Math.hypot(px - sm.x, py - sm.y) <= sm.radius * 0.88) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        const gx = Math.floor(px / TILE_SIZE);
        const gy = Math.floor(py / TILE_SIZE);
        const ch = getTileAt(state.mission, gx, gy);
        if (ch === '#' || ch === 'T' || ch === 'D') {
          blocked = true;
        } else {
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
              blocked = true;
              break;
            }
          }
        }
      }

      if (blocked) {
        hitX = px;
        hitY = py;
        break;
      }
    }
    pts.push({ x: hitX, y: hitY });
  }
  return pts;
}

/**
 * Multi-frame top-down animated operative sprite matching the MainMenuCanvas art direction.
 * Renders all four timelines (Live Courier & T-1..T-3 Ghosts) as versions of the same operative.
 */
function drawOperativeSprite(
  ctx: CanvasRenderingContext2D,
  opts: {
    px: number;
    py: number;
    facing: number;
    walkPhase: number;
    actionState: ActionState;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    isGhost: boolean;
    ghostColor: string;
    hiding: boolean;
    cloaked: boolean;
    anchored: boolean;
    label: string;
    nowMs: number;
  }
) {
  const {
    px,
    py,
    facing,
    walkPhase,
    actionState,
    primaryColor,
    secondaryColor,
    accentColor,
    isGhost,
    ghostColor,
    hiding,
    cloaked,
    anchored,
    label,
    nowMs,
  } = opts;

  const isMoving = actionState === 'walk' || actionState === 'run';
  const isRunning = actionState === 'run';
  const isInteracting = actionState === 'interact';
  const isDetected = actionState === 'detected';

  const bodyFill = isGhost ? ghostColor : primaryColor;
  const trimFill = isGhost ? '#A5F3FC' : accentColor;
  const visorFill = isGhost ? '#E0F2FE' : isDetected ? '#F87171' : '#22D3EE';

  let alpha = isGhost ? 0.72 : 1;
  if (cloaked) alpha *= 0.36;
  else if (hiding) alpha *= 0.72;

  ctx.save();
  ctx.translate(px, py);

  // Subtle Temporal Anchor protective ring
  if (anchored && !isGhost) {
    ctx.save();
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.rotate(nowMs * 0.003);
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Concealed / Cover ring
  if (hiding) {
    ctx.strokeStyle = isGhost ? 'rgba(168, 85, 247, 0.5)' : 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.globalAlpha = alpha;

  // Ground drop shadow
  ctx.fillStyle = isGhost ? 'rgba(34, 211, 238, 0.16)' : 'rgba(2, 5, 11, 0.58)';
  ctx.beginPath();
  ctx.ellipse(0, 7, hiding ? 11 : 13, hiding ? 6 : 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(facing);
  if (hiding) {
    ctx.scale(0.86, 0.86);
  }

  const freq = isRunning ? 15 : 10;
  const stride = isMoving ? Math.sin(walkPhase * freq) * (isRunning ? 7.2 : 5.5) : 0;
  const armSwing = isMoving ? Math.cos(walkPhase * freq) * (isRunning ? 5.5 : 4.2) : 0;

  // Boots (4-frame stride alternation)
  ctx.fillStyle = isGhost ? bodyFill : '#090D16';
  ctx.beginPath();
  ctx.ellipse(stride, -5.8, 5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(-stride, 5.8, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tactical Arms (extended forward if hacking/interacting)
  ctx.fillStyle = isGhost ? `${bodyFill}99` : secondaryColor;
  ctx.strokeStyle = isGhost ? trimFill : '#64748B';
  ctx.lineWidth = 1.2;

  if (isInteracting) {
    const typeJitter = Math.sin(nowMs * 0.025) * 1.8;
    ctx.beginPath();
    ctx.ellipse(9 + typeJitter, -6.5, 5.2, 2.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(9 - typeJitter, 6.5, 5.2, 2.8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Terminal holographic spark
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(15, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(armSwing, -10, 5.2, 3.2, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-armSwing, 10, 5.2, 3.2, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Chrono Backpack with glowing time core cell
  ctx.fillStyle = isGhost ? `${bodyFill}88` : '#1E293B';
  ctx.fillRect(-11.5, -5.2, 5.8, 10.4);
  ctx.fillStyle = isGhost ? '#E0F2FE' : accentColor;
  ctx.fillRect(-10.5, -2.5, 2.4, 5);

  // Tactical Torso / Coat
  ctx.fillStyle = isGhost ? `${bodyFill}66` : bodyFill;
  ctx.strokeStyle = isGhost ? trimFill : '#CBD5E1';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.2, 10.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Shoulder Trim Arc
  ctx.strokeStyle = trimFill;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 7.8, -1.05, 1.05);
  ctx.stroke();

  // Hooded Head
  ctx.fillStyle = isGhost ? `${bodyFill}CC` : '#0B111E';
  ctx.beginPath();
  ctx.arc(2.5, 0, 6.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isGhost ? trimFill : '#E2E8F0';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Luminous Visor Slit
  ctx.fillStyle = visorFill;
  ctx.shadowColor = visorFill;
  ctx.shadowBlur = isGhost ? 7 : 10;
  ctx.fillRect(6, -3.4, 3.2, 6.8);
  ctx.shadowBlur = 0;

  ctx.restore();

  // Ghost Holographic Scanlines
  if (isGhost) {
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.28)';
    ctx.lineWidth = 1;
    for (let sy = -9; sy <= 9; sy += 4) {
      ctx.beginPath();
      ctx.moveTo(-10, sy);
      ctx.lineTo(10, sy);
      ctx.stroke();
    }
  }

  // Timeline Tag
  ctx.globalAlpha = isGhost ? 0.88 : 1;
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = isGhost ? trimFill : '#F8FAFC';
  ctx.fillText(label, 0, -18);

  if (isDetected && !isGhost) {
    ctx.fillStyle = '#EF4444';
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.fillText('!', 0, -28);
  }

  ctx.restore();
}

/**
 * Top-down animated sprite rendering for Guards, Elites, Robots, Drones, Turrets & Cameras.
 */
function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  def: EnemyDef,
  x: number,
  y: number,
  angle: number,
  alertFactor: number,
  investigating: boolean,
  stunned: boolean,
  nowMs: number
) {
  ctx.save();
  ctx.translate(x, y);

  // Drop shadow
  ctx.fillStyle = 'rgba(2, 5, 11, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(angle);

  if (def.kind === 'camera') {
    // Articulated wall/ceiling camera pod
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-8, -6, 14, 12);
    ctx.strokeStyle = stunned ? '#38BDF8' : '#64748B';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-8, -6, 14, 12);
    // Lens barrel
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(4, -3.5, 6, 7);
    ctx.fillStyle = stunned ? '#38BDF8' : alertFactor > 0.25 ? '#EF4444' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(9, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.kind === 'turret') {
    // Reinforced sentry base + twin barrels
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = stunned ? '#38BDF8' : '#EF4444';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.fillRect(4, -5, 10, 3);
    ctx.fillRect(4, 2, 10, 3);
    ctx.fillStyle = stunned ? '#38BDF8' : '#F87171';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.kind === 'drone' || def.kind === 'creature') {
    // 4-Rotor Autonomous Security Drone
    const spin = stunned ? 0 : nowMs * 0.028;
    const armOffsets = [
      [-8, -8],
      [8, -8],
      [-8, 8],
      [8, 8],
    ];
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    for (const [rx, ry] of armOffsets) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rx, ry);
      ctx.stroke();

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(spin);
      ctx.strokeStyle = stunned ? '#38BDF8' : 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4.5, 0);
      ctx.lineTo(4.5, 0);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = stunned
      ? '#334155'
      : def.kind === 'creature'
      ? '#7E22CE'
      : '#EA580C';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = stunned ? '#38BDF8' : '#FDE047';
    ctx.fillRect(4, -2.5, 4.5, 5);
  } else if (def.kind === 'robot') {
    // Heavy Tracked Meridian Sentry Droid
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-10, -12, 20, 4);
    ctx.fillRect(-10, 8, 20, 4);

    ctx.fillStyle = stunned ? '#334155' : '#0369A1';
    ctx.fillRect(-9, -9, 18, 18);
    ctx.strokeStyle = stunned ? '#38BDF8' : '#7DD3FC';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-9, -9, 18, 18);

    // Scanner visor
    ctx.fillStyle = stunned ? '#38BDF8' : alertFactor > 0.25 ? '#EF4444' : '#38BDF8';
    ctx.fillRect(5, -5.5, 4, 11);
  } else {
    // Human Security Guard / Elite Agent with animated walk stride
    const isMobile = !!(def.waypoints && def.waypoints.length >= 2) || investigating;
    const stride = isMobile && !stunned ? Math.sin(nowMs * 0.008 + x * 0.04) * 5.2 : 0;

    // Boots
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.ellipse(stride, -5.5, 4.5, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(-stride, 5.5, 4.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tactical Shoulders
    ctx.fillStyle = stunned
      ? '#475569'
      : def.kind === 'elite'
      ? '#581C87'
      : '#991B1B';
    ctx.strokeStyle = stunned ? '#94A3B8' : def.kind === 'elite' ? '#C084FC' : '#FCA5A5';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flash/weapon arm extended slightly
    ctx.fillStyle = '#334155';
    ctx.fillRect(4, 5, 8, 3.2);

    // Helmet / Cap
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(2, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.kind === 'elite' ? '#E9D5FF' : '#F8FAFC';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Visor
    ctx.fillStyle = stunned ? '#38BDF8' : alertFactor > 0.25 ? '#EF4444' : '#FDE047';
    ctx.fillRect(5.2, -3.2, 3.2, 6.4);
  }

  ctx.restore();

  // EMP Stun Sparks
  if (stunned) {
    const a = (nowMs * 0.009) % (Math.PI * 2);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 15, a, a + 1.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 15, a + Math.PI, a + Math.PI + 1.2);
    ctx.stroke();
  } else if (alertFactor > 0.2) {
    ctx.fillStyle = '#EF4444';
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -18);
  } else if (investigating) {
    ctx.fillStyle = '#F59E0B';
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('?', 0, -18);
  }

  ctx.restore();
}

export function renderGameCanvas(
  ctx: CanvasRenderingContext2D,
  state: SimState,
  nowMs: number,
  dpr = 1
) {
  const m = state.mission;
  const world = WORLDS.find((w) => w.id === m.worldId) || WORLDS[0];
  const worldW = m.gridW * TILE_SIZE;
  const worldH = m.gridH * TILE_SIZE;
  const viewW = state.viewportW;
  const viewH = state.viewportH;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Full viewport deep atmospheric fill
  ctx.fillStyle = '#04070E';
  ctx.fillRect(0, 0, viewW, viewH);

  // World 4 train rushing backdrop across viewport
  if (m.worldId === 'world4') {
    const speedShift = (nowMs * 0.95) % 180;
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 16; y < viewH; y += 34) {
      for (let x = -180; x < viewW + 180; x += 180) {
        ctx.beginPath();
        ctx.moveTo(x - speedShift, y);
        ctx.lineTo(x - speedShift + 65, y);
        ctx.stroke();
      }
    }
  }

  // Camera Transform + Screen Shake
  let sx = 0;
  let sy = 0;
  if (state.screenShake > 0.2 && state.saveData.settings.screenShake) {
    sx = (Math.random() - 0.5) * state.screenShake;
    sy = (Math.random() - 0.5) * state.screenShake;
  }

  ctx.save();
  ctx.translate(viewW * 0.5 + sx, viewH * 0.5 + sy);
  ctx.scale(state.camZoom, state.camZoom);
  ctx.translate(-state.camX, -state.camY);

  // Subtle exterior facility drop shadow / rim
  ctx.fillStyle = '#050811';
  ctx.fillRect(-16, -16, worldW + 32, worldH + 32);

  // 1. Render Architectural Facility Tiles
  const playerNearCover = isNearCover(state, state.playerX, state.playerY);
  const pGx = Math.floor(state.playerX / TILE_SIZE);
  const pGy = Math.floor(state.playerY / TILE_SIZE);

  for (let gy = 0; gy < m.gridH; gy++) {
    for (let gx = 0; gx < m.gridW; gx++) {
      const ch = getTileAt(m, gx, gy);
      const px = gx * TILE_SIZE;
      const py = gy * TILE_SIZE;

      if (ch === ' ') {
        ctx.fillStyle = '#030509';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = 'rgba(148,163,184,0.05)';
        ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        continue;
      }

      if (ch === '#') {
        // 2.5D architectural wall with chamfer highlight & floor shadow
        ctx.fillStyle = world.wallColor;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, 8);
        if (gy + 1 < m.gridH && getTileAt(m, gx, gy + 1) !== '#') {
          ctx.fillStyle = 'rgba(2, 4, 10, 0.55)';
          ctx.fillRect(px, py + TILE_SIZE - 7, TILE_SIZE, 7);
        }
        ctx.strokeStyle = world.trimColor + '3D';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        continue;
      }

      // Base Floor Plate
      const checker = (gx + gy) % 2 === 0;
      ctx.fillStyle = checker ? world.floorPrimary : world.floorSecondary;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);

      // Subtle architectural rivet details
      if ((gx + gy) % 3 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(px + 4, py + 4, 2, 2);
        ctx.fillRect(px + TILE_SIZE - 6, py + TILE_SIZE - 6, 2, 2);
      }

      // World 1 Museum Inlay
      if (m.worldId === 'world1' && (gx + gy) % 4 === 0) {
        ctx.strokeStyle = 'rgba(212, 168, 83, 0.16)';
        ctx.beginPath();
        ctx.moveTo(px + TILE_SIZE / 2, py + 5);
        ctx.lineTo(px + TILE_SIZE - 5, py + TILE_SIZE / 2);
        ctx.lineTo(px + TILE_SIZE / 2, py + TILE_SIZE - 5);
        ctx.lineTo(px + 5, py + TILE_SIZE / 2);
        ctx.closePath();
        ctx.stroke();
      }

      // World 3 Reactor Conduit
      if (m.worldId === 'world3' && gy === Math.floor(m.gridH / 2)) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
        ctx.fillRect(px, py + TILE_SIZE * 0.42, TILE_SIZE, TILE_SIZE * 0.16);
      }

      if (ch === 'C') {
        ctx.fillStyle =
          m.worldId === 'world4'
            ? 'rgba(180, 83, 9, 0.40)'
            : m.worldId === 'world1'
            ? 'rgba(212, 168, 83, 0.20)'
            : 'rgba(168, 85, 247, 0.20)';
        ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
        ctx.strokeStyle = world.trimColor + '55';
        ctx.strokeRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      } else if (ch === 'E') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        const pulse = 0.4 + 0.4 * Math.sin(nowMs * 0.012 + gx + gy);
        ctx.strokeStyle = `rgba(248, 113, 113, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + 12);
        ctx.lineTo(px + 22, py + 24);
        ctx.lineTo(px + 16, py + 31);
        ctx.lineTo(px + 40, py + 40);
        ctx.stroke();
      } else if (ch === 'Z') {
        ctx.fillStyle = 'rgba(6, 182, 212, 0.16)';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
        ctx.strokeRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      } else if (ch === 'X') {
        const shimmer = 0.15 + 0.12 * Math.sin(nowMs * 0.008 + gx * 2);
        ctx.fillStyle = `rgba(168, 85, 247, ${shimmer})`;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.5)';
        ctx.strokeRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      } else if (ch === 'G') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        // Glass sheen
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + TILE_SIZE - 8);
        ctx.lineTo(px + TILE_SIZE - 8, py + 8);
        ctx.stroke();
      } else if (ch === 'T' || ch === 'D') {
        // Sculpted tactical cover block (exhibit plinth / server rack / mahogany table)
        ctx.fillStyle = 'rgba(2, 5, 11, 0.48)';
        ctx.fillRect(px + 6, py + 8, TILE_SIZE - 10, TILE_SIZE - 10);

        ctx.fillStyle = m.worldId === 'world4' ? '#7C2D12' : '#182235';
        ctx.fillRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);
        ctx.fillStyle = m.worldId === 'world4' ? '#9A3412' : '#24324B';
        ctx.fillRect(px + 8, py + 8, TILE_SIZE - 16, TILE_SIZE - 20);
        ctx.strokeStyle = world.trimColor + 'AA';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);

        // Cover highlight if player is adjacent
        if (playerNearCover && Math.abs(gx - pGx) <= 1 && Math.abs(gy - pGy) <= 1) {
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.setLineDash([]);
        }
      }
    }
  }

  // 2. Patrol Routes Overlay (when reveal_patrols terminal hacked)
  if (state.patrolsRevealed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -(nowMs * 0.03);
    for (const def of m.enemies) {
      if (!def.waypoints || def.waypoints.length < 2) continue;
      ctx.beginPath();
      def.waypoints.forEach((wp, idx) => {
        const wx = (wp.x + 0.5) * TILE_SIZE;
        const wy = (wp.y + 0.5) * TILE_SIZE;
        if (idx === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      });
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Moving Platforms
  for (const plat of state.platforms) {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(plat.x + 2, plat.y + 2, plat.w - 4, plat.h - 4);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.strokeRect(plat.x + 2, plat.y + 2, plat.w - 4, plat.h - 4);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.fillRect(plat.x + 6, plat.y + 6, plat.w - 12, plat.h - 12);
  }

  // 4. Chrono Insertion Pad & Exit Zone
  const sxPos = (m.spawn.x + 0.5) * TILE_SIZE;
  const syPos = (m.spawn.y + 0.5) * TILE_SIZE;
  ctx.save();
  ctx.translate(sxPos, syPos);
  ctx.rotate(nowMs * 0.0009);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
  ctx.fill();
  ctx.restore();

  const ex = m.exitZone.x * TILE_SIZE;
  const ey = m.exitZone.y * TILE_SIZE;
  const ew = m.exitZone.w * TILE_SIZE;
  const eh = m.exitZone.h * TILE_SIZE;
  const reqReady =
    m.objectives.filter((o) => o.requiredForWin).every((o) => state.collectedObjectives.has(o.id)) &&
    m.terminals.filter((t) => t.isObjective).every((t) => state.completedTerminals.has(t.id));

  ctx.fillStyle = reqReady ? 'rgba(16, 185, 129, 0.24)' : 'rgba(245, 158, 11, 0.12)';
  ctx.fillRect(ex + 2, ey + 2, ew - 4, eh - 4);
  ctx.strokeStyle = reqReady ? '#10B981' : '#F59E0B';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 4]);
  ctx.strokeRect(ex + 2, ey + 2, ew - 4, eh - 4);
  ctx.setLineDash([]);
  ctx.fillStyle = reqReady ? '#6EE7B7' : '#FCD34D';
  ctx.font = 'bold 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(reqReady ? 'EXIT READY' : 'EXIT', ex + ew / 2, ey + eh / 2 + 4);

  // 5. Transfer Pads
  if (m.transferPads) {
    for (const pad of m.transferPads) {
      const px = (pad.x + 0.5) * TILE_SIZE;
      const py = (pad.y + 0.5) * TILE_SIZE;
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
      ctx.fill();
      ctx.fillStyle = '#E9D5FF';
      ctx.font = 'bold 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('XFER', px, py + 3);
    }
  }

  // 6. Pressure Plates
  for (const plate of m.plates) {
    const px = plate.x * TILE_SIZE + 6;
    const py = plate.y * TILE_SIZE + 6;
    const pw = (plate.w || 1) * TILE_SIZE - 12;
    const ph = (plate.h || 1) * TILE_SIZE - 12;
    const active = state.activePlates.has(plate.id);

    ctx.fillStyle = active
      ? 'rgba(16, 185, 129, 0.36)'
      : plate.heavyOnly
      ? 'rgba(239, 68, 68, 0.22)'
      : 'rgba(6, 182, 212, 0.18)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = active ? '#10B981' : plate.heavyOnly ? '#EF4444' : '#22D3EE';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const label = plate.heavyOnly
      ? 'HEAVY'
      : (plate.requiredCount || 1) > 1
      ? `x${plate.requiredCount}`
      : 'PLATE';
    ctx.fillText(label, px + pw / 2, py + ph / 2 + 3);
  }

  // 7. Doors (with EMP override feedback)
  for (const door of m.doors) {
    const dx = door.x * TILE_SIZE;
    const dy = door.y * TILE_SIZE;
    const dw = door.w * TILE_SIZE;
    const dh = door.h * TILE_SIZE;
    const isOpen = state.openDoors.has(door.id);
    const empActive = (state.empDoors.get(door.id) || 0) > 0;

    if (isOpen) {
      ctx.strokeStyle = empActive ? 'rgba(56, 189, 248, 0.65)' : 'rgba(16, 185, 129, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(dx + 3, dy + 3, dw - 6, dh - 6);
    } else {
      ctx.fillStyle = door.isVault ? '#1E293B' : '#0F172A';
      ctx.fillRect(dx + 2, dy + 2, dw - 4, dh - 4);
      const borderCol =
        door.keycardColor === 'gold'
          ? '#F59E0B'
          : door.keycardColor === 'purple'
          ? '#A855F7'
          : door.keycardColor === 'cyan'
          ? '#22D3EE'
          : '#EF4444';
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(dx + 2, dy + 2, dw - 4, dh - 4);
      ctx.fillStyle = borderCol;
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        door.keycardColor ? door.keycardColor.toUpperCase() : door.isVault ? 'VAULT' : 'LOCKED',
        dx + dw / 2,
        dy + dh / 2 + 3
      );
    }
  }

  // 8. Force Fields & Lasers
  for (const ff of m.forceFields) {
    const active = state.activeForceFields.has(ff.id);
    const fx = ff.x * TILE_SIZE;
    const fy = ff.y * TILE_SIZE;
    const fw = ff.w * TILE_SIZE;
    const fh = ff.h * TILE_SIZE;
    if (active) {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
      ctx.fillRect(fx, fy, fw, fh);
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 2;
      ctx.strokeRect(fx + 1, fy + 1, fw - 2, fh - 2);
    } else {
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.25)';
      ctx.strokeRect(fx + 2, fy + 2, fw - 4, fh - 4);
    }
  }

  for (const laser of m.lasers) {
    const active = state.activeLasers.has(laser.id);
    const empOff = (state.empLasers.get(laser.id) || 0) > 0;
    const x1 = laser.x1 * TILE_SIZE;
    const y1 = laser.y1 * TILE_SIZE;
    const x2 = laser.x2 * TILE_SIZE;
    const y2 = laser.y2 * TILE_SIZE;

    ctx.fillStyle = active ? '#EF4444' : empOff ? '#38BDF8' : '#10B981';
    ctx.beginPath();
    ctx.arc(x1, y1, 4.5, 0, Math.PI * 2);
    ctx.arc(x2, y2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (active) {
      const col =
        laser.color === 'cyan'
          ? '#22D3EE'
          : laser.color === 'purple'
          ? '#C084FC'
          : '#EF4444';
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3 + Math.sin(nowMs * 0.025) * 0.8;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 9. Terminals
  for (const term of m.terminals) {
    const tx = (term.x + 0.5) * TILE_SIZE;
    const ty = (term.y + 0.5) * TILE_SIZE;
    const done = state.completedTerminals.has(term.id);
    const distP = Math.hypot(state.playerX - tx, state.playerY - ty);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(tx - 14, ty - 14, 28, 28);
    ctx.strokeStyle = done ? '#10B981' : term.isObjective ? '#F59E0B' : '#22D3EE';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx - 14, ty - 14, 28, 28);

    ctx.fillStyle = done ? '#10B981' : term.isObjective ? '#F59E0B' : '#22D3EE';
    ctx.fillRect(tx - 8, ty - 7, 16, 10);

    // Subtle proximity ring if unhacked
    if (!done && distP < 56) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tx, ty, 20 + Math.sin(nowMs * 0.008) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (state.interactingId === term.id) {
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(
        tx,
        ty,
        22,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * state.interactProgress
      );
      ctx.stroke();
    }
  }

  // 10. Keycards, Objectives & Hidden Collectibles
  for (const kc of state.keycards) {
    if (kc.holder !== 'ground') continue;
    const col =
      kc.color === 'gold' ? '#F59E0B' : kc.color === 'purple' ? '#A855F7' : '#22D3EE';
    ctx.fillStyle = col;
    ctx.fillRect(kc.x - 10, kc.y - 6, 20, 12);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.strokeRect(kc.x - 10, kc.y - 6, 20, 12);
  }

  for (const obj of m.objectives) {
    if (state.collectedObjectives.has(obj.id)) continue;
    const ox = (obj.x + 0.5) * TILE_SIZE;
    const oy = (obj.y + 0.5) * TILE_SIZE;
    const bob = Math.sin(nowMs * 0.005) * 3;

    ctx.save();
    ctx.shadowColor = obj.kind === 'chrono_core' ? '#A855F7' : '#F59E0B';
    ctx.shadowBlur = 16;
    ctx.fillStyle = obj.kind === 'chrono_core' ? '#A855F7' : '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(ox, oy - 13 + bob);
    ctx.lineTo(ox + 12, oy + bob);
    ctx.lineTo(ox, oy + 13 + bob);
    ctx.lineTo(ox - 12, oy + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  const radarLvl = state.saveData.upgradeLevels['dev_intel_radar'] || 0;
  for (const col of m.collectibles) {
    if (state.collectedCollectibles.has(col.id)) continue;
    if (col.requiresGhosts && state.ghosts.length < col.requiresGhosts) continue;
    const cx = (col.x + 0.5) * TILE_SIZE;
    const cy = (col.y + 0.5) * TILE_SIZE;

    ctx.fillStyle = '#C084FC';
    ctx.beginPath();
    ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F3E8FF';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (radarLvl > 0) {
      const rPulse = ((nowMs * 0.03) % 24) + 8;
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.38)';
      ctx.beginPath();
      ctx.arc(cx, cy, rPulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 11. Active Field Devices (Shadow Zones, Acoustic Decoys)
  for (const sz of state.shadowZones) {
    const fade = Math.min(1, sz.timer / 0.8);
    ctx.save();
    ctx.globalAlpha = fade;
    const grad = ctx.createRadialGradient(sz.x, sz.y, 8, sz.x, sz.y, sz.radius);
    grad.addColorStop(0, 'rgba(88, 28, 135, 0.45)');
    grad.addColorStop(1, 'rgba(88, 28, 135, 0.08)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sz.x, sz.y, sz.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(sz.x, sz.y, sz.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const dec of state.decoys) {
    const waveR = ((nowMs * 0.09) % 72) + 8;
    ctx.save();
    ctx.strokeStyle = `rgba(245, 158, 11, ${1 - waveR / 80})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dec.x, dec.y, waveR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(dec.x, dec.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 12. Raycast-Clipped Enemy Vision Cones & Animated Enemy Sprites
  for (let i = 0; i < m.enemies.length; i++) {
    const def = m.enemies[i];
    const enemy = state.enemies[i];
    const stunned = enemy.disabled || enemy.stunTimer > 0 || enemy.empTimer > 0;

    // Check if enemy is within explored / active visibility (or patrol revealed)
    const egx = Math.max(0, Math.min(m.gridW - 1, Math.floor(enemy.x / TILE_SIZE)));
    const egy = Math.max(0, Math.min(m.gridH - 1, Math.floor(enemy.y / TILE_SIZE)));
    const visLevel = state.exploredTiles[egy * m.gridW + egx];
    const enemyVisible =
      visLevel === 2 ||
      state.patrolsRevealed ||
      hasLineOfSight(state, state.playerX, state.playerY, enemy.x, enemy.y);

    if (!stunned && state.saveData.settings.showVisionCones && (visLevel > 0 || state.patrolsRevealed)) {
      const range = def.fovRange * TILE_SIZE;
      const conePts = buildClippedVisionCone(
        state,
        enemy.x,
        enemy.y,
        enemy.angle,
        def.fovAngle,
        range
      );
      const grad = ctx.createRadialGradient(enemy.x, enemy.y, 6, enemy.x, enemy.y, range);
      const isAlert = enemy.alertFactor > 0.2 || state.alertStage !== 'NORMAL';
      grad.addColorStop(
        0,
        isAlert ? 'rgba(239, 68, 68, 0.38)' : 'rgba(250, 204, 21, 0.28)'
      );
      grad.addColorStop(
        1,
        isAlert ? 'rgba(239, 68, 68, 0.02)' : 'rgba(250, 204, 21, 0.02)'
      );
      ctx.fillStyle = grad;
      ctx.beginPath();
      conePts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fill();
    }

    if (enemyVisible) {
      drawEnemySprite(
        ctx,
        def,
        enemy.x,
        enemy.y,
        enemy.angle,
        enemy.alertFactor,
        !!enemy.investigateTarget,
        stunned,
        nowMs
      );
    }
  }

  // 13. Billowing Smoke Screens (drawn above floor/enemies to visually obscure)
  for (const sm of state.smokeClouds) {
    const fade = Math.min(1, sm.timer / 1.0);
    ctx.save();
    ctx.globalAlpha = 0.78 * fade;
    const g = ctx.createRadialGradient(sm.x, sm.y, 12, sm.x, sm.y, sm.radius);
    g.addColorStop(0, 'rgba(148, 163, 184, 0.85)');
    g.addColorStop(0.6, 'rgba(100, 116, 139, 0.58)');
    g.addColorStop(1, 'rgba(71, 85, 105, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sm.x, sm.y, sm.radius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle swirling inner puffs
    for (let k = 0; k < 4; k++) {
      const a = nowMs * 0.0012 + (k * Math.PI) / 2;
      const ox = Math.cos(a) * sm.radius * 0.35;
      const oy = Math.sin(a) * sm.radius * 0.35;
      ctx.fillStyle = 'rgba(203, 213, 225, 0.24)';
      ctx.beginPath();
      ctx.arc(sm.x + ox, sm.y + oy, sm.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 14. Progressive Exploration Fog-of-War Overlay
  for (let gy = 0; gy < m.gridH; gy++) {
    for (let gx = 0; gx < m.gridW; gx++) {
      const vis = state.exploredTiles[gy * m.gridW + gx];
      if (vis === 2) continue;
      ctx.fillStyle = vis === 1 ? 'rgba(4, 7, 14, 0.48)' : 'rgba(2, 4, 10, 0.88)';
      ctx.fillRect(gx * TILE_SIZE - 0.5, gy * TILE_SIZE - 0.5, TILE_SIZE + 1, TILE_SIZE + 1);
    }
  }

  // 15. Past-Self Ghosts (Four Versions of the Same Operative) & Breadcrumbs
  const activeChar =
    CHARACTERS.find((c) => c.id === state.characterId) || CHARACTERS[0];
  const outfitCosm = COSMETICS.find(
    (c) => c.id === state.saveData.equippedCosmetics.outfit
  );
  const bodyColor =
    state.saveData.equippedCosmetics.outfit === 'outfit_default'
      ? activeChar.primaryColor
      : outfitCosm?.color || activeChar.primaryColor;
  const trailCosm = COSMETICS.find(
    (c) => c.id === state.saveData.equippedCosmetics.ghost_trail
  );
  const ghostPalette = [trailCosm?.color || '#22D3EE', '#38BDF8', '#A855F7'];
  const echoMatrixLvl = state.saveData.upgradeLevels['dev_ghost_vis'] || 0;

  for (let i = 0; i < state.ghosts.length; i++) {
    const ghost = state.ghosts[i];
    const pose = getGhostPoseAtTick(ghost, state.tick);
    if (!pose) continue;
    const gColor = ghostPalette[i % ghostPalette.length];

    if (state.saveData.settings.showGhostPaths || echoMatrixLvl > 0) {
      const lookTicks = echoMatrixLvl >= 2 ? 180 : echoMatrixLvl === 1 ? 90 : 54;
      ctx.save();
      ctx.strokeStyle = gColor + '55';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(pose.x, pose.y);
      for (let dt = 12; dt <= lookTicks; dt += 12) {
        const f = getGhostPoseAtTick(ghost, state.tick + dt);
        if (f) ctx.lineTo(f.x, f.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    const gAction: ActionState = pose.actionState || (pose.interactingId ? 'interact' : 'walk');
    const gCloaked =
      !!pose.cloakActive ||
      (state.ghostCloakTimers[i] || 0) > 0 ||
      (ghost.characterId === 'shade' && (state.ghostAbilityTimers[i] || 0) > 0);

    drawOperativeSprite(ctx, {
      px: pose.x,
      py: pose.y,
      facing: pose.facing,
      walkPhase: state.tick / 60 + i * 0.7,
      actionState: gAction,
      primaryColor: bodyColor,
      secondaryColor: activeChar.secondaryColor,
      accentColor: activeChar.primaryColor,
      isGhost: true,
      ghostColor: gColor,
      hiding: !!pose.hiding,
      cloaked: gCloaked,
      anchored: false,
      label: `T-${i + 1}`,
      nowMs,
    });
  }

  // 16. Active Player Operative
  const playerCloaked =
    (state.abilityTimer > 0 && state.characterId === 'shade') ||
    (state.toolActiveTimers['temporal_cloak'] || 0) > 0;
  const playerPhased = state.abilityTimer > 0 && state.characterId === 'echo';

  drawOperativeSprite(ctx, {
    px: state.playerX,
    py: state.playerY,
    facing: state.playerFacing,
    walkPhase: state.tick / 60,
    actionState: state.actionState,
    primaryColor: bodyColor,
    secondaryColor: activeChar.secondaryColor,
    accentColor: '#F59E0B',
    isGhost: false,
    ghostColor: '#22D3EE',
    hiding: state.concealed,
    cloaked: playerCloaked || playerPhased,
    anchored: state.anchorTimer > 0,
    label: `T-${state.loopIndex + 1}`,
    nowMs,
  });

  // 17. World Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore(); // End Camera Transform

  // 18. Screen-Space Atmospheric Vignette & Status Overlays
  const vig = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.5,
    Math.min(viewW, viewH) * 0.35,
    viewW * 0.5,
    viewH * 0.5,
    Math.max(viewW, viewH) * 0.72
  );
  vig.addColorStop(0, 'rgba(4, 7, 14, 0)');
  vig.addColorStop(1, 'rgba(4, 7, 14, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);

  if (state.alertStage === 'LOCKDOWN') {
    const flash = 0.14 + 0.1 * Math.sin(nowMs * 0.02);
    ctx.fillStyle = `rgba(239, 68, 68, ${flash})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  if (state.rewindFlashTimer > 0) {
    ctx.fillStyle = `rgba(34, 211, 238, ${state.rewindFlashTimer * 0.42})`;
    ctx.fillRect(0, 0, viewW, viewH);
    const scanY = viewH * (1 - state.rewindFlashTimer / 0.48);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, scanY);
    ctx.lineTo(viewW, scanY);
    ctx.stroke();
  }

  if (state.paradoxFreezeTimer > 0) {
    ctx.fillStyle = 'rgba(220, 38, 38, 0.34)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(viewW / 2 - 220, viewH / 2 - 42, 440, 84);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.strokeRect(viewW / 2 - 220, viewH / 2 - 42, 440, 84);
    ctx.fillStyle = '#EF4444';
    ctx.font = '800 28px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TIMELINE COLLAPSE', viewW / 2, viewH / 2 + 2);
    ctx.fillStyle = '#FCA5A5';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText('PARADOX DETECTED — RESTORING CURRENT LOOP', viewW / 2, viewH / 2 + 25);
  }

  ctx.restore();
}
