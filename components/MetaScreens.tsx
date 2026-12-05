'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  Cpu,
  Flame,
  Lock,
  Maximize,
  Play,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  Users,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  CHARACTERS,
  COSMETICS,
  EQUIPMENT_CATALOG,
  UPGRADES,
  WORLDS,
} from '@/lib/crewData';
import {
  CAMPAIGN_MISSIONS,
  generateDailyHeist,
  generateEndlessFloor,
  getMissionsForWorld,
  GHOST_CHALLENGE_MISSIONS,
  isMissionUnlocked,
  isWorldUnlocked,
  PUZZLE_LAB_MISSIONS,
} from '@/lib/missions';
import { soundEngine } from '@/lib/sound';
import {
  CharacterId,
  DialogueLine,
  EquipmentId,
  GameMode,
  MissionDef,
  SaveData,
  WorldId,
} from '@/lib/types';
import { CharacterPortrait } from './CharacterPortrait';

/* ============================================================================
   SHARED TOP HEADER FOR SUB-SCREENS
   ============================================================================ */
export function ScreenTopBar({
  title,
  subtitle,
  saveData,
  onBack,
}: {
  title: string;
  subtitle: string;
  saveData: SaveData;
  onBack: () => void;
}) {
  return (
    <header className="w-full max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-white/10">
      <div className="flex items-center gap-4">
        <button
          onClick={() => {
            soundEngine.playUiClick();
            onBack();
          }}
          className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-sm font-medium text-slate-200 flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <div>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            {title}
          </h1>
          <p className="text-xs text-slate-400">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-5 text-xs font-mono tabular-nums text-slate-300">
        <span>
          Credits <strong className="text-amber-400">{saveData.credits}</strong>
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          Chrono Shards <strong className="text-purple-400">{saveData.chronoShards}</strong>
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          Tokens <strong className="text-cyan-400">{saveData.cosmeticTokens}</strong>
        </span>
      </div>
    </header>
  );
}

/* ============================================================================
   WORLD MAP SCREEN
   ============================================================================ */
export function WorldMapScreen({
  saveData,
  onSelectWorld,
  onBack,
}: {
  saveData: SaveData;
  onSelectWorld: (worldId: WorldId) => void;
  onBack: () => void;
}) {
  return (
    <div className="min-h-screen w-full bg-[#060A13] p-6 md:p-10">
      <ScreenTopBar
        title="Campaign World Map"
        subtitle="Five Meridian strongholds standing between humanity and permanent temporal lockdown."
        saveData={saveData}
        onBack={onBack}
      />

      <div className="w-full max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {WORLDS.map((w) => {
          const unlocked = isWorldUnlocked(w.id, saveData.missionProgress);
          const missions = getMissionsForWorld(w.id);
          const completed = missions.filter(
            (m) => saveData.missionProgress[m.id]?.completed
          ).length;
          const stars = missions.reduce(
            (sum, m) => sum + (saveData.missionProgress[m.id]?.stars || 0),
            0
          );
          const pct = Math.round((completed / missions.length) * 100);

          return (
            <button
              key={w.id}
              disabled={!unlocked}
              onClick={() => {
                soundEngine.playUiClick();
                onSelectWorld(w.id);
              }}
              className={`text-left rounded-xl p-5 border transition-all flex flex-col justify-between ${
                unlocked
                  ? 'bg-[#0B1120] border-white/15 hover:border-cyan-400/60 hover:-translate-y-0.5 cursor-pointer'
                  : 'bg-[#080C16] border-white/5 opacity-60 cursor-not-allowed'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                  <span>
                    World 0{w.number} · {w.difficulty}
                  </span>
                  {!unlocked && <Lock className="w-4 h-4 text-slate-500" />}
                </div>

                {/* Stylized mini environment preview strip */}
                <div
                  style={{
                    background: `linear-gradient(135deg, ${w.floorPrimary}, ${w.wallColor})`,
                    borderColor: w.accentColor + '44',
                  }}
                  className="h-24 rounded-lg border mb-4 p-3 flex flex-col justify-between relative overflow-hidden"
                >
                  <div className="text-[11px] font-mono text-white/80">
                    {w.environment}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-white/70">
                    {w.mechanics.slice(0, 3).map((m, i) => (
                      <span key={m}>
                        {i > 0 ? '· ' : ''}
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                <h2 className="font-display text-xl font-bold text-white">{w.name}</h2>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                  {w.description}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-white/10">
                {unlocked ? (
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-cyan-300">
                      {completed}/{missions.length} Missions · {pct}%
                    </span>
                    <span className="flex items-center gap-1 text-amber-400">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {stars}/{missions.length * 3}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-500">{w.unlockRequirementText}</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   MISSION SELECTION SCREEN
   ============================================================================ */
export function MissionSelectScreen({
  worldId,
  saveData,
  onSelectMission,
  onBack,
}: {
  worldId: WorldId;
  saveData: SaveData;
  onSelectMission: (mission: MissionDef) => void;
  onBack: () => void;
}) {
  const world = WORLDS.find((w) => w.id === worldId) || WORLDS[0];
  const missions = getMissionsForWorld(worldId);

  return (
    <div className="min-h-screen w-full bg-[#060A13] p-6 md:p-10">
      <ScreenTopBar
        title={`World 0${world.number} · ${world.name}`}
        subtitle={`${world.environment} · ${world.difficulty} Difficulty`}
        saveData={saveData}
        onBack={onBack}
      />

      <div className="w-full max-w-[1200px] mx-auto space-y-4">
        {missions.map((m) => {
          const unlocked = isMissionUnlocked(m, saveData.missionProgress);
          const prog = saveData.missionProgress[m.id];

          return (
            <div
              key={m.id}
              className={`rounded-xl p-5 border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                unlocked
                  ? 'bg-[#0B1120] border-white/15'
                  : 'bg-[#080C16] border-white/5 opacity-55'
              }`}
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                  <span>Mission {String(m.number).padStart(2, '0')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{m.subtitle}</span>
                  {m.isFinale && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-400 font-semibold">World Finale</span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-xl font-bold text-white">{m.title}</h3>
                <p className="text-xs text-slate-300">{m.primaryObjectiveText}</p>
                <div className="text-[11px] text-slate-400 pt-1">
                  Optional: {m.secondaryObjectives.map((s) => s.label).join(' · ')}
                </div>
              </div>

              <div className="flex items-center gap-6 shrink-0">
                <div className="text-right">
                  <div className="flex items-center justify-end gap-1 mb-1">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-4 h-4 ${
                          prog && s <= prog.stars
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="text-xs font-mono text-slate-400 tabular-nums">
                    {prog?.completed ? `Best ${prog.bestScore}` : 'Not Completed'}
                  </div>
                </div>

                <button
                  disabled={!unlocked}
                  onClick={() => {
                    soundEngine.playUiClick();
                    onSelectMission(m);
                  }}
                  className={`px-5 py-2.5 rounded-lg font-semibold text-sm flex items-center gap-2 whitespace-nowrap ${
                    unlocked
                      ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {unlocked ? <Play className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  {unlocked ? 'Deploy' : 'Locked'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   MISSION BRIEFING & STORY DIALOGUE SCREEN
   ============================================================================ */
export function BriefingScreen({
  mission,
  mode,
  saveData,
  onSelectCharacter,
  onSelectTools,
  onLaunch,
  onBack,
}: {
  mission: MissionDef;
  mode: GameMode;
  saveData: SaveData;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectTools: (tools: EquipmentId[]) => void;
  onLaunch: () => void;
  onBack: () => void;
}) {
  const [storyIdx, setStoryIdx] = useState(0);
  const story = mission.storyBefore || [];
  const showStory = story.length > 0 && storyIdx < story.length;

  const equippedTools: EquipmentId[] =
    saveData.equippedTools && saveData.equippedTools.length > 0
      ? saveData.equippedTools.slice(0, 2)
      : ['temporal_cloak', 'emp_device'];

  const toggleTool = (id: EquipmentId) => {
    soundEngine.playUiClick();
    if (equippedTools.includes(id)) {
      if (equippedTools.length === 1) return; // keep at least 1 tool
      onSelectTools(equippedTools.filter((t) => t !== id));
    } else if (equippedTools.length < 2) {
      onSelectTools([...equippedTools, id]);
    } else {
      onSelectTools([equippedTools[1], id]);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#060A13] p-6 md:p-10">
      <ScreenTopBar
        title={`Briefing · ${mission.title}`}
        subtitle={`${mission.subtitle} · ${mode.replace('_', ' ').toUpperCase()}`}
        saveData={saveData}
        onBack={onBack}
      />

      <div className="w-full max-w-[1100px] mx-auto space-y-6">
        {showStory && (
          <div className="rounded-xl bg-[#0B1120] border border-cyan-500/30 p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <CharacterPortrait speaker={story[storyIdx].speaker} size={60} />
              <div>
                <div className="text-xs font-mono font-bold text-cyan-400 mb-1">
                  {story[storyIdx].speaker}
                </div>
                <p className="text-sm text-slate-100 leading-relaxed">
                  {story[storyIdx].text}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setStoryIdx((i) => i + 1);
                }}
                className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold whitespace-nowrap"
              >
                {storyIdx + 1 < story.length ? 'Next' : 'Finish Comms'}
              </button>
              <button
                onClick={() => setStoryIdx(story.length)}
                className="text-[11px] text-slate-400 hover:text-slate-200"
              >
                Skip All
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-xl bg-[#0B1120] border border-white/10 p-6 space-y-4">
              <div className="text-xs font-mono text-amber-400">TACTICAL BRIEFING</div>
              <p className="text-sm text-slate-200 leading-relaxed">{mission.briefing}</p>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-xs font-medium text-slate-400">Primary Objective</div>
                <div className="text-sm font-semibold text-white">
                  {mission.primaryObjectiveText}
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-xs font-medium text-slate-400">
                  Optional Objectives (Earn 3 Stars)
                </div>
                <ul className="space-y-1 text-xs text-slate-300">
                  {mission.secondaryObjectives.map((s) => (
                    <li key={s.id} className="flex items-center gap-2">
                      <Target className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      {s.label}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Equipment Loadout Selector (Pick 2 Field Tools for Keys [1] & [2]) */}
            <div className="rounded-xl bg-[#0B1120] border border-white/10 p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-cyan-400">
                    EQUIPMENT LOADOUT (SELECT 2 · KEYS [1] & [2])
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tools deployed by ghosts replay automatically in later timelines.
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-300 tabular-nums shrink-0">
                  {equippedTools.length}/2 Equipped
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {EQUIPMENT_CATALOG.map((tool) => {
                  const slotIdx = equippedTools.indexOf(tool.id);
                  const equipped = slotIdx !== -1;
                  return (
                    <button
                      key={tool.id}
                      onClick={() => toggleTool(tool.id)}
                      className={`text-left p-3 rounded-lg border transition-colors flex flex-col justify-between gap-1.5 ${
                        equipped
                          ? 'bg-cyan-500/12 border-cyan-400 text-white'
                          : 'bg-slate-900/60 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            style={{ backgroundColor: tool.color }}
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                          />
                          <span className="text-xs font-semibold truncate">{tool.name}</span>
                        </div>
                        <span
                          className={`text-[10px] font-mono shrink-0 ${
                            equipped ? 'text-cyan-300 font-bold' : 'text-slate-500'
                          }`}
                        >
                          {equipped ? `SLOT [${slotIdx + 1}]` : `${tool.charges}x`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                        {tool.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pre-Mission Crew Selection */}
          <div className="rounded-xl bg-[#0B1120] border border-white/10 p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-cyan-400 mb-3">
                SELECT OPERATIVE
              </div>
              <div className="space-y-2">
                {CHARACTERS.filter((c) => saveData.unlockedCharacters.includes(c.id)).map(
                  (c) => {
                    const active = saveData.selectedCharacter === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => {
                          soundEngine.playUiClick();
                          onSelectCharacter(c.id);
                        }}
                        className={`w-full text-left p-2.5 rounded-lg border flex items-center gap-3 transition-colors ${
                          active
                            ? 'bg-cyan-500/15 border-cyan-400 text-white'
                            : 'bg-slate-900/60 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <CharacterPortrait speaker={c.name} size={38} />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate">{c.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {c.abilityName}
                          </div>
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <button
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiClick();
                onLaunch();
              }}
              className="w-full py-3 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" />
              Initiate 30s Loop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   CREW ROOM SCREEN
   ============================================================================ */
export function CrewRoomScreen({
  saveData,
  onSelectCharacter,
  onUnlockCharacter,
  onBack,
}: {
  saveData: SaveData;
  onSelectCharacter: (id: CharacterId) => void;
  onUnlockCharacter: (id: CharacterId, cost: number) => void;
  onBack: () => void;
}) {
  return (
    <div className="min-h-screen w-full bg-[#060A13] p-6 md:p-10">
      <ScreenTopBar
        title="The Paradox Crew"
        subtitle="Select your active infiltrator or recruit specialists with Credits."
        saveData={saveData}
        onBack={onBack}
      />

      <div className="w-full max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {CHARACTERS.map((c) => {
          const unlocked = saveData.unlockedCharacters.includes(c.id);
          const selected = saveData.selectedCharacter === c.id;
          const canBuy =
            !unlocked &&
            c.unlockCostCredits !== undefined &&
            saveData.credits >= c.unlockCostCredits;

          return (
            <div
              key={c.id}
              className={`rounded-xl p-5 border flex flex-col justify-between ${
                selected
                  ? 'bg-[#0D172B] border-cyan-400'
                  : 'bg-[#0B1120] border-white/10'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center gap-4">
                  <CharacterPortrait speaker={c.name} size={64} />
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      {c.name}
                    </h2>
                    <div className="text-xs text-cyan-400 font-medium">
                      {c.codename} · {c.role}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{c.bio}</p>

                <div className="pt-2 border-t border-white/10 space-y-1.5 text-xs">
                  <div>
                    <span className="text-amber-400 font-semibold">
                      Ability [Q] — {c.abilityName}:{' '}
                    </span>
                    <span className="text-slate-300">{c.abilityDesc}</span>
                  </div>
                  <div>
                    <span className="text-emerald-400 font-semibold">Passive: </span>
                    <span className="text-slate-300">{c.passiveDesc}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-white/10">
                {unlocked ? (
                  <button
                    onClick={() => {
                      soundEngine.playUiClick();
                      onSelectCharacter(c.id);
                    }}
                    className={`w-full py-2 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${
                      selected
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-white'
                    }`}
                  >
                    {selected ? <Check className="w-4 h-4" /> : <Users className="w-4 h-4" />}
                    {selected ? 'Active Operative' : 'Select Operative'}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="text-[11px] text-slate-400">{c.unlockHint}</div>
                    {c.unlockCostCredits && (
                      <button
                        disabled={!canBuy}
                        onClick={() => onUnlockCharacter(c.id, c.unlockCostCredits!)}
                        className={`w-full py-2 px-4 rounded-lg text-xs font-semibold ${
                          canBuy
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Recruit Early ({c.unlockCostCredits} Credits)
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   UPGRADE LABORATORY & COSMETICS SCREEN
   ============================================================================ */
export function UpgradeLabScreen({
  saveData,
  onBuyUpgrade,
  onBuyCosmetic,
  onEquipCosmetic,
  onBack,
}: {
  saveData: SaveData;
  onBuyUpgrade: (upgradeId: string, credits: number, shards: number) => void;
  onBuyCosmetic: (cosmeticId: string, credits: number, tokens: number) => void;
  onEquipCosmetic: (category: 'outfit' | 'ghost_trail' | 'device_skin' | 'badge', id: string) => void;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<'character' | 'device' | 'cosmetics'>('character');

  return (
    <div className="min-h-screen w-full bg-[#060A13] p-6 md:p-10">
      <ScreenTopBar
        title="Upgrade Laboratory"
        subtitle="Enhance crew capabilities, Chrono Device projections, and operative gear."
        saveData={saveData}
        onBack={onBack}
      />

      <div className="w-full max-w-[1200px] mx-auto">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-900 border border-white/10 rounded-lg mb-6">
          {[
            { id: 'character', label: 'Crew Upgrades' },
            { id: 'device', label: 'Chrono Device' },
            { id: 'cosmetics', label: 'Cosmetics' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-4 py-2 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'cosmetics' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {UPGRADES.filter((u) => u.category === tab).map((u) => {
              const lvl = saveData.upgradeLevels[u.id] || 0;
              const maxed = lvl >= u.maxLevel;
              const nextCredits = maxed ? 0 : u.costCredits[lvl];
              const nextShards = maxed ? 0 : u.costShards[lvl];
              const canAfford =
                !maxed &&
                saveData.credits >= nextCredits &&
                saveData.chronoShards >= nextShards;

              return (
                <div
                  key={u.id}
                  className="rounded-xl bg-[#0B1120] border border-white/10 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-display text-lg font-bold text-white">
                        {u.name}
                      </h3>
                      <span className="font-mono text-xs text-cyan-400">
                        Lv {lvl}/{u.maxLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mb-3">{u.description}</p>
                    <div className="text-xs text-emerald-400 font-mono">
                      {u.effectPerLevel}
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-400">
                      {maxed
                        ? 'MAX LEVEL'
                        : `${nextCredits} Credits${nextShards > 0 ? ` · ${nextShards} Shards` : ''}`}
                    </span>
                    <button
                      disabled={!canAfford}
                      onClick={() => {
                        soundEngine.playTerminalComplete();
                        onBuyUpgrade(u.id, nextCredits, nextShards);
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold ${
                        maxed
                          ? 'bg-emerald-500/15 text-emerald-300 cursor-default'
                          : canAfford
                          ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'Maxed' : 'Upgrade'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {COSMETICS.map((cos) => {
              const owned = saveData.unlockedCosmetics.includes(cos.id);
              const equipped =
                saveData.equippedCosmetics[cos.category] === cos.id;
              const reqTokens = cos.costTokens || 0;
              const canBuy =
                !owned &&
                saveData.credits >= cos.costCredits &&
                saveData.cosmeticTokens >= reqTokens;

              return (
                <div
                  key={cos.id}
                  className="rounded-xl bg-[#0B1120] border border-white/10 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-mono text-slate-400 uppercase">
                        {cos.category.replace('_', ' ')}
                      </span>
                      <span
                        style={{ backgroundColor: cos.color }}
                        className="w-5 h-5 rounded border border-white/40"
                      />
                    </div>
                    <h3 className="font-display text-lg font-bold text-white">
                      {cos.name}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">{cos.description}</p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-white/10">
                    {owned ? (
                      <button
                        onClick={() => {
                          soundEngine.playUiClick();
                          onEquipCosmetic(cos.category, cos.id);
                        }}
                        className={`w-full py-2 rounded-lg text-xs font-semibold ${
                          equipped
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-slate-800 hover:bg-slate-700 text-white'
                        }`}
                      >
                        {equipped ? 'Equipped' : 'Equip'}
                      </button>
                    ) : (
                      <button
                        disabled={!canBuy}
                        onClick={() => {
                          soundEngine.playPickup(true);
                          onBuyCosmetic(cos.id, cos.costCredits, reqTokens);
                        }}
                        className={`w-full py-2 rounded-lg text-xs font-semibold ${
                          canBuy
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Unlock ({cos.costCredits} Credits
                        {reqTokens > 0 ? ` · ${reqTokens} Token` : ''})
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   COLLECTIBLES GALLERY SCREEN
   ============================================================================ */
export function CollectiblesScreen({
  saveData,
  onBack,
}: {
  saveData: SaveData;
  onBack: () => void;
}) {
  const allCollectibles = CAMPAIGN_MISSIONS.flatMap((m) =>
    m.collectibles.map((c) => ({ ...c, missionTitle: m.title, missionNum: m.number }))
  );

  return (
    <div className="min-h-screen w-full bg-[#060A13] p-6 md:p-10">
      <ScreenTopBar
        title="Intelligence & Collectibles"
        subtitle={`Recovered ${saveData.collectedIds.length} of ${allCollectibles.length} classified items across Meridian facilities.`}
        saveData={saveData}
        onBack={onBack}
      />

      <div className="w-full max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {allCollectibles.map((item) => {
          const found = saveData.collectedIds.includes(item.id);
          return (
            <div
              key={item.id}
              className={`rounded-xl p-5 border ${
                found
                  ? 'bg-[#0B1120] border-purple-400/35'
                  : 'bg-[#080C16] border-white/5 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono mb-2">
                <span>
                  M{String(item.missionNum).padStart(2, '0')} · {item.missionTitle}
                </span>
                <span className={found ? 'text-purple-400' : 'text-slate-600'}>
                  {found ? 'RECOVERED' : 'HIDDEN'}
                </span>
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                {found ? item.title : 'Undiscovered File'}
              </h3>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                {found
                  ? item.loreText
                  : item.requiresGhosts
                  ? `Requires coordinating ${item.requiresGhosts}+ ghosts in ${item.missionTitle}.`
                  : `Search secondary rooms during ${item.missionTitle}.`}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   ACHIEVEMENTS & STATISTICS SCREEN
   ============================================================================ */
export function AchievementsScreen({
  saveData,
  onBack,
}: {
  saveData: SaveData;
  onBack: () => void;
}) {
  const highestWorld = WORLDS.filter((w) =>
    getMissionsForWorld(w.id).every((m) => saveData.missionProgress[m.id]?.completed)
  ).length;

  return (
    <div className="min-h-screen w-full bg-[#060A13] p-6 md:p-10">
      <ScreenTopBar
        title="Achievements & Operative Record"
        subtitle="Track milestones, efficiency ratings, and lifetime heist statistics."
        saveData={saveData}
        onBack={onBack}
      />

      <div className="w-full max-w-[1200px] mx-auto space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          {[
            { label: 'Completed', val: saveData.stats.totalCompleted },
            { label: 'Attempts', val: saveData.stats.totalAttempts },
            { label: 'Paradoxes', val: saveData.stats.totalParadoxes },
            { label: 'Intel Found', val: saveData.collectedIds.length },
            { label: 'Silent Runs', val: saveData.stats.silentMissionsCount },
            { label: 'Worlds Cleared', val: `${highestWorld}/5` },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-xl bg-[#0B1120] border border-white/10 p-4 text-center"
            >
              <div className="text-xs text-slate-400">{s.label}</div>
              <div className="font-mono text-xl font-bold text-white tabular-nums mt-1">
                {s.val}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ACHIEVEMENTS.map((a) => {
            const unlocked = saveData.unlockedAchievements.includes(a.id);
            return (
              <div
                key={a.id}
                className={`rounded-xl p-5 border flex items-center justify-between gap-4 ${
                  unlocked
                    ? 'bg-[#0B1120] border-amber-400/40'
                    : 'bg-[#080C16] border-white/10 opacity-65'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      unlocked
                        ? 'bg-amber-500/20 text-amber-400'
                        : 'bg-slate-900 text-slate-600'
                    }`}
                  >
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      {a.title}
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">{a.description}</p>
                    <div className="text-[11px] font-mono text-amber-300 mt-1.5">
                      Reward: +{a.rewardCredits} Credits · +{a.rewardShards} Shards
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-mono font-bold shrink-0 ${
                    unlocked ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {unlocked ? 'UNLOCKED' : 'LOCKED'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   SPECIAL MODES HUB (Time Attack, Perfect Heist, Daily, Endless, Puzzle Lab, Ghost Challenge)
   ============================================================================ */
export function SpecialModesScreen({
  saveData,
  onStartMission,
  onBack,
}: {
  saveData: SaveData;
  onStartMission: (mission: MissionDef, mode: GameMode) => void;
  onBack: () => void;
}) {
  const [activeTab, setActiveTab] = useState<GameMode>('time_attack');
  const [selectedCampaignId, setSelectedCampaignId] = useState('m01');
  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyMission = generateDailyHeist(todayStr);
  const nextEndlessFloor = (saveData.endlessBestFloor || 0) + 1;

  const unlockedCampaignMissions = CAMPAIGN_MISSIONS.filter((m) =>
    isMissionUnlocked(m, saveData.missionProgress)
  );
  const pickedMission =
    CAMPAIGN_MISSIONS.find((m) => m.id === selectedCampaignId) ||
    CAMPAIGN_MISSIONS[0];

  return (
    <div className="min-h-screen w-full bg-[#060A13] p-6 md:p-10">
      <ScreenTopBar
        title="Special Operations Modes"
        subtitle="Six high-skill challenges pushing 4-timeline mastery to its limit."
        saveData={saveData}
        onBack={onBack}
      />

      <div className="w-full max-w-[1200px] mx-auto space-y-6">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'time_attack', label: 'Time Attack', icon: Clock },
            { id: 'perfect_heist', label: 'Perfect Heist', icon: Shield },
            { id: 'daily_heist', label: 'Daily Heist', icon: Sparkles },
            { id: 'endless_paradox', label: 'Endless Paradox', icon: Flame },
            { id: 'puzzle_lab', label: 'Puzzle Lab', icon: Cpu },
            { id: 'ghost_challenge', label: 'Ghost Challenge', icon: Zap },
          ].map((m) => {
            const Icon = m.icon;
            const active = activeTab === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setActiveTab(m.id as GameMode)}
                className={`px-4 py-2.5 rounded-lg border text-xs font-semibold flex items-center gap-2 whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                    : 'bg-[#0B1120] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <Icon className="w-4 h-4" />
                {m.label}
              </button>
            );
          })}
        </div>

        {(activeTab === 'time_attack' || activeTab === 'perfect_heist') && (
          <div className="rounded-xl bg-[#0B1120] border border-white/10 p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-white">
              {activeTab === 'time_attack'
                ? 'Time Attack — Speed & Precision Leaderboard'
                : 'Perfect Heist — Zero Paradoxes, Zero Alarms'}
            </h2>
            <p className="text-xs text-slate-300">
              {activeTab === 'time_attack'
                ? 'Beat your best completion time, minimize loops, and climb your local speedrun board.'
                : 'One single paradox collision or alarm immediately terminates the contract.'}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Select Unlocked Facility
                </label>
                <select
                  value={selectedCampaignId}
                  onChange={(e) => setSelectedCampaignId(e.target.value)}
                  className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2.5 text-sm text-white"
                >
                  {unlockedCampaignMissions.map((m) => (
                    <option key={m.id} value={m.id}>
                      M{String(m.number).padStart(2, '0')} · {m.title}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={() => onStartMission(pickedMission, activeTab)}
                className="py-2.5 px-6 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                Launch {activeTab === 'time_attack' ? 'Time Attack' : 'Perfect Heist'}
              </button>
            </div>

            {activeTab === 'time_attack' && (
              <div className="pt-4 border-t border-white/10">
                <div className="text-xs font-mono text-slate-400 mb-2">
                  PERSONAL BESTS
                </div>
                {Object.keys(saveData.timeAttackRecords).length === 0 ? (
                  <div className="text-xs text-slate-500">
                    No Time Attack runs recorded yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {Object.entries(saveData.timeAttackRecords).map(([id, rec]) => {
                      const m = CAMPAIGN_MISSIONS.find((x) => x.id === id);
                      return (
                        <div
                          key={id}
                          className="p-3 rounded-lg bg-slate-900/70 border border-white/10 text-xs flex justify-between"
                        >
                          <span className="text-slate-200 truncate">
                            {m?.title || id}
                          </span>
                          <span className="font-mono text-cyan-300 tabular-nums">
                            {rec.score} pts ({rec.timeRemaining.toFixed(1)}s left)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'daily_heist' && (
          <div className="rounded-xl bg-[#0B1120] border border-white/10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-amber-400">
                DAILY SEED · {todayStr}
              </div>
              <h2 className="font-display text-xl font-bold text-white mt-1">
                {dailyMission.title}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{dailyMission.briefing}</p>
              <div className="text-xs font-mono text-emerald-400 mt-2">
                {saveData.dailyHeistCompletedDates.includes(todayStr)
                  ? 'TODAY’S CONTRACT COMPLETED'
                  : 'AVAILABLE FOR BONUS CREDITS'}
              </div>
            </div>
            <button
              onClick={() => onStartMission(dailyMission, 'daily_heist')}
              className="px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm whitespace-nowrap"
            >
              Start Daily Heist
            </button>
          </div>
        )}

        {activeTab === 'endless_paradox' && (
          <div className="rounded-xl bg-[#0B1120] border border-white/10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-red-400">
                HIGHEST FLOOR CLEARED: {saveData.endlessBestFloor}
              </div>
              <h2 className="font-display text-xl font-bold text-white mt-1">
                Endless Paradox · Enter Floor {nextEndlessFloor}
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Each cleared floor permanently escalates patrol speed, turret density, and
                camera sweeps.
              </p>
            </div>
            <button
              onClick={() =>
                onStartMission(
                  generateEndlessFloor(nextEndlessFloor),
                  'endless_paradox'
                )
              }
              className="px-6 py-3 rounded-lg bg-red-500 hover:bg-red-400 text-white font-bold text-sm whitespace-nowrap"
            >
              Enter Floor {nextEndlessFloor}
            </button>
          </div>
        )}

        {activeTab === 'puzzle_lab' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PUZZLE_LAB_MISSIONS.map((pm) => {
              const cleared = saveData.puzzleLabCompleted.includes(pm.id);
              return (
                <div
                  key={pm.id}
                  className="rounded-xl bg-[#0B1120] border border-white/10 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="text-xs font-mono text-purple-400">
                      {pm.difficulty} · {cleared ? 'SOLVED' : 'UNSOLVED'}
                    </div>
                    <h3 className="font-display text-lg font-bold text-white mt-1">
                      {pm.title}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">{pm.briefing}</p>
                  </div>
                  <button
                    onClick={() => onStartMission(pm, 'puzzle_lab')}
                    className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
                  >
                    Launch Puzzle
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'ghost_challenge' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GHOST_CHALLENGE_MISSIONS.map((gm) => {
              const cleared = saveData.ghostChallengeCompleted.includes(gm.id);
              return (
                <div
                  key={gm.id}
                  className="rounded-xl bg-[#0B1120] border border-white/10 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="text-xs font-mono text-cyan-400">
                      PRE-RECORDED GHOSTS · {cleared ? 'CLEARED' : 'ACTIVE'}
                    </div>
                    <h3 className="font-display text-lg font-bold text-white mt-1">
                      {gm.title}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">{gm.briefing}</p>
                  </div>
                  <button
                    onClick={() => onStartMission(gm, 'ghost_challenge')}
                    className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
                  >
                    Enter Ghost Challenge
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   SETTINGS SCREEN
   ============================================================================ */
export function SettingsScreen({
  saveData,
  onUpdateSettings,
  onResetSave,
  onBack,
}: {
  saveData: SaveData;
  onUpdateSettings: (patch: Partial<SaveData['settings']>) => void;
  onResetSave: () => void;
  onBack: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  const toggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#060A13] p-6 md:p-10">
      <ScreenTopBar
        title="System Settings"
        subtitle="Audio mix, visual clarity, accessibility, and keyboard bindings."
        saveData={saveData}
        onBack={onBack}
      />

      <div className="w-full max-w-[900px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#0B1120] border border-white/10 p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-cyan-400" />
            Audio & Display
          </h2>

          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Sound Effects Volume</span>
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

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">
              Graphics Quality
            </label>
            <select
              value={saveData.settings.graphicsQuality}
              onChange={(e) =>
                onUpdateSettings({
                  graphicsQuality: e.target.value as 'high' | 'medium' | 'low',
                })
              }
              className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-sm text-white"
            >
              <option value="high">High (Particles + Glow)</option>
              <option value="medium">Medium</option>
              <option value="low">Low (Performance Mode)</option>
            </select>
          </div>

          <button
            onClick={toggleFullscreen}
            className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-2"
          >
            <Maximize className="w-4 h-4" />
            Toggle Fullscreen
          </button>
        </div>

        <div className="rounded-xl bg-[#0B1120] border border-white/10 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-white">
            Accessibility & Controls
          </h2>

          {[
            { key: 'screenShake', label: 'Screen Shake on Paradox / Hit' },
            { key: 'showGhostPaths', label: 'Show Ghost Path Lookahead' },
            { key: 'showVisionCones', label: 'Show Enemy Vision Cones' },
            { key: 'highContrast', label: 'High Contrast Indicators' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between text-xs text-slate-200 cursor-pointer py-1"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={
                  saveData.settings[
                    item.key as keyof SaveData['settings']
                  ] as boolean
                }
                onChange={(e) =>
                  onUpdateSettings({ [item.key]: e.target.checked })
                }
                className="accent-cyan-400 w-4 h-4"
              />
            </label>
          ))}

          <div className="pt-3 border-t border-white/10 text-xs text-slate-400 space-y-1">
            <div>Move: W A S D or Arrow Keys · Sprint: Shift · Cover: C</div>
            <div>Interact: E / Space · Tools: 1 / 2 · Ability: Q · Lock Echo: F · Retry: R</div>
          </div>

          <div className="pt-3 border-t border-white/10">
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="w-full py-2 rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10 text-xs font-semibold"
              >
                Reset Local Save Data
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                  }}
                  className="flex-1 py-2 rounded-lg bg-red-500 text-white text-xs font-semibold"
                >
                  Confirm Wipe
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   POST-MISSION STORY MODAL
   ============================================================================ */
export function StorySequenceModal({
  lines,
  onClose,
}: {
  lines: DialogueLine[];
  onClose: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const current = lines[idx];
  if (!current) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-[#0B1120] border border-cyan-500/40 p-6 shadow-2xl space-y-4">
        <div className="text-xs font-mono text-purple-400">
          ENCRYPTED CREW TRANSMISSION · {idx + 1}/{lines.length}
        </div>
        <div className="flex items-start gap-4">
          <CharacterPortrait speaker={current.speaker} size={64} />
          <div>
            <div className="text-xs font-mono font-bold text-cyan-400 mb-1">
              {current.speaker}
            </div>
            <p className="text-sm text-slate-100 leading-relaxed">{current.text}</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onClose}
            className="px-3 py-2 text-xs text-slate-400 hover:text-white"
          >
            Skip
          </button>
          <button
            onClick={() => {
              soundEngine.playUiClick();
              if (idx + 1 < lines.length) setIdx(idx + 1);
              else onClose();
            }}
            className="px-5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold"
          >
            {idx + 1 < lines.length ? 'Continue' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
