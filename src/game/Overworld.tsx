import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Home,
  LogOut,
  MessageSquare,
  Palette,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio';
import { WORLDS_DATA } from './data';
import { GoldCoinSprite, NpcAvatarSprite, SoulCrystalSprite } from './GameSprites';
import {
  HUB_NPC_DIALOGUES,
  HubLandmark,
  HubNpcKey,
  OpenWorld3D,
  resolveWorldTargetLevel,
} from './OpenWorld3D';
import { AuthUser, PlayerStats, WorldConfig } from './types';

interface OverworldProps {
  stats: PlayerStats;
  authUser: AuthUser | null;
  currentWorldId: number;
  paused?: boolean;
  adminUnlocked?: boolean;
  onExitAdmin?: () => void;
  onWorldChange?: (worldId: number) => void;
  onSelectLevel: (lvl: number) => void;
  onOpenShop: () => void;
  onOpenEnchant: () => void;
  onOpenAlchemy: () => void;
  onOpenDojo: () => void;
  onOpenCustomizer: () => void;
  onViewIntro: () => void;
  onBackToTitle: () => void;
  onToggleHeroic: () => void;
  onToggleSound: () => void;
  isMuted: boolean;
}

const NPC_CTA_LABEL: Record<HubNpcKey, string> = {
  barnaby: 'Abrir Tienda de Barnaby',
  nyx: 'Abrir Mesa de Encantamientos',
  bigotes: 'Abrir Botica del Dr. Bigotes',
  orion: 'Abrir Dojo del Maestro Orion',
};

export const Overworld: React.FC<OverworldProps> = ({
  stats,
  authUser,
  currentWorldId,
  paused = false,
  adminUnlocked,
  onExitAdmin,
  onWorldChange,
  onSelectLevel,
  onOpenShop,
  onOpenEnchant,
  onOpenAlchemy,
  onOpenDojo,
  onOpenCustomizer,
  onViewIntro,
  onBackToTitle,
  onToggleHeroic,
  onToggleSound,
  isMuted,
}) => {
  const [selectedWorldId, setSelectedWorldId] = useState<number>(currentWorldId);
  const [nearbyLandmark, setNearbyLandmark] = useState<HubLandmark | null>(null);
  const [dialogueIndex, setDialogueIndex] = useState<Record<HubNpcKey, number>>({
    barnaby: 0,
    nyx: 0,
    bigotes: 0,
    orion: 0,
  });
  const [portalTargetLevel, setPortalTargetLevel] = useState<number>(() =>
    resolveWorldTargetLevel(currentWorldId, stats)
  );
  const [stickPos, setStickPos] = useState({ x: 0, y: 0 });
  const [isDraggingStick, setIsDraggingStick] = useState(false);

  const moveInputRef = useRef({ x: 0, y: 0 });
  const joystickRef = useRef<HTMLDivElement>(null);

  const activeWorld: WorldConfig = WORLDS_DATA[selectedWorldId - 1] || WORLDS_DATA[0];

  useEffect(() => {
    setSelectedWorldId(currentWorldId);
  }, [currentWorldId]);

  useEffect(() => {
    setPortalTargetLevel(resolveWorldTargetLevel(selectedWorldId, stats));
  }, [selectedWorldId, stats.highestLevel]);

  const startLevel = (selectedWorldId - 1) * 10 + 1;
  const endLevel = startLevel + 9;
  const maxUnlockedInWorld = Math.min(endLevel, Math.max(startLevel, stats.highestLevel));
  const nextWorldUnlocked = selectedWorldId < 5 && stats.highestLevel >= selectedWorldId * 10 + 1;

  const handleWorldChange = (newWorldId: number) => {
    if (newWorldId < 1 || newWorldId > 5) return;
    if (newWorldId > 1 && stats.highestLevel < (newWorldId - 1) * 10 + 1) return;
    soundEngine.playPickup(false);
    setNearbyLandmark(null);
    setSelectedWorldId(newWorldId);
    onWorldChange?.(newWorldId);
  };

  const handleCycleNpcDialogue = (npcKey: HubNpcKey) => {
    soundEngine.playPickup(false);
    const lines = HUB_NPC_DIALOGUES[npcKey];
    setDialogueIndex((prev) => ({
      ...prev,
      [npcKey]: (prev[npcKey] + 1) % lines.length,
    }));
  };

  const handleOpenNpcModal = (kind: HubLandmark['kind']) => {
    soundEngine.playPickup(false);
    if (kind === 'shop') onOpenShop();
    else if (kind === 'enchant') onOpenEnchant();
    else if (kind === 'alchemy') onOpenAlchemy();
    else if (kind === 'dojo') onOpenDojo();
  };

  const handleActivateLandmark = (lm: HubLandmark) => {
    if (lm.kind === 'shop' || lm.kind === 'enchant' || lm.kind === 'alchemy' || lm.kind === 'dojo') {
      handleOpenNpcModal(lm.kind);
    } else if (lm.kind === 'customizer') {
      soundEngine.playPickup(false);
      onOpenCustomizer();
    } else if (lm.kind === 'story') {
      soundEngine.playPickup(false);
      onViewIntro();
    } else if (lm.kind === 'level' && lm.levelNumber && !lm.isLocked) {
      soundEngine.playPickup(false);
      onSelectLevel(lm.levelNumber);
    }
  };

  const updateStickFromEvent = (clientX: number, clientY: number) => {
    if (!joystickRef.current) return;
    const rect = joystickRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickPos({ x: dx, y: dy });
    moveInputRef.current.x = dx / maxR;
    moveInputRef.current.y = dy / maxR;
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingStick(true);
    updateStickFromEvent(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingStick) return;
    updateStickFromEvent(e.clientX, e.clientY);
  };

  const handleStickUp = () => {
    setIsDraggingStick(false);
    setStickPos({ x: 0, y: 0 });
    moveInputRef.current.x = 0;
    moveInputRef.current.y = 0;
  };

  const effectivePortalLevel = resolveWorldTargetLevel(selectedWorldId, stats, portalTargetLevel);
  const activeNpcKey = nearbyLandmark?.npcKey;
  const activeNpcLines = activeNpcKey ? HUB_NPC_DIALOGUES[activeNpcKey] : null;
  const activeNpcIdx = activeNpcKey ? dialogueIndex[activeNpcKey] % (activeNpcLines?.length || 1) : 0;

  return (
    <div className="relative w-full h-full bg-slate-950 text-slate-100 overflow-hidden select-none animate-scene-reveal">
      {/* 1. Open-World 3D Gran Plaza Viewport */}
      <OpenWorld3D
        world={activeWorld}
        stats={stats}
        selectedPortalLevel={effectivePortalLevel}
        appearance={stats.appearance}
        paused={paused}
        moveInputRef={moveInputRef}
        onProximityChange={setNearbyLandmark}
        onActivateLandmark={handleActivateLandmark}
      />

      {/* 2. Clean Single-Row Top Header (No World Bars) */}
      <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-3 py-2.5 md:px-6 gap-3 bg-slate-950/90 border-b border-slate-800/90">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBackToTitle}
            className="p-2 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 transition shrink-0 cursor-pointer"
            title="Pantalla Principal"
          >
            <Home className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <button
              onClick={() => handleWorldChange(selectedWorldId - 1)}
              disabled={selectedWorldId === 1}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 disabled:opacity-30 transition cursor-pointer shrink-0"
              title="Mundo Anterior"
            >
              <ChevronLeft className="w-4 h-4 text-slate-300" />
            </button>

            <div className="min-w-0 px-1">
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-black tracking-wider text-purple-300 font-cinzel truncate">
                  MUNDO {activeWorld.id}: {activeWorld.name}
                </span>
                {authUser && (
                  <span className="hidden lg:inline text-xs text-slate-400 truncate">
                    · {authUser.username}
                    {authUser.isSupremeAdmin ? ' · Admin Supremo' : ''}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 truncate hidden sm:block">
                {activeWorld.theme}
              </div>
            </div>

            <button
              onClick={() => handleWorldChange(selectedWorldId + 1)}
              disabled={!nextWorldUnlocked}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 disabled:opacity-30 transition cursor-pointer shrink-0"
              title={nextWorldUnlocked ? 'Siguiente Mundo' : 'Completa este mundo para desbloquear el siguiente'}
            >
              <ChevronRight className="w-4 h-4 text-slate-300" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {adminUnlocked && onExitAdmin && (
            <button
              onClick={onExitAdmin}
              className="px-2.5 py-1.5 text-xs rounded-lg font-bold bg-rose-950 border border-rose-500 text-rose-200 hover:bg-rose-900 transition flex items-center gap-1.5 cursor-pointer"
              title="Salir de Modo Administrador y restaurar estadísticas originales"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Salir de Admin y Restaurar</span>
              <span className="xl:hidden">Salir Admin</span>
            </button>
          )}

          {stats.heroicModeUnlocked && (
            <button
              onClick={onToggleHeroic}
              className={`px-2.5 py-1.5 text-xs rounded-lg font-bold border transition flex items-center gap-1 cursor-pointer ${
                stats.isHeroicMode
                  ? 'bg-rose-950 border-rose-500 text-rose-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden md:inline">
                {stats.isHeroicMode ? 'Heroico' : 'Estándar'}
              </span>
            </button>
          )}

          <button
            onClick={() => {
              soundEngine.playPickup(false);
              onOpenCustomizer();
            }}
            className="px-2.5 py-1.5 rounded-lg bg-purple-950/85 border border-purple-500/50 hover:bg-purple-900 text-purple-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="Personalización 3D y Cuenta"
          >
            <Palette className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Personalización</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playPickup(false);
              onViewIntro();
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="Ver Historia de Origen"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Historia</span>
          </button>

          <div className="flex items-center gap-2.5 text-xs font-mono bg-slate-900 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-800 tabular-nums">
            <span className="flex items-center gap-1 text-amber-400 font-bold">
              <GoldCoinSprite className="w-3.5 h-3.5" />
              <span>{stats.gold.toLocaleString()}</span>
            </span>
            <span className="flex items-center gap-1 text-cyan-400 font-bold">
              <SoulCrystalSprite className="w-3.5 h-3.5" />
              <span>{stats.souls.toLocaleString()}</span>
            </span>
            <span className="text-emerald-400 font-bold">Nv.{stats.level}</span>
          </div>

          <button
            onClick={onToggleSound}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 transition cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </header>

      {/* 3. Contextual Interaction Card: NPC Dialogue OR Grand Portal Deployment OR Shrine */}
      {nearbyLandmark && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 w-[min(560px,92vw)]">
          {activeNpcKey && activeNpcLines ? (
            <div className="bg-slate-950/95 border border-purple-500/60 rounded-2xl p-3.5 shadow-2xl flex flex-col gap-2.5">
              <div className="flex items-start gap-3">
                <NpcAvatarSprite npc={activeNpcKey} className="w-11 h-11 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold font-cinzel text-amber-300">
                        {nearbyLandmark.npcName}
                      </div>
                      <div className="text-[10px] text-slate-400">{nearbyLandmark.npcRole}</div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                      Diálogo {activeNpcIdx + 1}/{activeNpcLines.length}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 italic mt-1.5 leading-relaxed">
                    {activeNpcLines[activeNpcIdx]}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800/80">
                <button
                  onClick={() => handleCycleNpcDialogue(activeNpcKey)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-purple-300" />
                  <span>Siguiente diálogo</span>
                </button>
                <button
                  onClick={() => handleOpenNpcModal(nearbyLandmark.kind)}
                  className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>[E] {NPC_CTA_LABEL[activeNpcKey]}</span>
                </button>
              </div>
            </div>
          ) : nearbyLandmark.kind === 'level' ? (
            <div className="bg-slate-950/95 border border-cyan-400/70 rounded-2xl p-3.5 shadow-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setPortalTargetLevel(Math.max(startLevel, effectivePortalLevel - 1))
                  }
                  disabled={effectivePortalLevel <= startLevel}
                  className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                  title="Sector Anterior"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-200" />
                </button>
                <div>
                  <div className="text-xs font-bold font-cinzel text-cyan-300">
                    {nearbyLandmark.label}
                  </div>
                  <div className="text-[11px] text-slate-300">{nearbyLandmark.subtitle}</div>
                </div>
                <button
                  onClick={() =>
                    setPortalTargetLevel(Math.min(maxUnlockedInWorld, effectivePortalLevel + 1))
                  }
                  disabled={effectivePortalLevel >= maxUnlockedInWorld}
                  className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                  title="Siguiente Sector Desbloqueado"
                >
                  <ChevronRight className="w-4 h-4 text-slate-200" />
                </button>
              </div>

              <button
                onClick={() => handleActivateLandmark(nearbyLandmark)}
                disabled={nearbyLandmark.isLocked}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>[E] ENTRAR AL SECTOR {effectivePortalLevel}</span>
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <button
                onClick={() => handleActivateLandmark(nearbyLandmark)}
                className="px-5 py-2.5 rounded-xl border border-purple-400 bg-slate-950/95 hover:bg-purple-900 text-white font-bold text-xs md:text-sm shadow-2xl flex items-center gap-2.5 transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current text-purple-300" />
                <span>[E / Tocar] {nearbyLandmark.label}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4. Left-Bottom Touch Joystick */}
      <div className="absolute bottom-5 left-4 md:bottom-6 md:left-6 z-20 flex flex-col items-center gap-1 pointer-events-auto">
        <div
          ref={joystickRef}
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickUp}
          onPointerCancel={handleStickUp}
          className="w-24 h-24 md:w-28 md:h-28 rounded-full bg-slate-950/88 border-2 border-purple-500/40 relative flex items-center justify-center shadow-xl touch-none cursor-pointer"
        >
          <div
            className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-gradient-to-tr from-purple-700 to-indigo-500 border-2 border-purple-300 shadow flex items-center justify-center pointer-events-none"
            style={{
              transform: `translate(${stickPos.x}px, ${stickPos.y}px)`,
              transition: isDraggingStick ? 'none' : 'transform 0.12s ease-out',
            }}
          >
            <div className="w-2.5 h-2.5 rounded-full bg-white/80" />
          </div>
        </div>
        <span className="text-[10px] text-slate-300 bg-slate-950/85 px-2 py-0.5 rounded font-mono">
          WASD / Tocar suelo
        </span>
      </div>
    </div>
  );
};
