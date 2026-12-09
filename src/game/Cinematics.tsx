import {
  ChevronRight,
  FastForward,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { soundEngine } from './audio';
import { ENDING_SCENES, INTRO_SCENES } from './data';
import {
  ApeBossSprite,
  CatHeroSprite,
  CinematicIconSprite,
  CrownSprite,
  SanctuarySprite,
  SkullSprite,
  WeaponSprite,
} from './GameSprites';
import { BossConfig } from './types';

interface IntroCinematicProps {
  onComplete: () => void;
}

export const IntroCinematic: React.FC<IntroCinematicProps> = ({ onComplete }) => {
  const [sceneIdx, setSceneIdx] = useState(0);
  const scene = INTRO_SCENES[sceneIdx];

  const handleNext = () => {
    soundEngine.playPickup(false);
    if (sceneIdx < INTRO_SCENES.length - 1) {
      setSceneIdx(sceneIdx + 1);
    } else {
      soundEngine.playMeow(true);
      onComplete();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black text-slate-100 flex flex-col justify-between p-6 md:p-12 select-none overflow-hidden animate-scene-reveal">
      {/* Background Ambience */}
      <div
        className={`absolute inset-0 bg-gradient-to-b ${scene.bg} opacity-50 transition-all duration-1000`}
      />

      {/* Top Bar with Skip */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-purple-400 font-cinzel font-bold tracking-widest text-xs md:text-sm">
            CINEMÁTICA INTRODUCTORIA
          </span>
          <span className="text-xs text-slate-500 font-mono">
            [{sceneIdx + 1} / {INTRO_SCENES.length}]
          </span>
        </div>

        <button
          onClick={() => {
            soundEngine.playPickup(false);
            onComplete();
          }}
          className="px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/60 text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition"
        >
          <span>Saltar</span>
          <FastForward className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Center Pixel Illustration Visual */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto max-w-2xl mx-auto text-center">
        {/* Animated Visual Box */}
        <div className="w-36 h-36 md:w-48 md:h-48 rounded-3xl bg-slate-950/80 border-2 border-purple-500/40 p-4 shadow-2xl flex items-center justify-center relative mb-6">
          {sceneIdx === 0 && <CrownSprite className="w-24 h-24" />}
          {sceneIdx === 1 && <CatHeroSprite className="w-24 h-24" />}
          {sceneIdx === 2 && <SanctuarySprite className="w-24 h-24" />}
          {sceneIdx === 3 && <ApeBossSprite className="w-24 h-24" />}
          {sceneIdx === 4 && <WeaponSprite className="w-24 h-24" accent="#C084FC" />}

          {/* Underworld violet particles */}
          <div className="absolute -top-3 -right-3 text-purple-400">
            <Sparkles className="w-6 h-6 animate-spin" />
          </div>
        </div>

        {/* Scene Title */}
        <h2 className="text-xl md:text-2xl font-bold font-cinzel text-white mb-4 tracking-wide">
          {scene.title}
        </h2>

        {/* Narration Text */}
        <p className="text-sm md:text-base text-slate-200 leading-relaxed font-medium bg-slate-950/60 backdrop-blur-md p-6 rounded-2xl border border-slate-800/80 shadow-xl whitespace-pre-line">
          {scene.narration}
        </p>
      </div>

      {/* Bottom Continue Action */}
      <div className="relative z-10 flex items-center justify-end">
        <button
          onClick={handleNext}
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-600 hover:to-indigo-500 text-white font-bold text-sm tracking-wide shadow-xl flex items-center gap-2 active:scale-95 transition"
        >
          <span>{sceneIdx === INTRO_SCENES.length - 1 ? 'EMPUÑAR EL ARMA' : 'CONTINUAR'}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// Boss Pre-Fight Cinematic
interface BossCinematicProps {
  bossConfig: BossConfig;
  onFight: () => void;
}

export const BossCinematic: React.FC<BossCinematicProps> = ({ bossConfig, onFight }) => {
  const [dialogueIdx, setDialogueIdx] = useState(0);
  const currentLine = bossConfig.cinematicIntro.dialogue[dialogueIdx];

  const handleNext = () => {
    soundEngine.playPickup(false);
    if (dialogueIdx < bossConfig.cinematicIntro.dialogue.length - 1) {
      setDialogueIdx(dialogueIdx + 1);
    } else {
      soundEngine.playMeow(true);
      onFight();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md text-slate-100 flex flex-col justify-between p-6 md:p-12 select-none animate-scene-reveal">
      {/* Header */}
      <div className="relative z-10 flex items-center justify-between border-b border-red-900/60 pb-3">
        <div className="flex items-center gap-2.5">
          <SkullSprite className="w-7 h-7 shrink-0" />
          <div>
            <h1 className="text-sm md:text-base font-bold font-cinzel text-red-400">
              {bossConfig.isWorldBoss ? '¡ENFRENTAMIENTO DE JEFE DE MUNDO!' : '¡AVANZADA ENEMIGA: MINI-JEFE!'}
            </h1>
            <div className="text-xs text-slate-400 font-mono">
              Sector {bossConfig.level} · {bossConfig.name}
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            soundEngine.playMeow(true);
            onFight();
          }}
          className="px-3 py-1.5 rounded-xl bg-red-950/80 border border-red-700/80 text-xs font-bold text-red-300 hover:text-white transition flex items-center gap-1"
        >
          <span>Saltar</span>
          <FastForward className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Center Dialogue Box */}
      <div className="relative z-10 max-w-2xl mx-auto my-auto w-full">
        <div className="bg-slate-950/90 border-2 border-red-800/80 rounded-3xl p-6 md:p-8 shadow-2xl relative">
          {/* Speaker Portrait & Tag */}
          <div className="flex items-center gap-3 mb-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center shadow-inner">
              {currentLine?.speaker.includes('Gato') || currentLine?.speaker.includes('Tártaro') ? (
                <CatHeroSprite className="w-10 h-10" />
              ) : (
                <ApeBossSprite className="w-10 h-10" />
              )}
            </div>
            <div>
              <span className="text-xs uppercase tracking-wider text-slate-400 font-mono">
                {currentLine?.speaker.includes('Gato') ? 'Protagonista' : 'Comandante Simio'}
              </span>
              <h3 className="text-base md:text-lg font-bold text-white font-cinzel">
                {currentLine?.speaker}
              </h3>
            </div>
          </div>

          {/* Dialogue Speech */}
          <p className="text-sm md:text-base text-slate-200 font-medium leading-relaxed bg-slate-900/60 p-4 rounded-2xl border border-slate-800 mb-4 min-h-[80px]">
            {currentLine?.text}
          </p>

          {/* Protagonist Motivation */}
          <div className="text-xs text-amber-300/90 font-mono bg-amber-950/40 border border-amber-800/40 p-2.5 rounded-xl">
            <span className="font-bold">Motivación de Venganza:</span> {bossConfig.cinematicIntro.motivation}
          </div>
        </div>
      </div>

      {/* Action */}
      <div className="relative z-10 flex items-center justify-end">
        <button
          onClick={handleNext}
          className="px-8 py-3 rounded-2xl bg-gradient-to-r from-red-700 to-rose-600 hover:from-red-600 hover:to-rose-500 text-white font-bold text-sm tracking-wide shadow-2xl flex items-center gap-2 active:scale-95 transition"
        >
          <Swords className="w-4 h-4" />
          <span>
            {dialogueIdx === bossConfig.cinematicIntro.dialogue.length - 1 ? '¡INICIAR COMBATE!' : 'SIGUIENTE'}
          </span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// Ending Cinematic: "La Coronación del Dios Felino"
interface EndingCinematicProps {
  onRestart: () => void;
}

export const EndingCinematic: React.FC<EndingCinematicProps> = ({ onRestart }) => {
  const [sceneIdx, setSceneIdx] = useState(0);
  const scene = ENDING_SCENES[sceneIdx];

  const handleNext = () => {
    soundEngine.playPickup(true);
    if (sceneIdx < ENDING_SCENES.length - 1) {
      setSceneIdx(sceneIdx + 1);
    } else {
      soundEngine.playLevelUp();
      onRestart();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black text-slate-100 flex flex-col justify-between p-6 md:p-12 select-none overflow-hidden animate-scene-reveal">
      <div
        className={`absolute inset-0 bg-gradient-to-b ${scene.bg} opacity-60 transition-all duration-1000`}
      />

      {/* Top Header */}
      <div className="relative z-10 flex items-center justify-between border-b border-amber-500/50 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-amber-400 font-cinzel font-bold tracking-widest text-sm">
            CINEMÁTICA FINAL: LA CORONACIÓN DEL DIOS FELINO
          </span>
        </div>
        <div className="text-xs text-amber-300 font-mono">
          [{sceneIdx + 1} / {ENDING_SCENES.length}]
        </div>
      </div>

      {/* Center */}
      <div className="relative z-10 max-w-2xl mx-auto my-auto text-center">
        <div className="w-36 h-36 md:w-48 md:h-48 rounded-3xl bg-slate-950/80 border-2 border-amber-500/60 p-4 shadow-2xl flex items-center justify-center relative mb-6 mx-auto">
          {sceneIdx === 0 && <CinematicIconSprite kind="impact" className="w-24 h-24" />}
          {sceneIdx === 1 && <CatHeroSprite className="w-24 h-24" />}
          {sceneIdx === 2 && <CinematicIconSprite kind="heart" className="w-24 h-24" />}
          {sceneIdx === 3 && <CinematicIconSprite kind="peace" className="w-24 h-24" />}
          {sceneIdx === 4 && <CrownSprite className="w-24 h-24" />}
          {sceneIdx === 5 && <CinematicIconSprite kind="spark" className="w-24 h-24" />}
        </div>

        <h2 className="text-xl md:text-3xl font-bold font-cinzel text-amber-300 mb-4">
          {scene.title}
        </h2>

        <p className="text-sm md:text-base text-slate-200 leading-relaxed font-medium bg-slate-950/70 p-6 rounded-2xl border border-slate-800 shadow-xl whitespace-pre-line">
          {scene.narration}
        </p>
      </div>

      {/* Action */}
      <div className="relative z-10 flex items-center justify-end">
        <button
          onClick={handleNext}
          className="px-8 py-3 rounded-2xl bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-slate-950 font-extrabold text-sm tracking-wide shadow-2xl flex items-center gap-2 active:scale-95 transition"
        >
          <span>
            {sceneIdx === ENDING_SCENES.length - 1 ? 'VOLVER AL MAPA (MODO HEROICO DESBLOQUEADO)' : 'CONTINUAR'}
          </span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
