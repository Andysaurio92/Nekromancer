import {
  Check,
  Shield,
  Sparkles,
  Swords,
  Wrench,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { ARMORS_DATA, ENCHANTMENTS_DATA, WEAPONS_DATA } from './data';
import {
  ArmorSprite,
  GoldCoinSprite,
  NpcAvatarSprite,
  PotionSprite,
  StarMedalSprite,
  WeaponSprite,
} from './GameSprites';
import {
  buyArmor,
  buyPotion,
  buyWeapon,
  calculateCritRate,
  calculateDamageMultiplier,
  parseWeaponEnchantment,
  upgradeWeapon,
} from './gameState';
import { PlayerStats } from './types';

interface ShopModalProps {
  stats: PlayerStats;
  currentWorld: number;
  onClose: () => void;
  onUpdateStats: (newStats: PlayerStats) => void;
}

type TabType = 'weapons' | 'armors' | 'potions';

export const ShopModal: React.FC<ShopModalProps> = ({
  stats,
  currentWorld,
  onClose,
  onUpdateStats,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('weapons');
  const [message, setMessage] = useState<string | null>(null);
  const [barnabyQuote, setBarnabyQuote] = useState<string>(
    '«Mis ojos no ven, pero huelo tu sed de venganza, gatito. El plomo habla por sí solo.»'
  );

  const worldMult = [1, 1, 2.5, 5, 8, 12][currentWorld] || 1;
  const getPotionPrice = (base: number) => Math.floor(base * (worldMult / 2.5 + 0.6));

  const showFeedback = (msg: string, quote?: string) => {
    setMessage(msg);
    if (quote) setBarnabyQuote(quote);
    setTimeout(() => setMessage(null), 3000);
  };

  const handleBuyWeapon = (weaponId: string) => {
    const res = buyWeapon(stats, weaponId);
    if (res.success) {
      onUpdateStats(res.stats);
      showFeedback('¡Arma adquirida y equipada con éxito!');
    } else {
      showFeedback(res.error || 'No se pudo comprar el arma');
    }
  };

  const handleEquipWeapon = (weaponId: string) => {
    const updated = { ...stats, equippedWeapon: weaponId };
    onUpdateStats(updated);
    showFeedback('Arma equipada');
  };

  const handleUpgradeWeapon = (weaponId: string) => {
    const res = upgradeWeapon(stats, weaponId);
    if (res.success) {
      onUpdateStats(res.stats);
      showFeedback('¡Arma mejorada por Barnaby!');
    } else {
      showFeedback(res.error || 'Error al mejorar arma');
    }
  };

  const handleBuyArmor = (armorId: string) => {
    const res = buyArmor(stats, armorId);
    if (res.success) {
      onUpdateStats(res.stats);
      showFeedback('¡Armadura equipada y vida ampliada!');
    } else {
      showFeedback(res.error || 'No se pudo comprar la armadura');
    }
  };

  const handleEquipArmor = (armorId: string) => {
    const updated = { ...stats, equippedArmor: armorId };
    onUpdateStats(updated);
    showFeedback('Armadura equipada');
  };

  const handleBuyPotion = (type: 'regen' | 'frenzy' | 'agility') => {
    const res = buyPotion(stats, type, currentWorld);
    if (res.success) {
      onUpdateStats(res.stats);
      showFeedback('¡Poción guardada en tus slots tácticos!');
    } else {
      showFeedback(res.error || 'Oro insuficiente para poción');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-slate-950 border border-amber-600/50 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-slate-950 via-amber-950/35 to-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <NpcAvatarSprite npc="barnaby" className="w-11 h-11 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base md:text-lg font-bold font-cinzel text-amber-300">
                  El Contrabandista Barnaby
                </h2>
                <span className="text-[10px] bg-amber-950 text-amber-300 border border-amber-700/60 rounded-lg px-2 py-0.5 font-semibold">
                  Armero & Topo Rebelde
                </span>
              </div>
              <p className="text-xs text-slate-300 italic truncate">{barnabyQuote}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-xl border border-amber-500/40 font-mono text-xs font-bold text-amber-400 tabular-nums">
              <GoldCoinSprite className="w-4 h-4" />
              <span>{stats.gold.toLocaleString()} Oro</span>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
              aria-label="Cerrar tienda"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-2 px-6 pt-3 pb-2 bg-slate-900/40 border-b border-slate-800/60">
          <button
            onClick={() => setActiveTab('weapons')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'weapons'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'bg-slate-900/80 text-slate-400 hover:text-white'
            }`}
          >
            <Swords className="w-4 h-4" />
            <span>Armas & Armero (+5)</span>
          </button>

          <button
            onClick={() => setActiveTab('armors')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'armors'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'bg-slate-900/80 text-slate-400 hover:text-white'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Armaduras Felinas</span>
          </button>

          <button
            onClick={() => setActiveTab('potions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'potions'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'bg-slate-900/80 text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Pociones Tácticas</span>
          </button>
        </div>

        {/* Feedback Alert if any */}
        {message && (
          <div className="mx-6 mt-3 px-4 py-2 rounded-xl bg-amber-950/80 border border-amber-500/80 text-amber-200 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-150">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>{message}</span>
          </div>
        )}

        {/* Tab Contents */}
        <div className="flex-1 p-6 overflow-y-auto space-y-4">
          {/* TAB 1: WEAPONS */}
          {activeTab === 'weapons' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {WEAPONS_DATA.map((w) => {
                const isOwned = stats.ownedWeapons.includes(w.id);
                const isEquipped = stats.equippedWeapon === w.id;
                const upgradeLvl = stats.weaponUpgrades[w.id] || 0;
                const canBuy = stats.gold >= w.cost;
                const upgradeCost = Math.floor(150 * Math.pow(1.8, upgradeLvl));
                const canUpgrade = isOwned && upgradeLvl < 5 && stats.gold >= upgradeCost;
                const effDmg = Math.round(
                  w.baseDamage * calculateDamageMultiplier(stats.level, w.id, stats.weaponUpgrades)
                );
                const wEnch = parseWeaponEnchantment(stats.weaponEnchantments?.[w.id]);
                const wEnchMeta = wEnch ? ENCHANTMENTS_DATA.find((e) => e.id === wEnch.id) : null;

                return (
                  <div
                    key={w.id}
                    className={`p-4 rounded-2xl border transition flex flex-col justify-between ${
                      isEquipped
                        ? 'bg-slate-900/90 border-purple-500/80 shadow-lg'
                        : isOwned
                        ? 'bg-slate-900/50 border-slate-800'
                        : 'bg-slate-950/60 border-slate-900'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2 gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <WeaponSprite className="w-7 h-7 shrink-0" accent={wEnchMeta?.glowHex || w.color} />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-white flex items-center gap-1.5 flex-wrap">
                              <span>{w.name}</span>
                              {isOwned && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-purple-950 text-purple-300 border border-purple-800">
                                  +{upgradeLvl}
                                </span>
                              )}
                              {wEnchMeta && wEnch && (
                                <span
                                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-md border"
                                  style={{
                                    color: wEnchMeta.glowHex,
                                    borderColor: `${wEnchMeta.accentColor}66`,
                                    backgroundColor: `${wEnchMeta.accentColor}22`,
                                  }}
                                >
                                  {wEnchMeta.name.split(' ')[0]} {'I'.repeat(wEnch.tier)}
                                </span>
                              )}
                            </h3>
                            <span className="text-[10px] text-slate-400">
                              Mundo {w.worldReq} · {w.spread > 1 ? `${w.spread} Perdigones` : 'Disparo Directo'}
                            </span>
                          </div>
                        </div>

                        {isEquipped && (
                          <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 shrink-0">
                            <Check className="w-3 h-3" />
                            EQUIPADA
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 mb-3">{w.description}</p>

                      <div className="grid grid-cols-3 gap-2 bg-slate-950/80 p-2.5 rounded-xl text-[11px] font-mono text-slate-300 mb-3 tabular-nums">
                        <div>
                          <span className="text-slate-500 block text-[9px]">DAÑO EFECTIVO</span>
                          <span className="font-bold text-white">
                            {effDmg} <span className="text-slate-400 font-normal">(base {w.baseDamage})</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[9px]">CADENCIA</span>
                          <span className="font-bold text-white">{w.fireRate}s</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[9px]">CRÍTICO</span>
                          <span className="font-bold text-amber-400">
                            {Math.round(calculateCritRate(w.id, stats.weaponUpgrades) * 100)}%
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                      {!isOwned ? (
                        <button
                          onClick={() => handleBuyWeapon(w.id)}
                          disabled={!canBuy}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                            canBuy
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <GoldCoinSprite className="w-3.5 h-3.5" />
                          <span>Comprar · {w.cost.toLocaleString()} Oro</span>
                        </button>
                      ) : (
                        <>
                          {!isEquipped && (
                            <button
                              onClick={() => handleEquipWeapon(w.id)}
                              className="flex-1 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                            >
                              Equipar
                            </button>
                          )}

                          {upgradeLvl < 5 ? (
                            <button
                              onClick={() => handleUpgradeWeapon(w.id)}
                              disabled={!canUpgrade}
                              className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                                canUpgrade
                                  ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-md'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                              title="+10% Daño, +5% Crítico"
                            >
                              <Wrench className="w-3.5 h-3.5" />
                              <span>Mejorar (+{upgradeLvl + 1}) ·</span>
                              <GoldCoinSprite className="w-3.5 h-3.5" />
                              <span>{upgradeCost}</span>
                            </button>
                          ) : (
                            <span className="text-xs text-amber-400 font-mono font-bold py-2 text-center flex-1 flex items-center justify-center gap-1">
                              <StarMedalSprite className="w-3.5 h-3.5" />
                              <span>MAX NIVEL (+5)</span>
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: ARMORS */}
          {activeTab === 'armors' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ARMORS_DATA.map((a) => {
                const isOwned = stats.ownedArmors.includes(a.id);
                const isEquipped = stats.equippedArmor === a.id;
                const canBuy = stats.gold >= a.cost;

                return (
                  <div
                    key={a.id}
                    className={`p-4 rounded-2xl border transition flex flex-col justify-between ${
                      isEquipped
                        ? 'bg-slate-900/90 border-sky-500/80 shadow-lg'
                        : isOwned
                        ? 'bg-slate-900/50 border-slate-800'
                        : 'bg-slate-950/60 border-slate-900'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <ArmorSprite className="w-7 h-7 shrink-0" />
                          <div>
                            <h3 className="text-sm font-bold text-white">{a.name}</h3>
                            <span className="text-[10px] text-slate-400">Mundo {a.worldReq}</span>
                          </div>
                        </div>

                        {isEquipped && (
                          <span className="text-[10px] bg-sky-950 text-sky-400 border border-sky-800 font-bold px-2 py-0.5 rounded-lg flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            EQUIPADA
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 mb-3">{a.description}</p>

                      <div className="grid grid-cols-3 gap-2 bg-slate-950/80 p-2 rounded-xl text-[11px] font-mono text-slate-300 mb-3">
                        <div>
                          <span className="text-slate-500 block text-[9px]">BONO HP</span>
                          <span className="font-bold text-emerald-400">+{a.maxHpBonus} HP</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[9px]">REDUCCIÓN</span>
                          <span className="font-bold text-sky-400">{Math.round(a.physDmgReduction * 100)}%</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[9px]">ESQUIVA</span>
                          <span className="font-bold text-amber-400">{Math.round(a.dodgeChance * 100)}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80">
                      {!isOwned ? (
                        <button
                          onClick={() => handleBuyArmor(a.id)}
                          disabled={!canBuy}
                          className={`w-full py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                            canBuy
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <GoldCoinSprite className="w-3.5 h-3.5" />
                          <span>Comprar · {a.cost.toLocaleString()} Oro</span>
                        </button>
                      ) : (
                        !isEquipped && (
                          <button
                            onClick={() => handleEquipArmor(a.id)}
                            className="w-full py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                          >
                            Equipar Armadura
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: POTIONS */}
          {activeTab === 'potions' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Regen Potion */}
              <div className="bg-slate-900/70 border border-emerald-900/60 rounded-2xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <PotionSprite type="regen" className="w-9 h-9" />
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      En inventario: x{stats.potions.regen || 0}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1">
                    Poción de Regeneración
                  </h3>
                  <p className="text-xs text-slate-300 mb-3">
                    Restaura el 50% de la salud máxima durante 5 segundos de purificación espectral.
                  </p>
                </div>
                <button
                  onClick={() => handleBuyPotion('regen')}
                  className="w-full py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition cursor-pointer"
                >
                  Comprar · {getPotionPrice(100)} Oro
                </button>
              </div>

              {/* Frenzy Potion */}
              <div className="bg-slate-900/70 border border-amber-900/60 rounded-2xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <PotionSprite type="frenzy" className="w-9 h-9" />
                    <span className="text-xs font-mono font-bold text-amber-400 tabular-nums">
                      En inventario: x{stats.potions.frenzy || 0}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1">
                    Poción de Frenesí
                  </h3>
                  <p className="text-xs text-slate-300 mb-3">
                    +40% Daño general en todos los disparos y habilidades durante 12 segundos.
                  </p>
                </div>
                <button
                  onClick={() => handleBuyPotion('frenzy')}
                  className="w-full py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-500 text-slate-950 font-extrabold shadow-md transition cursor-pointer"
                >
                  Comprar · {getPotionPrice(150)} Oro
                </button>
              </div>

              {/* Agility Potion */}
              <div className="bg-slate-900/70 border border-sky-900/60 rounded-2xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <PotionSprite type="agility" className="w-9 h-9" />
                    <span className="text-xs font-mono font-bold text-sky-400 tabular-nums">
                      En inventario: x{stats.potions.agility || 0}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1">
                    Poción de Agilidad
                  </h3>
                  <p className="text-xs text-slate-300 mb-3">
                    +50% Velocidad de movimiento y Dash sin coste de estamina durante 10 segundos.
                  </p>
                </div>
                <button
                  onClick={() => handleBuyPotion('agility')}
                  className="w-full py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white shadow-md transition cursor-pointer"
                >
                  Comprar · {getPotionPrice(120)} Oro
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
