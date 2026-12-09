import { Flame, Ghost, RotateCcw, ShieldCheck, Snowflake, Sparkles, Swords, X, Zap } from 'lucide-react';
import React, { useState } from 'react';
import { ENCHANTMENTS_DATA, WEAPONS_DATA } from './data';
import { NpcAvatarSprite, SoulCrystalSprite } from './GameSprites';
import { enchantWeapon, parseWeaponEnchantment, removeWeaponEnchantment } from './gameState';
import { EnchantmentId, PlayerStats } from './types';

interface EnchantModalProps {
  stats: PlayerStats;
  onClose: () => void;
  onUpdateStats: (newStats: PlayerStats) => void;
}

const ENCHANT_ICONS: Record<EnchantmentId, React.ReactNode> = {
  flama: <Flame className="w-5 h-5 text-orange-400" />,
  hielo: <Snowflake className="w-5 h-5 text-cyan-300" />,
  recarga: <Zap className="w-5 h-5 text-purple-400" />,
  tormenta: <Sparkles className="w-5 h-5 text-yellow-300" />,
  vampirismo: <Ghost className="w-5 h-5 text-rose-400" />,
  perforacion: <Swords className="w-5 h-5 text-emerald-400" />,
};

export const EnchantModal: React.FC<EnchantModalProps> = ({
  stats,
  onClose,
  onUpdateStats,
}) => {
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>(stats.equippedWeapon);
  const [nyxQuote, setNyxQuote] = useState<string>(
    '«Las almas de los caídos arden esperando un recipiente. Elige un arma y vincula un sello abisal.»'
  );
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const selectedWeapon = WEAPONS_DATA.find((w) => w.id === selectedWeaponId) || WEAPONS_DATA[0];
  const currentEnchant = parseWeaponEnchantment(stats.weaponEnchantments?.[selectedWeapon.id]);
  const upgradeLvl = stats.weaponUpgrades[selectedWeapon.id] || 0;

  const notify = (text: string, ok: boolean) => {
    setFeedback({ text, ok });
    window.setTimeout(() => setFeedback(null), 3200);
  };

  const handleForge = (enchantId: EnchantmentId) => {
    const res = enchantWeapon(stats, selectedWeapon.id, enchantId);
    if (res.success) {
      onUpdateStats(res.stats);
      const ench = ENCHANTMENTS_DATA.find((e) => e.id === enchantId);
      setNyxQuote(`«El sello de ${ench?.name} (Grado ${res.tier}) ahora late dentro de tu ${selectedWeapon.name}.»`);
      notify(`¡Sello forjado: ${ench?.name} Grado ${res.tier}!`, true);
    } else {
      notify(res.error || 'No se pudo forjar el encantamiento.', false);
    }
  };

  const handlePurify = () => {
    if (!currentEnchant) return;
    const updated = removeWeaponEnchantment(stats, selectedWeapon.id);
    onUpdateStats(updated);
    setNyxQuote(`«He disipado las runas de tu ${selectedWeapon.name}. El acero vuelve a estar limpio para un nuevo sello.»`);
    notify('Encantamiento purificado del arma.', true);
  };

  const handleEquipSelected = () => {
    if (stats.equippedWeapon === selectedWeapon.id) return;
    onUpdateStats({ ...stats, equippedWeapon: selectedWeapon.id });
    notify(`${selectedWeapon.name} equipada.`, true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl max-h-[92vh] flex flex-col bg-slate-950 border border-fuchsia-500/45 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-slate-950 via-purple-950/60 to-slate-950 border-b border-fuchsia-900/40">
          <div className="flex items-center gap-3.5 min-w-0">
            <NpcAvatarSprite npc="nyx" className="w-12 h-12 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base md:text-lg font-bold font-cinzel text-fuchsia-200">
                  Mesa de Encantamientos de Nyx
                </h2>
                <span className="text-[11px] font-semibold bg-fuchsia-950 text-fuchsia-300 border border-fuchsia-700/60 rounded-lg px-2 py-0.5">
                  Tejedora de Almas
                </span>
              </div>
              <p className="text-xs text-slate-300 italic truncate">{nyxQuote}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 bg-slate-900 px-3.5 py-2 rounded-xl border border-cyan-500/40 font-mono text-xs font-bold text-cyan-300 tabular-nums">
              <SoulCrystalSprite className="w-4 h-4" />
              <span>{stats.souls.toLocaleString()} Almas</span>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
              aria-label="Cerrar mesa de encantamientos"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mx-6 mt-3 px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              feedback.ok
                ? 'bg-fuchsia-950/80 border-fuchsia-500/70 text-fuchsia-200'
                : 'bg-rose-950/80 border-rose-500/70 text-rose-200'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Panel: Owned Weapons Selector */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Arsenal Disponible ({stats.ownedWeapons.length})
            </div>
            <div className="space-y-2">
              {WEAPONS_DATA.filter((w) => stats.ownedWeapons.includes(w.id)).map((w) => {
                const isSelected = w.id === selectedWeapon.id;
                const isEquipped = stats.equippedWeapon === w.id;
                const wEnch = parseWeaponEnchantment(stats.weaponEnchantments?.[w.id]);
                const wEnchMeta = wEnch ? ENCHANTMENTS_DATA.find((e) => e.id === wEnch.id) : null;
                const upg = stats.weaponUpgrades[w.id] || 0;

                return (
                  <button
                    key={w.id}
                    onClick={() => setSelectedWeaponId(w.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                      isSelected
                        ? 'bg-fuchsia-950/50 border-fuchsia-400 shadow-lg'
                        : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">
                        {w.name} {upg > 0 ? `+${upg}` : ''}
                      </span>
                      {isEquipped && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-950 text-emerald-300 border border-emerald-700/60 shrink-0">
                          EQUIPADA
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Daño base: {w.baseDamage}</span>
                      {wEnchMeta && wEnch ? (
                        <span
                          className="font-semibold px-2 py-0.5 rounded-md border text-[10px]"
                          style={{
                            color: wEnchMeta.glowHex,
                            borderColor: `${wEnchMeta.accentColor}66`,
                            backgroundColor: `${wEnchMeta.accentColor}22`,
                          }}
                        >
                          {wEnchMeta.name.split(' ')[0]} {'I'.repeat(wEnch.tier)}
                        </span>
                      ) : (
                        <span className="text-slate-500">Sin encantamiento</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Weapon Altar Card */}
            <div className="mt-2 p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-400 uppercase font-semibold">Arma en el Altar</div>
                  <div className="text-sm font-bold text-white">
                    {selectedWeapon.name} {upgradeLvl > 0 ? `+${upgradeLvl}` : ''}
                  </div>
                </div>
                {stats.equippedWeapon !== selectedWeapon.id && (
                  <button
                    onClick={handleEquipSelected}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition cursor-pointer"
                  >
                    Equipar
                  </button>
                )}
              </div>

              {currentEnchant ? (
                <div className="p-3 rounded-xl bg-slate-950 border border-fuchsia-700/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-fuchsia-300">
                      Sello Activo: {ENCHANTMENTS_DATA.find((e) => e.id === currentEnchant.id)?.name} ({'I'.repeat(currentEnchant.tier)})
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    {ENCHANTMENTS_DATA.find((e) => e.id === currentEnchant.id)?.tiers[currentEnchant.tier - 1]?.summary}
                  </p>
                  <button
                    onClick={handlePurify}
                    className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-rose-950 border border-slate-700 hover:border-rose-500/60 text-xs font-semibold text-slate-300 hover:text-rose-200 flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Purificar Sello (Gratis)</span>
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
                  Esta arma solo realiza daño físico puro. Elige un encantamiento para desbloquear efectos elementales o tácticos.
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: 6 Soul Enchantments */}
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4 content-start">
            {ENCHANTMENTS_DATA.map((ench) => {
              const isActiveOnWeapon = currentEnchant?.id === ench.id;
              const currentTier = isActiveOnWeapon ? currentEnchant.tier : 0;
              const nextTier = currentTier + 1;
              const isMax = isActiveOnWeapon && currentTier >= 3;
              const nextTierInfo = !isMax ? ench.tiers[nextTier - 1] : null;
              const canAfford = nextTierInfo ? stats.souls >= nextTierInfo.soulCost : false;

              return (
                <div
                  key={ench.id}
                  className={`p-4 rounded-2xl border flex flex-col justify-between transition ${
                    isActiveOnWeapon
                      ? 'bg-slate-900 border-fuchsia-400/75 shadow-lg'
                      : 'bg-slate-900/65 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center border"
                          style={{
                            backgroundColor: `${ench.accentColor}22`,
                            borderColor: `${ench.accentColor}55`,
                          }}
                        >
                          {ENCHANT_ICONS[ench.id]}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white">{ench.name}</h3>
                          <p className="text-[11px] font-medium" style={{ color: ench.glowHex }}>
                            {ench.subtitle}
                          </p>
                        </div>
                      </div>

                      {isActiveOnWeapon && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-fuchsia-950 text-fuchsia-200 border border-fuchsia-500/60 shrink-0">
                          GRADO {'I'.repeat(currentTier)}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-300 mb-3 leading-relaxed">{ench.description}</p>

                    <div className="space-y-1.5 mb-4">
                      {ench.tiers.map((t) => {
                        const unlocked = isActiveOnWeapon && currentTier >= t.tier;
                        const isNext = !isMax && nextTier === t.tier;
                        return (
                          <div
                            key={t.tier}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                              unlocked
                                ? 'bg-emerald-950/45 border-emerald-500/50 text-emerald-200'
                                : isNext
                                ? 'bg-slate-950 border-fuchsia-500/45 text-slate-200'
                                : 'bg-slate-950/60 border-slate-800/80 text-slate-500'
                            }`}
                          >
                            <span className="truncate">
                              <strong className="font-mono mr-1">{'I'.repeat(t.tier)}:</strong>
                              {t.summary}
                            </span>
                            <span className="font-mono font-bold text-cyan-300 shrink-0 tabular-nums">
                              {t.soulCost} Almas
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {isMax ? (
                    <div className="w-full py-2 rounded-xl bg-emerald-950/60 border border-emerald-600/50 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Maestría Máxima (Grado III)</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleForge(ench.id)}
                      disabled={!canAfford}
                      className={`w-full py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                        canAfford
                          ? 'bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:from-fuchsia-500 hover:to-purple-500 text-white shadow-md'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {isActiveOnWeapon
                          ? `Ascender a Grado ${'I'.repeat(nextTier)}`
                          : 'Forjar Sello Grado I'}{' '}
                        · {nextTierInfo?.soulCost} Almas
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
