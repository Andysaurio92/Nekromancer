import { Pause, Sparkles, Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import {
  GoldCoinSprite,
  SkullSprite,
  SoulCrystalSprite,
  StatusSprite,
  SwordsBadgeSprite,
} from './GameSprites';
import { BossConfig, PlayerStats, WorldConfig } from './types';

interface HUDProps {
  stats: PlayerStats;
  world: WorldConfig;
  level: number;
  bossConfig: BossConfig | null;
  bossHp?: number;
  bossMaxHp?: number;
  isPaused: boolean;
  onTogglePause: () => void;
  onToggleSound: () => void;
  isMuted: boolean;
}

export const HUD: React.FC<HUDProps> = ({
  stats,
  world,
  level,
  bossConfig,
  bossHp,
  bossMaxHp,
  isPaused,
  onTogglePause,
  onToggleSound,
  isMuted,
}) => {
  const hpPercent = Math.max(0, Math.min(100, (stats.hp / stats.maxHp) * 100));
  const expPercent = Math.max(0, Math.min(100, (stats.currentExp / stats.expToNext) * 100));
  const staminaPercent = Math.max(0, Math.min(100, stats.stamina));

  const bossHpPercent = bossMaxHp && bossHp !== undefined ? Math.max(0, Math.min(100, (bossHp / bossMaxHp) * 100)) : 0;
  const frozenTimer = stats.statusEffects?.frozenTimer || 0;
  const burnedTimer = stats.statusEffects?.burnedTimer || 0;
  const slowedTimer = stats.statusEffects?.slowedTimer || 0;
  const hasStatusEffects = frozenTimer > 0 || burnedTimer > 0 || slowedTimer > 0;

  return (
    <div className="absolute top-0 left-0 right-0 p-3 md:p-4 pointer-events-none z-30 select-none flex flex-col gap-2">
      {/* Top Bar Grid: Left HP/EXP - Center Stage Info/Boss - Right Resources/Pause */}
      <div className="flex items-start justify-between gap-4">
        {/* Left: Player Vital Status */}
        <div className="bg-slate-950/92 border border-slate-800 rounded-xl p-2.5 shadow-xl flex flex-col gap-1.5 min-w-[190px] md:min-w-[240px]">
          {/* Level & Name */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-bold tracking-wide text-purple-400">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>TÁRTARO · NV. {stats.level}</span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              {Math.ceil(stats.hp)} / {stats.maxHp} HP
            </span>
          </div>

          {/* HP Bar */}
          <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-700/60 p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                hpPercent > 50 ? 'bg-gradient-to-r from-emerald-500 to-green-400' :
                hpPercent > 25 ? 'bg-gradient-to-r from-amber-500 to-yellow-400' :
                'bg-gradient-to-r from-rose-600 to-red-500'
              }`}
              style={{ width: `${hpPercent}%` }}
            />
          </div>

          {/* Sub bars: EXP & Stamina */}
          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <div>
              <div className="flex justify-between text-[9px] text-slate-400 font-mono mb-0.5">
                <span>EXP</span>
                <span>{Math.round(expPercent)}%</span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-purple-500 h-full rounded-full transition-all duration-200"
                  style={{ width: `${expPercent}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[9px] text-slate-400 font-mono mb-0.5">
                <span>ESTAMINA</span>
                <span>{Math.round(staminaPercent)}%</span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-sky-400 h-full rounded-full transition-all duration-150"
                  style={{ width: `${staminaPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Active Status Effect Alerts */}
          {hasStatusEffects && (
            <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-800/80">
              {frozenTimer > 0 && (
                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-950/95 border border-cyan-400/60 text-cyan-200 text-[10px] font-mono font-bold">
                  <StatusSprite status="frozen" className="w-3.5 h-3.5" />
                  <span>CONGELADO {frozenTimer.toFixed(1)}s</span>
                </div>
              )}
              {burnedTimer > 0 && (
                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-orange-950/90 border border-orange-400/60 text-orange-200 text-[10px] font-mono font-bold">
                  <StatusSprite status="burned" className="w-3.5 h-3.5" />
                  <span>QUEMADO {burnedTimer.toFixed(1)}s</span>
                </div>
              )}
              {slowedTimer > 0 && (
                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-950/90 border border-sky-400/60 text-sky-200 text-[10px] font-mono font-bold">
                  <StatusSprite status="slowed" className="w-3.5 h-3.5" />
                  <span>LENTO {slowedTimer.toFixed(1)}s</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Stage Title & World indicator */}
        <div className="flex flex-col items-center">
          <div className="bg-slate-950/92 border border-slate-800 rounded-xl px-4 py-1.5 shadow-xl text-center">
            <div className="text-[10px] tracking-wider text-slate-400 uppercase font-semibold">
              Mundo {world.id} · {world.name}
            </div>
            <div className="text-xs md:text-sm font-bold text-amber-400 font-cinzel flex items-center justify-center gap-1.5">
              {bossConfig ? (
                bossConfig.isWorldBoss ? (
                  <>
                    <SwordsBadgeSprite className="w-4 h-4" />
                    <span>JEFE DE MUNDO</span>
                  </>
                ) : (
                  <>
                    <SkullSprite className="w-4 h-4" />
                    <span>MINI-JEFE</span>
                  </>
                )
              ) : (
                `Sector ${level}`
              )}
            </div>
          </div>
        </div>

        {/* Right: Gold, Souls, Sound, Pause */}
        <div className="flex items-center gap-2">
          {/* Currencies */}
          <div className="bg-slate-950/92 border border-slate-800 rounded-xl px-3 py-1.5 shadow-xl flex items-center gap-3 text-xs font-mono">
            <div className="flex items-center gap-1.5 text-amber-400 font-semibold tabular-nums">
              <GoldCoinSprite className="w-4 h-4" />
              <span>{stats.gold.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1.5 text-purple-400 font-semibold tabular-nums">
              <SoulCrystalSprite className="w-4 h-4" />
              <span>{stats.souls.toLocaleString()}</span>
            </div>
          </div>

          {/* Interactive controls */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              onClick={onToggleSound}
              className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center hover:bg-slate-800 transition active:scale-95 shadow-md cursor-pointer"
              title={isMuted ? 'Activar Sonido' : 'Silenciar'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            <button
              onClick={onTogglePause}
              className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center hover:bg-slate-800 transition active:scale-95 shadow-md cursor-pointer"
              title="Pausar juego"
            >
              <Pause className="w-4 h-4 text-amber-400" />
            </button>
          </div>
        </div>
      </div>

      {/* Boss Health Bar if Boss active */}
      {bossConfig && bossHp !== undefined && bossMaxHp !== undefined && (
        <div className="self-center w-full max-w-lg mt-1 bg-slate-950/95 border border-red-900/80 rounded-xl p-2.5 shadow-2xl">
          <div className="flex items-center justify-between text-xs mb-1 px-1">
            <span className="font-bold text-red-400 tracking-wide font-cinzel">
              {bossConfig.name}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {Math.max(0, Math.ceil(bossHp))} / {bossMaxHp} HP
            </span>
          </div>
          <div className="w-full bg-slate-900 rounded-full h-3.5 overflow-hidden border border-red-800/50 p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-all duration-150"
              style={{ width: `${bossHpPercent}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
