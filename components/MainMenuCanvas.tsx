'use client';

import React, { useEffect, useRef } from 'react';

interface Waypoint {
  t: number;
  x: number;
  y: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const TILE = 56;
const MAP_W = 28;
const MAP_H = 16;
const LOOP_DURATION = 30; // 30-second master heist cycle

// Tile legend:
// '#' = reinforced steel wall with 2.5D bevel
// '.' = dark charcoal metallic floor
// 'C' = vault security walkway carpet
// 'G' = glass observation partition
// 'V' = ventilation grate (rotating fan underneath)
const FACILITY_MAP: string[] = [
  '############################',
  '#............#.............#',
  '#..#....V....#....V....###.#',
  '#..#.........G.........#...#',
  '#............#.........#...#',
  '#..###..######..#####..#...#',
  '#...............#..........#',
  '#...............#..........#',
  '#...............#..........#',
  '#...............#..........#',
  '#..###..######..#####..#...#',
  '#............#.........#...#',
  '#............G.............#',
  '#..#.........#.............#',
  '#............#.............#',
  '############################',
];

// Clone T-1: Runs to North Plate A, holds it to disable Laser Grid Alpha
const PATH_T1: Waypoint[] = [
  { t: 0.0, x: 3.5, y: 8.0 },
  { t: 0.6, x: 3.5, y: 8.0 },
  { t: 2.2, x: 6.2, y: 8.0 },
  { t: 4.5, x: 6.2, y: 3.5 },
  { t: 6.4, x: 9.5, y: 3.5 },
  { t: 27.6, x: 9.5, y: 3.5 },
];

// Clone T-2: Sneaks south behind pillar to Plate B, opening the Mechanical Vault Door
const PATH_T2: Waypoint[] = [
  { t: 0.0, x: 3.5, y: 8.0 },
  { t: 1.8, x: 3.5, y: 8.0 },
  { t: 4.0, x: 3.5, y: 13.0 },
  { t: 7.4, x: 10.5, y: 13.0 },
  { t: 9.2, x: 15.2, y: 13.2 },
  { t: 10.2, x: 15.2, y: 13.2 }, // Brief stealth pause at pillar while camera sweeps
  { t: 12.2, x: 19.5, y: 13.2 },
  { t: 27.6, x: 19.5, y: 13.2 },
];

// Live Courier T-3: Coordinates with T-1 & T-2, steals Golden Relic, reaches Extraction
const PATH_T3: Waypoint[] = [
  { t: 0.0, x: 3.5, y: 8.0 },
  { t: 3.2, x: 3.5, y: 8.0 },
  { t: 6.3, x: 10.4, y: 7.8 },
  { t: 7.1, x: 10.4, y: 7.8 }, // Waits briefly for T-1 to drop Laser Grid Alpha
  { t: 10.2, x: 14.3, y: 7.8 },
  { t: 12.6, x: 18.2, y: 7.6 },
  { t: 13.2, x: 18.2, y: 7.6 }, // Enters as T-2 slides open the Vault Blast Door
  { t: 16.4, x: 22.8, y: 7.5 },
  { t: 18.4, x: 23.5, y: 4.5 }, // Reaches Golden Chrono Relic
  { t: 19.6, x: 23.5, y: 4.5 }, // Brief capture beat
  { t: 23.2, x: 23.5, y: 8.2 }, // Reaches Extraction Pad
  { t: 27.6, x: 23.5, y: 8.2 },
];

function samplePath(
  path: Waypoint[],
  time: number
): { x: number; y: number; facing: number; speed: number } {
  if (time <= path[0].t) {
    return { x: path[0].x, y: path[0].y, facing: 0, speed: 0 };
  }
  const last = path[path.length - 1];
  if (time >= last.t) {
    const prev = path[path.length - 2];
    const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
    return { x: last.x, y: last.y, facing: ang, speed: 0 };
  }
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    if (time >= a.t && time <= b.t) {
      const span = Math.max(0.001, b.t - a.t);
      const u = (time - a.t) / span;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const facing =
        dist > 0.02
          ? Math.atan2(dy, dx)
          : i > 0
          ? Math.atan2(a.y - path[i - 1].y, a.x - path[i - 1].x)
          : 0;
      return {
        x: a.x + dx * u,
        y: a.y + dy * u,
        facing,
        speed: dist / span,
      };
    }
  }
  return { x: last.x, y: last.y, facing: 0, speed: 0 };
}

/**
 * Multi-frame top-down 2D sprite animation for Courier & Past-Self Ghost Clones.
 */
function drawAnimatedOperativeSprite(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  facing: number,
  walkPhase: number,
  isMoving: boolean,
  variant: 'courier' | 'ghost_cyan' | 'ghost_violet',
  label: string,
  alpha = 1
) {
  const isGhost = variant !== 'courier';
  const primary =
    variant === 'ghost_cyan'
      ? '#22D3EE'
      : variant === 'ghost_violet'
      ? '#38BDF8'
      : '#0F172A';
  const accent =
    variant === 'ghost_cyan'
      ? '#67E8F9'
      : variant === 'ghost_violet'
      ? '#A5F3FC'
      : '#F59E0B';
  const visor = variant === 'courier' ? '#22D3EE' : '#E0F2FE';

  ctx.save();
  ctx.translate(px, py);
  ctx.globalAlpha = alpha;

  // Ground shadow
  ctx.fillStyle = isGhost ? 'rgba(34, 211, 238, 0.16)' : 'rgba(2, 5, 11, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 13, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(facing);

  // 4-frame stride cycle offset for boots & arms
  const stride = isMoving ? Math.sin(walkPhase * 12) : 0;
  const armSwing = isMoving ? Math.cos(walkPhase * 12) : 0;

  // Left & Right Boots (animate forward/back in facing direction)
  ctx.fillStyle = isGhost ? primary : '#090D16';
  ctx.beginPath();
  ctx.ellipse(stride * 6.5, -6, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(-stride * 6.5, 6, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right Tactical Shoulders / Arms swinging counter to stride
  ctx.fillStyle = isGhost ? `${primary}99` : '#1E293B';
  ctx.strokeStyle = isGhost ? accent : '#475569';
  ctx.lineWidth = 1.2;
  // Left Arm
  ctx.beginPath();
  ctx.ellipse(armSwing * 4.5, -10.5, 5.5, 3.4, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Right Arm
  ctx.beginPath();
  ctx.ellipse(-armSwing * 4.5, 10.5, 5.5, 3.4, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Chrono Backpack with glowing time core cell
  ctx.fillStyle = isGhost ? `${primary}88` : '#1E293B';
  ctx.fillRect(-11.5, -5.5, 6, 11);
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(-10.5, -2.5, 2.5, 5);

  // Tactical Torso / Coat
  ctx.fillStyle = isGhost ? `${primary}66` : '#162235';
  ctx.strokeStyle = isGhost ? accent : '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.5, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Shoulder trim (gold for live courier, cyan for ghosts)
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 8.2, -1.1, 1.1);
  ctx.stroke();

  // Hooded Head + Luminous Visor
  ctx.fillStyle = isGhost ? `${primary}BB` : '#0B111E';
  ctx.beginPath();
  ctx.arc(2.5, 0, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isGhost ? accent : '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Visor slit
  ctx.fillStyle = visor;
  ctx.shadowColor = visor;
  ctx.shadowBlur = isGhost ? 8 : 10;
  ctx.fillRect(6.2, -3.5, 3.2, 7);
  ctx.shadowBlur = 0;

  ctx.restore();

  // Subtle Ghost Scanline Overlay
  if (isGhost) {
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.28)';
    ctx.lineWidth = 1;
    for (let sy = -10; sy <= 10; sy += 4) {
      ctx.beginPath();
      ctx.moveTo(-11, sy);
      ctx.lineTo(11, sy);
      ctx.stroke();
    }
  }

  // Crisp timeline tag above operative
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = isGhost ? accent : '#FDE68A';
  ctx.fillText(label, 0, -18);

  ctx.restore();
}

export function MainMenuCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    motionQuery.addEventListener('change', handleMotionChange);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    const sparks: Spark[] = [];
    let nextSparkAt = 0.8;

    // Start at t = 5.4s so ghosts, doors, lasers, and courier are immediately alive on load
    const startMs = performance.now();
    let lastMs = startMs;
    let rafId = 0;

    const draw = (nowMs: number) => {
      const dt = Math.min(0.05, (nowMs - lastMs) * 0.001);
      lastMs = nowMs;

      const elapsedReal = reducedMotion ? 11.4 : (nowMs - startMs) * 0.001;
      // 30-second master loop (with initial +5.4s offset so all mechanics are active immediately)
      const rawLoop = (elapsedReal + 5.4) % LOOP_DURATION;
      const isRewinding = rawLoop >= 28.0;
      const isTimeFreeze = rawLoop >= 18.45 && rawLoop <= 19.35;

      // During 28.0..30.0s, time rewinds cleanly back to 0.0s!
      const simTime = isRewinding
        ? 27.6 * (1 - (rawLoop - 28.0) / 2.0)
        : rawLoop;

      const countdownSec = isRewinding
        ? ((rawLoop - 28.0) / 2.0) * 30.0
        : Math.max(0, 28.0 - rawLoop) * (30.0 / 28.0);

      // Update occasional electrical sparks at damaged floor junction (11.2, 11.8)
      if (!reducedMotion && elapsedReal > nextSparkAt) {
        nextSparkAt = elapsedReal + 1.6 + Math.random() * 2.2;
        for (let s = 0; s < 7; s++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 25 + Math.random() * 65;
          sparks.push({
            x: 11.2 * TILE,
            y: 11.8 * TILE,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.25 + Math.random() * 0.28,
            maxLife: 0.5,
          });
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = width;
      const h = height;

      // Clear void backdrop
      ctx.fillStyle = '#05080F';
      ctx.fillRect(0, 0, w, h);

      // Sample all 3 operative positions on the autonomous timeline
      const t1 = samplePath(PATH_T1, simTime);
      const t2 = samplePath(PATH_T2, simTime);
      const t3 = samplePath(PATH_T3, simTime);

      // World state derived mechanically from where clones/courier actually stand!
      const plateAPressed =
        Math.hypot(t1.x - 9.5, t1.y - 3.5) < 0.7 ||
        Math.hypot(t3.x - 9.5, t3.y - 3.5) < 0.7;
      const plateBPressed =
        Math.hypot(t2.x - 19.5, t2.y - 13.2) < 0.7 ||
        Math.hypot(t3.x - 19.5, t3.y - 13.2) < 0.7;

      const laserAlphaActive = !plateAPressed;
      const vaultDoorOpenAmount = plateBPressed
        ? Math.min(1, Math.max(0, (simTime - 12.1) * 1.4))
        : 0;
      const relicCollected = simTime >= 18.4;
      const extracted = simTime >= 23.2;

      // Autonomous camera glide following the heist action gently across the facility
      const worldW = MAP_W * TILE;
      const worldH = MAP_H * TILE;
      const baseScale = Math.max(w / (worldW * 0.78), h / (worldH * 0.84), 0.72);

      // Smooth autonomous pan biased slightly right so left title/menu keeps breathing room
      const focusX =
        w < 768
          ? t3.x * TILE
          : 11.8 * TILE + (t3.x - 12) * TILE * 0.34 + Math.sin(elapsedReal * 0.22) * 38;
      const focusY = 7.9 * TILE + Math.cos(elapsedReal * 0.18) * 26;

      // Brief camera shake during rewind burst or heavy blast door lock
      let shakeX = 0;
      let shakeY = 0;
      if (!reducedMotion && (isRewinding || (rawLoop >= 12.1 && rawLoop <= 12.45))) {
        const mag = isRewinding ? 5.5 : 2.5;
        shakeX = Math.sin(nowMs * 0.09) * mag;
        shakeY = Math.cos(nowMs * 0.11) * mag;
      }

      const camOffsetX = w * (w < 768 ? 0.5 : 0.58) - focusX * baseScale + shakeX;
      const camOffsetY = h * 0.5 - focusY * baseScale + shakeY;

      ctx.save();
      ctx.translate(camOffsetX, camOffsetY);
      ctx.scale(baseScale, baseScale);

      // =========================================================================
      // 1. FACILITY FLOOR TILES, VENTILATION FANS & CARPET CORRIDORS
      // =========================================================================
      for (let gy = 0; gy < MAP_H; gy++) {
        for (let gx = 0; gx < MAP_W; gx++) {
          const ch = FACILITY_MAP[gy][gx];
          const px = gx * TILE;
          const py = gy * TILE;

          if (ch === '#') continue;

          // Dark charcoal industrial floor plate
          const checker = (gx + gy) % 2 === 0;
          ctx.fillStyle = checker ? '#0D131D' : '#101825';
          ctx.fillRect(px, py, TILE, TILE);

          // Metallic plate bevel & corner bolts
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

          // Subtle rivet dots in tile corners
          if ((gx + gy) % 3 === 0) {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
            ctx.fillRect(px + 4, py + 4, 2, 2);
            ctx.fillRect(px + TILE - 6, py + TILE - 6, 2, 2);
          }

          // Vault interior amber-gold floor runner
          if (gx >= 20 && gx <= 25 && gy >= 4 && gy <= 8) {
            ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
            ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
          }

          // Ventilation Grate + Spinning 4-Blade Industrial Fan
          if (ch === 'V') {
            ctx.fillStyle = '#060910';
            ctx.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);

            ctx.save();
            ctx.translate(px + TILE / 2, py + TILE / 2);
            ctx.rotate(elapsedReal * 4.2 + gx);
            ctx.fillStyle = '#1E293B';
            for (let b = 0; b < 4; b++) {
              ctx.rotate(Math.PI / 2);
              ctx.fillRect(-3, -18, 6, 15);
            }
            ctx.restore();

            // Grate bars over fan
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 2;
            for (let bar = 12; bar <= TILE - 12; bar += 8) {
              ctx.beginPath();
              ctx.moveTo(px + 6, py + bar);
              ctx.lineTo(px + TILE - 6, py + bar);
              ctx.stroke();
            }
            ctx.strokeStyle = '#475569';
            ctx.strokeRect(px + 6, py + 6, TILE - 12, TILE - 12);
          }

          // Glass Observation Partition
          if (ch === 'G') {
            ctx.fillStyle = 'rgba(34, 211, 238, 0.13)';
            ctx.fillRect(px + 2, py + 12, TILE - 4, TILE - 24);
            ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
            ctx.lineWidth = 2;
            ctx.strokeRect(px + 2, py + 12, TILE - 4, TILE - 24);
          }
        }
      }

      // =========================================================================
      // 2. ANIMATED ENERGY FLOWING THROUGH FLOOR CABLES
      // =========================================================================
      const drawEnergyCable = (
        pts: Array<[number, number]>,
        energized: boolean,
        activeColor: string
      ) => {
        ctx.save();
        // Conduit casing
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x * TILE, y * TILE);
          else ctx.lineTo(x * TILE, y * TILE);
        });
        ctx.stroke();

        // Inner power flow pulse
        ctx.strokeStyle = energized ? activeColor : 'rgba(71, 85, 105, 0.55)';
        ctx.lineWidth = energized ? 2.6 : 1.5;
        ctx.setLineDash(energized ? [12, 10] : [6, 12]);
        ctx.lineDashOffset = energized ? -elapsedReal * 68 : -elapsedReal * 18;
        ctx.stroke();
        ctx.restore();
      };

      // Cable A: Plate A -> Laser Grid Alpha
      drawEnergyCable(
        [
          [9.5, 3.5],
          [11.0, 3.5],
          [11.0, 6.2],
          [12.0, 6.2],
        ],
        plateAPressed,
        '#22D3EE'
      );

      // Cable B: Plate B -> Mechanical Vault Blast Door
      drawEnergyCable(
        [
          [19.5, 13.2],
          [19.5, 9.6],
          [16.5, 9.6],
          [16.5, 8.8],
        ],
        plateBPressed,
        '#F59E0B'
      );

      // =========================================================================
      // 3. INTERACTIVE GAME ELEMENTS (CHRONO PAD, PLATES, DOORS, RELIC, EXIT)
      // =========================================================================

      // Chrono Insertion Pad (3.5, 8.0)
      const padX = 3.5 * TILE;
      const padY = 8.0 * TILE;
      ctx.save();
      ctx.translate(padX, padY);
      ctx.fillStyle = 'rgba(6, 182, 212, 0.12)';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(elapsedReal * 0.8);
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#67E8F9';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.rotate(-elapsedReal * 0.8);
      ctx.fillText('CHRONO PAD', 0, 36);
      ctx.restore();

      // Pressure Plate A (9.5, 3.5) & Pressure Plate B (19.5, 13.2)
      const drawPressurePlate = (tx: number, ty: number, active: boolean, label: string) => {
        const px = (tx - 0.5) * TILE + 6;
        const py = (ty - 0.5) * TILE + 6;
        const size = TILE - 12;
        ctx.fillStyle = active ? 'rgba(34, 211, 238, 0.28)' : 'rgba(245, 158, 11, 0.14)';
        ctx.fillRect(px, py, size, size);
        ctx.strokeStyle = active ? '#22D3EE' : '#F59E0B';
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, size, size);
        ctx.fillStyle = active ? '#CFFAFE' : '#FDE68A';
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, tx * TILE, ty * TILE + 3);
      };

      drawPressurePlate(9.5, 3.5, plateAPressed, 'PLATE A');
      drawPressurePlate(19.5, 13.2, plateBPressed, 'PLATE B');

      // Mechanical Sliding Vault Blast Doors at x=16, y=6..9
      const doorX = 16 * TILE + 8;
      const doorTopY = 6 * TILE;
      const doorTotalH = 4 * TILE;
      const halfH = doorTotalH * 0.5;
      const slide = vaultDoorOpenAmount * (halfH - 8);

      // Door threshold floor hazard stripes
      ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
      ctx.fillRect(doorX, doorTopY, TILE - 16, doorTotalH);
      ctx.strokeStyle = vaultDoorOpenAmount > 0.7 ? '#22D3EE' : '#F59E0B';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(doorX, doorTopY, TILE - 16, doorTotalH);

      // Upper & lower sliding blast door panels
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(doorX + 2, doorTopY, TILE - 20, halfH - slide);
      ctx.fillRect(doorX + 2, doorTopY + halfH + slide, TILE - 20, halfH - slide);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.strokeRect(doorX + 2, doorTopY, TILE - 20, halfH - slide);
      ctx.strokeRect(doorX + 2, doorTopY + halfH + slide, TILE - 20, halfH - slide);

      // Blinking Amber Warning Beacons above & below Vault Door
      const beaconOn = Math.sin(elapsedReal * (vaultDoorOpenAmount > 0 ? 12 : 4)) > 0;
      [doorTopY - 8, doorTopY + doorTotalH + 8].forEach((by) => {
        ctx.fillStyle = beaconOn ? '#F59E0B' : '#78350F';
        ctx.beginPath();
        ctx.arc(16.5 * TILE, by, 5, 0, Math.PI * 2);
        ctx.fill();
        if (beaconOn) {
          const bGlow = ctx.createRadialGradient(16.5 * TILE, by, 1, 16.5 * TILE, by, 28);
          bGlow.addColorStop(0, 'rgba(245, 158, 11, 0.45)');
          bGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = bGlow;
          ctx.beginPath();
          ctx.arc(16.5 * TILE, by, 28, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Golden Chrono Relic Pedestal inside Vault (23.5, 4.5)
      const relX = 23.5 * TILE;
      const relY = 4.5 * TILE;
      ctx.fillStyle = '#162032';
      ctx.beginPath();
      ctx.arc(relX, relY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = relicCollected ? '#22D3EE' : '#F59E0B';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!relicCollected) {
        const bob = Math.sin(elapsedReal * 3.2) * 2.5;
        const rGlow = ctx.createRadialGradient(relX, relY, 2, relX, relY, 44);
        rGlow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
        rGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = rGlow;
        ctx.beginPath();
        ctx.arc(relX, relY, 44, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.moveTo(relX, relY - 12 + bob);
        ctx.lineTo(relX + 10, relY + bob);
        ctx.lineTo(relX, relY + 12 + bob);
        ctx.lineTo(relX - 10, relY + bob);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Extraction Pad (23.5, 8.2)
      const exX = 23.5 * TILE;
      const exY = 8.2 * TILE;
      ctx.fillStyle = extracted ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.1)';
      ctx.fillRect(exX - 24, exY - 24, 48, 48);
      ctx.strokeStyle = extracted ? '#10B981' : '#F59E0B';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(exX - 24, exY - 24, 48, 48);
      ctx.setLineDash([]);
      ctx.fillStyle = extracted ? '#6EE7B7' : '#FCD34D';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(extracted ? 'EXTRACTED' : 'EXIT', exX, exY + 3);

      // =========================================================================
      // 4. WALLS WITH 2.5D BEVELS & FLICKERING SECURITY MONITORS
      // =========================================================================
      for (let gy = 0; gy < MAP_H; gy++) {
        for (let gx = 0; gx < MAP_W; gx++) {
          if (FACILITY_MAP[gy][gx] !== '#') continue;
          const px = gx * TILE;
          const py = gy * TILE;

          ctx.fillStyle = '#192231';
          ctx.fillRect(px, py, TILE, TILE);

          // Top chamfer highlight
          ctx.fillStyle = '#263347';
          ctx.fillRect(px + 2, py + 2, TILE - 4, 8);

          // Bottom steel shadow edge if tile below is floor
          if (gy + 1 < MAP_H && FACILITY_MAP[gy + 1][gx] !== '#') {
            ctx.fillStyle = '#090D16';
            ctx.fillRect(px, py + TILE - 7, TILE, 7);
          }

          ctx.strokeStyle = '#0B101A';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
        }
      }

      // Security Monitors mounted along North Wall & Vault Wall
      const drawMonitor = (tx: number, ty: number, phaseOffset: number) => {
        const mx = tx * TILE + 8;
        const my = ty * TILE + 12;
        const mw = TILE - 16;
        const mh = 26;
        ctx.fillStyle = '#050911';
        ctx.fillRect(mx, my, mw, mh);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(mx, my, mw, mh);

        // Animated scrolling security radar / waveform
        const waveShift = elapsedReal * 30 + phaseOffset;
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i <= 10; i++) {
          const sx = mx + 4 + (i / 10) * (mw - 8);
          const sy = my + mh * 0.5 + Math.sin(waveShift * 0.15 + i * 0.9) * 5;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        // Blinking red REC indicator
        if (Math.sin(elapsedReal * 4 + phaseOffset) > 0) {
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(mx + mw - 7, my + 4, 3, 3);
        }
      };

      drawMonitor(5, 0, 0);
      drawMonitor(10, 0, 2);
      drawMonitor(19, 0, 4);

      // =========================================================================
      // 5. RED SECURITY LASERS, MOVING EMITTER & ROTATING CAMERAS
      // =========================================================================

      // Laser Grid Alpha across x=12, y=6..10 (controlled by T-1 holding Plate A)
      const lxA = 12 * TILE;
      ctx.fillStyle = laserAlphaActive ? '#EF4444' : '#22D3EE';
      ctx.beginPath();
      ctx.arc(lxA, 6 * TILE, 5, 0, Math.PI * 2);
      ctx.arc(lxA, 10 * TILE, 5, 0, Math.PI * 2);
      ctx.fill();

      if (laserAlphaActive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(lxA, 6 * TILE);
        ctx.lineTo(lxA, 10 * TILE);
        ctx.stroke();

        ctx.strokeStyle = '#F87171';
        ctx.lineWidth = 2.2 + Math.sin(nowMs * 0.03) * 0.6;
        ctx.stroke();
        ctx.restore();
      }

      // Moving Sweeping Laser Emitter in central hall (travels left/right between x=13.2..15.2)
      const emitterX = (14.2 + Math.sin(simTime * 0.85) * 0.95) * TILE;
      ctx.fillStyle = '#334155';
      ctx.fillRect(emitterX - 6, 6 * TILE - 4, 12, 8);
      ctx.fillRect(emitterX - 6, 10 * TILE - 4, 12, 8);
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(emitterX, 6 * TILE);
      ctx.lineTo(emitterX, 10 * TILE);
      ctx.stroke();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Rotating Security Camera in South Surveillance Bay (15.5, 11.2)
      const camXPos = 15.5 * TILE;
      const camYPos = 11.4 * TILE;
      const camAng = Math.PI * 0.36 + Math.sin(simTime * 0.9) * 0.55;
      const camGrad = ctx.createRadialGradient(camXPos, camYPos, 8, camXPos, camYPos, 210);
      camGrad.addColorStop(0, 'rgba(250, 204, 21, 0.30)');
      camGrad.addColorStop(1, 'rgba(250, 204, 21, 0.02)');
      ctx.fillStyle = camGrad;
      ctx.beginPath();
      ctx.moveTo(camXPos, camYPos);
      ctx.arc(camXPos, camYPos, 210, camAng - 0.36, camAng + 0.36);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.translate(camXPos, camYPos);
      ctx.rotate(camAng);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-7, -5, 14, 10);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(3, -3, 6, 6);
      ctx.restore();

      // Patrolling Security Drone in East Hallway (18.5, y oscillates 6.5..9.5)
      const droneX = 18.4 * TILE;
      const droneY = (7.9 + Math.cos(simTime * 0.72) * 1.45) * TILE;
      const droneAng = Math.sin(simTime * 0.72) > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const dGrad = ctx.createRadialGradient(droneX, droneY, 6, droneX, droneY, 130);
      dGrad.addColorStop(0, 'rgba(249, 115, 22, 0.28)');
      dGrad.addColorStop(1, 'rgba(249, 115, 22, 0.02)');
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(droneX, droneY);
      ctx.arc(droneX, droneY, 130, droneAng - 0.4, droneAng + 0.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.arc(droneX, droneY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FED7AA';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // =========================================================================
      // 6. TIMELINE TRAILS, GHOST AFTERIMAGES & ANIMATED OPERATIVE SPRITES
      // =========================================================================
      const drawTimelineTrail = (path: Waypoint[], color: string, endT: number) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 6]);
        ctx.lineDashOffset = -elapsedReal * 24;
        ctx.beginPath();
        const steps = 28;
        for (let i = 0; i <= steps; i++) {
          const st = (i / steps) * endT;
          const p = samplePath(path, st);
          if (i === 0) ctx.moveTo(p.x * TILE, p.y * TILE);
          else ctx.lineTo(p.x * TILE, p.y * TILE);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawTimelineTrail(PATH_T1, 'rgba(34, 211, 238, 0.36)', Math.min(simTime, 6.6));
      drawTimelineTrail(PATH_T2, 'rgba(56, 189, 248, 0.34)', Math.min(simTime, 12.4));

      // Cyan temporal afterimages behind moving ghosts/courier
      const drawAfterimages = (path: Waypoint[], tNow: number, color: string) => {
        for (let k = 1; k <= 4; k++) {
          const prevT = Math.max(0, tNow - k * 0.14);
          const p = samplePath(path, prevT);
          if (p.speed < 0.05) continue;
          ctx.save();
          ctx.globalAlpha = 0.24 - k * 0.045;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.x * TILE, p.y * TILE, 11 - k * 1.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      };

      drawAfterimages(PATH_T1, simTime, '#22D3EE');
      drawAfterimages(PATH_T2, simTime, '#38BDF8');
      drawAfterimages(PATH_T3, simTime, '#22D3EE');

      // Clone Spawn Distortion Ripple at Chrono Pad around t=1.8s and t=3.2s
      [1.8, 3.2].forEach((spawnT) => {
        const dtSpawn = simTime - spawnT;
        if (dtSpawn >= 0 && dtSpawn < 0.9) {
          const r = 12 + dtSpawn * 44;
          ctx.strokeStyle = `rgba(34, 211, 238, ${1 - dtSpawn / 0.9})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(padX, padY, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      });

      // Draw T-1 Past-Self Clone
      drawAnimatedOperativeSprite(
        ctx,
        t1.x * TILE,
        t1.y * TILE,
        t1.facing,
        simTime,
        t1.speed > 0.05,
        'ghost_cyan',
        'T-1',
        0.74
      );

      // Draw T-2 Past-Self Clone
      if (simTime >= 1.5) {
        const fadeIn = Math.min(1, (simTime - 1.5) / 0.45);
        drawAnimatedOperativeSprite(
          ctx,
          t2.x * TILE,
          t2.y * TILE,
          t2.facing,
          simTime + 1.2,
          t2.speed > 0.05,
          'ghost_violet',
          'T-2',
          0.74 * fadeIn
        );
      }

      // Draw Live Courier T-3
      drawAnimatedOperativeSprite(
        ctx,
        t3.x * TILE,
        t3.y * TILE,
        t3.facing,
        simTime + 2.5,
        t3.speed > 0.05,
        'courier',
        'T-3',
        1
      );

      // Relic capture shockwave beat
      if (simTime >= 18.4 && simTime <= 19.6) {
        const p = (simTime - 18.4) / 1.2;
        ctx.strokeStyle = `rgba(251, 191, 36, ${1 - p})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(relX, relY, 16 + p * 68, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Electrical sparks from floor conduit
      sparks.forEach((sp) => {
        ctx.fillStyle = `rgba(251, 191, 36, ${Math.max(0, sp.life / sp.maxLife)})`;
        ctx.fillRect(sp.x - 1.5, sp.y - 1.5, 3, 3);
      });

      ctx.restore();

      // =========================================================================
      // 7. FOREGROUND PARALLAX LAYER (OVERHEAD STEEL GIRDERS MOVING FASTER)
      // =========================================================================
      ctx.save();
      const fgShiftX = (focusX - 14 * TILE) * baseScale * 0.25;
      ctx.fillStyle = 'rgba(4, 7, 13, 0.58)';
      for (let gx = -2; gx <= 4; gx++) {
        const girderX = gx * 460 - (fgShiftX % 460);
        ctx.fillRect(girderX, 0, 26, h);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
        ctx.fillRect(girderX + 24, 0, 2, h);
        ctx.fillStyle = 'rgba(4, 7, 13, 0.58)';
      }
      ctx.restore();

      // =========================================================================
      // 8. TIME-FREEZE, REWIND WAVE & INITIAL OPENING TEMPORAL DISTORTION
      // =========================================================================
      if (isTimeFreeze) {
        ctx.fillStyle = 'rgba(6, 182, 212, 0.09)';
        ctx.fillRect(0, 0, w, h);
      }

      // Initial 1.1s temporal distortion sweep when menu first opens
      const bootT = reducedMotion ? 99 : (nowMs - startMs) * 0.001;
      if (bootT < 1.15) {
        const distAlpha = 1 - bootT / 1.15;
        ctx.fillStyle = `rgba(34, 211, 238, ${distAlpha * 0.22})`;
        for (let band = 0; band < 7; band++) {
          const by = ((band * 117 + nowMs * 0.55) % h);
          ctx.fillRect(0, by, w, 4 + (band % 3) * 3);
        }
      }

      if (isRewinding) {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
        ctx.lineWidth = 2;
        const scanY = h - (((rawLoop - 28.0) / 2.0) * h * 2) % h;
        ctx.beginPath();
        ctx.moveTo(0, scanY);
        ctx.lineTo(w, scanY);
        ctx.stroke();
      }

      // =========================================================================
      // 9. READABILITY VIGNETTE (DARK LEFT CHANNEL FOR MENU, CLEAR RIGHT ARENA)
      // =========================================================================
      const leftVignette = ctx.createLinearGradient(0, 0, w * 0.62, 0);
      leftVignette.addColorStop(0, 'rgba(5, 8, 15, 0.92)');
      leftVignette.addColorStop(0.42, 'rgba(5, 8, 15, 0.72)');
      leftVignette.addColorStop(0.78, 'rgba(5, 8, 15, 0.22)');
      leftVignette.addColorStop(1, 'rgba(5, 8, 15, 0)');
      ctx.fillStyle = leftVignette;
      ctx.fillRect(0, 0, w, h);

      // =========================================================================
      // 10. LIVE DIEGETIC 30-SECOND LOOP TIMER HUD (TOP-RIGHT FACILITY OVERLAY)
      // =========================================================================
      const boxW = 204;
      const boxX = w - boxW - 24;
      const boxY = 22;
      if (w >= 540) {
        ctx.save();
        ctx.fillStyle = 'rgba(7, 11, 20, 0.84)';
        ctx.strokeStyle = isRewinding
          ? '#22D3EE'
          : countdownSec <= 5
          ? '#EF4444'
          : 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.fillRect(boxX, boxY, boxW, 56);
        ctx.strokeRect(boxX, boxY, boxW, 56);

        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillStyle = isRewinding ? '#67E8F9' : '#94A3B8';
        ctx.textAlign = 'left';
        ctx.fillText(
          isRewinding ? 'REWINDING LOOP' : 'TIMELINE 03 ACTIVE',
          boxX + 12,
          boxY + 19
        );

        ctx.font = '700 21px "JetBrains Mono", monospace';
        ctx.fillStyle = isRewinding
          ? '#22D3EE'
          : countdownSec <= 5
          ? '#F87171'
          : '#F8FAFC';
        ctx.textAlign = 'right';
        ctx.fillText(`${countdownSec.toFixed(1)}s`, boxX + boxW - 12, boxY + 25);

        // Clean progress bar inside timer
        const pct = Math.max(0, Math.min(1, countdownSec / 30));
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(boxX + 12, boxY + 38, boxW - 24, 4);
        ctx.fillStyle = isRewinding ? '#22D3EE' : countdownSec <= 5 ? '#EF4444' : '#F59E0B';
        ctx.fillRect(boxX + 12, boxY + 38, (boxW - 24) * pct, 4);
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none select-none"
    />
  );
}
