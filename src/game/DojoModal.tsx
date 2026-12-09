import { Award, CheckCircle2, Lock, ShieldAlert, Skull, Sparkles, TrendingUp, X } from 'lucide-react';
import React, { useState } from 'react';
import { BOSSES_DATA, SKILLS_DATA } from './data';
import { GoldCoinSprite, NpcAvatarSprite, SkillSprite } from './GameSprites';
import { calculateCooldownReduction, trainExpAtDojo } from './gameState';
import { PlayerStats } from './types';

interface DojoModalProps {
  stats: PlayerStats;
  currentWorld: number;
  onClose: () => void;
  onUpdateStats: (newStats: PlayerStats) => void;
}

const BOSS_TACTICS: Record<string, string> = {
  krag: 'Evita su carga ciega con Dash para aturdirlo contra el borde o salta su Salto Sísmico y Lluvia de Rocas.',
  gortash: 'Alterna fuego de mortero incendiario con andanadas explosivas y refuerzos de élite.',
  vulcano: 'Cuando gire en Torbellino Ardiente aléjate al instante; también provoca erupciones de magma desde el suelo.',
  vonsimian: 'Vuela y bombardea en alfombra antes de lanzarse en picada sónica diagonal.',
  baboon: 'Coloca minas criogénicas en la arena y fija un láser mortal. Usa plataformas para romper su línea de tiro.',
  madamechimp: 'Invoca vórtices psíquicos que arrastran al jugador y proyectiles teledirigidos constantes.',
  buro: 'Su escudo frontal bloquea casi todo el daño. Usa Dash tras su espalda para golpear el reactor cian.',
  goliath: 'Dispara barridos láser y descargas eléctricas en columnas. Mantente en movimiento entre plataformas.',
  twins: 'Jin embiste con lanza ígnea y Yin lanza chakrams bumerán. Si cae uno, el otro entra en Furia Imperial.',
  wukong: '3 Fases: Báculo Extensible (F1), Nube Voladora (F2) y Tormenta Asura con meteoros y rayos divinos (F3).',
};

export const DojoModal: React.FC<DojoModalProps> = ({
  stats,
  currentWorld,
  onClose,
  onUpdateStats,
}) => {
  const [tab, setTab] = useState<'skills' | 'dossier'>('skills');
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const trainCost = 120 + (currentWorld - 1) * 90;
  const cdr = calculateCooldownReduction(stats.level);
  const expPct = Math.min(100, Math.round((stats.currentExp / Math.max(1, stats.expToNext)) * 100));

  const notify = (text: string, ok: boolean) => {
    setFeedback({ text, ok });
    window.setTimeout(() => setFeedback(null), 3000);
  };

  const handleEquipSkill = (slot: 'skill1' | 'skill2', skillId: string) => {
    const sk = SKILLS_DATA.find((s) => s.id === skillId);
    if (!sk || stats.level < sk.unlockLevel) return;
    const otherSlot = slot === 'skill1' ? 'skill2' : 'skill1';
    const nextStats: PlayerStats = {
      ...stats,
      [slot]: skillId,
      // Swap cleanly if already equipped in the opposite slot
      [otherSlot]: stats[otherSlot] === skillId ? stats[slot] : stats[otherSlot],
    };
    onUpdateStats(nextStats);
    notify(`${sk.name} asignada a [${slot === 'skill1' ? 'E' : 'R'}].`, true);
  };

  const handleTrain = () => {
    const res = trainExpAtDojo(stats, currentWorld);
    if (res.success) {
      onUpdateStats(res.stats);
      notify(
        res.leveledUp
          ? `¡Subiste a Nivel ${res.stats.level}! Vida máxima ampliada.`
          : '¡Sesión de entrenamiento completada! EXP ganada.',
        true
      );
    } else {
      notify(res.error || 'No se pudo entrenar.', false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl max-h-[92vh] flex flex-col bg-slate-950 border border-sky-500/45 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-slate-950 via-sky-950/50 to-slate-950 border-b border-sky-900/40">
          <div className="flex items-center gap-3.5 min-w-0">
            <NpcAvatarSprite npc="orion" className="w-12 h-12 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base md:text-lg font-bold font-cinzel text-sky-200">
                  Dojo del Maestro Orion
                </h2>
                <span className="text-[11px] font-semibold bg-sky-950 text-sky-300 border border-sky-700/60 rounded-lg px-2 py-0.5">
                  Estratega de la Resistencia
                </span>
              </div>
              <p className="text-xs text-slate-300 italic truncate">
                «Domina las artes del Inframundo y estudia cada debilidad antes de desafiar a los generales simios.»
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="bg-slate-900 px-3.5 py-2 rounded-xl border border-amber-500/40 font-mono text-xs font-bold text-amber-400 tabular-nums flex items-center gap-1.5">
              <GoldCoinSprite className="w-4 h-4" />
              <span>{stats.gold.toLocaleString()} Oro</span>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
              aria-label="Cerrar dojo"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-6 pt-3 pb-2 bg-slate-900/50 border-b border-slate-800">
          <button
            onClick={() => setTab('skills')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              tab === 'skills'
                ? 'bg-sky-500 text-slate-950 shadow'
                : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Habilidades y Entrenamiento</span>
          </button>
          <button
            onClick={() => setTab('dossier')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              tab === 'dossier'
                ? 'bg-sky-500 text-slate-950 shadow'
                : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            <Skull className="w-4 h-4" />
            <span>Expediente de Jefes</span>
          </button>
        </div>

        {feedback && (
          <div
            className={`mx-6 mt-3 px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              feedback.ok
                ? 'bg-sky-950/80 border-sky-500/70 text-sky-200'
                : 'bg-rose-950/80 border-rose-500/70 text-rose-200'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'skills' ? (
            <div className="space-y-6">
              {/* Combat Training Banner */}
              <div className="p-5 rounded-2xl bg-slate-900/90 border border-sky-700/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex-1 space-y-2 w-full">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-sky-400" />
                    <h3 className="text-sm font-bold text-white">
                      Entrenamiento Intensivo · Nivel Actual {stats.level}
                    </h3>
                    <span className="text-[11px] font-mono text-sky-300 bg-sky-950 px-2 py-0.5 rounded border border-sky-700/50 tabular-nums">
                      CDR: -{Math.round(cdr * 100)}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Cada nivel otorga +15 HP base, +2% de daño global y -1.5% de enfriamiento en tus técnicas.
                  </p>
                  <div className="w-full max-w-md space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                      <span>Progreso EXP</span>
                      <span className="text-purple-300 font-bold">
                        {stats.currentExp} / {stats.expToNext} ({expPct}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-950 rounded-md overflow-hidden border border-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-sky-500 to-purple-500 transition-all"
                        style={{ width: `${expPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleTrain}
                  disabled={stats.level >= 100 || stats.gold < trainCost}
                  className={`px-5 py-3 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
                    stats.level >= 100
                      ? 'bg-slate-800 text-amber-400 cursor-default'
                      : stats.gold >= trainCost
                      ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 shadow-lg'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {stats.level >= 100 ? 'Nivel Máximo' : `Entrenar · ${trainCost} Oro`}
                </button>
              </div>

              {/* Skills Assignment Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {SKILLS_DATA.map((sk) => {
                  const unlocked = stats.level >= sk.unlockLevel;
                  const isE = stats.skill1 === sk.id;
                  const isR = stats.skill2 === sk.id;
                  const effectiveCd = (sk.cooldown * (1 - cdr)).toFixed(1);

                  return (
                    <div
                      key={sk.id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between transition ${
                        !unlocked
                          ? 'bg-slate-950/70 border-slate-900 opacity-75'
                          : isE || isR
                          ? 'bg-slate-900 border-sky-500/70 shadow-lg'
                          : 'bg-slate-900/65 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-slate-950 border border-slate-700/70 flex items-center justify-center shrink-0">
                              <SkillSprite skillId={sk.id} className="w-7 h-7" />
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-white">{sk.name}</h4>
                              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                                Enfriamiento: {effectiveCd}s · Req. Nv.{sk.unlockLevel}
                              </span>
                            </div>
                          </div>
                          {!unlocked && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400 flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              Nv.{sk.unlockLevel}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 mb-4">{sk.description}</p>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                        <button
                          onClick={() => handleEquipSkill('skill1', sk.id)}
                          disabled={!unlocked || isE}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                            isE
                              ? 'bg-emerald-600 text-white'
                              : unlocked
                              ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                              : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          {isE ? 'Activa en [E]' : 'Asignar a [E]'}
                        </button>
                        <button
                          onClick={() => handleEquipSkill('skill2', sk.id)}
                          disabled={!unlocked || isR}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                            isR
                              ? 'bg-sky-600 text-white'
                              : unlocked
                              ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                              : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          {isR ? 'Activa en [R]' : 'Asignar a [R]'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BOSSES_DATA.map((b) => {
                const defeated = Boolean(stats.completedLevels[b.level]);
                return (
                  <div
                    key={b.id}
                    className={`p-4 rounded-2xl border space-y-2 ${
                      defeated
                        ? 'bg-slate-900/75 border-emerald-700/50'
                        : b.world <= currentWorld
                        ? 'bg-slate-900/90 border-amber-600/45'
                        : 'bg-slate-950/80 border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300">
                            M{b.world} · Nv.{b.level}
                          </span>
                          <span className="text-[10px] font-bold text-amber-300">
                            {b.isWorldBoss ? 'JEFE DE MUNDO' : 'MINI-JEFE'}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white mt-1">{b.name}</h4>
                      </div>

                      {defeated ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/60 flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          Vencido
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-700/60 flex items-center gap-1 shrink-0">
                          <ShieldAlert className="w-3 h-3" />
                          Amenaza
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      HP Base: <strong className="text-rose-300">{b.maxHp.toLocaleString()}</strong>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      <strong className="text-sky-300">Táctica:</strong>{' '}
                      {BOSS_TACTICS[b.id] || b.cinematicIntro.motivation}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
