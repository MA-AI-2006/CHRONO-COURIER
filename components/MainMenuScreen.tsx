'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Award,
  BookOpen,
  Compass,
  Cpu,
  Flame,
  HelpCircle,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ACHIEVEMENTS, CHARACTERS } from '@/lib/crewData';
import { CAMPAIGN_MISSIONS } from '@/lib/missions';
import { soundEngine } from '@/lib/sound';
import { AppScreen, SaveData } from '@/lib/types';
import { MainMenuCanvas } from './MainMenuCanvas';

interface MainMenuScreenProps {
  saveData: SaveData;
  confirmNewGame: boolean;
  onCancelNewGame: () => void;
  onContinue: () => void;
  onNewGame: () => void;
  onNavigate: (screen: AppScreen) => void;
}

export function MainMenuScreen({
  saveData,
  confirmNewGame,
  onCancelNewGame,
  onContinue,
  onNewGame,
  onNavigate,
}: MainMenuScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [ambientPlaying, setAmbientPlaying] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);

  const completedCount = Object.values(saveData.missionProgress).filter((p) => p.completed).length;
  const nextMission =
    CAMPAIGN_MISSIONS.find((m) => !saveData.missionProgress[m.id]?.completed) ||
    CAMPAIGN_MISSIONS[CAMPAIGN_MISSIONS.length - 1];
  const activeCharacter =
    CHARACTERS.find((c) => c.id === saveData.selectedCharacter)?.name || 'Nova';

  useEffect(() => {
    if (!showHowToPlay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowHowToPlay(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showHowToPlay]);

  const handleNav = (target: AppScreen, startMenuMusic = false) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    if (startMenuMusic) {
      soundEngine.startMusic('menu');
    }
    onNavigate(target);
  };

  const toggleAmbientAudio = () => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    if (ambientPlaying) {
      soundEngine.stopMusic();
      setAmbientPlaying(false);
    } else {
      soundEngine.setVolumes(saveData.settings.sfxVolume, saveData.settings.musicVolume);
      soundEngine.startMusic('menu');
      setAmbientPlaying(true);
    }
  };

  const secondaryModules: Array<{
    id: string;
    label: string;
    icon: React.ReactNode;
    accentClass: string;
    onClick: () => void;
  }> = [
    {
      id: 'campaign',
      label: 'Campaign',
      icon: <Compass className="w-4 h-4 text-cyan-400" />,
      accentClass: 'group-hover:border-cyan-400/80 group-hover:text-cyan-200',
      onClick: () => handleNav('world_map', true),
    },
    {
      id: 'special_modes',
      label: 'Special Modes',
      icon: <Flame className="w-4 h-4 text-amber-400" />,
      accentClass: 'group-hover:border-amber-400/80 group-hover:text-amber-200',
      onClick: () => handleNav('special_modes'),
    },
    {
      id: 'crew',
      label: 'Crew',
      icon: <Users className="w-4 h-4 text-emerald-400" />,
      accentClass: 'group-hover:border-emerald-400/80 group-hover:text-emerald-200',
      onClick: () => handleNav('crew_room'),
    },
    {
      id: 'upgrades',
      label: 'Upgrades',
      icon: <Cpu className="w-4 h-4 text-sky-400" />,
      accentClass: 'group-hover:border-sky-400/80 group-hover:text-sky-200',
      onClick: () => handleNav('upgrade_lab'),
    },
    {
      id: 'collectibles',
      label: 'Collectibles',
      icon: <BookOpen className="w-4 h-4 text-amber-300" />,
      accentClass: 'group-hover:border-amber-300/80 group-hover:text-amber-100',
      onClick: () => handleNav('collectibles'),
    },
    {
      id: 'achievements',
      label: 'Achievements',
      icon: <Trophy className="w-4 h-4 text-amber-400" />,
      accentClass: 'group-hover:border-amber-400/80 group-hover:text-amber-200',
      onClick: () => handleNav('achievements'),
    },
    {
      id: 'how_to_play',
      label: 'How to Play',
      icon: <HelpCircle className="w-4 h-4 text-cyan-300" />,
      accentClass: 'group-hover:border-cyan-300/80 group-hover:text-cyan-100',
      onClick: () => {
        soundEngine.unlock();
        soundEngine.playUiClick();
        setShowHowToPlay(true);
      },
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <SettingsIcon className="w-4 h-4 text-slate-300" />,
      accentClass: 'group-hover:border-slate-400/80 group-hover:text-white',
      onClick: () => handleNav('settings'),
    },
  ];

  return (
    <main className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between">
      {/* Untouched autonomous live 2D game-world diorama */}
      <MainMenuCanvas />

      {/* TOP PERIMETER: Compact Game Logo Integrated at Upper-Left (keeps center arena & top-right loop timer open) */}
      <motion.header
        initial={prefersReducedMotion ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.25 }}
        className="relative z-10 flex flex-wrap items-start justify-between gap-4 px-5 sm:px-8 pt-5 sm:pt-6 pr-5 sm:pr-60"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-3">
            <h1 className="relative font-display font-extrabold uppercase tracking-[0.09em] text-2xl sm:text-3xl md:text-[2.15rem] leading-none text-white select-none">
              <span className="text-slate-100">CHRONO</span>
              <span className="text-cyan-300">-COURIER</span>
              <motion.span
                aria-hidden="true"
                initial={prefersReducedMotion ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.75, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute left-0 right-0 -bottom-1 h-[2px] origin-left bg-gradient-to-r from-cyan-400 via-amber-300 to-transparent"
              />
            </h1>

            <button
              type="button"
              onClick={toggleAmbientAudio}
              aria-label={ambientPlaying ? 'Mute menu audio' : 'Enable menu audio'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#080D17]/80 hover:bg-[#111A2B] border border-slate-700/70 hover:border-cyan-400/60 text-[10px] font-mono uppercase tracking-wider text-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            >
              {ambientPlaying ? (
                <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span className="hidden sm:inline">{ambientPlaying ? 'Audio On' : 'Audio'}</span>
            </button>
          </div>

          <p className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.24em] text-amber-300/95">
            30 Seconds. Infinite Attempts.
          </p>
        </div>
      </motion.header>

      {/* CENTER STAGE: Intentionally wide-open so the autonomous facility, ghosts & lasers remain the visual star */}
      <div className="flex-1 min-h-[24vh]" aria-hidden="true" />

      {/* LOWER PERIMETER COMMAND CONSOLE: Mission Status + Continue/New Game + All 8 Facility Modules */}
      <motion.section
        aria-label="Command Console"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full bg-gradient-to-t from-[#04070E]/95 via-[#060B15]/88 to-transparent pt-10 pb-5 sm:pb-6 px-4 sm:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-3">
          {/* Upper Console Bar: Mission Status Readout + Primary Deployment Controls (Continue & New Game) */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 border-b border-white/10 pb-3">
            {/* Compact Mission Status Interface */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono text-slate-300">
              <div className="flex items-center gap-2 text-cyan-300 uppercase tracking-wider">
                <span className="h-2 w-2 bg-cyan-400" aria-hidden="true" />
                <span>Next Target:</span>
                <span className="text-white font-bold">
                  M{String(nextMission.number).padStart(2, '0')} · {nextMission.title}
                </span>
              </div>

              <span aria-hidden="true" className="hidden sm:inline text-slate-700">
                |
              </span>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 tabular-nums">
                <span>
                  Operative: <span className="text-slate-100">{activeCharacter}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  {saveData.credits} Credits
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Achievements:{' '}
                  <span className="text-slate-200">
                    {saveData.unlockedAchievements.length}/{ACHIEVEMENTS.length}
                  </span>
                </span>
              </div>
            </div>

            {/* Primary Actions: CONTINUE & NEW GAME */}
            <div className="flex flex-wrap items-center gap-2.5">
              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                onClick={onContinue}
                style={{
                  clipPath:
                    'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)',
                }}
                className="group relative inline-flex items-center gap-3.5 px-6 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-extrabold text-sm tracking-[0.12em] uppercase transition-colors shadow-[0_0_24px_rgba(34,211,238,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Play className="w-4 h-4 fill-slate-950 text-slate-950" />
                <span>Continue</span>
                <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 bg-slate-950/15 tabular-nums">
                  {completedCount}/25
                </span>
              </motion.button>

              <div className="inline-flex items-center gap-1.5">
                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                  onClick={onNewGame}
                  style={{
                    clipPath:
                      'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)',
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 border font-display font-bold text-xs sm:text-sm tracking-[0.1em] uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    confirmNewGame
                      ? 'bg-rose-950/90 border-rose-400 text-rose-100'
                      : 'bg-[#0C1320]/90 hover:bg-[#152033] border-slate-600/80 hover:border-amber-400/70 text-slate-100'
                  }`}
                >
                  <RotateCcw
                    className={`w-3.5 h-3.5 ${
                      confirmNewGame ? 'text-rose-300' : 'text-amber-400'
                    }`}
                  />
                  <span>{confirmNewGame ? 'Confirm Reset?' : 'New Game'}</span>
                </motion.button>

                {confirmNewGame && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      onCancelNewGame();
                    }}
                    className="px-2.5 py-2 text-[11px] font-mono uppercase tracking-wider text-slate-300 hover:text-white bg-[#0A101B] border border-white/15 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Lower Console Rail: All Remaining 8 Navigation Destinations Clearly Accessible */}
          <nav
            aria-label="Facility Operations Menu"
            className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2"
          >
            {secondaryModules.map((mod) => (
              <motion.button
                key={mod.id}
                type="button"
                whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                onClick={mod.onClick}
                className={`group relative flex items-center justify-center sm:justify-start gap-2.5 px-3 py-2.5 min-h-[44px] bg-[#0A101B]/85 hover:bg-[#111A2C] border border-slate-800/90 text-slate-200 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${mod.accentClass}`}
              >
                {/* Top animated temporal highlight edge */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 group-hover:scale-x-100 group-focus-visible:scale-x-100 transition-transform duration-200 bg-gradient-to-r from-cyan-400 to-amber-300"
                />
                <span className="shrink-0 transition-transform duration-200 group-hover:scale-110">
                  {mod.icon}
                </span>
                <span className="font-display font-semibold text-xs tracking-[0.06em] uppercase truncate">
                  {mod.label}
                </span>
              </motion.button>
            ))}
          </nav>
        </div>
      </motion.section>

      {/* HOW TO PLAY Tactical Briefing Overlay (keeps live animated facility running behind) */}
      {showHowToPlay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-to-play-title"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-xl bg-[#0A101B] border border-cyan-500/40 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.24em] text-cyan-400">
                  Field Manual
                </div>
                <h2
                  id="how-to-play-title"
                  className="font-display text-xl font-bold text-white tracking-wide"
                >
                  HOW CHRONO-COURIER WORKS
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setShowHowToPlay(false);
                }}
                aria-label="Close How to Play"
                className="p-1.5 text-slate-400 hover:text-white border border-white/10 hover:border-white/30 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-relaxed">
              <div className="p-3.5 bg-[#0F1726] border border-white/10 space-y-1">
                <div className="font-mono font-bold text-cyan-300 uppercase">
                  1. 30-Second Loops
                </div>
                <p className="text-slate-300">
                  Every attempt lasts 30 seconds. When the timer expires or you trigger a
                  rewind, time resets and your previous route plays back as a Ghost Clone.
                </p>
              </div>
              <div className="p-3.5 bg-[#0F1726] border border-white/10 space-y-1">
                <div className="font-mono font-bold text-amber-300 uppercase">
                  2. Cooperate With Yourself
                </div>
                <p className="text-slate-300">
                  Up to four versions of you act together. Have T-1 hold a pressure plate or
                  hack a terminal so T-2 or T-3 can slip past lasers and vault doors.
                </p>
              </div>
              <div className="p-3.5 bg-[#0F1726] border border-white/10 space-y-1">
                <div className="font-mono font-bold text-rose-300 uppercase">
                  3. Avoid Paradoxes
                </div>
                <p className="text-slate-300">
                  Never collide directly with your past self or allow guards and cameras to
                  spot any active version of you.
                </p>
              </div>
              <div className="p-3.5 bg-[#0F1726] border border-white/10 space-y-1">
                <div className="font-mono font-bold text-emerald-300 uppercase">
                  4. Controls
                </div>
                <p className="text-slate-300">
                  Move with <span className="font-mono text-white">WASD / Arrows</span>,
                  interact with <span className="font-mono text-white">E</span>, trigger
                  operative skill with <span className="font-mono text-white">Q</span>, and
                  manual rewind with <span className="font-mono text-white">R</span>.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setShowHowToPlay(false);
                }}
                className="px-4 py-2 text-xs font-mono uppercase tracking-wider text-slate-300 hover:text-white border border-white/15"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowHowToPlay(false);
                  onContinue();
                }}
                className="px-5 py-2 text-xs font-display font-bold uppercase tracking-wider bg-cyan-500 hover:bg-cyan-400 text-slate-950"
              >
                Deploy Now
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </main>
  );
}
