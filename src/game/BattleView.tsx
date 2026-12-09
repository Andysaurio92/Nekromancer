import {
  ArrowRight,
  Home,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Star,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio';
import { BOSSES_DATA, WORLDS_DATA } from './data';
import { GameEngine } from './engine';
import { savePlayerStats } from './gameState';
import { HUD } from './HUD';
import { ControlsOverlay } from './ControlsOverlay';
import { CrownSprite, GoldCoinSprite, SkullSprite, SoulCrystalSprite } from './GameSprites';
import { ParticleOverlay, ParticleOverlayHandle } from './ParticleOverlay';
import { BossConfig, PlayerStats, WorldConfig } from './types';

interface BattleViewProps {
  level: number;
  stats: PlayerStats;
  onUpdateStats: (s: PlayerStats) => void;
  onLiveStats?: (s: PlayerStats) => void;
  onStageSuccess: (nextLevel: number) => void;
  onReturnToMap: (fromLevel?: number) => void;
  onOpenShop: () => void;
  onTriggerEnding: () => void;
  onToggleSound: () => void;
  isMuted: boolean;
}

export const BattleView: React.FC<BattleViewProps> = ({
  level,
  stats,
  onUpdateStats,
  onLiveStats,
  onStageSuccess,
  onReturnToMap,
  onOpenShop,
  onTriggerEnding,
  onToggleSound,
  isMuted,
}) => {
  const threeMountRef = useRef<HTMLDivElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const particleRef = useRef<ParticleOverlayHandle>(null);
  const latestStatsRef = useRef<PlayerStats>(stats);
  latestStatsRef.current = stats;

  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [battleState, setBattleState] = useState<'PLAYING' | 'VICTORY' | 'DEFEAT'>('PLAYING');
  const [victoryStars, setVictoryStars] = useState<number>(3);
  const [victoryRewards, setVictoryRewards] = useState<{ gold: number; souls: number }>({ gold: 0, souls: 0 });
  const [levelUpBanner, setLevelUpBanner] = useState<{ level: number; key: number } | null>(null);
  const levelUpTimerRef = useRef<number | null>(null);

  const worldIndex = Math.min(5, Math.ceil(level / 10));
  const world: WorldConfig = WORLDS_DATA[worldIndex - 1] || WORLDS_DATA[0];
  const bossConfig: BossConfig | null = BOSSES_DATA.find((b) => b.level === level) || null;

  // Boss live HP reference for HUD
  const [bossHpState, setBossHpState] = useState<{ hp: number; maxHp: number } | null>(null);

  const createBattleEngine = (
    mountEl: HTMLElement,
    overlayCanvas: HTMLCanvasElement,
    initialStats: PlayerStats
  ) => {
    let instance: GameEngine;
    instance = new GameEngine(mountEl, overlayCanvas, level, initialStats, {
      onStatsChange: (updated) => {
        latestStatsRef.current = updated;
        (onLiveStats ?? onUpdateStats)(updated);

        // Update Boss HP for HUD if present
        if (instance.bossConfig) {
          const bossEntity = instance.enemies.find((e) => e.type === 'boss');
          if (bossEntity) {
            setBossHpState({ hp: bossEntity.hp, maxHp: bossEntity.maxHp });
          } else {
            setBossHpState(null);
          }
        }
      },
      onEnemyDefeated: (payload) => {
        particleRef.current?.spawnEnemyDefeatBurst(payload);
      },
      onPlayerLevelUp: (payload) => {
        particleRef.current?.spawnLevelUpBurst(payload);
        setLevelUpBanner({ level: payload.newLevel, key: Date.now() });
        if (levelUpTimerRef.current) {
          window.clearTimeout(levelUpTimerRef.current);
        }
        levelUpTimerRef.current = window.setTimeout(() => {
          setLevelUpBanner(null);
          levelUpTimerRef.current = null;
        }, 2500);
      },
      onStageComplete: () => {
        soundEngine.playLevelUp();
        setBattleState('VICTORY');

        const currentStats = latestStatsRef.current;
        const hpRatio = currentStats.maxHp > 0 ? currentStats.hp / currentStats.maxHp : 1;
        const stars = hpRatio > 0.72 ? 3 : hpRatio > 0.38 ? 2 : 1;

        const goldMult = bossConfig ? (bossConfig.isWorldBoss ? 2 : 1.5) : 1;
        const goldReward = Math.floor(150 * world.id * goldMult);
        const soulsReward = 80 * world.id + (bossConfig ? (bossConfig.isWorldBoss ? 120 * world.id : 60 * world.id) : 0);

        setVictoryStars(stars);
        setVictoryRewards({ gold: goldReward, souls: soulsReward });

        const nextHighestLevel =
          level >= currentStats.highestLevel ? Math.min(50, level + 1) : currentStats.highestLevel;
        const nextHighestWorld = Math.max(
          currentStats.highestWorld,
          Math.min(5, Math.ceil(nextHighestLevel / 10))
        );

        const updatedStats: PlayerStats = {
          ...currentStats,
          gold: Math.min(100000000, (currentStats.gold || 0) + goldReward),
          souls: Math.min(100000000, (currentStats.souls || 0) + soulsReward),
          highestLevel: nextHighestLevel,
          highestWorld: nextHighestWorld,
          completedLevels: {
            ...currentStats.completedLevels,
            [level]: {
              stars: Math.max(stars, currentStats.completedLevels[level]?.stars || 0),
              highscore: (currentStats.completedLevels[level]?.highscore || 0) + 1000 * stars,
            },
          },
          heroicModeUnlocked: level === 50 ? true : currentStats.heroicModeUnlocked,
          activeBuffs: { regenTimer: 0, frenzyTimer: 0, agilityTimer: 0, shieldTimer: 0, shieldHp: 0 },
          statusEffects: { slowedTimer: 0, burnedTimer: 0, frozenTimer: 0 },
        };

        savePlayerStats(updatedStats);
        latestStatsRef.current = updatedStats;
        onUpdateStats(updatedStats);
      },
      onPlayerDeath: () => {
        soundEngine.playExplosion();
        setBattleState('DEFEAT');
      },
    });
    return instance;
  };

  // Initialize 3D engine whenever level changes
  useEffect(() => {
    if (!threeMountRef.current || !overlayCanvasRef.current) return;

    setBattleState('PLAYING');
    setIsPaused(false);
    setBossHpState(null);
    setLevelUpBanner(null);
    particleRef.current?.clear();

    const newEngine = createBattleEngine(threeMountRef.current, overlayCanvasRef.current, stats);
    setEngine(newEngine);
    newEngine.start();

    const handleResize = () => {
      newEngine.resizeCanvas();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (levelUpTimerRef.current) {
        window.clearTimeout(levelUpTimerRef.current);
        levelUpTimerRef.current = null;
      }
      newEngine.dispose();
    };
  }, [level]);

  // Handle Pause
  const handleTogglePause = () => {
    if (isPaused) {
      engine?.start();
      setIsPaused(false);
    } else {
      engine?.stop();
      setIsPaused(true);
    }
  };

  const handleRestart = () => {
    const resetStats: PlayerStats = {
      ...latestStatsRef.current,
      hp: latestStatsRef.current.maxHp,
      stamina: 100,
      activeSkillCooldowns: {},
      activeBuffs: { regenTimer: 0, frenzyTimer: 0, agilityTimer: 0, shieldTimer: 0, shieldHp: 0 },
      statusEffects: { slowedTimer: 0, burnedTimer: 0, frozenTimer: 0 },
    };
    latestStatsRef.current = resetStats;
    onUpdateStats(resetStats);
    setBattleState('PLAYING');
    setIsPaused(false);
    setBossHpState(null);
    setLevelUpBanner(null);
    particleRef.current?.clear();
    if (threeMountRef.current && overlayCanvasRef.current) {
      engine?.dispose();
      const reEngine = createBattleEngine(threeMountRef.current, overlayCanvasRef.current, resetStats);
      setEngine(reEngine);
      reEngine.start();
    }
  };

  const handleAdvanceStage = () => {
    engine?.stop();
    onStageSuccess(level + 1);
  };

  return (
    <div className="relative w-full h-full bg-black overflow-hidden select-none animate-scene-reveal">
      {/* Dedicated Empty WebGL Mount Container */}
      <div
        ref={threeMountRef}
        className="w-full h-full block touch-none"
      />

      {/* Sibling 2D Canvas Overlay for Floating Combat Numbers & Stage Progress */}
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full block pointer-events-none z-[5]"
      />

      {/* Lightweight VFX Particle Canvas (Enemy Defeats & Level-Ups) */}
      <ParticleOverlay ref={particleRef} />

      {/* CSS Animated Level-Up Screen Flash & Banner */}
      {levelUpBanner && (
        <div key={levelUpBanner.key} className="fixed inset-0 pointer-events-none z-[25]">
          <div
            className="absolute inset-0 animate-levelup-flash"
            style={{
              background:
                'radial-gradient(circle at center, rgba(250, 204, 21, 0.08) 25%, rgba(168, 85, 247, 0.28) 100%)',
              boxShadow: 'inset 0 0 80px rgba(250, 204, 21, 0.45)',
            }}
          />
          <div className="absolute top-24 left-1/2 animate-levelup-banner">
            <div className="relative overflow-hidden bg-slate-950/90 border border-amber-400/80 rounded-xl px-6 py-2.5 shadow-2xl shadow-purple-950/80 text-center">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-300/25 to-transparent animate-levelup-shimmer" />
              <div className="relative flex items-center justify-center gap-2 text-amber-300 font-black font-cinzel tracking-widest text-sm md:text-base">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>ASCENSIÓN FELINA · NIVEL {levelUpBanner.level}</span>
                <Sparkles className="w-4 h-4 text-purple-400" />
              </div>
              <div className="relative text-[11px] font-mono text-sky-300 mt-0.5">
                +15 HP MÁX · +2% DAÑO · -1.5% RECARGA · SALUD RESTAURADA
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top HUD */}
      <HUD
        stats={stats}
        world={world}
        level={level}
        bossConfig={bossConfig}
        bossHp={bossHpState?.hp}
        bossMaxHp={bossHpState?.maxHp}
        isPaused={isPaused}
        onTogglePause={handleTogglePause}
        onToggleSound={onToggleSound}
        isMuted={isMuted}
      />

      {/* Interactive Controls Overlay */}
      {battleState === 'PLAYING' && !isPaused && (
        <ControlsOverlay engine={engine} stats={stats} />
      )}

      {/* PAUSE MODAL */}
      {isPaused && (
        <div className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-950 border border-slate-800 rounded-3xl p-6 text-center text-slate-100 shadow-2xl">
            <h2 className="text-xl font-bold font-cinzel text-purple-300 mb-2">
              JUEGO PAUSADO
            </h2>
            <p className="text-xs text-slate-400 mb-6">
              Sector {level} · {world.name}
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={handleTogglePause}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm shadow-md transition"
              >
                Reanudar Combate
              </button>

              <button
                onClick={handleRestart}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reiniciar Sector</span>
              </button>

              <button
                onClick={() => {
                  engine?.stop();
                  onReturnToMap();
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 font-semibold text-sm transition flex items-center justify-center gap-1.5"
              >
                <Home className="w-4 h-4" />
                <span>Volver al Mapa del Mundo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY MODAL */}
      {battleState === 'VICTORY' && (
        <div className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-gradient-to-b from-purple-950/95 via-slate-950 to-slate-950 border-2 border-purple-500/80 rounded-3xl p-6 md:p-8 text-center text-slate-100 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-purple-500/20 border border-purple-400/50 flex items-center justify-center mx-auto mb-3 shadow-lg">
              <CrownSprite className="w-10 h-10" />
            </div>

            <h2 className="text-2xl font-black font-cinzel text-amber-300 mb-1">
              ¡SECTOR DESPEJADO!
            </h2>
            <p className="text-xs text-slate-400 mb-4 font-mono">
              La resistencia simia ha sido aniquilada en el Sector {level}
            </p>

            {/* Stars */}
            <div className="flex items-center justify-center gap-2 mb-6">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-8 h-8 ${
                    s <= victoryStars
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-700 fill-slate-900'
                  }`}
                />
              ))}
            </div>

            {/* Rewards */}
            <div className="grid grid-cols-2 gap-3 bg-slate-900/80 p-3 rounded-2xl border border-slate-800 font-mono text-xs mb-6 tabular-nums">
              <div className="flex items-center justify-center gap-1.5 text-amber-400 font-bold">
                <GoldCoinSprite className="w-4 h-4" />
                <span>+{victoryRewards.gold.toLocaleString()} Oro</span>
              </div>
              <div className="flex items-center justify-center gap-1.5 text-purple-400 font-bold">
                <SoulCrystalSprite className="w-4 h-4" />
                <span>+{victoryRewards.souls.toLocaleString()} Almas</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2.5">
              {level === 50 ? (
                <button
                  onClick={() => {
                    engine?.stop();
                    onTriggerEnding();
                  }}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-extrabold text-sm shadow-xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>VER CINEMÁTICA FINAL: CORONACIÓN FELINA</span>
                </button>
              ) : (
                <>
                  <button
                    onClick={() => {
                      engine?.stop();
                      onReturnToMap(level);
                    }}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white font-extrabold text-sm shadow-xl shadow-purple-950/60 transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
                  >
                    <Home className="w-4 h-4" />
                    <span>VOLVER AL MENÚ DEL MUNDO {level < 50 ? `(SECTOR ${level + 1} DESBLOQUEADO)` : ''}</span>
                  </button>

                  <button
                    onClick={handleAdvanceStage}
                    className="w-full py-2.5 rounded-xl bg-slate-900 border border-slate-700/80 hover:bg-slate-800 text-slate-300 hover:text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                  >
                    <span>Entrar Directamente al Sector {level + 1}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DEFEAT MODAL */}
      {battleState === 'DEFEAT' && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-gradient-to-b from-red-950/80 via-slate-950 to-slate-950 border-2 border-red-700/80 rounded-3xl p-6 md:p-8 text-center text-slate-100 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-400/50 flex items-center justify-center mx-auto mb-3">
              <SkullSprite className="w-10 h-10" />
            </div>

            <h2 className="text-2xl font-black font-cinzel text-red-400 mb-1">
              HAS CAÍDO EN COMBATE
            </h2>
            <p className="text-xs text-slate-400 mb-6 font-mono leading-relaxed">
              Los gorilas de Wukong resistieron tu ofensiva. El alma de Tártaro aguarda tu regreso.
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={handleRestart}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm shadow-xl transition flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reintentar Sector {level}</span>
              </button>

              <button
                onClick={() => {
                  const healed: PlayerStats = { ...latestStatsRef.current, hp: latestStatsRef.current.maxHp };
                  latestStatsRef.current = healed;
                  onUpdateStats(healed);
                  onOpenShop();
                }}
                className="w-full py-2.5 rounded-xl bg-amber-950/70 border border-amber-600/60 hover:bg-amber-900/70 text-amber-300 font-bold text-xs transition flex items-center justify-center gap-1.5"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Mejorar en la Tienda de Barnaby</span>
              </button>

              <button
                onClick={() => {
                  engine?.stop();
                  onReturnToMap();
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 font-semibold text-xs transition"
              >
                Volver al Mapa del Mundo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
