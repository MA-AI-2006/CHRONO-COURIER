import { CHARACTERS, COSMETICS, WORLDS } from './crewData';
import { getGhostPoseAtTick, getTileAt, SimState, TILE_SIZE } from './simulation';

export function renderGameCanvas(
  ctx: CanvasRenderingContext2D,
  state: SimState,
  nowMs: number
) {
  const m = state.mission;
  const world = WORLDS.find((w) => w.id === m.worldId) || WORLDS[0];
  const width = m.gridW * TILE_SIZE;
  const height = m.gridH * TILE_SIZE;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Screen shake
  if (state.screenShake > 0.2 && state.saveData.settings.screenShake) {
    const sx = (Math.random() - 0.5) * state.screenShake;
    const sy = (Math.random() - 0.5) * state.screenShake;
    ctx.translate(sx, sy);
  }

  // World 4 train outside rushing background
  if (m.worldId === 'world4') {
    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, width, height);
    const speedShift = (nowMs * 0.9) % 180;
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.16)';
    ctx.lineWidth = 2;
    for (let y = 16; y < height; y += 28) {
      for (let x = -180; x < width + 180; x += 180) {
        ctx.beginPath();
        ctx.moveTo(x - speedShift, y);
        ctx.lineTo(x - speedShift + 65, y);
        ctx.stroke();
      }
    }
  } else {
    ctx.fillStyle = world.wallColor;
    ctx.fillRect(0, 0, width, height);
  }

  // 1. Render Tiles
  for (let gy = 0; gy < m.gridH; gy++) {
    for (let gx = 0; gx < m.gridW; gx++) {
      const ch = getTileAt(m, gx, gy);
      const px = gx * TILE_SIZE;
      const py = gy * TILE_SIZE;

      if (ch === ' ') {
        // Void chasm
        ctx.fillStyle = '#030509';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = 'rgba(148,163,184,0.06)';
        ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        continue;
      }

      if (ch === '#') {
        // Wall with world-themed top bevel
        ctx.fillStyle = world.wallColor;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, 6);
        ctx.strokeStyle = world.trimColor + '44';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        continue;
      }

      // Base Floor
      const checker = (gx + gy) % 2 === 0;
      ctx.fillStyle = checker ? world.floorPrimary : world.floorSecondary;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);

      // World 1 ornate gold corner inlays on checker tiles
      if (m.worldId === 'world1' && (gx + gy) % 4 === 0) {
        ctx.fillStyle = 'rgba(212, 168, 83, 0.16)';
        ctx.beginPath();
        ctx.moveTo(px + TILE_SIZE / 2, py + 4);
        ctx.lineTo(px + TILE_SIZE - 4, py + TILE_SIZE / 2);
        ctx.lineTo(px + TILE_SIZE / 2, py + TILE_SIZE - 4);
        ctx.lineTo(px + 4, py + TILE_SIZE / 2);
        ctx.closePath();
        ctx.stroke();
      }

      // World 3 glowing green reactor conduits
      if (m.worldId === 'world3' && gy === Math.floor(m.gridH / 2)) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
        ctx.fillRect(px, py + TILE_SIZE * 0.42, TILE_SIZE, TILE_SIZE * 0.16);
      }

      if (ch === 'C') {
        // Carpet runner
        ctx.fillStyle =
          m.worldId === 'world4'
            ? 'rgba(180, 83, 9, 0.42)'
            : m.worldId === 'world1'
            ? 'rgba(212, 168, 83, 0.22)'
            : 'rgba(168, 85, 247, 0.22)';
        ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
        ctx.strokeStyle = world.trimColor + '66';
        ctx.strokeRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      } else if (ch === 'E') {
        // Electrified floor hazard
        ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        const pulse = 0.4 + 0.4 * Math.sin(nowMs * 0.012 + gx + gy);
        ctx.strokeStyle = `rgba(248, 113, 113, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + 6, py + 12);
        ctx.lineTo(px + 20, py + 22);
        ctx.lineTo(px + 14, py + 28);
        ctx.lineTo(px + 36, py + 36);
        ctx.stroke();
      } else if (ch === 'Z') {
        // Gravity zone
        ctx.fillStyle = 'rgba(6, 182, 212, 0.16)';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
        ctx.strokeRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      } else if (ch === 'X') {
        // Unstable Chrono Zone
        const shimmer = 0.15 + 0.12 * Math.sin(nowMs * 0.008 + gx * 2);
        ctx.fillStyle = `rgba(168, 85, 247, ${shimmer})`;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.5)';
        ctx.strokeRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      } else if (ch === 'G') {
        // Glass wall (blocks movement, allows vision)
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      } else if (ch === 'T' || ch === 'D') {
        // Decorative display / train seat / lab console block
        ctx.fillStyle = m.worldId === 'world4' ? '#9A3412' : '#1E293B';
        ctx.fillRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);
        ctx.strokeStyle = world.trimColor + 'AA';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);
      }
    }
  }

  // 2. Moving Platforms
  for (const plat of state.platforms) {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(plat.x + 2, plat.y + 2, plat.w - 4, plat.h - 4);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.strokeRect(plat.x + 2, plat.y + 2, plat.w - 4, plat.h - 4);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.fillRect(plat.x + 6, plat.y + 6, plat.w - 12, plat.h - 12);
  }

  // 3. Spawn Chrono Pad & Exit Zone
  const sx = (m.spawn.x + 0.5) * TILE_SIZE;
  const sy = (m.spawn.y + 0.5) * TILE_SIZE;
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
  ctx.fill();

  const ex = m.exitZone.x * TILE_SIZE;
  const ey = m.exitZone.y * TILE_SIZE;
  const ew = m.exitZone.w * TILE_SIZE;
  const eh = m.exitZone.h * TILE_SIZE;
  const reqReady =
    m.objectives.filter((o) => o.requiredForWin).every((o) => state.collectedObjectives.has(o.id)) &&
    m.terminals.filter((t) => t.isObjective).every((t) => state.completedTerminals.has(t.id));

  ctx.fillStyle = reqReady ? 'rgba(16, 185, 129, 0.24)' : 'rgba(245, 158, 11, 0.14)';
  ctx.fillRect(ex + 2, ey + 2, ew - 4, eh - 4);
  ctx.strokeStyle = reqReady ? '#10B981' : '#F59E0B';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(ex + 2, ey + 2, ew - 4, eh - 4);
  ctx.setLineDash([]);
  ctx.fillStyle = reqReady ? '#6EE7B7' : '#FCD34D';
  ctx.font = 'bold 10px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(reqReady ? 'EXIT READY' : 'EXIT', ex + ew / 2, ey + eh / 2 + 4);

  // 4. Transfer Pads
  if (m.transferPads) {
    for (const pad of m.transferPads) {
      const px = (pad.x + 0.5) * TILE_SIZE;
      const py = (pad.y + 0.5) * TILE_SIZE;
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
      ctx.fill();
      ctx.fillStyle = '#E9D5FF';
      ctx.font = 'bold 8px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('XFER', px, py + 3);
    }
  }

  // 5. Pressure Plates
  for (const plate of m.plates) {
    const px = plate.x * TILE_SIZE + 5;
    const py = plate.y * TILE_SIZE + 5;
    const pw = (plate.w || 1) * TILE_SIZE - 10;
    const ph = (plate.h || 1) * TILE_SIZE - 10;
    const active = state.activePlates.has(plate.id);

    ctx.fillStyle = active
      ? 'rgba(16, 185, 129, 0.35)'
      : plate.heavyOnly
      ? 'rgba(239, 68, 68, 0.22)'
      : 'rgba(6, 182, 212, 0.18)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = active ? '#10B981' : plate.heavyOnly ? '#EF4444' : '#22D3EE';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 9px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    const label = plate.heavyOnly
      ? 'HEAVY'
      : (plate.requiredCount || 1) > 1
      ? `x${plate.requiredCount}`
      : 'PLATE';
    ctx.fillText(label, px + pw / 2, py + ph / 2 + 3);
  }

  // 6. Doors
  for (const door of m.doors) {
    const dx = door.x * TILE_SIZE;
    const dy = door.y * TILE_SIZE;
    const dw = door.w * TILE_SIZE;
    const dh = door.h * TILE_SIZE;
    const isOpen = state.openDoors.has(door.id);

    if (isOpen) {
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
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
      ctx.font = 'bold 9px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        door.keycardColor ? door.keycardColor.toUpperCase() : door.isVault ? 'VAULT' : 'LOCKED',
        dx + dw / 2,
        dy + dh / 2 + 3
      );
    }
  }

  // 7. Force Fields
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

  // 8. Laser Barriers
  for (const laser of m.lasers) {
    const active = state.activeLasers.has(laser.id);
    const x1 = laser.x1 * TILE_SIZE;
    const y1 = laser.y1 * TILE_SIZE;
    const x2 = laser.x2 * TILE_SIZE;
    const y2 = laser.y2 * TILE_SIZE;

    // Emitters
    ctx.fillStyle = active ? '#EF4444' : '#10B981';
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

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(tx - 13, ty - 13, 26, 26);
    ctx.strokeStyle = done ? '#10B981' : term.isObjective ? '#F59E0B' : '#22D3EE';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx - 13, ty - 13, 26, 26);

    ctx.fillStyle = done ? '#10B981' : term.isObjective ? '#F59E0B' : '#22D3EE';
    ctx.fillRect(tx - 7, ty - 6, 14, 9);

    if (state.interactingId === term.id) {
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        tx,
        ty,
        19,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * state.interactProgress
      );
      ctx.stroke();
    }
  }

  // 10. Keycards on ground
  for (const kc of state.keycards) {
    if (kc.holder !== 'ground') continue;
    const col =
      kc.color === 'gold' ? '#F59E0B' : kc.color === 'purple' ? '#A855F7' : '#22D3EE';
    ctx.fillStyle = col;
    ctx.fillRect(kc.x - 9, kc.y - 6, 18, 12);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.strokeRect(kc.x - 9, kc.y - 6, 18, 12);
  }

  // 11. Objectives (Gold Relics, Docs, Cores)
  for (const obj of m.objectives) {
    if (state.collectedObjectives.has(obj.id)) continue;
    const ox = (obj.x + 0.5) * TILE_SIZE;
    const oy = (obj.y + 0.5) * TILE_SIZE;
    const bob = Math.sin(nowMs * 0.005) * 3;

    ctx.save();
    ctx.shadowColor = obj.kind === 'chrono_core' ? '#A855F7' : '#F59E0B';
    ctx.shadowBlur = 14;
    ctx.fillStyle = obj.kind === 'chrono_core' ? '#A855F7' : '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(ox, oy - 12 + bob);
    ctx.lineTo(ox + 11, oy + bob);
    ctx.lineTo(ox, oy + 12 + bob);
    ctx.lineTo(ox - 11, oy + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // 12. Hidden Collectibles
  const radarLvl = state.saveData.upgradeLevels['dev_intel_radar'] || 0;
  for (const col of m.collectibles) {
    if (state.collectedCollectibles.has(col.id)) continue;
    if (col.requiresGhosts && state.ghosts.length < col.requiresGhosts) continue;
    const cx = (col.x + 0.5) * TILE_SIZE;
    const cy = (col.y + 0.5) * TILE_SIZE;

    ctx.fillStyle = '#C084FC';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F3E8FF';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (radarLvl > 0) {
      const rPulse = ((nowMs * 0.03) % 24) + 8;
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
      ctx.beginPath();
      ctx.arc(cx, cy, rPulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 13. Enemy Vision Cones & Enemies
  for (let i = 0; i < m.enemies.length; i++) {
    const def = m.enemies[i];
    const enemy = state.enemies[i];
    const stunned = enemy.disabled || enemy.stunTimer > 0;

    if (!stunned && state.saveData.settings.showVisionCones) {
      const range = def.fovRange * TILE_SIZE;
      const half = ((def.fovAngle / 2) * Math.PI) / 180;
      const grad = ctx.createRadialGradient(
        enemy.x,
        enemy.y,
        6,
        enemy.x,
        enemy.y,
        range
      );
      const isAlert = enemy.alertFactor > 0.2 || state.alertStage !== 'NORMAL';
      grad.addColorStop(
        0,
        isAlert ? 'rgba(239, 68, 68, 0.42)' : 'rgba(250, 204, 21, 0.32)'
      );
      grad.addColorStop(
        1,
        isAlert ? 'rgba(239, 68, 68, 0.03)' : 'rgba(250, 204, 21, 0.02)'
      );
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.arc(enemy.x, enemy.y, range, enemy.angle - half, enemy.angle + half);
      ctx.closePath();
      ctx.fill();
    }

    // Enemy Body
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle);
    if (def.kind === 'camera') {
      ctx.fillStyle = stunned ? '#10B981' : '#EF4444';
      ctx.fillRect(-7, -5, 14, 10);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(3, -3, 6, 6);
    } else if (def.kind === 'drone' || def.kind === 'creature') {
      ctx.fillStyle = stunned
        ? '#10B981'
        : def.kind === 'creature'
        ? '#A855F7'
        : '#F97316';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      // Guard / Robot / Elite / Turret
      ctx.fillStyle = stunned
        ? '#475569'
        : def.kind === 'elite'
        ? '#9333EA'
        : def.kind === 'robot'
        ? '#0284C7'
        : '#DC2626';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(5, -3, 7, 6);
    }
    ctx.restore();
  }

  // 14. Ghost Breadcrumb Paths & Recorded Ghosts
  const echoMatrixLvl = state.saveData.upgradeLevels['dev_ghost_vis'] || 0;
  const trailCosm = COSMETICS.find(
    (c) => c.id === state.saveData.equippedCosmetics.ghost_trail
  );
  const ghostColor = trailCosm?.color || '#22D3EE';

  for (let i = 0; i < state.ghosts.length; i++) {
    const ghost = state.ghosts[i];
    const pose = getGhostPoseAtTick(ghost, state.tick);
    if (!pose) continue;

    // Optional path lookahead
    if (state.saveData.settings.showGhostPaths || echoMatrixLvl > 0) {
      const lookTicks = echoMatrixLvl >= 2 ? 180 : echoMatrixLvl === 1 ? 90 : 45;
      ctx.strokeStyle = ghostColor + '55';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pose.x, pose.y);
      for (let dt = 12; dt <= lookTicks; dt += 12) {
        const f = getGhostPoseAtTick(ghost, state.tick + dt);
        if (f) ctx.lineTo(f.x, f.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Ghost Avatar
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.translate(pose.x, pose.y);
    ctx.strokeStyle = ghostColor;
    ctx.lineWidth = 2;
    ctx.fillStyle = ghostColor + '44';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Facing visor
    ctx.rotate(pose.facing);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(6, -3, 5, 6);
    ctx.restore();

    ctx.fillStyle = ghostColor;
    ctx.font = 'bold 9px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`T-${i + 1}`, pose.x, pose.y - 17);
  }

  // 15. Active Player
  const activeChar =
    CHARACTERS.find((c) => c.id === state.characterId) || CHARACTERS[0];
  const outfitCosm = COSMETICS.find(
    (c) => c.id === state.saveData.equippedCosmetics.outfit
  );
  const bodyColor =
    state.saveData.equippedCosmetics.outfit === 'outfit_default'
      ? activeChar.primaryColor
      : outfitCosm?.color || activeChar.primaryColor;

  ctx.save();
  ctx.translate(state.playerX, state.playerY);
  if (state.abilityTimer > 0 && state.characterId === 'shade') {
    ctx.globalAlpha = 0.45;
  } else if (state.abilityTimer > 0 && state.characterId === 'echo') {
    ctx.globalAlpha = 0.65;
  }
  ctx.shadowColor = bodyColor;
  ctx.shadowBlur = 12;
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(0, 0, state.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.rotate(state.playerFacing);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(5, -4, 7, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(7, -2, 4, 4);
  ctx.restore();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 9px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`T-${state.loopIndex + 1}`, state.playerX, state.playerY - 18);

  // 16. Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 17. Rewind / Lockdown / Paradox Screen Overlays
  if (state.alertStage === 'LOCKDOWN') {
    const flash = 0.14 + 0.1 * Math.sin(nowMs * 0.02);
    ctx.fillStyle = `rgba(239, 68, 68, ${flash})`;
    ctx.fillRect(0, 0, width, height);
  }

  if (state.rewindFlashTimer > 0) {
    ctx.fillStyle = `rgba(34, 211, 238, ${state.rewindFlashTimer * 0.5})`;
    ctx.fillRect(0, 0, width, height);
  }

  if (state.paradoxFreezeTimer > 0) {
    ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(width / 2 - 220, height / 2 - 42, 440, 84);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.strokeRect(width / 2 - 220, height / 2 - 42, 440, 84);
    ctx.fillStyle = '#EF4444';
    ctx.font = '800 28px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TIMELINE COLLAPSE', width / 2, height / 2 + 2);
    ctx.fillStyle = '#FCA5A5';
    ctx.font = '500 12px JetBrains Mono, monospace';
    ctx.fillText('PARADOX DETECTED — RESTORING CURRENT LOOP', width / 2, height / 2 + 25);
  }

  ctx.restore();
}
