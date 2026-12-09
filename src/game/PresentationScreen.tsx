import { Play } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { soundEngine } from './audio';
import { Presentation3D } from './Presentation3D';
import { CatAppearance } from './types';

interface PresentationScreenProps {
  appearance?: CatAppearance;
  equippedWeaponId?: string;
  playStudioIntro?: boolean;
  onIntroFinished?: () => void;
  onPlay: () => void;
}

export const PresentationScreen: React.FC<PresentationScreenProps> = ({
  appearance,
  equippedWeaponId,
  playStudioIntro = true,
  onIntroFinished,
  onPlay,
}) => {
  const [studioPhase, setStudioPhase] = useState<'in' | 'out' | 'done'>(
    playStudioIntro ? 'in' : 'done'
  );

  useEffect(() => {
    if (!playStudioIntro) {
      setStudioPhase('done');
      return;
    }

    const fadeTimer = window.setTimeout(() => {
      setStudioPhase('out');
    }, 2200);

    const doneTimer = window.setTimeout(() => {
      setStudioPhase('done');
      onIntroFinished?.();
    }, 2950);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [playStudioIntro, onIntroFinished]);

  const handleSkipIntro = () => {
    if (studioPhase !== 'in') return;
    setStudioPhase('out');
    window.setTimeout(() => {
      setStudioPhase('done');
      onIntroFinished?.();
    }, 450);
  };

  return (
    <div className="relative w-full h-full bg-[#060411] text-slate-100 overflow-hidden select-none">
      {/* Animated 3D Scene: Tártaro on the cliff looking at the castle on the mountain */}
      <Presentation3D appearance={appearance} equippedWeaponId={equippedWeaponId} />

      {/* Measured contrast scrims leaving center vista open */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(5,3,14,0.72) 0%, rgba(5,3,14,0.08) 38%, rgba(5,3,14,0.16) 68%, rgba(5,3,14,0.84) 100%)',
        }}
      />

      {/* Minimal Presentation UI: Strictly Title + Play Button */}
      <div
        className={`relative z-10 w-full h-full flex flex-col items-center justify-between px-6 py-12 md:py-16 transition-all duration-700 ${
          studioPhase === 'done' ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.02]'
        }`}
      >
        <div className="text-center mt-2 md:mt-4">
          <h1
            className="text-5xl sm:text-6xl md:text-7xl font-black font-cinzel tracking-[0.18em] text-white"
            style={{
              textShadow: '0 6px 32px rgba(88, 28, 135, 0.78), 0 2px 10px rgba(0, 0, 0, 0.9)',
              textWrap: 'balance',
            }}
          >
            NEKROMANCER
          </h1>
        </div>

        <div className="mb-4 md:mb-6">
          <button
            type="button"
            onClick={() => {
              soundEngine.playLevelUp();
              soundEngine.startMusic('menu');
              onPlay();
            }}
            className="group relative overflow-hidden min-h-[52px] px-12 py-3.5 rounded-2xl bg-gradient-to-r from-purple-700 via-fuchsia-600 to-amber-500 text-white font-cinzel font-extrabold text-lg tracking-[0.22em] uppercase shadow-[0_14px_40px_rgba(147,51,234,0.48)] border border-amber-300/60 hover:brightness-110 active:scale-[0.97] transition-all duration-200 flex items-center justify-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-[-20deg]" />
            <Play className="w-5 h-5 fill-white relative z-10" />
            <span className="relative z-10">Jugar</span>
          </button>
        </div>
      </div>

      {/* Eight Studios Intro Sequence Overlay */}
      {studioPhase !== 'done' && (
        <div
          onClick={handleSkipIntro}
          className={`fixed inset-0 z-50 bg-[#04030a] flex flex-col items-center justify-center p-6 cursor-pointer transition-all duration-700 ${
            studioPhase === 'out' ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
          }`}
        >
          {/* Ambient radial glow */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(126, 34, 206, 0.24) 0%, rgba(245, 158, 11, 0.08) 32%, rgba(4, 3, 10, 0.98) 70%)',
            }}
          />

          {/* Sweeping light reflection */}
          <div className="relative flex flex-col items-center justify-center overflow-hidden px-10 py-10">
            <div className="absolute inset-y-0 w-36 bg-gradient-to-r from-transparent via-amber-200/20 to-transparent pointer-events-none animate-studio-sweep" />

            {/* Geometric 8-Point Celestial Studio Emblem */}
            <div className="relative mb-6 animate-studio-emblem">
              <svg
                viewBox="0 0 120 120"
                className="w-24 h-24 md:w-28 md:h-28 drop-shadow-[0_0_24px_rgba(192,132,252,0.55)]"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="eightStudiosGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="50%" stopColor="#c084fc" />
                    <stop offset="100%" stopColor="#7c3aed" />
                  </linearGradient>
                </defs>
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="none"
                  stroke="url(#eightStudiosGrad)"
                  strokeWidth="1.8"
                  strokeDasharray="6 4"
                />
                <polygon
                  points="60,12 69,48 108,60 69,72 60,108 51,72 12,60 51,48"
                  fill="none"
                  stroke="url(#eightStudiosGrad)"
                  strokeWidth="2.4"
                />
                <polygon
                  points="26,26 54,51 94,26 69,54 94,94 66,69 26,94 51,66"
                  fill="rgba(168, 85, 247, 0.16)"
                  stroke="#f59e0b"
                  strokeWidth="1.5"
                />
                <circle cx="60" cy="60" r="8" fill="#fef08a" />
              </svg>
            </div>

            {/* Studio Wordmark */}
            <div className="text-center animate-studio-wordmark">
              <h2 className="text-2xl sm:text-4xl md:text-5xl font-black font-cinzel text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-purple-300 uppercase">
                Eight Studios
              </h2>
              <div className="mt-3 mx-auto w-28 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
