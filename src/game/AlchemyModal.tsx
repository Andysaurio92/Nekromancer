import { HeartPulse, Sparkles, X } from 'lucide-react';
import React, { useState } from 'react';
import { GoldCoinSprite, NpcAvatarSprite, PotionSprite } from './GameSprites';
import { buyPotion, healAtAlchemist } from './gameState';
import { PlayerStats } from './types';

interface AlchemyModalProps {
  stats: PlayerStats;
  currentWorld: number;
  onClose: () => void;
  onUpdateStats: (newStats: PlayerStats) => void;
}

export const AlchemyModal: React.FC<AlchemyModalProps> = ({
  stats,
  currentWorld,
  onClose,
  onUpdateStats,
}) => {
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [quote, setQuote] = useState<string>(
    '«Elixir destilado bajo fuego espectral. Toma un sorbo antes de lanzarte contra los gorilas, joven dios.»'
  );

  const healCost = 45 + (currentWorld - 1) * 35;
  const worldMult = [1, 1, 2.5, 5, 8, 12][currentWorld] || 1;
  const potionCost = (base: number) => Math.floor(base * (worldMult / 2.5 + 0.6));

  const notify = (text: string, ok: boolean) => {
    setFeedback({ text, ok });
    window.setTimeout(() => setFeedback(null), 3000);
  };

  const handleHeal = () => {
    const res = healAtAlchemist(stats, currentWorld);
    if (res.success) {
      onUpdateStats(res.stats);
      setQuote('«¡Tus heridas se cierran al instante! Tu energía y estamina vuelven al 100%.»');
      notify('Salud y Estamina restauradas al máximo.', true);
    } else {
      notify(res.error || 'No se pudo curar.', false);
    }
  };

  const handleBuyPotion = (type: 'regen' | 'frenzy' | 'agility') => {
    const res = buyPotion(stats, type, currentWorld);
    if (res.success) {
      onUpdateStats(res.stats);
      setQuote('«Frasco sellado con cera abisal. Úsalo con las teclas [1], [2] o [3] durante la batalla.»');
      notify('Poción añadida a tus slots tácticos.', true);
    } else {
      notify(res.error || 'Oro insuficiente.', false);
    }
  };

  const hpPct = Math.round((stats.hp / Math.max(1, stats.maxHp)) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-slate-950 border border-emerald-500/45 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-slate-950 via-emerald-950/50 to-slate-950 border-b border-emerald-900/40">
          <div className="flex items-center gap-3.5 min-w-0">
            <NpcAvatarSprite npc="bigotes" className="w-12 h-12 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base md:text-lg font-bold font-cinzel text-emerald-200">
                  Botica del Dr. Bigotes
                </h2>
                <span className="text-[11px] font-semibold bg-emerald-950 text-emerald-300 border border-emerald-700/60 rounded-lg px-2 py-0.5">
                  Alquimista Felino
                </span>
              </div>
              <p className="text-xs text-slate-300 italic truncate">{quote}</p>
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
              aria-label="Cerrar botica"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mx-6 mt-3 px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              feedback.ok
                ? 'bg-emerald-950/80 border-emerald-500/70 text-emerald-200'
                : 'bg-rose-950/80 border-rose-500/70 text-rose-200'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Medical Restoration Card */}
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-emerald-700/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex-1 space-y-2 w-full">
              <div className="flex items-center gap-2">
                <HeartPulse className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Baño Termal de Purificación Total</h3>
              </div>
              <p className="text-xs text-slate-300">
                Restaura instantáneamente tu HP y Estamina al 100% antes de entrar al siguiente sector.
              </p>
              <div className="w-full max-w-md space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>Salud Actual</span>
                  <span className="text-emerald-300 font-bold">
                    {Math.round(stats.hp)} / {stats.maxHp} HP ({hpPct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-950 rounded-md overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-600 to-teal-400 transition-all"
                    style={{ width: `${Math.min(100, hpPct)}%` }}
                  />
                </div>
              </div>
            </div>

            <button
              onClick={handleHeal}
              disabled={stats.hp >= stats.maxHp || stats.gold < healCost}
              className={`px-5 py-3 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
                stats.hp >= stats.maxHp
                  ? 'bg-slate-800 text-emerald-400 border border-emerald-700/40 cursor-default'
                  : stats.gold >= healCost
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {stats.hp >= stats.maxHp ? 'Salud al 100%' : `Curar Completo · ${healCost} Oro`}
            </button>
          </div>

          {/* Potion Crafting Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Regen */}
            <div className="bg-slate-900/75 border border-emerald-800/50 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-emerald-950 border border-emerald-600/40 flex items-center justify-center">
                      <PotionSprite type="regen" className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-mono font-bold text-slate-400 border border-slate-700 px-1.5 py-0.5 rounded">
                      Tecla [1]
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold text-emerald-300 tabular-nums">
                    Stock: x{stats.potions.regen || 0}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white mb-1">Poción de Regeneración</h3>
                <p className="text-xs text-slate-300 mb-4 leading-relaxed">
                  Restaura un 50% de tu salud máxima de forma progresiva durante 5 segundos en combate.
                </p>
              </div>
              <button
                onClick={() => handleBuyPotion('regen')}
                disabled={stats.gold < potionCost(100)}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  stats.gold >= potionCost(100)
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Destilar · {potionCost(100)} Oro
              </button>
            </div>

            {/* Frenzy */}
            <div className="bg-slate-900/75 border border-amber-800/50 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-amber-950 border border-amber-600/40 flex items-center justify-center">
                      <PotionSprite type="frenzy" className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-mono font-bold text-slate-400 border border-slate-700 px-1.5 py-0.5 rounded">
                      Tecla [2]
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                    Stock: x{stats.potions.frenzy || 0}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white mb-1">Poción de Frenesí</h3>
                <p className="text-xs text-slate-300 mb-4 leading-relaxed">
                  Incrementa un +40% tu daño total de disparos y habilidades durante 12 segundos.
                </p>
              </div>
              <button
                onClick={() => handleBuyPotion('frenzy')}
                disabled={stats.gold < potionCost(150)}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  stats.gold >= potionCost(150)
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Destilar · {potionCost(150)} Oro
              </button>
            </div>

            {/* Agility */}
            <div className="bg-slate-900/75 border border-sky-800/50 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-sky-950 border border-sky-600/40 flex items-center justify-center">
                      <PotionSprite type="agility" className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-mono font-bold text-slate-400 border border-slate-700 px-1.5 py-0.5 rounded">
                      Tecla [3]
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold text-sky-300 tabular-nums">
                    Stock: x{stats.potions.agility || 0}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white mb-1">Poción de Agilidad</h3>
                <p className="text-xs text-slate-300 mb-4 leading-relaxed">
                  +50% velocidad de desplazamiento y Dash ilimitado sin consumo de estamina por 10s.
                </p>
              </div>
              <button
                onClick={() => handleBuyPotion('agility')}
                disabled={stats.gold < potionCost(120)}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  stats.gold >= potionCost(120)
                    ? 'bg-sky-600 hover:bg-sky-500 text-white'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Destilar · {potionCost(120)} Oro
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
