import { MISSIONS_WORLD_1_3 } from './missionsWorld1_3';
import { MISSIONS_WORLD_4_5 } from './missionsWorld4_5';
import { GhostFrame, GhostRecording, MissionDef, WorldId } from './types';

export const CAMPAIGN_MISSIONS: MissionDef[] = [
  ...MISSIONS_WORLD_1_3,
  ...MISSIONS_WORLD_4_5,
];

export function getMissionById(id: string): MissionDef | undefined {
  return (
    CAMPAIGN_MISSIONS.find((m) => m.id === id) ||
    PUZZLE_LAB_MISSIONS.find((m) => m.id === id) ||
    GHOST_CHALLENGE_MISSIONS.find((m) => m.id === id)
  );
}

export function getMissionsForWorld(worldId: WorldId): MissionDef[] {
  return CAMPAIGN_MISSIONS.filter((m) => m.worldId === worldId);
}

export function isWorldUnlocked(
  worldId: WorldId,
  missionProgress: Record<string, { completed: boolean }>
): boolean {
  if (worldId === 'world1') return true;
  if (worldId === 'world2') return !!missionProgress['m05']?.completed;
  if (worldId === 'world3') return !!missionProgress['m10']?.completed;
  if (worldId === 'world4') return !!missionProgress['m15']?.completed;
  if (worldId === 'world5') return !!missionProgress['m20']?.completed;
  return false;
}

export function isMissionUnlocked(
  mission: MissionDef,
  missionProgress: Record<string, { completed: boolean }>
): boolean {
  if (mission.number <= 1) return true;
  const prev = CAMPAIGN_MISSIONS.find((m) => m.number === mission.number - 1);
  if (!prev) return true;
  return !!missionProgress[prev.id]?.completed;
}

// =========================================================================
// PUZZLE LAB (Pure Ghost Coordination Logic Rooms)
// =========================================================================
export const PUZZLE_LAB_MISSIONS: MissionDef[] = [
  {
    id: 'plab_01',
    number: 101,
    worldId: 'world1',
    title: 'Lab 01 · Cascading Locks',
    subtitle: 'Puzzle Lab · 3-Timeline Logic',
    difficulty: 'Normal',
    briefing:
      'Pure coordination test: no guards. Thief 1 holds Plate A so Thief 2 can reach Plate B inside the side wing, allowing Thief 3 to claim the Lab Core.',
    primaryObjectiveText: 'Cascade two pressure-plate echoes to extract the Lab Core.',
    secondaryObjectives: [
      { id: 'plab_01_s1', type: 'no_paradox', label: 'Zero Paradoxes' },
      { id: 'plab_01_s2', type: 'max_loops', label: 'Finish in 3 loops', threshold: 3 },
    ],
    gridW: 20,
    gridH: 12,
    tiles: [
      '####################',
      '#....#........#....#',
      '#....#........#....#',
      '###.#####..#####.###',
      '#..................#',
      '#....##########....#',
      '#....#........#....#',
      '#....#........#....#',
      '###.####....####.###',
      '#..................#',
      '#..................#',
      '####################',
    ],
    spawn: { x: 2, y: 10 },
    exitZone: { x: 16, y: 9, w: 3, h: 2 },
    maxLoops: 4,
    loopDuration: 30,
    recommendedLoops: 3,
    plates: [
      { id: 'p_a', x: 2, y: 1, linkedIds: ['d_b'], label: 'Plate Alpha' },
      { id: 'p_b', x: 17, y: 1, linkedIds: ['d_c'], label: 'Plate Beta' },
    ],
    terminals: [],
    doors: [
      { id: 'd_b', x: 16, y: 3, w: 1, h: 1, requiresIds: ['p_a'] },
      { id: 'd_c', x: 9, y: 8, w: 2, h: 1, requiresIds: ['p_b'], isVault: true },
    ],
    lasers: [],
    forceFields: [],
    platforms: [],
    keycards: [],
    objectives: [
      { id: 'obj_pl1', x: 9, y: 6, kind: 'fragment', label: 'Lab Core Alpha', requiredForWin: true },
    ],
    collectibles: [],
    enemies: [],
  },
  {
    id: 'plab_02',
    number: 102,
    worldId: 'world2',
    title: 'Lab 02 · Corridor Ballet',
    subtitle: 'Puzzle Lab · Zero-Collision Timing',
    difficulty: 'Advanced',
    briefing:
      'One single-tile hallway leads to the twin switches. Choreograph timing offsets so ghosts clear the choke before the next timeline enters.',
    primaryObjectiveText: 'Activate both far plates and claim the Temporal Prism without colliding.',
    secondaryObjectives: [
      { id: 'plab_02_s1', type: 'no_paradox', label: 'Zero Paradoxes' },
      { id: 'plab_02_s2', type: 'time_remaining', label: '6s+ remaining', threshold: 6 },
    ],
    gridW: 20,
    gridH: 12,
    tiles: [
      '####################',
      '#.......####.......#',
      '#.......####.......#',
      '#######.####.#######',
      '#..................#',
      '####.##########.####',
      '#....#........#....#',
      '#....#........#....#',
      '#....####..####....#',
      '#..................#',
      '#..................#',
      '####################',
    ],
    spawn: { x: 2, y: 10 },
    exitZone: { x: 16, y: 9, w: 3, h: 2 },
    maxLoops: 4,
    loopDuration: 30,
    recommendedLoops: 3,
    plates: [
      { id: 'p2_a', x: 1, y: 1, linkedIds: ['d2_vault'], label: 'Left Anchor' },
      { id: 'p2_b', x: 18, y: 1, linkedIds: ['d2_vault'], label: 'Right Anchor' },
    ],
    terminals: [],
    doors: [
      { id: 'd2_vault', x: 9, y: 8, w: 2, h: 1, requiresIds: ['p2_a', 'p2_b'], requireMode: 'all', isVault: true },
    ],
    lasers: [],
    forceFields: [],
    platforms: [],
    keycards: [],
    objectives: [
      { id: 'obj_pl2', x: 9, y: 6, kind: 'fragment', label: 'Temporal Prism', requiredForWin: true },
    ],
    collectibles: [],
    enemies: [],
  },
  {
    id: 'plab_03',
    number: 103,
    worldId: 'world5',
    title: 'Lab 03 · Fourfold Matrix',
    subtitle: 'Puzzle Lab · 4-Thief Masterclass',
    difficulty: 'Expert',
    briefing:
      'Requires all 4 timelines: Ghost 1 transfers the Gold Keycard, Ghost 2 holds West Seal, Ghost 3 holds East Seal, Thief 4 unlocks the vault and extracts.',
    primaryObjectiveText: 'Synchronize 4 timelines to extract the Singularity Key.',
    secondaryObjectives: [
      { id: 'plab_03_s1', type: 'no_paradox', label: 'Zero Paradoxes' },
    ],
    gridW: 22,
    gridH: 13,
    tiles: [
      '######################',
      '#......#......#......#',
      '#......#......#......#',
      '###.####......####.###',
      '#....................#',
      '#....#####..#####....#',
      '#....#..........#....#',
      '#....#..........#....#',
      '#....####....####....#',
      '#....................#',
      '#....................#',
      '#....................#',
      '######################',
    ],
    spawn: { x: 2, y: 11 },
    exitZone: { x: 18, y: 10, w: 3, h: 2 },
    maxLoops: 4,
    loopDuration: 30,
    recommendedLoops: 4,
    plates: [
      { id: 'p3_w', x: 2, y: 1, linkedIds: ['d3_inner'], label: 'West Plate' },
      { id: 'p3_e', x: 19, y: 1, linkedIds: ['d3_inner'], label: 'East Plate' },
    ],
    terminals: [],
    doors: [
      { id: 'd3_key', x: 9, y: 8, w: 4, h: 1, keycardColor: 'gold' },
      { id: 'd3_inner', x: 10, y: 5, w: 2, h: 1, requiresIds: ['p3_w', 'p3_e'], requireMode: 'all', isVault: true },
    ],
    lasers: [],
    forceFields: [],
    platforms: [],
    keycards: [
      { id: 'kc_pl3', x: 11, y: 2, color: 'gold', transferable: true },
    ],
    transferPads: [
      { id: 'xp_pl3', x: 5, y: 10 },
    ],
    objectives: [
      { id: 'obj_pl3', x: 10, y: 6, kind: 'chrono_core', label: 'Singularity Key', requiredForWin: true },
    ],
    collectibles: [],
    enemies: [],
  },
];

// =========================================================================
// GHOST CHALLENGE (Pre-Recorded Echoes Already on the Timeline!)
// =========================================================================
function buildLinearGhost(
  runIndex: number,
  pts: { x: number; y: number; tick: number; interactId?: string }[]
): GhostRecording {
  const frames: GhostFrame[] = [];
  for (let t = 0; t < 1800; t++) {
    let segIdx = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      if (t >= pts[i].tick) segIdx = i;
    }
    const a = pts[segIdx];
    const b = pts[Math.min(segIdx + 1, pts.length - 1)];
    const span = Math.max(1, b.tick - a.tick);
    const alpha = a === b ? 1 : Math.min(1, Math.max(0, (t - a.tick) / span));
    const px = (a.x + (b.x - a.x) * alpha + 0.5) * 52;
    const py = (a.y + (b.y - a.y) * alpha + 0.5) * 52;
    const facing = Math.atan2(b.y - a.y, b.x - a.x) || 0;
    const interactingId =
      a.interactId && a.x === b.x && a.y === b.y
        ? a.interactId
        : alpha >= 0.99 && b.interactId
        ? b.interactId
        : null;
    frames.push({
      tick: t,
      x: px,
      y: py,
      facing,
      interactingId,
      abilityActive: false,
      carryingKeycard: null,
      droppedAtPadId: null,
    });
  }
  return {
    runIndex,
    characterId: runIndex === 0 ? 'patch' : 'shade',
    frames,
    endTick: 1800,
  };
}

export const GHOST_CHALLENGE_MISSIONS: MissionDef[] = [
  {
    id: 'gc_01',
    number: 201,
    worldId: 'world2',
    title: 'Echo Sync · Vault Breach',
    subtitle: 'Ghost Challenge · Pre-Recorded Crew',
    difficulty: 'Normal',
    briefing:
      'Patch and Shade already laid down 2 timeline echoes! Ride their timing window—wait for Ghost Patch to disable the laser at ~7s and Ghost Shade to step on the Vault Plate at ~10s, while dodging their patrol paths!',
    primaryObjectiveText: 'Sync with your pre-recorded crew ghosts and steal the Vault Bond.',
    secondaryObjectives: [
      { id: 'gc1_s1', type: 'no_paradox', label: 'Zero Paradoxes' },
      { id: 'gc1_s2', type: 'no_alarm', label: 'Zero alarms triggered' },
    ],
    gridW: 22,
    gridH: 13,
    tiles: [
      '######################',
      '#......#......#......#',
      '#......#......#......#',
      '###.####......####.###',
      '#....................#',
      '#....#####..#####....#',
      '#....#..........#....#',
      '#....#..........#....#',
      '#....############....#',
      '#....................#',
      '#....................#',
      '#....................#',
      '######################',
    ],
    spawn: { x: 2, y: 10 },
    exitZone: { x: 18, y: 10, w: 3, h: 2 },
    maxLoops: 4,
    loopDuration: 30,
    plates: [
      { id: 'gc_p1', x: 18, y: 1, linkedIds: ['gc_d1'], label: 'Vault Seal' },
    ],
    terminals: [
      { id: 'gc_t1', x: 2, y: 1, interactTime: 1.2, action: 'disable_lasers', linkedIds: ['gc_l1'], label: 'Laser Cutoff' },
    ],
    doors: [
      { id: 'gc_d1', x: 10, y: 5, w: 2, h: 1, requiresIds: ['gc_p1'], isVault: true },
    ],
    lasers: [
      { id: 'gc_l1', x1: 6, y1: 4, x2: 16, y2: 4, linkedDisableIds: ['gc_t1'], color: 'cyan' },
    ],
    forceFields: [],
    platforms: [],
    keycards: [],
    objectives: [
      { id: 'gc_obj1', x: 10, y: 7, kind: 'artifact', label: 'Synchronized Bond', requiredForWin: true },
    ],
    collectibles: [],
    enemies: [
      { id: 'gc_r1', kind: 'robot', x: 6, y: 9, waypoints: [{ x: 4, y: 9 }, { x: 17, y: 9 }], speed: 2.3, fovAngle: 55, fovRange: 4.8, baseAngle: 0 },
    ],
    preRecordedGhosts: [
      buildLinearGhost(0, [
        { x: 2, y: 10, tick: 0 },
        { x: 3, y: 4, tick: 210 },
        { x: 2, y: 1, tick: 340, interactId: 'gc_t1' },
        { x: 2, y: 1, tick: 1800, interactId: 'gc_t1' },
      ]),
      buildLinearGhost(1, [
        { x: 2, y: 10, tick: 0 },
        { x: 18, y: 10, tick: 320 },
        { x: 18, y: 1, tick: 560 },
        { x: 18, y: 1, tick: 1800 },
      ]),
    ],
  },
];

// =========================================================================
// DAILY HEIST GENERATOR (Seeded by YYYY-MM-DD)
// =========================================================================
function seededRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function generateDailyHeist(dateStr: string): MissionDef {
  const numericSeed = dateStr.split('').reduce((acc, c) => acc * 31 + c.charCodeAt(0), 7);
  const rand = seededRand(numericSeed);
  const worlds: WorldId[] = ['world1', 'world2', 'world3', 'world4', 'world5'];
  const worldId = worlds[Math.floor(rand() * worlds.length)];
  const plateLeft = rand() > 0.5;

  return {
    id: `daily_${dateStr}`,
    number: 301,
    worldId,
    title: `Daily Contract · ${dateStr}`,
    subtitle: 'Seeded Global Heist Protocol',
    difficulty: 'Normal',
    briefing:
      'Daily rotating Meridian contract! Hold the security plate, disable the laser relay, extract the daily Chrono Relic, and escape.',
    primaryObjectiveText: 'Disable the relay, unseal the chamber, and extract the Daily Relic.',
    secondaryObjectives: [
      { id: 'd_s1', type: 'no_alarm', label: 'Zero alarms triggered' },
      { id: 'd_s2', type: 'no_paradox', label: 'Zero Paradoxes' },
      { id: 'd_s3', type: 'time_remaining', label: '8s+ remaining', threshold: 8 },
    ],
    gridW: 22,
    gridH: 13,
    tiles: [
      '######################',
      '#......#......#......#',
      '#..TT..#..CC..#..TT..#',
      '#......#..CC..#......#',
      '###.####......####.###',
      '#....................#',
      '#....############....#',
      '#....#..........#....#',
      '#....#..........#....#',
      '#....####....####....#',
      '#....................#',
      '#....................#',
      '######################',
    ],
    spawn: { x: 2, y: 11 },
    exitZone: { x: 18, y: 10, w: 3, h: 2 },
    maxLoops: 4,
    loopDuration: 30,
    plates: [
      {
        id: 'dp1',
        x: plateLeft ? 2 : 19,
        y: 1,
        linkedIds: ['dd1'],
        label: 'Chamber Plate',
      },
    ],
    terminals: [
      {
        id: 'dt1',
        x: plateLeft ? 19 : 2,
        y: 1,
        interactTime: 1.4,
        action: 'disable_lasers',
        linkedIds: ['dl1', 'dc1'],
        label: 'Daily Grid Relay',
      },
    ],
    doors: [
      { id: 'dd1', x: 9, y: 9, w: 4, h: 1, requiresIds: ['dp1'], isVault: true },
    ],
    lasers: [
      { id: 'dl1', x1: 5, y1: 5, x2: 17, y2: 5, linkedDisableIds: ['dt1'], color: 'red' },
    ],
    forceFields: [],
    platforms: [],
    keycards: [],
    objectives: [
      { id: 'dobj1', x: 10, y: 7, kind: 'chrono_core', label: 'Daily Chrono Relic', requiredForWin: true },
    ],
    collectibles: [],
    enemies: [
      {
        id: 'dg1',
        kind: worldId === 'world2' ? 'robot' : worldId === 'world3' ? 'drone' : 'guard',
        x: 6,
        y: 10,
        waypoints: [{ x: 4, y: 10 }, { x: 17, y: 10 }],
        speed: 2.2 + rand() * 0.7,
        fovAngle: 58,
        fovRange: 4.8,
        baseAngle: 0,
      },
      {
        id: 'dc1',
        kind: 'camera',
        x: 11,
        y: 1,
        fovAngle: 58,
        fovRange: 5.5,
        baseAngle: 90,
        rotSpeed: 45,
        sweepArc: 100,
        linkedDisableIds: ['dt1'],
      },
    ],
  };
}

// =========================================================================
// ENDLESS PARADOX FLOOR GENERATOR
// =========================================================================
export function generateEndlessFloor(floor: number): MissionDef {
  const worlds: WorldId[] = ['world1', 'world2', 'world3', 'world4', 'world5'];
  const worldId = worlds[(floor - 1) % worlds.length];
  const speed = Math.min(3.5, 2.0 + floor * 0.18);
  const rand = seededRand(floor * 919 + 42);

  const enemies: MissionDef['enemies'] = [
    {
      id: `ep_${floor}_1`,
      kind: floor >= 4 ? 'elite' : floor >= 2 ? 'drone' : 'guard',
      x: 6,
      y: 5,
      waypoints: [{ x: 4, y: 5 }, { x: 17, y: 5 }],
      speed,
      fovAngle: 58,
      fovRange: 5,
      baseAngle: 0,
    },
  ];
  if (floor >= 2) {
    enemies.push({
      id: `ep_${floor}_2`,
      kind: 'camera',
      x: 11,
      y: 1,
      fovAngle: 60,
      fovRange: 5.5,
      baseAngle: 90,
      rotSpeed: 42 + floor * 4,
      sweepArc: 110,
      linkedDisableIds: [`et_${floor}`],
    });
  }
  if (floor >= 3) {
    enemies.push({
      id: `ep_${floor}_3`,
      kind: floor >= 5 ? 'turret' : 'robot',
      x: 15,
      y: 10,
      waypoints: floor >= 5 ? undefined : [{ x: 17, y: 10 }, { x: 6, y: 10 }],
      speed: speed * 0.95,
      fovAngle: 55,
      fovRange: 4.8,
      baseAngle: 180,
      rotSpeed: floor >= 5 ? 60 : undefined,
      linkedDisableIds: [`et_${floor}`],
    });
  }

  return {
    id: `endless_${floor}`,
    number: 400 + floor,
    worldId,
    title: `Endless Floor ${floor}`,
    subtitle: 'Survival Paradox Gauntlet',
    difficulty: floor >= 5 ? 'Nightmare' : floor >= 3 ? 'Expert' : 'Normal',
    briefing: `Sector ${floor} escalation active. Coordinate echoes to cut defenses, unlock the vault, and extract before security overwhelms the loop.`,
    primaryObjectiveText: 'Claim the Sector Core and reach the extraction zone.',
    secondaryObjectives: [
      { id: `ef_${floor}_s1`, type: 'no_paradox', label: 'Zero Paradoxes' },
      { id: `ef_${floor}_s2`, type: 'no_alarm', label: 'Zero alarms triggered' },
    ],
    gridW: 22,
    gridH: 13,
    tiles: [
      '######################',
      '#......#......#......#',
      '#..TT..#..CC..#..TT..#',
      '#......#..CC..#......#',
      '###.####......####.###',
      '#....................#',
      '#....#####..#####....#',
      '#....#..........#....#',
      '#....#..........#....#',
      '#....############....#',
      '#....................#',
      '#....................#',
      '######################',
    ],
    spawn: { x: 2, y: 11 },
    exitZone: { x: 18, y: 10, w: 3, h: 2 },
    maxLoops: 4,
    loopDuration: 30,
    plates: [
      {
        id: `ep_plate_${floor}`,
        x: rand() > 0.5 ? 2 : 19,
        y: 1,
        linkedIds: [`ed_${floor}`],
        label: 'Sector Vault Seal',
      },
    ],
    terminals: [
      {
        id: `et_${floor}`,
        x: 11,
        y: 2,
        interactTime: 1.4,
        action: 'disable_lasers',
        linkedIds: [`el_${floor}`, `ep_${floor}_2`, `ep_${floor}_3`],
        label: 'Defense Hub',
      },
    ],
    doors: [
      { id: `ed_${floor}`, x: 10, y: 6, w: 2, h: 1, requiresIds: [`ep_plate_${floor}`], isVault: true },
    ],
    lasers: [
      { id: `el_${floor}`, x1: 6, y1: 4.5, x2: 16, y2: 4.5, linkedDisableIds: [`et_${floor}`], color: 'red' },
    ],
    forceFields: [],
    platforms: [],
    keycards: [],
    objectives: [
      { id: `eobj_${floor}`, x: 10, y: 8, kind: 'chrono_core', label: `Sector ${floor} Core`, requiredForWin: true },
    ],
    collectibles: [],
    enemies,
  };
}
