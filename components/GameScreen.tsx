'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Award,
  CheckCircle2,
  Clock,
  Cpu,
  EyeOff,
  FastForward,
  KeyRound,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Volume2,
  Zap,
} from 'lucide-react';
import { CHARACTERS, EQUIPMENT_CATALOG, WORLDS } from '@/lib/crewData';
import { renderGameCanvas } from '@/lib/renderer';
import {
  createInitialSimState,
  FIXED_DT,
  InputState,
  SimState,
  stepSimulation,
  triggerManualLockAndRewind,
  triggerRetryCurrentLoop,
  updateViewportSize,
} from '@/lib/simulation';
import { soundEngine } from '@/lib/sound';
import {
  AlertStage,
  EquipmentId,
  GameMode,
  MissionDef,
  MissionRunResult,
  SaveData,
} from '@/lib/types';

interface GameScreenProps {
  mission: MissionDef;
  mode: GameMode;
  saveData: SaveData;
  onUpdateSettings: (patch: Partial<SaveData['settings']>) => void;
  onMissionFinished: (result: MissionRunResult) => void;
  onNextMission?: () => void;
  hasNextMission: boolean;
  onExitToMenu: () => void;
}

interface HudToolSlot {
  id: EquipmentId;
  chargesLeft: number;
  cooldownTimer: number;
  activeTimer: number;
}

interface HudSnapshot {
  timeRemaining: number;
  loopIndex: number;
  maxLoops: number;
  energy: number;
  stabilityHp: number;
  abilityTimer: number;
  alertStage: AlertStage;
  suspicion: number;
  carryingKeycard: string | null;
  objectivesDone: number;
  objectivesTotal: number;
  terminalsDone: number;
  terminalsTotal: number;
  paradoxes: number;
  alarms: number;
  concealed: boolean;
  cloakActive: boolean;
  anchorActive: boolean;
  contextPrompt: string | null;
  toolSlots: HudToolSlot[];
  banner: { text: string; color: string } | null;
  paradoxFreeze: boolean;
}

export function GameScreen({
  mission,
  mode,
  saveData,
  onUpdateSettings,
  onMissionFinished,
  onNextMission,
  hasNextMission,
  onExitToMenu,
}: GameScreenProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SimState | null>(null);
  const dprRef = useRef<number>(1);
  const inputRef = useRef<InputState>({
    up: false,
    down: false,
    left: false,
    right: false,
    interact: false,
    ability: false,
    sprint: false,
    crouch: false,
    tool1: false,
    tool2: false,
  });

  const [paused, setPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pauseTab, setPauseTab] = useState<'menu' | 'controls' | 'settings'>('menu');
  const [result, setResult] = useState<MissionRunResult | null>(null);
  const [attemptKey, setAttemptKey] = useState(0);

  const initialTools = (
    saveData.equippedTools && saveData.equippedTools.length > 0
      ? saveData.equippedTools
      : (['temporal_cloak', 'emp_device'] as EquipmentId[])
  )
    .slice(0, 2)
    .map((id) => {
      const def = EQUIPMENT_CATALOG.find((e) => e.id === id) || EQUIPMENT_CATALOG[0];
      return {
        id: def.id,
        chargesLeft: def.charges,
        cooldownTimer: 0,
        activeTimer: 0,
      };
    });

  const [hud, setHud] = useState<HudSnapshot>({
    timeRemaining: mission.loopDuration,
    loopIndex: 0,
    maxLoops: mission.maxLoops,
    energy: 100,
    stabilityHp: 100,
    abilityTimer: 0,
    alertStage: 'NORMAL',
    suspicion: 0,
    carryingKeycard: null,
    objectivesDone: 0,
    objectivesTotal: 1,
    terminalsDone: 0,
    terminalsTotal: 0,
    paradoxes: 0,
    alarms: 0,
    concealed: false,
    cloakActive: false,
    anchorActive: false,
    contextPrompt: null,
    toolSlots: initialTools,
    banner: null,
    paradoxFreeze: false,
  });

  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const resultReportedRef = useRef(false);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      (containerRef.current || document.documentElement)
        .requestFullscreen?.()
        .catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Initialize simulation when mission or attemptKey changes
  useEffect(() => {
    soundEngine.unlock();
    soundEngine.setVolumes(saveData.settings.sfxVolume, saveData.settings.musicVolume);
    soundEngine.setMusicContext(mission.worldId, 'NORMAL', false);
    soundEngine.startMusic(mission.worldId);

    const sim = createInitialSimState(mission, mode, saveData);
    updateViewportSize(sim, window.innerWidth, window.innerHeight);
    simRef.current = sim;
    resultReportedRef.current = false;

    return () => {
      soundEngine.setMusicContext('menu', 'NORMAL', false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mission.id, mode, attemptKey]);

  // Responsive full-viewport canvas sizing
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      dprRef.current = dpr;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      if (simRef.current) {
        updateViewportSize(simRef.current, w, h);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Keyboard Listeners (WASD/Arrows, Shift, E/Space, Q, C, 1, 2, F, R, Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'Escape') {
        if (!simRef.current?.finished) {
          setPaused((p) => !p);
        }
        return;
      }
      if (pausedRef.current || simRef.current?.finished) return;

      if (code === 'KeyW' || code === 'ArrowUp') inputRef.current.up = true;
      if (code === 'KeyS' || code === 'ArrowDown') inputRef.current.down = true;
      if (code === 'KeyA' || code === 'ArrowLeft') inputRef.current.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') inputRef.current.right = true;
      if (code === 'KeyE' || code === 'Space') inputRef.current.interact = true;
      if (code === 'KeyQ') inputRef.current.ability = true;
      if (code === 'KeyC') inputRef.current.crouch = true;
      if (code === 'Digit1') inputRef.current.tool1 = true;
      if (code === 'Digit2') inputRef.current.tool2 = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') inputRef.current.sprint = true;

      if (code === 'KeyF' && simRef.current && !e.repeat) {
        triggerManualLockAndRewind(simRef.current);
      }
      if (code === 'KeyR' && simRef.current && !e.repeat) {
        triggerRetryCurrentLoop(simRef.current);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') inputRef.current.up = false;
      if (code === 'KeyS' || code === 'ArrowDown') inputRef.current.down = false;
      if (code === 'KeyA' || code === 'ArrowLeft') inputRef.current.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') inputRef.current.right = false;
      if (code === 'KeyE' || code === 'Space') inputRef.current.interact = false;
      if (code === 'KeyQ') inputRef.current.ability = false;
      if (code === 'KeyC') inputRef.current.crouch = false;
      if (code === 'Digit1') inputRef.current.tool1 = false;
      if (code === 'Digit2') inputRef.current.tool2 = false;
      if (code === 'ShiftLeft' || code === 'ShiftRight') inputRef.current.sprint = false;
    };

    const handleBlur = () => {
      inputRef.current = {
        up: false,
        down: false,
        left: false,
        right: false,
        interact: false,
        ability: false,
        sprint: false,
        crouch: false,
        tool1: false,
        tool2: false,
      };
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Main 60Hz Fixed-Timestep Loop + Full-Viewport Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let acc = 0;
    let hudCounter = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      const canvas = canvasRef.current;

      if (sim && !pausedRef.current && !sim.finished) {
        acc += dt;
        while (acc >= FIXED_DT) {
          stepSimulation(sim, inputRef.current);
          acc -= FIXED_DT;
          if (sim.finished) break;
        }
      }

      if (sim && canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderGameCanvas(ctx, sim, now, dprRef.current);
        }

        if (sim.finished && sim.result && !resultReportedRef.current) {
          resultReportedRef.current = true;
          setResult(sim.result);
          onMissionFinished(sim.result);
        }

        hudCounter++;
        if (hudCounter % 3 === 0 || sim.finished) {
          const reqObjs = sim.mission.objectives.filter((o) => o.requiredForWin);
          const reqTerms = sim.mission.terminals.filter((t) => t.isObjective);
          const cloakActive =
            (sim.abilityTimer > 0 && sim.characterId === 'shade') ||
            (sim.toolActiveTimers['temporal_cloak'] || 0) > 0;

          setHud({
            timeRemaining: Math.max(0, (sim.maxTicks - sim.tick) * FIXED_DT),
            loopIndex: sim.loopIndex,
            maxLoops: sim.mission.maxLoops,
            energy: sim.energy,
            stabilityHp: sim.stabilityHp,
            abilityTimer: sim.abilityTimer,
            alertStage: sim.alertStage,
            suspicion: sim.suspicion,
            carryingKeycard: sim.carryingKeycard,
            objectivesDone:
              reqObjs.filter((o) => sim.collectedObjectives.has(o.id)).length +
              reqTerms.filter((t) => sim.completedTerminals.has(t.id)).length,
            objectivesTotal: reqObjs.length + reqTerms.length,
            terminalsDone: sim.completedTerminals.size,
            terminalsTotal: sim.mission.terminals.length,
            paradoxes: sim.paradoxesThisAttempt,
            alarms: sim.alarmsTriggered,
            concealed: sim.concealed,
            cloakActive,
            anchorActive: sim.anchorTimer > 0,
            contextPrompt: sim.contextPrompt,
            toolSlots: sim.toolSlots.map((s) => ({
              id: s.id,
              chargesLeft: s.chargesLeft,
              cooldownTimer: s.cooldownTimer,
              activeTimer: s.activeTimer,
            })),
            banner: sim.statusBanner
              ? { text: sim.statusBanner.text, color: sim.statusBanner.color }
              : null,
            paradoxFreeze: sim.paradoxFreezeTimer > 0,
          });
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [onMissionFinished]);

  const pulseInput = (key: 'ability' | 'crouch' | 'tool1' | 'tool2') => {
    inputRef.current[key] = true;
    setTimeout(() => {
      inputRef.current[key] = false;
    }, 90);
  };

  const charDef =
    CHARACTERS.find((c) => c.id === saveData.selectedCharacter) || CHARACTERS[0];
  const world = WORLDS.find((w) => w.id === mission.worldId) || WORLDS[0];

  const hpSegments = Math.round((hud.stabilityHp / 100) * 10);
  const energySegments = Math.round((hud.energy / 100) * 10);

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 w-screen h-screen overflow-hidden bg-[#04070E] select-none ${
        hud.paradoxFreeze ? 'animate-paradox' : ''
      }`}
    >
      {/* FULL-VIEWPORT GAME WORLD CANVAS */}
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* TOP OVERLAY HUD BAR */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 p-3 md:p-4 flex flex-wrap items-start justify-between gap-3">
        {/* Top-Left: Mission Info & Primary Objective */}
        <div className="pointer-events-auto bg-[#070B14]/82 backdrop-blur-md border border-white/10 rounded-lg px-3.5 py-2 max-w-xs md:max-w-sm shadow-lg">
          <div className="flex items-center justify-between gap-3 text-[11px]">
            <span className="font-medium text-cyan-400 truncate">
              {world.name} · {mission.title}
            </span>
            <span className="font-mono text-slate-400 shrink-0">
              {mode.replace('_', ' ').toUpperCase()}
            </span>
          </div>
          <div className="text-xs text-slate-100 flex items-center gap-2 mt-1">
            <CheckCircle2
              className={`w-3.5 h-3.5 shrink-0 ${
                hud.objectivesDone >= hud.objectivesTotal
                  ? 'text-emerald-400'
                  : 'text-amber-400'
              }`}
            />
            <span className="truncate">{mission.primaryObjectiveText}</span>
            <span className="font-mono text-xs text-amber-300 tabular-nums shrink-0 ml-auto">
              {hud.objectivesDone}/{hud.objectivesTotal}
            </span>
          </div>
        </div>

        {/* Top-Center: 30.00s Chrono Clock + T1..T4 Timeline Track + Floating Banner */}
        <div className="pointer-events-none flex flex-col items-center gap-2">
          <div className="pointer-events-auto bg-[#070B14]/86 backdrop-blur-md border border-cyan-500/30 rounded-lg px-4 py-2 shadow-lg flex flex-col items-center">
            <div className="flex items-center gap-3.5">
              <div className="flex items-center gap-1.5">
                <Clock
                  className={`w-4 h-4 ${
                    hud.timeRemaining < 7 ? 'text-red-400' : 'text-cyan-400'
                  }`}
                />
                <span
                  className={`font-mono text-xl md:text-2xl font-bold tabular-nums tracking-tight ${
                    hud.timeRemaining < 7 ? 'text-red-400' : 'text-white'
                  }`}
                >
                  {hud.timeRemaining.toFixed(2)}s
                </span>
              </div>

              <div className="h-5 w-px bg-white/15" />

              <div className="flex items-center gap-1">
                {Array.from({ length: hud.maxLoops }).map((_, i) => {
                  const isActive = i === hud.loopIndex;
                  const isGhost = i < hud.loopIndex;
                  return (
                    <div
                      key={i}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold border ${
                        isActive
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : isGhost
                          ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                          : 'bg-slate-900/80 border-white/10 text-slate-500'
                      }`}
                    >
                      T{i + 1}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden mt-1.5">
              <div
                className={`h-full transition-none ${
                  hud.timeRemaining < 7 ? 'bg-red-500' : 'bg-cyan-400'
                }`}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (hud.timeRemaining / mission.loopDuration) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          {hud.banner && !hud.paradoxFreeze && (
            <div
              style={{ borderColor: hud.banner.color, color: hud.banner.color }}
              className="px-3.5 py-1 rounded bg-[#060A13]/90 backdrop-blur-sm border text-xs font-mono font-bold tracking-wider shadow-lg whitespace-nowrap"
            >
              {hud.banner.text}
            </div>
          )}

          {hud.contextPrompt && !hud.paradoxFreeze && (
            <div className="px-3 py-1 rounded bg-[#0B1120]/90 border border-cyan-400/40 text-[11px] font-mono text-cyan-200 shadow-md whitespace-nowrap">
              {hud.contextPrompt}
            </div>
          )}
        </div>

        {/* Top-Right: Security Alert + Keycard + Fullscreen + Pause */}
        <div className="pointer-events-auto bg-[#070B14]/82 backdrop-blur-md border border-white/10 rounded-lg px-3.5 py-2 flex items-center gap-3 shadow-lg">
          <div className="flex flex-col gap-1 min-w-[130px]">
            <div className="flex items-center gap-1.5">
              {hud.alertStage === 'LOCKDOWN' ? (
                <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
              ) : hud.alertStage === 'SUSPICIOUS' ? (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span
                className={`text-xs font-mono font-bold ${
                  hud.alertStage === 'LOCKDOWN'
                    ? 'text-red-400'
                    : hud.alertStage === 'SUSPICIOUS'
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              >
                {hud.alertStage}
              </span>
              {hud.carryingKeycard && (
                <span className="flex items-center gap-1 text-[11px] font-mono text-amber-300 ml-auto">
                  <KeyRound className="w-3 h-3" />
                  {hud.carryingKeycard.toUpperCase()}
                </span>
              )}
            </div>
            <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
              <div
                className={`h-full ${
                  hud.alertStage === 'LOCKDOWN'
                    ? 'bg-red-500'
                    : hud.alertStage === 'SUSPICIOUS'
                    ? 'bg-amber-400'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, hud.suspicion)}%` }}
              />
            </div>
          </div>

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="p-2 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-white/10 text-slate-200 transition-colors"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          <button
            onClick={() => setPaused(true)}
            className="px-3 py-2 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Pause className="w-3.5 h-3.5" />
            Pause
          </button>
        </div>
      </div>

      {/* BOTTOM OVERLAY HUD BAR */}
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-20 p-3 md:p-4 flex flex-wrap items-end justify-between gap-3">
        {/* Bottom-Left: Operative Status, STAB/SYNC & Active Stealth Effects */}
        <div className="pointer-events-auto bg-[#070B14]/82 backdrop-blur-md border border-white/10 rounded-lg px-3.5 py-2.5 flex items-center gap-4 shadow-lg">
          <div className="flex flex-col">
            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-300">
              <span>
                {charDef.name} · {charDef.codename}
              </span>
              {hud.concealed && (
                <span className="flex items-center gap-1 text-cyan-300 font-mono">
                  <EyeOff className="w-3 h-3" />
                  HIDDEN
                </span>
              )}
              {hud.cloakActive && (
                <span className="flex items-center gap-1 text-purple-300 font-mono">
                  <Shield className="w-3 h-3" />
                  CLOAK
                </span>
              )}
              {hud.anchorActive && (
                <span className="flex items-center gap-1 text-pink-300 font-mono">
                  <Anchor className="w-3 h-3" />
                  ANCHOR
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 mt-1.5">
              <span className="text-[10px] font-mono text-red-400 w-9">STAB</span>
              <div className="flex items-center gap-1">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`w-3 h-2 rounded-[2px] ${
                      idx < hpSegments ? 'bg-red-500' : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 mt-1">
              <span className="text-[10px] font-mono text-cyan-400 w-9">SYNC</span>
              <div className="flex items-center gap-1">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`w-3 h-2 rounded-[2px] ${
                      idx < energySegments ? 'bg-cyan-400' : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="hidden lg:flex flex-col text-[11px] text-slate-400 border-l border-white/10 pl-3.5 font-mono tabular-nums">
            <span>
              Paradoxes: <strong className="text-white">{hud.paradoxes}</strong> · Alarms:{' '}
              <strong className="text-white">{hud.alarms}</strong>
            </span>
            <span className="text-slate-400 mt-0.5">
              WASD Move · Shift Sprint
            </span>
          </div>
        </div>

        {/* Bottom-Right: Equipment Tools [1]/[2], Ability [Q], Cover [C], Hack [E], Lock [F], Retry [R] */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 md:gap-2">
          {hud.toolSlots.map((slot, idx) => {
            const def =
              EQUIPMENT_CATALOG.find((e) => e.id === slot.id) || EQUIPMENT_CATALOG[0];
            const onCooldown = slot.cooldownTimer > 0;
            const outOfCharges = slot.chargesLeft === 0;
            const activeNow = slot.activeTimer > 0;

            return (
              <button
                key={`${slot.id}-${idx}`}
                disabled={onCooldown || outOfCharges}
                onClick={() => pulseInput(idx === 0 ? 'tool1' : 'tool2')}
                title={`${def.name}: ${def.description}`}
                className={`px-2.5 py-2 rounded-lg border flex items-center gap-2 text-xs font-medium transition-colors backdrop-blur-md ${
                  activeNow
                    ? 'bg-cyan-500/25 border-cyan-400 text-white'
                    : onCooldown || outOfCharges
                    ? 'bg-[#070B14]/75 border-white/10 text-slate-500 cursor-not-allowed'
                    : 'bg-[#070B14]/88 border-white/15 hover:border-cyan-400/60 text-slate-100'
                }`}
              >
                <span
                  style={{ backgroundColor: def.color }}
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                />
                <div className="text-left leading-tight">
                  <div className="font-mono text-[10px] text-slate-400">
                    [{idx + 1}] {onCooldown ? `${slot.cooldownTimer.toFixed(0)}s` : `x${slot.chargesLeft}`}
                  </div>
                  <div className="whitespace-nowrap">{def.shortName}</div>
                </div>
              </button>
            );
          })}

          <button
            onClick={() => pulseInput('ability')}
            title={charDef.abilityDesc}
            className={`px-2.5 py-2 rounded-lg border flex items-center gap-2 text-xs font-medium transition-colors backdrop-blur-md ${
              hud.abilityTimer > 0
                ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                : 'bg-[#070B14]/88 border-white/15 hover:border-cyan-400/60 text-slate-200'
            }`}
          >
            <Zap className="w-4 h-4 text-cyan-400" />
            <div className="text-left leading-tight">
              <div className="font-mono text-[10px] text-slate-400">[Q]</div>
              <div className="whitespace-nowrap">{charDef.abilityName}</div>
            </div>
          </button>

          <button
            onClick={() => pulseInput('crouch')}
            title="Take or exit cover near props/crates"
            className={`px-2.5 py-2 rounded-lg border flex items-center gap-2 text-xs font-medium transition-colors backdrop-blur-md ${
              hud.concealed
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : 'bg-[#070B14]/88 border-white/15 hover:border-emerald-400/60 text-slate-200'
            }`}
          >
            <EyeOff className="w-4 h-4 text-emerald-400" />
            <div className="text-left leading-tight">
              <div className="font-mono text-[10px] text-slate-400">[C]</div>
              <div className="whitespace-nowrap">Cover</div>
            </div>
          </button>

          <button
            onMouseDown={() => (inputRef.current.interact = true)}
            onMouseUp={() => (inputRef.current.interact = false)}
            onMouseLeave={() => (inputRef.current.interact = false)}
            onTouchStart={() => (inputRef.current.interact = true)}
            onTouchEnd={() => (inputRef.current.interact = false)}
            className="px-2.5 py-2 rounded-lg bg-[#070B14]/88 backdrop-blur-md border border-white/15 hover:border-emerald-400/60 text-slate-200 flex items-center gap-2 text-xs font-medium transition-colors"
          >
            <Cpu className="w-4 h-4 text-emerald-400" />
            <div className="text-left leading-tight">
              <div className="font-mono text-[10px] text-slate-400">[E]</div>
              <div className="whitespace-nowrap">Hack</div>
            </div>
          </button>

          <button
            onClick={() => simRef.current && triggerManualLockAndRewind(simRef.current)}
            className="px-2.5 py-2 rounded-lg bg-[#070B14]/88 backdrop-blur-md border border-white/15 hover:border-purple-400/60 text-slate-200 flex items-center gap-2 text-xs font-medium transition-colors"
          >
            <FastForward className="w-4 h-4 text-purple-400" />
            <div className="text-left leading-tight">
              <div className="font-mono text-[10px] text-slate-400">[F]</div>
              <div className="whitespace-nowrap">Lock Echo</div>
            </div>
          </button>

          <button
            onClick={() => simRef.current && triggerRetryCurrentLoop(simRef.current)}
            className="px-2.5 py-2 rounded-lg bg-[#070B14]/88 backdrop-blur-md border border-white/15 hover:border-amber-400/60 text-slate-200 flex items-center gap-2 text-xs font-medium transition-colors"
          >
            <RotateCcw className="w-4 h-4 text-amber-400" />
            <div className="text-left leading-tight">
              <div className="font-mono text-[10px] text-slate-400">[R]</div>
              <div className="whitespace-nowrap">Retry</div>
            </div>
          </button>
        </div>
      </div>

      {/* PAUSE MODAL */}
      {paused && !result && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0B1120] border border-white/15 rounded-xl p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <h2 className="font-display text-xl font-bold text-white">Mission Paused</h2>
              <span className="text-xs font-mono text-cyan-400">
                Timeline {hud.loopIndex + 1}/{hud.maxLoops}
              </span>
            </div>

            {pauseTab === 'menu' && (
              <div className="flex flex-col gap-2.5">
                <button
                  onClick={() => setPaused(false)}
                  className="w-full py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  Resume Mission
                </button>
                <button
                  onClick={() => {
                    setResult(null);
                    setPaused(false);
                    setPauseTab('menu');
                    setAttemptKey((k) => k + 1);
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium text-sm"
                >
                  Restart Mission (Clear All Echoes)
                </button>
                <button
                  onClick={() => setPauseTab('controls')}
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium text-sm"
                >
                  Controls
                </button>
                <button
                  onClick={() => setPauseTab('settings')}
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium text-sm"
                >
                  Settings
                </button>
                <button
                  onClick={onExitToMenu}
                  className="w-full py-2.5 px-4 rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10 font-medium text-sm mt-1"
                >
                  Return to Menu
                </button>
              </div>
            )}

            {pauseTab === 'controls' && (
              <div className="space-y-2.5 text-sm text-slate-300">
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span>Move</span>
                  <span className="font-mono text-cyan-300">W A S D / Arrows</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span>Hold to Hack Terminal</span>
                  <span className="font-mono text-cyan-300">E or Space</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span>Take / Exit Cover</span>
                  <span className="font-mono text-cyan-300">C</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span>Equipped Field Tools</span>
                  <span className="font-mono text-cyan-300">1 / 2</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span>Crew Special Ability</span>
                  <span className="font-mono text-cyan-300">Q</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span>Lock Echo & Start Next Loop</span>
                  <span className="font-mono text-cyan-300">F</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-1.5">
                  <span>Restart Current Loop Only</span>
                  <span className="font-mono text-cyan-300">R</span>
                </div>
                <div className="flex justify-between pb-2">
                  <span>Tactical Sprint</span>
                  <span className="font-mono text-cyan-300">Shift</span>
                </div>
                <button
                  onClick={() => setPauseTab('menu')}
                  className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium"
                >
                  Back
                </button>
              </div>
            )}

            {pauseTab === 'settings' && (
              <div className="space-y-4 text-sm">
                <div>
                  <div className="flex justify-between text-xs text-slate-300 mb-1">
                    <span className="flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5" /> SFX Volume
                    </span>
                    <span className="font-mono">
                      {Math.round(saveData.settings.sfxVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={saveData.settings.sfxVolume}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onUpdateSettings({ sfxVolume: v });
                      soundEngine.setVolumes(v, saveData.settings.musicVolume);
                    }}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>Music Volume</span>
                    <span className="font-mono">
                      {Math.round(saveData.settings.musicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={saveData.settings.musicVolume}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onUpdateSettings({ musicVolume: v });
                      soundEngine.setVolumes(saveData.settings.sfxVolume, v);
                    }}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                  <span>Screen Shake</span>
                  <input
                    type="checkbox"
                    checked={saveData.settings.screenShake}
                    onChange={(e) => onUpdateSettings({ screenShake: e.target.checked })}
                    className="accent-cyan-400 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                  <span>Show Ghost Paths</span>
                  <input
                    type="checkbox"
                    checked={saveData.settings.showGhostPaths}
                    onChange={(e) => onUpdateSettings({ showGhostPaths: e.target.checked })}
                    className="accent-cyan-400 w-4 h-4"
                  />
                </label>
                <button
                  onClick={() => setPauseTab('menu')}
                  className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium"
                >
                  Back
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MISSION COMPLETE / FAILED OVERLAY */}
      {result && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#0B1120] border border-white/15 rounded-xl p-6 shadow-2xl">
            {result.success ? (
              <>
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <div className="text-xs font-mono text-emerald-400">
                      EXTRACTION CONFIRMED
                    </div>
                    <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                      {mission.title} Complete
                    </h2>
                  </div>
                  <div className="w-14 h-14 rounded-lg bg-amber-500/15 border border-amber-400/40 flex flex-col items-center justify-center">
                    <span className="text-[10px] font-mono text-amber-300">GRADE</span>
                    <span className="font-display text-2xl font-extrabold text-amber-400 leading-none">
                      {result.grade}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 py-4">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`w-9 h-9 ${
                        s <= result.stars
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-4 gap-2 text-center bg-slate-900/80 border border-white/10 rounded-lg p-3 mb-4">
                  <div>
                    <div className="text-[11px] text-slate-400">Score</div>
                    <div className="font-mono font-bold text-white tabular-nums">
                      {result.score}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Credits</div>
                    <div className="font-mono font-bold text-amber-400 tabular-nums">
                      +{result.creditsEarned}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">XP</div>
                    <div className="font-mono font-bold text-cyan-400 tabular-nums">
                      +{result.xpEarned}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Shards</div>
                    <div className="font-mono font-bold text-purple-400 tabular-nums">
                      +{result.shardsEarned}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 mb-4">
                  {mission.secondaryObjectives.map((sec) => {
                    const done = result.secondaryCompleted.includes(sec.id);
                    return (
                      <div
                        key={sec.id}
                        className="flex items-center justify-between text-xs px-3 py-1.5 rounded bg-slate-900/50 border border-white/5"
                      >
                        <span className={done ? 'text-slate-100' : 'text-slate-500'}>
                          {sec.label}
                        </span>
                        <span
                          className={`font-mono font-semibold ${
                            done ? 'text-emerald-400' : 'text-slate-600'
                          }`}
                        >
                          {done ? 'CLEARED' : 'MISSED'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {result.newUnlocks.length > 0 && (
                  <div className="mb-4 p-3 rounded-lg bg-purple-500/15 border border-purple-400/30 text-xs text-purple-200 flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">New Unlocks</div>
                      <div>{result.newUnlocks.join(' · ')}</div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5">
                  {hasNextMission && onNextMission && (
                    <button
                      onClick={onNextMission}
                      className="flex-1 py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm whitespace-nowrap"
                    >
                      Next Mission
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setResult(null);
                      setPaused(false);
                      setPauseTab('menu');
                      setAttemptKey((k) => k + 1);
                    }}
                    className="py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium text-sm whitespace-nowrap"
                  >
                    Replay
                  </button>
                  <button
                    onClick={onExitToMenu}
                    className="py-2.5 px-4 rounded-lg border border-white/15 hover:bg-white/5 text-slate-200 font-medium text-sm whitespace-nowrap"
                  >
                    Campaign
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 border-b border-white/10 pb-4 mb-4">
                  <div className="w-11 h-11 rounded-lg bg-red-500/15 border border-red-500/40 flex items-center justify-center">
                    <ShieldAlert className="w-6 h-6 text-red-400" />
                  </div>
                  <div>
                    <div className="text-xs font-mono text-red-400">HEIST COMPROMISED</div>
                    <h2 className="font-display text-2xl font-bold text-white">
                      Mission Failed
                    </h2>
                  </div>
                </div>

                <p className="text-sm text-slate-300 bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-5">
                  {result.reason}
                </p>

                <div className="flex items-center justify-between text-xs text-slate-400 mb-5 px-1">
                  <span className="flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-amber-400" /> Consolation Payout: +25 Credits
                  </span>
                  <span className="font-mono">Loops Used: {result.loopsUsed}</span>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setResult(null);
                      setPaused(false);
                      setPauseTab('menu');
                      setAttemptKey((k) => k + 1);
                    }}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm"
                  >
                    Retry Mission
                  </button>
                  <button
                    onClick={onExitToMenu}
                    className="py-2.5 px-4 rounded-lg border border-white/15 hover:bg-white/5 text-slate-200 font-medium text-sm"
                  >
                    Return
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
