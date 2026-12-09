import { ArrowDown, ArrowUp, Crosshair, Wind } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { SKILLS_DATA } from './data';
import { GameEngine } from './engine';
import { PotionSprite, SkillSprite } from './GameSprites';
import { PlayerStats } from './types';

interface ControlsOverlayProps {
  engine: GameEngine | null;
  stats: PlayerStats;
}

export const ControlsOverlay: React.FC<ControlsOverlayProps> = ({ engine, stats }) => {
  const joystickRef = useRef<HTMLDivElement>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const shootPointerIdRef = useRef<number | null>(null);
  const dashPointerIdRef = useRef<number | null>(null);

  const [stickPos, setStickPos] = useState({ x: 0, y: 0 });
  const [isDraggingStick, setIsDraggingStick] = useState(false);
  const [isShootingHeld, setIsShootingHeld] = useState(false);
  const [isDashHeld, setIsDashHeld] = useState(false);

  // Keyboard controls listener
  useEffect(() => {
    const keysDown = new Set<string>();

    const updateFromKeys = () => {
      if (!engine) return;
      let mx = 0;
      let my = 0;

      if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) mx -= 1;
      if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) mx += 1;
      if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) my += 1;
      if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) my -= 1;

      engine.input.moveX = mx;
      engine.input.moveY = my;
      engine.input.shoot = keysDown.has('Space') || keysDown.has('KeyJ');
      engine.input.dash = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') || keysDown.has('KeyK');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      keysDown.add(e.code);
      updateFromKeys();

      // Resolve equipped skills from Dojo (fallback safely to unlocked defaults)
      const s1Obj = SKILLS_DATA.find((s) => s.id === stats.skill1 && stats.level >= s.unlockLevel) || SKILLS_DATA.find((s) => s.id === 'claws')!;
      const fallbackS2Id = stats.level >= 40 ? 'frenzy' : stats.level >= 25 ? 'meteors' : 'shield';
      const s2Obj = SKILLS_DATA.find((s) => s.id === stats.skill2 && stats.level >= s.unlockLevel) || SKILLS_DATA.find((s) => s.id === fallbackS2Id)!;

      // Skills on keys F, E and R
      if (e.code === 'KeyF') {
        engine?.activateSkill('fireball');
      } else if (e.code === 'KeyE') {
        engine?.activateSkill(s1Obj.id);
      } else if (e.code === 'KeyR') {
        engine?.activateSkill(s2Obj.id);
      } else if (e.code === 'Digit1') {
        engine?.usePotion('regen');
      } else if (e.code === 'Digit2') {
        engine?.usePotion('frenzy');
      } else if (e.code === 'Digit3') {
        engine?.usePotion('agility');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
      updateFromKeys();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [engine, stats.level, stats.skill1, stats.skill2]);

  // Multi-touch safe PointerEvent joystick handlers
  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    if (!joystickRef.current || !engine) return;
    const rect = joystickRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const maxRadius = rect.width / 2;
    const dist = Math.hypot(dx, dy);

    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);

    const normX = (Math.cos(angle) * clampedDist) / maxRadius;
    const normY = -(Math.sin(angle) * clampedDist) / maxRadius; // invert Y for jump/drop

    setStickPos({
      x: Math.cos(angle) * clampedDist,
      y: Math.sin(angle) * clampedDist,
    });

    engine.input.moveX = normX;
    engine.input.moveY = normY;
  };

  const handleStickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (stickPointerIdRef.current !== null) return;
    stickPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingStick(true);
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    stickPointerIdRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDraggingStick(false);
    setStickPos({ x: 0, y: 0 });
    if (engine) {
      engine.input.moveX = 0;
      engine.input.moveY = 0;
    }
  };

  const triggerJump = (e: React.PointerEvent) => {
    e.preventDefault();
    if (!engine) return;
    if (engine.player.isGrounded && (stats.statusEffects?.frozenTimer || 0) <= 0) {
      engine.player.vy = -650;
      engine.player.isGrounded = false;
    }
  };

  const triggerDropThrough = (e: React.PointerEvent) => {
    e.preventDefault();
    if (!engine) return;
    if (engine.player.isGrounded && engine.player.y < engine.floorY - 4) {
      engine.player.dropThroughTimer = 0.25;
      engine.player.isGrounded = false;
      engine.player.vy = 60;
    }
  };

  // Skill definitions (bound to stats.skill1 & stats.skill2 chosen in Orion's Dojo)
  const fireballData = SKILLS_DATA.find(s => s.id === 'fireball')!;
  const skill1Data =
    SKILLS_DATA.find(s => s.id === stats.skill1 && stats.level >= s.unlockLevel) ||
    SKILLS_DATA.find(s => s.id === 'claws')!;
  const fallbackSkill2Id = stats.level >= 40 ? 'frenzy' : stats.level >= 25 ? 'meteors' : 'shield';
  const skill2Data =
    SKILLS_DATA.find(s => s.id === stats.skill2 && stats.level >= s.unlockLevel) ||
    SKILLS_DATA.find(s => s.id === fallbackSkill2Id)!;
  const currentSkill1Id = skill1Data.id;
  const currentSkill2Id = skill2Data.id;

  const cdFire = stats.activeSkillCooldowns['fireball'] || 0;
  const cd1 = stats.activeSkillCooldowns[currentSkill1Id] || 0;
  const cd2 = stats.activeSkillCooldowns[currentSkill2Id] || 0;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 md:p-6 select-none">
      {/* Spacer for top HUD */}
      <div className="h-20" />

      {/* Bottom Controls Area */}
      <div className="flex items-end justify-between w-full gap-2">
        {/* Left: Virtual Joystick */}
        <div className="pointer-events-auto flex flex-col items-center gap-1">
          <div
            ref={joystickRef}
            onPointerDown={handleStickPointerDown}
            onPointerMove={handleStickPointerMove}
            onPointerUp={handleStickPointerUp}
            onPointerCancel={handleStickPointerUp}
            className="w-28 h-28 md:w-36 md:h-36 rounded-full bg-slate-950/88 border-2 border-purple-500/35 relative flex items-center justify-center shadow-2xl touch-none cursor-pointer active:border-purple-400"
          >
            {/* Guide crosshairs */}
            <div className="absolute w-full h-[1px] bg-slate-700/40 pointer-events-none" />
            <div className="absolute h-full w-[1px] bg-slate-700/40 pointer-events-none" />

            {/* Thumbstick */}
            <div
              className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-gradient-to-tr from-purple-700 to-indigo-500 border-2 border-purple-300 shadow-lg flex items-center justify-center text-white pointer-events-none"
              style={{
                transform: `translate(${stickPos.x}px, ${stickPos.y}px)`,
                transition: isDraggingStick ? 'none' : 'transform 0.12s ease-out',
              }}
            >
              <div className="w-3 h-3 rounded-full bg-white/80" />
            </div>
          </div>
          <span className="text-[10px] text-slate-400 font-mono tracking-wider">
            [WASD / MOVER]
          </span>
        </div>

        {/* Center-Right: Quick Potions Slots */}
        <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2 mb-1">
          {/* Potion 1: Regen */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              engine?.usePotion('regen');
            }}
            className={`flex flex-col items-center justify-center w-11 h-11 md:w-14 md:h-14 rounded-2xl border transition active:scale-90 backdrop-blur-none bg-slate-950/88 shadow-lg touch-none cursor-pointer ${
              (stats.potions.regen || 0) > 0
                ? 'bg-emerald-950/85 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/80'
                : 'bg-slate-900/55 border-slate-800 text-slate-600 opacity-60'
            }`}
            title="Poción de Regeneración (Tecla 1)"
          >
            <PotionSprite type="regen" className="w-5 h-5 md:w-6 md:h-6" />
            <span className="text-[10px] font-mono font-bold mt-0.5">x{stats.potions.regen || 0}</span>
          </button>

          {/* Potion 2: Frenzy */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              engine?.usePotion('frenzy');
            }}
            className={`flex flex-col items-center justify-center w-11 h-11 md:w-14 md:h-14 rounded-2xl border transition active:scale-90 backdrop-blur-none bg-slate-950/88 shadow-lg touch-none cursor-pointer ${
              (stats.potions.frenzy || 0) > 0
                ? 'bg-amber-950/85 border-amber-500/50 text-amber-300 hover:bg-amber-900/80'
                : 'bg-slate-900/55 border-slate-800 text-slate-600 opacity-60'
            }`}
            title="Poción de Frenesí (Tecla 2)"
          >
            <PotionSprite type="frenzy" className="w-5 h-5 md:w-6 md:h-6" />
            <span className="text-[10px] font-mono font-bold mt-0.5">x{stats.potions.frenzy || 0}</span>
          </button>

          {/* Potion 3: Agility */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              engine?.usePotion('agility');
            }}
            className={`flex flex-col items-center justify-center w-11 h-11 md:w-14 md:h-14 rounded-2xl border transition active:scale-90 backdrop-blur-none bg-slate-950/88 shadow-lg touch-none cursor-pointer ${
              (stats.potions.agility || 0) > 0
                ? 'bg-sky-950/85 border-sky-500/50 text-sky-300 hover:bg-sky-900/80'
                : 'bg-slate-900/55 border-slate-800 text-slate-600 opacity-60'
            }`}
            title="Poción de Agilidad (Tecla 3)"
          >
            <PotionSprite type="agility" className="w-5 h-5 md:w-6 md:h-6" />
            <span className="text-[10px] font-mono font-bold mt-0.5">x{stats.potions.agility || 0}</span>
          </button>
        </div>

        {/* Right: Multi-button Cluster (Skills + Platform Jump/Drop + Dash + Shoot) */}
        <div className="pointer-events-auto flex items-end gap-2.5 md:gap-3">
          {/* Action & Skills Grid (2 columns x 3 rows) */}
          <div className="grid grid-cols-2 gap-2 mb-1">
            {/* Skill 0: Llama Espectral (Lv 1) [F] */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                engine?.activateSkill('fireball');
              }}
              disabled={cdFire > 0}
              className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl border flex flex-col items-center justify-center relative overflow-hidden transition active:scale-90 backdrop-blur-none bg-slate-950/88 shadow-xl touch-none cursor-pointer ${
                cdFire > 0
                  ? 'bg-slate-900/80 border-slate-700 text-slate-500'
                  : 'bg-fuchsia-950/85 border-fuchsia-500/60 text-fuchsia-300 hover:bg-fuchsia-900/80'
              }`}
              title={`${fireballData.name} (Tecla F)`}
            >
              <SkillSprite skillId="fireball" className="w-5 h-5" />
              <span className="text-[8px] font-mono mt-0.5">
                {cdFire > 0 ? `${Math.ceil(cdFire)}s` : '[F] LLAMA'}
              </span>
              {cdFire > 0 && (
                <div
                  className="absolute inset-0 bg-slate-950/75 pointer-events-none"
                  style={{
                    height: `${Math.min(100, (cdFire / fireballData.cooldown) * 100)}%`,
                    top: 0,
                  }}
                />
              )}
            </button>

            {/* Skill 2 (Lv 15 / 25 / 40) [R] */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                engine?.activateSkill(currentSkill2Id);
              }}
              disabled={cd2 > 0 || stats.level < skill2Data.unlockLevel}
              className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl border flex flex-col items-center justify-center relative overflow-hidden transition active:scale-90 backdrop-blur-none bg-slate-950/88 shadow-xl touch-none cursor-pointer ${
                stats.level < skill2Data.unlockLevel
                  ? 'bg-slate-950/60 border-slate-800 text-slate-600'
                  : cd2 > 0
                  ? 'bg-slate-900/80 border-slate-700 text-slate-500'
                  : 'bg-indigo-950/85 border-indigo-500/60 text-indigo-300 hover:bg-indigo-900/80'
              }`}
              title={`${skill2Data.name} (Tecla R)`}
            >
              <SkillSprite skillId={currentSkill2Id} className="w-5 h-5" />
              <span className="text-[8px] font-mono mt-0.5">
                {stats.level < skill2Data.unlockLevel ? `Lv.${skill2Data.unlockLevel}` : cd2 > 0 ? `${Math.ceil(cd2)}s` : '[R]'}
              </span>
              {cd2 > 0 && (
                <div
                  className="absolute inset-0 bg-slate-950/75 pointer-events-none"
                  style={{
                    height: `${Math.min(100, (cd2 / skill2Data.cooldown) * 100)}%`,
                    top: 0,
                  }}
                />
              )}
            </button>

            {/* Skill 1 [E] */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                engine?.activateSkill(currentSkill1Id);
              }}
              disabled={cd1 > 0 || stats.level < skill1Data.unlockLevel}
              className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl border flex flex-col items-center justify-center relative overflow-hidden transition active:scale-90 backdrop-blur-none bg-slate-950/88 shadow-xl touch-none cursor-pointer ${
                stats.level < skill1Data.unlockLevel
                  ? 'bg-slate-950/60 border-slate-800 text-slate-600'
                  : cd1 > 0
                  ? 'bg-slate-900/80 border-slate-700 text-slate-500'
                  : 'bg-purple-950/85 border-purple-500/60 text-purple-300 hover:bg-purple-900/80'
              }`}
              title={`${skill1Data.name} (Tecla E)`}
            >
              <SkillSprite skillId={currentSkill1Id} className="w-5 h-5" />
              <span className="text-[8px] font-mono mt-0.5">
                {stats.level < skill1Data.unlockLevel ? `Lv.${skill1Data.unlockLevel}` : cd1 > 0 ? `${Math.ceil(cd1)}s` : '[E]'}
              </span>
              {cd1 > 0 && (
                <div
                  className="absolute inset-0 bg-slate-950/75 pointer-events-none"
                  style={{
                    height: `${Math.min(100, (cd1 / skill1Data.cooldown) * 100)}%`,
                    top: 0,
                  }}
                />
              )}
            </button>

            {/* Dash / Roll Button (Multi-touch Pointer Capture) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                dashPointerIdRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                setIsDashHeld(true);
                if (engine) engine.input.dash = true;
              }}
              onPointerUp={(e) => {
                if (dashPointerIdRef.current !== e.pointerId) return;
                dashPointerIdRef.current = null;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                setIsDashHeld(false);
                if (engine) engine.input.dash = false;
              }}
              onPointerCancel={(e) => {
                if (dashPointerIdRef.current !== e.pointerId) return;
                dashPointerIdRef.current = null;
                setIsDashHeld(false);
                if (engine) engine.input.dash = false;
              }}
              className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl border flex flex-col items-center justify-center transition shadow-xl touch-none cursor-pointer ${
                isDashHeld
                  ? 'bg-sky-700/90 border-sky-300 text-white scale-90'
                  : 'bg-sky-950/85 border-sky-500/50 text-sky-300 hover:bg-sky-900/80 active:scale-90'
              }`}
              title="Dash Felino / Romper Hielo (Shift)"
            >
              <Wind className="w-5 h-5 text-sky-400" />
              <span className="text-[8px] font-mono mt-0.5">[SHIFT]</span>
            </button>

            {/* Drop Down Platform Button */}
            <button
              type="button"
              onPointerDown={triggerDropThrough}
              className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-slate-900/85 border border-slate-600/60 text-slate-300 hover:bg-slate-800/90 flex flex-col items-center justify-center transition active:scale-90 shadow-xl touch-none cursor-pointer"
              title="Bajar de Plataforma (S / Flecha Abajo)"
            >
              <ArrowDown className="w-5 h-5 text-slate-300" />
              <span className="text-[8px] font-mono mt-0.5">[S] BAJAR</span>
            </button>

            {/* Jump Button */}
            <button
              type="button"
              onPointerDown={triggerJump}
              className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-indigo-950/85 border border-indigo-500/50 text-indigo-300 hover:bg-indigo-900/80 flex flex-col items-center justify-center transition active:scale-90 shadow-xl touch-none cursor-pointer"
              title="Salto Felino (W / Flecha Arriba)"
            >
              <ArrowUp className="w-5 h-5 text-indigo-400" />
              <span className="text-[8px] font-mono mt-0.5">[W] SALTO</span>
            </button>
          </div>

          {/* Big SHOOT Button (Multi-touch Pointer Capture) */}
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                shootPointerIdRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                setIsShootingHeld(true);
                if (engine) engine.input.shoot = true;
              }}
              onPointerUp={(e) => {
                if (shootPointerIdRef.current !== e.pointerId) return;
                shootPointerIdRef.current = null;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                setIsShootingHeld(false);
                if (engine) engine.input.shoot = false;
              }}
              onPointerCancel={(e) => {
                if (shootPointerIdRef.current !== e.pointerId) return;
                shootPointerIdRef.current = null;
                setIsShootingHeld(false);
                if (engine) engine.input.shoot = false;
              }}
              className={`w-20 h-20 md:w-24 md:h-24 rounded-full bg-gradient-to-tr from-purple-800 via-fuchsia-700 to-rose-600 border-4 shadow-2xl flex flex-col items-center justify-center text-white transition-all touch-none cursor-pointer ${
                isShootingHeld
                  ? 'scale-95 brightness-125 border-white shadow-fuchsia-500/40'
                  : 'border-purple-300/80 hover:brightness-110'
              }`}
              title="Disparo Principal (Espacio / J)"
            >
              <Crosshair className="w-8 h-8 md:w-10 md:h-10 text-white" />
              <span className="text-[10px] font-extrabold tracking-widest mt-0.5">
                DISPARO
              </span>
            </button>
            <span className="text-[9px] text-slate-400 font-mono">
              [ESPACIO / J]
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
