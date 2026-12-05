'use client';

import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  BookOpen,
  Compass,
  Cpu,
  Flame,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Trophy,
  Users,
} from 'lucide-react';
import { ACHIEVEMENTS, CHARACTERS, WORLDS } from '@/lib/crewData';
import { CAMPAIGN_MISSIONS, getMissionsForWorld } from '@/lib/missions';
import { soundEngine } from '@/lib/sound';
import { loadSaveData, persistSaveData, resetSaveData } from '@/lib/storage';
import {
  AppScreen,
  CharacterId,
  DialogueLine,
  GameMode,
  MissionDef,
  MissionRunResult,
  SaveData,
  WorldId,
} from '@/lib/types';
import { GameScreen } from './GameScreen';
import { MainMenuCanvas } from './MainMenuCanvas';
import {
  AchievementsScreen,
  BriefingScreen,
  CollectiblesScreen,
  CrewRoomScreen,
  MissionSelectScreen,
  SettingsScreen,
  SpecialModesScreen,
  StorySequenceModal,
  UpgradeLabScreen,
  WorldMapScreen,
} from './MetaScreens';

const emptySubscribe = () => () => {};

export function ChronoCourierApp() {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [saveOverride, setSaveOverride] = useState<SaveData | null>(null);
  const saveData = hydrated ? (saveOverride ?? loadSaveData()) : null;
  const setSaveData = setSaveOverride;

  const [screen, setScreen] = useState<AppScreen>('main_menu');
  const [selectedWorld, setSelectedWorld] = useState<WorldId>('world1');
  const [activeMission, setActiveMission] = useState<MissionDef>(CAMPAIGN_MISSIONS[0]);
  const [activeMode, setActiveMode] = useState<GameMode>('campaign');
  const [postStoryLines, setPostStoryLines] = useState<DialogueLine[] | null>(null);
  const [confirmNewGame, setConfirmNewGame] = useState(false);

  useEffect(() => {
    if (saveData) {
      soundEngine.setVolumes(saveData.settings.sfxVolume, saveData.settings.musicVolume);
    }
  }, [saveData]);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSaveOverride((prev) => {
      const base = prev ?? loadSaveData();
      const next = updater(base);
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleContinue = () => {
    if (!saveData) return;
    soundEngine.unlock();
    soundEngine.playUiClick();
    soundEngine.startMusic('menu');
    const nextMission =
      CAMPAIGN_MISSIONS.find((m) => !saveData.missionProgress[m.id]?.completed) ||
      CAMPAIGN_MISSIONS[CAMPAIGN_MISSIONS.length - 1];
    setActiveMission(nextMission);
    setActiveMode('campaign');
    setSelectedWorld(nextMission.worldId);
    setScreen('briefing');
  };

  const handleNewGame = () => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    if (saveData && saveData.stats.totalCompleted > 0 && !confirmNewGame) {
      setConfirmNewGame(true);
      return;
    }
    const fresh = resetSaveData();
    setSaveData(fresh);
    setConfirmNewGame(false);
    setActiveMission(CAMPAIGN_MISSIONS[0]);
    setActiveMode('campaign');
    setSelectedWorld('world1');
    setScreen('briefing');
  };

  const handleMissionFinished = useCallback(
    (res: MissionRunResult) => {
      const mDef = activeMission;
      let triggeredStory: DialogueLine[] | null = null;

      updateSave((prev) => {
        const next: SaveData = structuredClone(prev);
        next.hasStarted = true;
        next.stats.totalAttempts += 1;
        next.stats.totalParadoxes += res.paradoxesThisAttempt;
        next.credits += res.creditsEarned;
        next.xp += res.xpEarned;
        next.chronoShards += res.shardsEarned;

        if (!res.success) {
          return next;
        }

        next.stats.totalCompleted += 1;
        if (res.alarmsTriggered === 0) {
          next.stats.silentMissionsCount += 1;
        }

        // Collectibles
        for (const cid of res.collectiblesFound) {
          if (!next.collectedIds.includes(cid)) {
            next.collectedIds.push(cid);
            const colMeta = mDef.collectibles.find((c) => c.id === cid);
            if (colMeta?.kind === 'cosmetic_token') {
              next.cosmeticTokens += 1;
            }
          }
        }
        next.stats.totalArtifacts = next.collectedIds.length;

        // Mode-specific tracking
        if (res.mode === 'campaign' || res.mode === 'time_attack' || res.mode === 'perfect_heist') {
          const old = next.missionProgress[mDef.id];
          const firstClear = !old?.completed;
          const mergedSecondary = Array.from(
            new Set([...(old?.completedSecondaryIds || []), ...res.secondaryCompleted])
          );
          next.missionProgress[mDef.id] = {
            completed: true,
            stars: Math.max(old?.stars || 0, res.stars),
            bestScore: Math.max(old?.bestScore || 0, res.score),
            bestTimeRemaining: Math.max(old?.bestTimeRemaining || 0, res.timeRemaining),
            bestLoopsUsed: old?.bestLoopsUsed
              ? Math.min(old.bestLoopsUsed, res.loopsUsed)
              : res.loopsUsed,
            completedSecondaryIds: mergedSecondary,
          };

          if (firstClear && mDef.storyAfter) {
            triggeredStory = mDef.storyAfter;
          }
        }

        if (res.mode === 'time_attack') {
          const oldRec = next.timeAttackRecords[mDef.id];
          if (!oldRec || res.score > oldRec.score) {
            next.timeAttackRecords[mDef.id] = {
              score: res.score,
              timeRemaining: res.timeRemaining,
              loops: res.loopsUsed,
            };
          }
        } else if (res.mode === 'endless_paradox') {
          const floorNum = mDef.number - 400;
          next.endlessBestFloor = Math.max(next.endlessBestFloor, floorNum);
        } else if (res.mode === 'puzzle_lab') {
          if (!next.puzzleLabCompleted.includes(mDef.id)) {
            next.puzzleLabCompleted.push(mDef.id);
          }
        } else if (res.mode === 'ghost_challenge') {
          if (!next.ghostChallengeCompleted.includes(mDef.id)) {
            next.ghostChallengeCompleted.push(mDef.id);
          }
        } else if (res.mode === 'daily_heist') {
          const today = new Date().toISOString().slice(0, 10);
          if (!next.dailyHeistCompletedDates.includes(today)) {
            next.dailyHeistCompletedDates.push(today);
          }
        }

        // Character unlocks from campaign progression
        if (next.missionProgress['m05']?.completed && !next.unlockedCharacters.includes('echo')) {
          next.unlockedCharacters.push('echo');
          res.newUnlocks.push('Operative Unlocked: Echo');
        }
        if (next.missionProgress['m10']?.completed && !next.unlockedCharacters.includes('rook')) {
          next.unlockedCharacters.push('rook');
          res.newUnlocks.push('Operative Unlocked: Rook');
        }

        // Achievement Checks
        const grantAch = (achId: string) => {
          if (next.unlockedAchievements.includes(achId)) return;
          const def = ACHIEVEMENTS.find((a) => a.id === achId);
          if (!def) return;
          next.unlockedAchievements.push(achId);
          next.credits += def.rewardCredits;
          next.chronoShards += def.rewardShards;
          res.newUnlocks.push(`Achievement: ${def.title}`);
        };

        grantAch('first_loop');
        if (res.loopsUsed >= 3) grantAch('ghost_protocol');
        if (res.paradoxesThisAttempt === 0) grantAch('perfect_timing');
        if (res.loopsUsed >= 4) grantAch('four_of_a_kind');
        if (res.timeRemaining >= 10) grantAch('time_is_money');
        if (next.stats.silentMissionsCount >= 5) grantAch('silent_operator');

        const anyWorldDone = WORLDS.some((w) =>
          getMissionsForWorld(w.id).every((m) => next.missionProgress[m.id]?.completed)
        );
        if (anyWorldDone) grantAch('master_thief');

        const allDone = CAMPAIGN_MISSIONS.every(
          (m) => next.missionProgress[m.id]?.completed
        );
        if (allDone) grantAch('chrono_master');

        return next;
      });

      if (triggeredStory) {
        setPostStoryLines(triggeredStory);
      }
    },
    [activeMission, updateSave]
  );

  if (!saveData) {
    return (
      <div className="min-h-screen w-full bg-[#060A13] flex items-center justify-center text-sm font-mono text-cyan-400">
        INITIALIZING CHRONO CORE...
      </div>
    );
  }

  const nextCampaignMission =
    activeMode === 'campaign'
      ? CAMPAIGN_MISSIONS.find((m) => m.number === activeMission.number + 1)
      : undefined;

  return (
    <div className="min-h-screen w-full bg-[#060A13] text-slate-100">
      {screen === 'main_menu' && (
        <div className="relative min-h-screen w-full flex items-center px-6 md:px-16 py-10 overflow-hidden">
          <MainMenuCanvas />

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="relative z-10 w-full max-w-xl space-y-8"
          >
            <div className="space-y-2.5">
              <div className="text-xs font-mono tracking-widest text-cyan-400">
                2097 · PARADOX CREW OPERATIONS
              </div>
              <h1 className="font-display text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-none">
                CHRONO-COURIER
              </h1>
              <p className="text-sm md:text-base font-mono tracking-wide text-amber-300">
                ONE HEIST. FOUR TIMELINES. INFINITE POSSIBILITIES.
              </p>
              <p className="text-sm text-slate-300 max-w-md pt-1 leading-relaxed">
                Coordinate up to four 30-second timeline echoes of yourself to bypass
                Meridian vaults, laser grids, and security patrols—without colliding with
                your own past.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-md">
              <button
                onClick={handleContinue}
                className="sm:col-span-2 py-3.5 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Play className="w-4 h-4 fill-slate-950" />
                  {saveData.stats.totalCompleted > 0 ? 'Continue Heist' : 'Start Campaign'}
                </span>
                <span className="font-mono text-xs opacity-80">
                  {Object.values(saveData.missionProgress).filter((p) => p.completed).length}
                  /25
                </span>
              </button>

              <button
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  soundEngine.startMusic('menu');
                  setScreen('world_map');
                }}
                className="py-2.5 px-4 rounded-lg bg-[#0B1120]/90 hover:bg-slate-800 border border-white/15 text-sm font-medium text-white flex items-center gap-2.5"
              >
                <Compass className="w-4 h-4 text-cyan-400" />
                Campaign
              </button>

              <button
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  setScreen('special_modes');
                }}
                className="py-2.5 px-4 rounded-lg bg-[#0B1120]/90 hover:bg-slate-800 border border-white/15 text-sm font-medium text-white flex items-center gap-2.5"
              >
                <Flame className="w-4 h-4 text-amber-400" />
                Special Modes
              </button>

              <button
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  setScreen('crew_room');
                }}
                className="py-2.5 px-4 rounded-lg bg-[#0B1120]/90 hover:bg-slate-800 border border-white/15 text-sm font-medium text-white flex items-center gap-2.5"
              >
                <Users className="w-4 h-4 text-emerald-400" />
                Crew
              </button>

              <button
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  setScreen('upgrade_lab');
                }}
                className="py-2.5 px-4 rounded-lg bg-[#0B1120]/90 hover:bg-slate-800 border border-white/15 text-sm font-medium text-white flex items-center gap-2.5"
              >
                <Cpu className="w-4 h-4 text-purple-400" />
                Upgrades
              </button>

              <button
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  setScreen('collectibles');
                }}
                className="py-2.5 px-4 rounded-lg bg-[#0B1120]/90 hover:bg-slate-800 border border-white/15 text-sm font-medium text-white flex items-center gap-2.5"
              >
                <BookOpen className="w-4 h-4 text-purple-300" />
                Collectibles
              </button>

              <button
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  setScreen('achievements');
                }}
                className="py-2.5 px-4 rounded-lg bg-[#0B1120]/90 hover:bg-slate-800 border border-white/15 text-sm font-medium text-white flex items-center gap-2.5"
              >
                <Trophy className="w-4 h-4 text-amber-300" />
                Achievements
              </button>

              <button
                onClick={handleNewGame}
                className="py-2.5 px-4 rounded-lg bg-[#0B1120]/90 hover:bg-slate-800 border border-white/15 text-sm font-medium text-slate-200 flex items-center gap-2.5"
              >
                <RotateCcw className="w-4 h-4 text-slate-400" />
                {confirmNewGame ? 'Confirm Reset?' : 'New Game'}
              </button>

              <button
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  setScreen('settings');
                }}
                className="py-2.5 px-4 rounded-lg bg-[#0B1120]/90 hover:bg-slate-800 border border-white/15 text-sm font-medium text-slate-200 flex items-center gap-2.5"
              >
                <SettingsIcon className="w-4 h-4 text-slate-400" />
                Settings
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400 pt-2">
              <span className="flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-400" />
                {saveData.credits} Credits
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Active:{' '}
                {CHARACTERS.find((c) => c.id === saveData.selectedCharacter)?.name || 'Nova'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Achievements: {saveData.unlockedAchievements.length}/{ACHIEVEMENTS.length}
              </span>
            </div>
          </motion.div>
        </div>
      )}

      {screen === 'world_map' && (
        <WorldMapScreen
          saveData={saveData}
          onSelectWorld={(wid) => {
            setSelectedWorld(wid);
            setScreen('mission_select');
          }}
          onBack={() => setScreen('main_menu')}
        />
      )}

      {screen === 'mission_select' && (
        <MissionSelectScreen
          worldId={selectedWorld}
          saveData={saveData}
          onSelectMission={(m) => {
            setActiveMission(m);
            setActiveMode('campaign');
            setScreen('briefing');
          }}
          onBack={() => setScreen('world_map')}
        />
      )}

      {screen === 'briefing' && (
        <BriefingScreen
          mission={activeMission}
          mode={activeMode}
          saveData={saveData}
          onSelectCharacter={(id: CharacterId) =>
            updateSave((s) => ({ ...s, selectedCharacter: id }))
          }
          onLaunch={() => setScreen('playing')}
          onBack={() =>
            setScreen(activeMode === 'campaign' ? 'mission_select' : 'special_modes')
          }
        />
      )}

      {screen === 'playing' && (
        <GameScreen
          mission={activeMission}
          mode={activeMode}
          saveData={saveData}
          onUpdateSettings={(patch) =>
            updateSave((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
          }
          onMissionFinished={handleMissionFinished}
          hasNextMission={!!nextCampaignMission}
          onNextMission={() => {
            if (nextCampaignMission) {
              setActiveMission(nextCampaignMission);
              setSelectedWorld(nextCampaignMission.worldId);
              setScreen('briefing');
            }
          }}
          onExitToMenu={() =>
            setScreen(activeMode === 'campaign' ? 'mission_select' : 'special_modes')
          }
        />
      )}

      {screen === 'crew_room' && (
        <CrewRoomScreen
          saveData={saveData}
          onSelectCharacter={(id) => updateSave((s) => ({ ...s, selectedCharacter: id }))}
          onUnlockCharacter={(id, cost) =>
            updateSave((s) => {
              if (s.credits < cost || s.unlockedCharacters.includes(id)) return s;
              return {
                ...s,
                credits: s.credits - cost,
                unlockedCharacters: [...s.unlockedCharacters, id],
                selectedCharacter: id,
              };
            })
          }
          onBack={() => setScreen('main_menu')}
        />
      )}

      {screen === 'upgrade_lab' && (
        <UpgradeLabScreen
          saveData={saveData}
          onBuyUpgrade={(uid, credits, shards) =>
            updateSave((s) => {
              if (s.credits < credits || s.chronoShards < shards) return s;
              return {
                ...s,
                credits: s.credits - credits,
                chronoShards: s.chronoShards - shards,
                upgradeLevels: {
                  ...s.upgradeLevels,
                  [uid]: (s.upgradeLevels[uid] || 0) + 1,
                },
              };
            })
          }
          onBuyCosmetic={(cid, credits, tokens) =>
            updateSave((s) => {
              if (s.credits < credits || s.cosmeticTokens < tokens) return s;
              return {
                ...s,
                credits: s.credits - credits,
                cosmeticTokens: s.cosmeticTokens - tokens,
                unlockedCosmetics: [...s.unlockedCosmetics, cid],
              };
            })
          }
          onEquipCosmetic={(cat, id) =>
            updateSave((s) => ({
              ...s,
              equippedCosmetics: { ...s.equippedCosmetics, [cat]: id },
            }))
          }
          onBack={() => setScreen('main_menu')}
        />
      )}

      {screen === 'collectibles' && (
        <CollectiblesScreen saveData={saveData} onBack={() => setScreen('main_menu')} />
      )}

      {screen === 'achievements' && (
        <AchievementsScreen saveData={saveData} onBack={() => setScreen('main_menu')} />
      )}

      {screen === 'special_modes' && (
        <SpecialModesScreen
          saveData={saveData}
          onStartMission={(m, mode) => {
            setActiveMission(m);
            setActiveMode(mode);
            setScreen('briefing');
          }}
          onBack={() => setScreen('main_menu')}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          saveData={saveData}
          onUpdateSettings={(patch) =>
            updateSave((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
          }
          onResetSave={() => {
            const fresh = resetSaveData();
            setSaveData(fresh);
          }}
          onBack={() => setScreen('main_menu')}
        />
      )}

      {postStoryLines && (
        <StorySequenceModal
          lines={postStoryLines}
          onClose={() => setPostStoryLines(null)}
        />
      )}
    </div>
  );
}
