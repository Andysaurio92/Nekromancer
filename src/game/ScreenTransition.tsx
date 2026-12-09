import React from 'react';

export type TransitionKind = 'screen' | 'level_enter' | 'level_exit';

export interface ActiveTransition {
  kind: TransitionKind;
  phase: 'entering' | 'holding' | 'exiting';
  title?: string;
  subtitle?: string;
  accentHex?: string;
}

interface ScreenTransitionOverlayProps {
  transition: ActiveTransition | null;
}

export const ScreenTransitionOverlay: React.FC<ScreenTransitionOverlayProps> = ({ transition }) => {
  if (!transition) return null;

  const isClosed = transition.phase === 'entering' || transition.phase === 'holding';
  const accent = transition.accentHex || '#a855f7';

  if (transition.kind === 'screen') {
    return (
      <div
        className={`fixed inset-0 z-[90] pointer-events-auto flex items-center justify-center overflow-hidden transition-opacity duration-[350ms] ease-out ${
          isClosed ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        style={{ backgroundColor: '#04030c' }}
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${accent}33 0%, rgba(10, 6, 24, 0.96) 58%, #020206 100%)`,
          }}
        />
        <div className="absolute inset-y-0 w-44 bg-gradient-to-r from-transparent via-purple-300/20 to-transparent animate-transition-slash pointer-events-none" />

        <div
          className={`relative flex flex-col items-center transition-transform duration-[350ms] ${
            isClosed ? 'scale-100' : 'scale-110'
          }`}
        >
          <div className="w-12 h-12 rounded-full border border-purple-400/60 flex items-center justify-center shadow-[0_0_28px_rgba(168,85,247,0.45)]">
            <div className="w-4 h-4 rotate-45 bg-gradient-to-tr from-purple-500 to-amber-300" />
          </div>
          {transition.title && (
            <span className="mt-3 text-xs font-cinzel tracking-[0.28em] text-purple-200 uppercase">
              {transition.title}
            </span>
          )}
        </div>
      </div>
    );
  }

  const isEnteringLevel = transition.kind === 'level_enter';

  return (
    <div
      className={`fixed inset-0 z-[90] pointer-events-auto flex items-center justify-center overflow-hidden transition-all duration-[400ms] ease-out ${
        isClosed ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      style={{ backgroundColor: '#03020a' }}
      aria-hidden="true"
    >
      {/* Dimensional Portal Gradient */}
      <div
        className="absolute inset-0 pointer-events-none transition-transform duration-500"
        style={{
          background: isEnteringLevel
            ? `radial-gradient(circle at 50% 50%, ${accent}55 0%, rgba(30, 12, 60, 0.92) 42%, #020208 82%)`
            : `radial-gradient(circle at 50% 50%, rgba(251, 191, 36, 0.35) 0%, rgba(15, 23, 42, 0.94) 48%, #020208 85%)`,
          transform: isClosed ? 'scale(1)' : isEnteringLevel ? 'scale(1.35)' : 'scale(0.85)',
        }}
      />

      {/* Concentric Arcane Vortex Rings */}
      <div
        className={`relative flex items-center justify-center transition-transform duration-500 ${
          isClosed ? 'scale-100' : isEnteringLevel ? 'scale-150' : 'scale-75'
        }`}
      >
        <div
          className="absolute w-64 h-64 md:w-80 md:h-80 rounded-full border-2 border-dashed animate-portal-spin"
          style={{ borderColor: isEnteringLevel ? `${accent}99` : 'rgba(251, 191, 36, 0.6)' }}
        />
        <div
          className="absolute w-48 h-48 md:w-60 md:h-60 rounded-full border animate-portal-spin-rev"
          style={{ borderColor: isEnteringLevel ? 'rgba(244, 114, 182, 0.75)' : 'rgba(56, 189, 248, 0.65)' }}
        />
        <div className="absolute w-32 h-32 md:w-40 md:h-40 rounded-full border border-white/25" />

        {/* Center Sector Banner */}
        <div className="relative z-10 text-center px-6 max-w-lg">
          <div
            className="text-xs font-cinzel font-bold tracking-[0.28em] uppercase mb-2"
            style={{ color: isEnteringLevel ? '#f0abfc' : '#fde68a' }}
          >
            {isEnteringLevel ? 'PORTAL DIMENSIONAL' : 'EXTRACCIÓN DEL SECTOR'}
          </div>
          <h2 className="text-2xl md:text-4xl font-black font-cinzel text-white tracking-wider drop-shadow-2xl">
            {transition.title || (isEnteringLevel ? 'INGRESANDO AL SECTOR' : 'REGRESANDO A LA PLAZA')}
          </h2>
          {transition.subtitle && (
            <p className="mt-2 text-xs md:text-sm font-medium text-slate-200 tracking-wide">
              {transition.subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
