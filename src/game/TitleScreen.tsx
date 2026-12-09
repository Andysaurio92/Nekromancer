import {
  BookOpen,
  Crown,
  Database,
  LogIn,
  LogOut,
  Palette,
  Play,
  ShoppingBag,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useState } from 'react';
import heroArtUrl from '../assets/images/hero_tartaro_splash_1795019425907.jpg';
import { loginAccount, loginWithGoogle, registerAccount } from './api';
import { soundEngine } from './audio';
import { AuthUser, PlayerStats } from './types';

interface TitleScreenProps {
  stats: PlayerStats;
  authUser: AuthUser | null;
  isGuestMode: boolean;
  onAuthSuccess: (payload: {
    user: AuthUser;
    stats: PlayerStats;
    hasCustomized: boolean;
  }) => void;
  onEnterGuestMode: () => void;
  onLogout: () => void;
  onStartNewGame: () => void;
  onOpenCustomizer: () => void;
  onContinue: () => void;
  onOpenShop: () => void;
  onToggleSound: () => void;
  isMuted: boolean;
}

const HERO_ART_URL = heroArtUrl;

export const TitleScreen: React.FC<TitleScreenProps> = ({
  stats,
  authUser,
  isGuestMode,
  onAuthSuccess,
  onEnterGuestMode,
  onLogout,
  onStartNewGame,
  onOpenCustomizer,
  onContinue,
  onOpenShop,
  onToggleSound,
  isMuted,
}) => {
  const [showBestiary, setShowBestiary] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Login / Register state
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password !== confirmPassword) {
      setAuthError('Las contraseñas no coinciden.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await registerAccount({ email, username, password });
      soundEngine.playLevelUp();
      onAuthSuccess({
        user: res.user,
        stats: {
          ...res.stats,
          appearance: res.appearance,
          hasCustomized: res.hasCustomized,
        },
        hasCustomized: res.hasCustomized,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Error al registrar.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await loginAccount({ email: loginEmail, password });
      soundEngine.playPickup(false);
      onAuthSuccess({
        user: res.user,
        stats: {
          ...res.stats,
          appearance: res.appearance,
          hasCustomized: res.hasCustomized,
        },
        hasCustomized: res.hasCustomized,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Error al iniciar sesión.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await loginWithGoogle();
      soundEngine.playPickup(false);
      onAuthSuccess({
        user: res.user,
        stats: {
          ...res.stats,
          appearance: res.appearance,
          hasCustomized: res.hasCustomized,
        },
        hasCustomized: res.hasCustomized,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Error al iniciar sesión con Google.');
    } finally {
      setAuthBusy(false);
    }
  };

  const isSignedInOrGuest = Boolean(authUser || isGuestMode);
  const needsFirstCustomization = Boolean(authUser && !stats.hasCustomized);

  return (
    <div className="relative w-full h-full flex flex-col justify-between bg-slate-950 text-slate-100 overflow-y-auto md:overflow-hidden select-none animate-scene-reveal">
      {/* Full-bleed Hero Presentation Artwork Backdrop */}
      {!heroImgFailed ? (
        <img
          src={HERO_ART_URL}
          alt="Tártaro, el Dios Felino en las calles lluviosas del Inframundo"
          referrerPolicy="no-referrer"
          onError={() => setHeroImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      ) : (
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            background:
              'radial-gradient(circle at 50% 35%, rgba(88, 28, 135, 0.55) 0%, rgba(15, 23, 42, 0.95) 55%, #020617 100%)',
          }}
        />
      )}

      {/* Atmospheric Contrast Scrims keeping protagonist visible in center */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/45 to-slate-950/92 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/75 pointer-events-none" />

      {/* Top 3-Zone Bar */}
      <header className="relative z-20 w-full flex items-center justify-between gap-8 px-5 py-4 md:px-10">
        <span className="text-sm md:text-base font-black tracking-widest text-purple-300 font-cinzel whitespace-nowrap shrink-0">
          NEKROMANCER
        </span>

        <nav className="hidden md:flex items-center gap-6 text-xs text-slate-300">
          <button
            onClick={() => {
              soundEngine.playPickup(false);
              setShowBestiary(true);
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Bestiario y Controles
          </button>
          <button
            onClick={() => {
              soundEngine.playPickup(false);
              onOpenShop();
            }}
            className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Tienda de Barnaby
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              soundEngine.playPickup(false);
              setShowBestiary(true);
            }}
            className="md:hidden px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-purple-400" />
            <span>Guía</span>
          </button>
          <button
            onClick={onToggleSound}
            className="p-2 rounded-lg bg-slate-900/90 border border-slate-700 hover:bg-slate-800 text-slate-200 transition"
            title={isMuted ? 'Activar Sonido' : 'Silenciar'}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Presentation Split: Left Title/Actions — Center Cat Art Visible — Right Auth/Profile */}
      <main className="relative z-20 flex-1 flex flex-col lg:flex-row items-center justify-between gap-6 px-5 py-4 md:px-10 max-w-7xl w-full mx-auto">
        {/* Left: Hero Branding & Game Entry */}
        <section className="w-full lg:w-[400px] flex flex-col items-start text-left">
          <div className="text-xs font-semibold tracking-widest text-purple-300 uppercase mb-2">
            El Retorno del Dios Felino
          </div>

          <h1 className="text-4xl md:text-5xl font-black tracking-wider text-white font-cinzel leading-tight mb-3 drop-shadow-2xl">
            NEKROMANCER
          </h1>

          <p className="text-sm text-slate-200/90 leading-relaxed mb-5 max-w-md">
            «Creyeron arrebatarme todo. No saben que la muerte camina en cuatro patas. Wukong pagará por cada cadena.»
          </p>

          <div className="text-xs text-slate-300/80 mb-6">
            <span>5 Mundos Abiertos</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>50 Sectores</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Motor 3D</span>
          </div>

          {/* Entry Actions when authenticated or guest */}
          {isSignedInOrGuest ? (
            <div className="flex flex-col gap-2.5 w-full max-w-sm">
              {needsFirstCustomization ? (
                <button
                  onClick={() => {
                    soundEngine.playLevelUp();
                    onOpenCustomizer();
                  }}
                  className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white font-extrabold text-sm tracking-wide shadow-2xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Palette className="w-4 h-4" />
                  <span>CREAR MI GATO 3D Y COMENZAR</span>
                </button>
              ) : (
                <>
                  <button
                    onClick={() => {
                      soundEngine.playPickup(false);
                      if (stats.highestLevel > 1 || stats.hasCustomized) {
                        onContinue();
                      } else {
                        onStartNewGame();
                      }
                    }}
                    className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-sm tracking-wide shadow-2xl transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>
                      {stats.highestLevel > 1
                        ? `CONTINUAR EN MUNDO ABIERTO (SECTOR ${stats.highestLevel})`
                        : 'ENTRAR AL MUNDO ABIERTO'}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        soundEngine.playPickup(false);
                        onOpenCustomizer();
                      }}
                      className="py-2.5 px-3 rounded-xl bg-slate-900/95 border border-purple-500/50 hover:bg-slate-800 text-purple-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Palette className="w-3.5 h-3.5 text-purple-400" />
                      <span>Personalización</span>
                    </button>

                    <button
                      onClick={() => {
                        soundEngine.playPickup(false);
                        onStartNewGame();
                      }}
                      className="py-2.5 px-3 rounded-xl bg-slate-900/95 border border-slate-700 hover:bg-slate-800 text-slate-200 font-semibold text-xs transition cursor-pointer"
                    >
                      Ver Cinemática
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="text-xs text-purple-200/90 bg-slate-950/80 border border-purple-500/40 rounded-xl px-4 py-3 max-w-sm">
              Inicia sesión o registra una cuenta para guardar tu progreso, nivel, armas y gato 3D personalizado en la base de datos.
            </div>
          )}
        </section>

        {/* Right: Login / Register / Account Sync Panel */}
        <section className="w-full lg:w-[390px] bg-slate-950/90 border border-slate-800 rounded-2xl p-5 shadow-2xl">
          {authUser ? (
            <div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                <div>
                  <div className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5" />
                    <span>Progreso sincronizado</span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <h2 className="text-lg font-bold text-white">{authUser.username}</h2>
                    {authUser.isSupremeAdmin && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                        <Crown className="w-3 h-3" />
                        <span>Admin Supremo</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate max-w-[230px]">{authUser.email}</p>
                </div>

                <button
                  onClick={onLogout}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 text-xs text-slate-300 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs mb-4">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                  <div className="text-slate-400">Nivel Felino</div>
                  <div className="text-base font-bold text-emerald-400 tabular-nums">
                    Nivel {stats.level}
                  </div>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                  <div className="text-slate-400">Sector Máximo</div>
                  <div className="text-base font-bold text-purple-300 tabular-nums">
                    Sector {stats.highestLevel} / 50
                  </div>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                  <div className="text-slate-400">Oro</div>
                  <div className="text-base font-bold text-amber-400 tabular-nums">
                    {stats.gold.toLocaleString()}
                  </div>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                  <div className="text-slate-400">Almas</div>
                  <div className="text-base font-bold text-fuchsia-400 tabular-nums">
                    {stats.souls.toLocaleString()}
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  soundEngine.playPickup(false);
                  onOpenShop();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-950/60 border border-amber-600/50 hover:bg-amber-900/60 text-amber-300 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Abrir Tienda de Barnaby</span>
              </button>
            </div>
          ) : (
            <div>
              {/* Auth Mode Tabs */}
              <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-purple-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Iniciar Sesión</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setAuthError(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-purple-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Registrarse</span>
                </button>
              </div>

              {authError && (
                <div className="mb-3 px-3 py-2 rounded-xl bg-rose-950/80 border border-rose-500/60 text-xs text-rose-200">
                  {authError}
                </div>
              )}

              {authTab === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Correo electrónico
                    </label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="correo@ejemplo.com"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Contraseña</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 disabled:opacity-50 text-white font-bold text-sm shadow-lg transition cursor-pointer"
                  >
                    {authBusy ? 'Cargando partida...' : 'Entrar y Cargar Progreso'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="space-y-2.5">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Correo electrónico</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jugador@nekromancer.com"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Username</label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={24}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="TartaroRex"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Contraseña</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mín. 6 chars"
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Confirmar</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repetir"
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:brightness-110 disabled:opacity-50 text-white font-bold text-sm shadow-lg transition cursor-pointer"
                  >
                    {authBusy ? 'Creando cuenta...' : 'Crear Cuenta y Personalizar Gato'}
                  </button>
                </form>
              )}

              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleLogin}
                className="mt-3 w-full py-2 rounded-xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-slate-200 transition cursor-pointer"
              >
                Continuar con Google (Firebase)
              </button>

              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  {isGuestMode ? 'Modo invitado activo' : '¿Solo quieres probar rápido?'}
                </span>
                {!isGuestMode && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPickup(false);
                      onEnterGuestMode();
                    }}
                    className="text-purple-300 hover:text-white font-semibold underline cursor-pointer"
                  >
                    Jugar como invitado
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-20 px-6 py-3 text-[11px] text-slate-400 flex items-center justify-between max-w-7xl w-full mx-auto">
        <span>Nekromancer: Rise of the Feline God</span>
        <span>Guardado automático en base de datos por cuenta</span>
      </footer>

      {/* BESTIARY & CONTROLS MODAL */}
      {showBestiary && (
        <div className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90vh] bg-slate-950 border border-slate-800 rounded-3xl p-6 overflow-y-auto text-left shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <h2 className="text-lg font-bold font-cinzel text-purple-300">
                Guía de Controles y Bestiario Simio
              </h2>
              <button
                onClick={() => setShowBestiary(false)}
                className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
              >
                Cerrar
              </button>
            </div>

            <div className="mb-6">
              <h3 className="text-xs uppercase font-bold tracking-widest text-amber-400 mb-2">
                Controles (Táctil y Teclado PC)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-900/80 p-3 rounded-2xl border border-slate-800 font-mono">
                <div>
                  <span className="text-purple-400 block font-bold">MOVIMIENTO Y SALTO:</span>
                  <span>WASD o Flechas / Joystick táctil</span>
                </div>
                <div>
                  <span className="text-purple-400 block font-bold">DISPARO:</span>
                  <span>Botón rojo táctil / Barra Espaciadora o J</span>
                </div>
                <div>
                  <span className="text-sky-400 block font-bold">DASH CON I-FRAMES:</span>
                  <span>Botón Dash / Shift o K</span>
                </div>
                <div>
                  <span className="text-amber-400 block font-bold">HABILIDADES DIVINAS:</span>
                  <span>Botones circulares / E, R y F</span>
                </div>
                <div>
                  <span className="text-emerald-400 block font-bold">POCIONES:</span>
                  <span>Slots rápidos / Teclas 1, 2 y 3</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-bold">PAUSA:</span>
                  <span>Botón superior / Tecla P o ESC</span>
                </div>
              </div>
            </div>

            <div className="mb-4">
              <h3 className="text-xs uppercase font-bold tracking-widest text-amber-400 mb-2">
                Tácticas Contra Jefes
              </h3>
              <div className="space-y-1.5 text-xs">
                <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="font-bold text-amber-300">Krag y Gor&apos;Tash (M1):</span> Embestidas sísmicas, saltos y barridos de espada.
                </div>
                <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="font-bold text-amber-300">Von Simian (M2):</span> Jetpack aéreo, misiles y bombas criogénicas.
                </div>
                <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="font-bold text-amber-300">Baboon y Madame Chimp (M3):</span> Láser de francotirador y espirales psíquicas.
                </div>
                <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="font-bold text-amber-300">Buro y Goliath (M4):</span> Rueda detrás de Buro para impactar su reactor trasero (3x crítico).
                </div>
                <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="font-bold text-amber-300">Jin, Yin y Wukong (M5):</span> Duelo de gemelos y 3 fases cósmicas del Emperador Simio.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
