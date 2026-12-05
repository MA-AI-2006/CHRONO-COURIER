export type WorldId = 'world1' | 'world2' | 'world3' | 'world4' | 'world5';

export type CharacterId = 'nova' | 'patch' | 'shade' | 'volt' | 'echo' | 'rook';

export type GameMode =
  | 'campaign'
  | 'time_attack'
  | 'perfect_heist'
  | 'daily_heist'
  | 'endless_paradox'
  | 'puzzle_lab'
  | 'ghost_challenge';

export type AppScreen =
  | 'main_menu'
  | 'world_map'
  | 'mission_select'
  | 'briefing'
  | 'playing'
  | 'crew_room'
  | 'upgrade_lab'
  | 'collectibles'
  | 'achievements'
  | 'special_modes'
  | 'settings';

export type AlertStage = 'NORMAL' | 'SUSPICIOUS' | 'LOCKDOWN';

export type TileKind =
  | 'floor'
  | 'wall'
  | 'carpet'
  | 'void'
  | 'electric'
  | 'gravity'
  | 'chrono_zone'
  | 'glass'
  | 'deco_table'
  | 'deco_display';

export interface Vec2 {
  x: number;
  y: number;
}

export interface PressurePlateDef {
  id: string;
  x: number; // grid tile x
  y: number; // grid tile y
  w?: number;
  h?: number;
  requiredCount?: number; // default 1; 2 means two thieves/ghosts needed
  heavyOnly?: boolean; // requires Rook OR 2 thieves
  linkedIds: string[]; // door/laser/platform ids activated while pressed
  label?: string;
}

export type TerminalAction =
  | 'disable_cameras'
  | 'disable_lasers'
  | 'open_door'
  | 'sabotage'
  | 'plant_tracker'
  | 'disable_reactor'
  | 'unlock_vault'
  | 'silence_alarm'
  | 'disable_turrets'
  | 'reveal_patrols';

export type EquipmentId =
  | 'temporal_cloak'
  | 'smoke_capsule'
  | 'emp_device'
  | 'decoy_device'
  | 'hacking_kit'
  | 'security_keycard'
  | 'shadow_device'
  | 'temporal_anchor';

export interface EquipmentDef {
  id: EquipmentId;
  name: string;
  shortName: string;
  description: string;
  charges: number; // -1 for passive/unlimited cooldown-only
  cooldown: number; // seconds
  duration: number; // seconds
  targets: string;
  unlockMissionNumber?: number; // undefined or 1 = available from start
  color: string;
}

export type ActionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'interact'
  | 'switch'
  | 'collect'
  | 'hide'
  | 'tool'
  | 'detected';

export type TimelineEventType =
  | 'interact_start'
  | 'interact_complete'
  | 'collect_objective'
  | 'collect_keycard'
  | 'drop_keycard'
  | 'unlock_door'
  | 'use_ability'
  | 'use_tool'
  | 'enter_cover'
  | 'exit_cover';

export interface TimelineEvent {
  tick: number;
  type: TimelineEventType;
  targetId?: string;
  toolId?: EquipmentId;
  x: number;
  y: number;
  facing: number;
}

export interface TerminalDef {
  id: string;
  x: number;
  y: number;
  interactTime: number; // seconds
  action: TerminalAction;
  linkedIds: string[];
  label: string;
  isObjective?: boolean; // completing this terminal counts toward mission primary objective
}

export type KeycardColor = 'gold' | 'cyan' | 'purple';

export interface DoorDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  openByDefault?: boolean;
  requiresIds?: string[]; // opens if ANY or ALL? Let's support mode: 'any' | 'all'
  requireMode?: 'any' | 'all';
  keycardColor?: KeycardColor;
  isVault?: boolean;
}

export interface LaserBarrierDef {
  id: string;
  x1: number; // tile coords (can be fractional e.g. 5.5)
  y1: number;
  x2: number;
  y2: number;
  linkedDisableIds: string[];
  cycleOn?: number; // seconds on
  cycleOff?: number; // seconds off
  phase?: number; // initial offset seconds
  color?: 'red' | 'cyan' | 'purple';
}

export interface ForceFieldDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  linkedDisableIds: string[];
  cycleOn?: number;
  cycleOff?: number;
  phase?: number;
}

export interface MovingPlatformDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  waypoints: Vec2[]; // tile coords
  speed: number; // tiles per second
  mode: 'loop' | 'trigger';
  linkedIds?: string[];
}

export interface KeycardDef {
  id: string;
  x: number;
  y: number;
  color: KeycardColor;
  transferable?: boolean;
}

export interface TransferPadDef {
  id: string;
  x: number;
  y: number;
}

export type ObjectiveKind =
  | 'artifact'
  | 'document'
  | 'informant'
  | 'chrono_core'
  | 'fragment'
  | 'tracker_spot';

export interface ObjectiveItemDef {
  id: string;
  x: number;
  y: number;
  kind: ObjectiveKind;
  label: string;
  requiredForWin: boolean;
}

export type CollectibleKind =
  | 'chrono_fragment'
  | 'classified_doc'
  | 'access_card'
  | 'audio_log'
  | 'cosmetic_token';

export interface CollectibleDef {
  id: string;
  x: number;
  y: number;
  kind: CollectibleKind;
  title: string;
  loreText: string;
  requiresGhosts?: number;
}

export type EnemyKind =
  | 'guard'
  | 'robot'
  | 'drone'
  | 'turret'
  | 'camera'
  | 'elite'
  | 'creature';

export interface EnemyDef {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  waypoints?: Vec2[]; // tile coords
  speed?: number; // tiles/sec
  fovAngle: number; // degrees
  fovRange: number; // tiles
  baseAngle: number; // degrees
  rotSpeed?: number; // deg/sec for cameras & turrets
  sweepArc?: number; // if >0, oscillates +-sweepArc/2 around baseAngle
  linkedDisableIds?: string[];
}

export interface ExitZoneDef {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SecondaryObjectiveType =
  | 'no_alarm'
  | 'max_loops'
  | 'collect_intel'
  | 'time_remaining'
  | 'no_camera_spot'
  | 'no_paradox';

export interface SecondaryObjectiveDef {
  id: string;
  type: SecondaryObjectiveType;
  label: string;
  threshold?: number; // e.g., max_loops: 3, time_remaining: 5
}

export interface DialogueLine {
  speaker: 'NOVA' | 'PATCH' | 'SHADE' | 'VOLT' | 'ECHO' | 'ROOK' | 'VANCE' | 'KAEL' | 'SYSTEM';
  text: string;
}

export interface GhostFrame {
  tick: number;
  x: number; // pixel coords
  y: number;
  facing: number; // radians
  interactingId: string | null;
  abilityActive: boolean;
  carryingKeycard: KeycardColor | null;
  droppedAtPadId: string | null;
  actionState?: ActionState;
  hiding?: boolean;
  cloakActive?: boolean;
}

export interface GhostRecording {
  runIndex: number; // 0, 1, 2
  characterId: CharacterId;
  frames: GhostFrame[];
  events?: TimelineEvent[];
  endTick: number;
}

export interface MissionDef {
  id: string;
  number: number; // 1..25 (or 101+ for special modes)
  worldId: WorldId;
  title: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Normal' | 'Advanced' | 'Expert' | 'Nightmare';
  briefing: string;
  primaryObjectiveText: string;
  secondaryObjectives: SecondaryObjectiveDef[];
  storyBefore?: DialogueLine[];
  storyAfter?: DialogueLine[];
  gridW: number;
  gridH: number;
  tiles: string[]; // row strings of characters for clean readable level authoring
  spawn: Vec2; // tile coords
  exitZone: ExitZoneDef;
  maxLoops: number; // up to 4
  loopDuration: number; // 30 seconds
  plates: PressurePlateDef[];
  terminals: TerminalDef[];
  doors: DoorDef[];
  lasers: LaserBarrierDef[];
  forceFields: ForceFieldDef[];
  platforms: MovingPlatformDef[];
  keycards: KeycardDef[];
  transferPads?: TransferPadDef[];
  objectives: ObjectiveItemDef[];
  collectibles: CollectibleDef[];
  enemies: EnemyDef[];
  preRecordedGhosts?: GhostRecording[]; // for Ghost Challenge mode
  isFinale?: boolean;
  recommendedLoops?: number;
}

export interface WorldMeta {
  id: WorldId;
  number: number;
  name: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Normal' | 'Advanced' | 'Expert' | 'Nightmare';
  environment: string;
  description: string;
  accentColor: string;
  floorPrimary: string;
  floorSecondary: string;
  wallColor: string;
  trimColor: string;
  unlockRequirementText: string;
  mechanics: string[];
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  codename: string;
  role: string;
  bio: string;
  abilityName: string;
  abilityDesc: string;
  passiveDesc: string;
  primaryColor: string;
  secondaryColor: string;
  speedMult: number;
  interactMult: number; // >1 means faster
  stealthMult: number; // <1 means slower detection
  heavyWeight: boolean;
  unlockHint: string;
  unlockCostCredits?: number;
}

export interface UpgradeDef {
  id: string;
  category: 'character' | 'device';
  name: string;
  description: string;
  maxLevel: number;
  costCredits: number[];
  costShards: number[];
  effectPerLevel: string;
}

export interface CosmeticDef {
  id: string;
  category: 'outfit' | 'ghost_trail' | 'device_skin' | 'badge';
  name: string;
  description: string;
  color: string;
  costCredits: number;
  costTokens?: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCredits: number;
  rewardShards: number;
}

export interface MissionProgress {
  completed: boolean;
  stars: number; // 0..3
  bestScore: number;
  bestTimeRemaining: number;
  bestLoopsUsed: number;
  completedSecondaryIds: string[];
}

export interface GameSettings {
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  graphicsQuality: 'high' | 'medium' | 'low';
  screenShake: boolean;
  highContrast: boolean;
  showGhostPaths: boolean;
  showVisionCones: boolean;
}

export interface SaveData {
  hasStarted: boolean;
  credits: number;
  xp: number;
  chronoShards: number;
  cosmeticTokens: number;
  selectedCharacter: CharacterId;
  unlockedCharacters: CharacterId[];
  equippedTools?: EquipmentId[];
  missionProgress: Record<string, MissionProgress>;
  collectedIds: string[];
  upgradeLevels: Record<string, number>;
  unlockedCosmetics: string[];
  equippedCosmetics: {
    outfit: string;
    ghost_trail: string;
    device_skin: string;
    badge: string;
  };
  unlockedAchievements: string[];
  timeAttackRecords: Record<string, { score: number; timeRemaining: number; loops: number }>;
  endlessBestFloor: number;
  puzzleLabCompleted: string[];
  ghostChallengeCompleted: string[];
  dailyHeistCompletedDates: string[];
  stats: {
    totalCompleted: number;
    totalAttempts: number;
    totalParadoxes: number;
    totalArtifacts: number;
    totalPlaytimeSec: number;
    silentMissionsCount: number;
  };
  settings: GameSettings;
}

export interface MissionRunResult {
  success: boolean;
  reason?: string;
  missionId: string;
  mode: GameMode;
  loopsUsed: number;
  timeRemaining: number;
  paradoxesThisAttempt: number;
  alarmsTriggered: number;
  cameraSpots: number;
  collectiblesFound: string[];
  secondaryCompleted: string[];
  stars: number;
  grade: 'S' | 'A' | 'B' | 'C';
  score: number;
  creditsEarned: number;
  xpEarned: number;
  shardsEarned: number;
  newUnlocks: string[];
}
