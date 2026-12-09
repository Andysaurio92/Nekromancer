/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  logoutAccount,
  saveProgressToDatabase,
  subscribeToAuthSession,
} from './game/api';
import { soundEngine } from './game/audio';
import { AlchemyModal } from './game/AlchemyModal';
import { BattleView } from './game/BattleView';
import { CatCustomizer3D } from './game/CatCustomizer3D';
import { BossCinematic, EndingCinematic, IntroCinematic } from './game/Cinematics';
import { BOSSES_DATA, WORLDS_DATA } from './game/data';
import { DojoModal } from './game/DojoModal';
import { EnchantModal } from './game/EnchantModal';
import {
  DEFAULT_CAT_APPEARANCE,
  getInitialPlayerStats,
  loadSavedStats,
  savePlayerStats,
} from './game/gameState';
import { Overworld } from './game/Overworld';
import { PresentationScreen } from './game/PresentationScreen';
import { ActiveTransition, ScreenTransitionOverlay, TransitionKind } from './game/ScreenTransition';
import { ShopModal } from './game/ShopModal';
import { TitleScreen } from './game/TitleScreen';
import { AuthUser, BossConfig, CatAppearance, PlayerStats, ScreenState } from './game/types';

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('PRESENTATION');
  const [studioIntroPlayed, setStudioIntroPlayed] = useState(false);
  const [transition, setTransition] = useState<ActiveTransition | null>(null);
  const [stats, setStats] = useState<PlayerStats>(() => loadSavedStats());
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [customizerReturnScreen, setCustomizerReturnScreen] = useState<'TITLE' | 'OVERWORLD' | 'INTRO_CINEMATIC'>('INTRO_CINEMATIC');

  const [currentLevel, setCurrentLevel] = useState<number>(1);
  const [activeBossConfig, setActiveBossConfig] = useState<BossConfig | null>(null);
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [isEnchantOpen, setIsEnchantOpen] = useState(false);
  const [isAlchemyOpen, setIsAlchemyOpen] = useState(false);
  const [isDojoOpen, setIsDojoOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);

  const [overworldWorldId, setOverworldWorldId] = useState<number>(1);
  const authUserRef = useRef<AuthUser | null>(null);
  authUserRef.current = authUser;
  const statsRef = useRef<PlayerStats>(stats);
  statsRef.current = stats;
  const screenRef = useRef<ScreenState>(screen);
  screenRef.current = screen;
  const adminBackupRef = useRef<PlayerStats | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const transitionTimersRef = useRef<number[]>([]);
  const isTransitioningRef = useRef(false);

  const cloneStats = (s: PlayerStats): PlayerStats => JSON.parse(JSON.stringify(s)) as PlayerStats;

  const getAdminBackupKey = (uid?: string | null) =>
    uid ? `nekromancer_admin_backup_${uid}` : 'nekromancer_admin_backup_guest';

  const clearTransitionTimers = useCallback(() => {
    transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
    transitionTimersRef.current = [];
  }, []);

  useEffect(() => () => clearTransitionTimers(), [clearTransitionTimers]);

  const runTransition = useCallback(
    (
      opts: { kind: TransitionKind; title?: string; subtitle?: string; accentHex?: string },
      onMidpoint: () => void
    ) => {
      if (isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      clearTransitionTimers();

      const closeMs = opts.kind === 'screen' ? 320 : 440;
      const holdMs = opts.kind === 'screen' ? 110 : 210;
      const openMs = opts.kind === 'screen' ? 360 : 420;

      setTransition({ ...opts, phase: 'entering' });

      const t1 = window.setTimeout(() => {
        setTransition({ ...opts, phase: 'holding' });
        onMidpoint();
      }, closeMs);

      const t2 = window.setTimeout(() => {
        setTransition({ ...opts, phase: 'exiting' });
      }, closeMs + holdMs);

      const t3 = window.setTimeout(() => {
        setTransition(null);
        isTransitioningRef.current = false;
      }, closeMs + holdMs + openMs);

      transitionTimersRef.current = [t1, t2, t3];
    },
    [clearTransitionTimers]
  );

  // Subscribe to Firebase Auth + Firestore profile real-time updates
  useEffect(() => {
    const unsubscribe = subscribeToAuthSession((session) => {
      if (!session) return;
      setAuthUser(session.user);
      // Do not clobber transient mid-battle HP/cooldowns/buffs with an async Firestore snapshot
      if (screenRef.current === 'BATTLE') return;

      const mergedStats: PlayerStats = {
        ...getInitialPlayerStats(),
        ...session.stats,
        appearance: {
          ...DEFAULT_CAT_APPEARANCE,
          ...(session.appearance || session.stats.appearance || {}),
        },
        hasCustomized: session.hasCustomized,
      };
      setStats(mergedStats);
      savePlayerStats(mergedStats);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const handleLiveBattleStats = useCallback((nextStats: PlayerStats) => {
    setStats(nextStats);
  }, []);

  // Unified save function (localStorage + debounced Firestore DB persistence)
  const commitStats = useCallback((nextStats: PlayerStats, immediateDbSync = false) => {
    setStats(nextStats);
    savePlayerStats(nextStats);

    if (!authUserRef.current) return;

    const appearance = nextStats.appearance || DEFAULT_CAT_APPEARANCE;
    const hasCustomized = Boolean(nextStats.hasCustomized);

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const pushToDb = () => {
      saveProgressToDatabase({
        stats: nextStats,
        appearance,
        hasCustomized,
      }).catch((err) => {
        console.error('Database save failed:', err);
      });
    };

    if (immediateDbSync) {
      pushToDb();
    } else {
      saveTimerRef.current = window.setTimeout(pushToDb, 350);
    }
  }, []);

  // Sync mute state with sound engine
  const handleToggleSound = () => {
    const muted = soundEngine.toggleMute();
    setIsMuted(muted);
  };

  // Switch sound tracks based on active screen
  useEffect(() => {
    if (screen === 'TITLE' || screen === 'CHARACTER_CUSTOMIZER') {
      soundEngine.startMusic('menu');
    } else if (screen === 'OVERWORLD') {
      soundEngine.startMusic('overworld');
    }
  }, [screen]);

  // Handle Auth Success (Login or Register)
  const handleAuthSuccess = (payload: {
    user: AuthUser;
    stats: PlayerStats;
    hasCustomized: boolean;
  }) => {
    const merged: PlayerStats = {
      ...getInitialPlayerStats(),
      ...payload.stats,
      appearance: {
        ...DEFAULT_CAT_APPEARANCE,
        ...(payload.stats.appearance || {}),
      },
      hasCustomized: payload.hasCustomized,
    };
    setAuthUser(payload.user);
    setIsGuestMode(false);
    setAdminUnlocked(false);
    adminBackupRef.current = null;
    setStats(merged);
    savePlayerStats(merged);
  };

  const handleAdminUnlock = () => {
    const key = getAdminBackupKey(authUserRef.current?.id);
    if (!adminBackupRef.current) {
      let existing: PlayerStats | null = null;
      try {
        const raw = localStorage.getItem(key);
        if (raw) existing = JSON.parse(raw) as PlayerStats;
      } catch {
        existing = null;
      }
      const snapshot = existing || cloneStats(statsRef.current);
      adminBackupRef.current = snapshot;
      try {
        localStorage.setItem(key, JSON.stringify(snapshot));
      } catch {
        // ignore storage quota errors
      }
    }
    setAdminUnlocked(true);
  };

  const handleAdminLock = useCallback(() => {
    const key = getAdminBackupKey(authUserRef.current?.id);
    let backup = adminBackupRef.current;
    if (!backup) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) backup = JSON.parse(raw) as PlayerStats;
      } catch {
        backup = null;
      }
    }
    if (backup) {
      const restored: PlayerStats = {
        ...cloneStats(backup),
        appearance: statsRef.current.appearance || backup.appearance || DEFAULT_CAT_APPEARANCE,
        hasCustomized: Boolean(statsRef.current.hasCustomized ?? backup.hasCustomized),
      };
      commitStats(restored, true);
      setCurrentLevel((prev) => Math.min(prev, restored.highestLevel || 1));
    }
    adminBackupRef.current = null;
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
    setAdminUnlocked(false);
  }, [commitStats]);

  const handleLogout = async () => {
    if (adminUnlocked && adminBackupRef.current && authUserRef.current) {
      const restored = cloneStats(adminBackupRef.current);
      try {
        await saveProgressToDatabase({
          stats: restored,
          appearance: restored.appearance || DEFAULT_CAT_APPEARANCE,
          hasCustomized: Boolean(restored.hasCustomized),
        });
      } catch {
        // best-effort restore before signOut
      }
    }
    try {
      localStorage.removeItem(getAdminBackupKey(authUserRef.current?.id));
    } catch {
      // ignore
    }
    adminBackupRef.current = null;
    await logoutAccount();
    setAuthUser(null);
    setIsGuestMode(false);
    setAdminUnlocked(false);
    const fresh = getInitialPlayerStats();
    setStats(fresh);
    savePlayerStats(fresh);
    runTransition({ kind: 'screen', title: 'SESIÓN CERRADA' }, () => setScreen('TITLE'));
  };

  // Handle Start New Game — triggers 3D Character Customizer first on a new uncustomized account
  const handleStartNewGame = () => {
    if (!stats.hasCustomized) {
      runTransition({ kind: 'screen', title: 'CREACIÓN DE PERSONAJE' }, () => {
        setCustomizerReturnScreen('INTRO_CINEMATIC');
        setScreen('CHARACTER_CUSTOMIZER');
      });
    } else {
      runTransition({ kind: 'screen', title: 'HISTORIA DEL INFRAMUNDO' }, () => {
        setScreen('INTRO_CINEMATIC');
      });
    }
  };

  const handleOpenCustomizer = (returnTo: 'TITLE' | 'OVERWORLD' | 'INTRO_CINEMATIC') => {
    runTransition({ kind: 'screen', title: 'PERSONALIZACIÓN' }, () => {
      setCustomizerReturnScreen(returnTo);
      setScreen('CHARACTER_CUSTOMIZER');
    });
  };

  const handleSaveAppearance = (appearance: CatAppearance) => {
    const updated: PlayerStats = {
      ...stats,
      appearance,
      hasCustomized: true,
    };
    commitStats(updated, true);
    const returnLabel =
      customizerReturnScreen === 'OVERWORLD'
        ? 'GRAN PLAZA DEL INFRAMUNDO'
        : customizerReturnScreen === 'INTRO_CINEMATIC'
        ? 'EL DESPERTAR'
        : 'MENÚ PRINCIPAL';
    runTransition({ kind: 'screen', title: returnLabel }, () => {
      setScreen(customizerReturnScreen);
    });
  };

  const handleUsernameUpdated = (newUsername: string) => {
    setAuthUser((prev) => (prev ? { ...prev, username: newUsername } : prev));
  };

  const handleResetProgress = (keepAppearance: boolean) => {
    const fresh = getInitialPlayerStats();
    const nextAppearance = keepAppearance
      ? stats.appearance || DEFAULT_CAT_APPEARANCE
      : { ...DEFAULT_CAT_APPEARANCE };
    const nextStats: PlayerStats = {
      ...fresh,
      appearance: nextAppearance,
      hasCustomized: keepAppearance ? Boolean(stats.hasCustomized) : false,
    };
    setCurrentLevel(1);
    setActiveBossConfig(null);
    commitStats(nextStats, true);
  };

  const handleAdminUpdateStats = (nextStats: PlayerStats) => {
    commitStats(nextStats, true);
  };

  // Handle Level Selection with Portal Warp animation
  const handleSelectLevel = (lvl: number) => {
    const worldId = Math.min(5, Math.ceil(lvl / 10));
    const worldCfg = WORLDS_DATA[worldId - 1] || WORLDS_DATA[0];
    const boss = BOSSES_DATA.find((b) => b.level === lvl) || null;

    soundEngine.playSkill('claws');
    runTransition(
      {
        kind: 'level_enter',
        title: boss ? `JEFE: ${boss.name}` : `SECTOR ${lvl}`,
        subtitle: boss ? boss.subtitle : `Mundo ${worldCfg.id} · ${worldCfg.name}`,
        accentHex: boss ? '#ef4444' : worldCfg.gridColor,
      },
      () => {
        setCurrentLevel(lvl);
        setOverworldWorldId(worldId);
        if (boss) {
          setActiveBossConfig(boss);
          setScreen('BOSS_CINEMATIC');
        } else {
          setActiveBossConfig(null);
          setScreen('BATTLE');
        }
      }
    );
  };

  const handleAdminJumpToLevel = (lvl: number) => {
    const clamped = Math.max(1, Math.min(50, lvl));
    if (stats.highestLevel < clamped) {
      commitStats(
        {
          ...stats,
          highestLevel: clamped,
          highestWorld: Math.max(stats.highestWorld, Math.ceil(clamped / 10)),
        },
        true
      );
    }
    handleSelectLevel(clamped);
  };

  // Handle stage completion
  const handleStageSuccess = (nextLevel: number) => {
    if (nextLevel > 50) {
      runTransition(
        {
          kind: 'level_exit',
          title: 'CORONACIÓN FELINA',
          subtitle: 'El Emperador Simio ha caído',
          accentHex: '#f59e0b',
        },
        () => setScreen('ENDING_CINEMATIC')
      );
    } else {
      handleSelectLevel(nextLevel);
    }
  };

  // Toggle Heroic Mode
  const handleToggleHeroic = () => {
    const updated = {
      ...stats,
      isHeroicMode: !stats.isHeroicMode,
    };
    commitStats(updated, true);
    soundEngine.playLevelUp();
  };

  const currentWorldId = Math.min(5, Math.ceil(currentLevel / 10));
  const modalWorldId = screen === 'OVERWORLD' ? overworldWorldId : currentWorldId;
  const isHubModalOpen = isShopOpen || isEnchantOpen || isAlchemyOpen || isDojoOpen;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black font-sans select-none">
      {/* 0. EIGHT STUDIOS INTRO & 3D GAME PRESENTATION SCREEN */}
      {screen === 'PRESENTATION' && (
        <PresentationScreen
          appearance={stats.appearance}
          equippedWeaponId={stats.equippedWeapon}
          playStudioIntro={!studioIntroPlayed}
          onIntroFinished={() => setStudioIntroPlayed(true)}
          onPlay={() =>
            runTransition({ kind: 'screen', title: 'NEKROMANCER' }, () => {
              setScreen('TITLE');
            })
          }
        />
      )}

      {/* 1. ACCOUNT HUB / TITLE SCREEN + LOGIN & REGISTER */}
      {screen === 'TITLE' && (
        <TitleScreen
          stats={stats}
          authUser={authUser}
          isGuestMode={isGuestMode}
          onAuthSuccess={handleAuthSuccess}
          onEnterGuestMode={() => setIsGuestMode(true)}
          onLogout={handleLogout}
          onStartNewGame={handleStartNewGame}
          onOpenCustomizer={() =>
            handleOpenCustomizer(!stats.hasCustomized ? 'INTRO_CINEMATIC' : 'TITLE')
          }
          onContinue={() =>
            runTransition({ kind: 'screen', title: 'GRAN PLAZA DEL INFRAMUNDO' }, () => {
              setScreen('OVERWORLD');
            })
          }
          onOpenShop={() => setIsShopOpen(true)}
          onToggleSound={handleToggleSound}
          isMuted={isMuted}
        />
      )}

      {/* 2. PERSONALIZACIÓN (3D Style + Account + Reset + Supreme Admin Mode) */}
      {screen === 'CHARACTER_CUSTOMIZER' && (
        <CatCustomizer3D
          initialAppearance={stats.appearance || DEFAULT_CAT_APPEARANCE}
          equippedWeaponId={stats.equippedWeapon}
          isFirstTime={!stats.hasCustomized}
          authUser={authUser}
          stats={stats}
          adminUnlocked={adminUnlocked}
          onAdminUnlock={handleAdminUnlock}
          onAdminLock={handleAdminLock}
          onUsernameUpdated={handleUsernameUpdated}
          onResetProgress={handleResetProgress}
          onAdminUpdateStats={handleAdminUpdateStats}
          onAdminJumpToLevel={handleAdminJumpToLevel}
          onSaveAppearance={handleSaveAppearance}
          onCancel={
            customizerReturnScreen !== 'INTRO_CINEMATIC'
              ? () =>
                  runTransition({ kind: 'screen' }, () => {
                    setScreen(customizerReturnScreen);
                  })
              : undefined
          }
        />
      )}

      {/* 3. INTRO CINEMATIC (5 scenes) */}
      {screen === 'INTRO_CINEMATIC' && (
        <IntroCinematic
          onComplete={() => {
            runTransition({ kind: 'screen', title: 'GRAN PLAZA DEL INFRAMUNDO' }, () => {
              setScreen('OVERWORLD');
            });
          }}
        />
      )}

      {/* 4. OPEN-WORLD 3D HUB MENU (Themed Gran Plaza per World 1-5) */}
      {screen === 'OVERWORLD' && (
        <Overworld
          stats={stats}
          authUser={authUser}
          currentWorldId={overworldWorldId}
          paused={isHubModalOpen}
          adminUnlocked={adminUnlocked}
          onExitAdmin={handleAdminLock}
          onWorldChange={setOverworldWorldId}
          onSelectLevel={handleSelectLevel}
          onOpenShop={() => setIsShopOpen(true)}
          onOpenEnchant={() => setIsEnchantOpen(true)}
          onOpenAlchemy={() => setIsAlchemyOpen(true)}
          onOpenDojo={() => setIsDojoOpen(true)}
          onOpenCustomizer={() => handleOpenCustomizer('OVERWORLD')}
          onViewIntro={() =>
            runTransition({ kind: 'screen', title: 'HISTORIA DEL INFRAMUNDO' }, () => {
              setScreen('INTRO_CINEMATIC');
            })
          }
          onBackToTitle={() =>
            runTransition({ kind: 'screen', title: 'MENÚ PRINCIPAL' }, () => {
              setScreen('TITLE');
            })
          }
          onToggleHeroic={handleToggleHeroic}
          onToggleSound={handleToggleSound}
          isMuted={isMuted}
        />
      )}

      {/* 5. PRE-BOSS CINEMATIC */}
      {screen === 'BOSS_CINEMATIC' && activeBossConfig && (
        <BossCinematic
          bossConfig={activeBossConfig}
          onFight={() => {
            const worldCfg = WORLDS_DATA[Math.min(5, Math.ceil(currentLevel / 10)) - 1] || WORLDS_DATA[0];
            runTransition(
              {
                kind: 'level_enter',
                title: `SECTOR ${currentLevel} · ¡A LA BATALLA!`,
                subtitle: activeBossConfig.name,
                accentHex: '#ef4444',
              },
              () => setScreen('BATTLE')
            );
          }}
        />
      )}

      {/* 6. BATTLE VIEW */}
      {screen === 'BATTLE' && (
        <BattleView
          key={currentLevel}
          level={currentLevel}
          stats={stats}
          onLiveStats={handleLiveBattleStats}
          onUpdateStats={(newStats) => commitStats(newStats, true)}
          onStageSuccess={handleStageSuccess}
          onReturnToMap={(fromLevel) => {
            const targetLvl = fromLevel ? Math.min(50, fromLevel + 1) : currentLevel;
            const worldCfg = WORLDS_DATA[Math.min(5, Math.ceil(targetLvl / 10)) - 1] || WORLDS_DATA[0];
            soundEngine.playPickup(false);
            runTransition(
              {
                kind: 'level_exit',
                title: fromLevel
                  ? `SECTOR ${fromLevel} DESPEJADO`
                  : `SALIENDO DEL SECTOR ${currentLevel}`,
                subtitle: `Regresando a la Gran Plaza · ${worldCfg.name}`,
                accentHex: worldCfg.gridColor,
              },
              () => {
                if (fromLevel) {
                  const nextLvl = Math.min(50, fromLevel + 1);
                  setCurrentLevel(nextLvl);
                  setOverworldWorldId(Math.min(5, Math.ceil(nextLvl / 10)));
                }
                commitStats(statsRef.current, true);
                setScreen('OVERWORLD');
              }
            );
          }}
          onOpenShop={() => setIsShopOpen(true)}
          onTriggerEnding={() =>
            runTransition(
              {
                kind: 'level_exit',
                title: 'CORONACIÓN FELINA',
                subtitle: 'El Inframundo ha sido liberado',
                accentHex: '#f59e0b',
              },
              () => setScreen('ENDING_CINEMATIC')
            )
          }
          onToggleSound={handleToggleSound}
          isMuted={isMuted}
        />
      )}

      {/* 7. ENDING CINEMATIC (6 scenes + Coronation + Heroic mode unlock) */}
      {screen === 'ENDING_CINEMATIC' && (
        <EndingCinematic
          onRestart={() => {
            runTransition(
              { kind: 'screen', title: 'MODO HEROICO DESBLOQUEADO', accentHex: '#f59e0b' },
              () => {
                const updated = {
                  ...statsRef.current,
                  heroicModeUnlocked: true,
                };
                commitStats(updated, true);
                setScreen('OVERWORLD');
              }
            );
          }}
        />
      )}

      {/* SHOP MODAL (Barnaby's Smuggler Store) */}
      {isShopOpen && (
        <ShopModal
          stats={stats}
          currentWorld={modalWorldId}
          onClose={() => setIsShopOpen(false)}
          onUpdateStats={(newStats) => commitStats(newStats, true)}
        />
      )}

      {/* ENCHANTMENT TABLE MODAL (Nyx's Soul Enchantments) */}
      {isEnchantOpen && (
        <EnchantModal
          stats={stats}
          onClose={() => setIsEnchantOpen(false)}
          onUpdateStats={(newStats) => commitStats(newStats, true)}
        />
      )}

      {/* ALCHEMY MODAL (Dr. Bigotes Botica) */}
      {isAlchemyOpen && (
        <AlchemyModal
          stats={stats}
          currentWorld={modalWorldId}
          onClose={() => setIsAlchemyOpen(false)}
          onUpdateStats={(newStats) => commitStats(newStats, true)}
        />
      )}

      {/* DOJO MODAL (Maestro Orion) */}
      {isDojoOpen && (
        <DojoModal
          stats={stats}
          currentWorld={modalWorldId}
          onClose={() => setIsDojoOpen(false)}
          onUpdateStats={(newStats) => commitStats(newStats, true)}
        />
      )}

      {/* CINEMATIC SCREEN & LEVEL ENTRY/EXIT TRANSITION OVERLAY */}
      <ScreenTransitionOverlay transition={transition} />
    </div>
  );
}
