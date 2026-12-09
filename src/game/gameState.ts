/**
 * Game State & Progression Manager
 * Handles player level, stats scaling, inventory, upgrades, and local save/load
 */
import { soundEngine } from './audio';
import { ARMORS_DATA, ENCHANTMENTS_DATA, WEAPONS_DATA } from './data';
import { CatAppearance, EnchantmentId, PlayerStats, PotionInventory } from './types';

const STORAGE_KEY = 'nekromancer_save_v1';

export const DEFAULT_CAT_APPEARANCE: CatAppearance = {
  breed: 'bombay',
  furColor: '#1b122b',
  furSecondaryColor: '#4c1d95',
  eyeColor: '#e879f9',
  accessory: 'cloak',
};

export function getExpNeeded(level: number): number {
  return Math.floor(80 * Math.pow(1.18, level - 1));
}

export function calculateMaxHp(level: number, armorId: string): number {
  const baseHp = 100 + (level - 1) * 15;
  const armor = ARMORS_DATA.find(a => a.id === armorId);
  const armorBonus = armor ? armor.maxHpBonus : 0;
  return baseHp + armorBonus;
}

export function calculateDamageMultiplier(level: number, weaponId: string, weaponUpgrades: Record<string, number>): number {
  // +2% damage per player level
  const levelMult = 1 + (level - 1) * 0.02;
  // +10% damage per gunsmith upgrade
  const upgradeLevel = weaponUpgrades[weaponId] || 0;
  const gunsmithMult = 1 + upgradeLevel * 0.10;
  return levelMult * gunsmithMult;
}

export function calculateCritRate(weaponId: string, weaponUpgrades: Record<string, number>): number {
  const upgradeLevel = weaponUpgrades[weaponId] || 0;
  return 0.05 + upgradeLevel * 0.05; // Base 5% + 5% per upgrade
}

export function calculateCooldownReduction(level: number): number {
  // -1.5% cooldown per level, capped at 50%
  return Math.min(0.50, (level - 1) * 0.015);
}

export function getInitialPlayerStats(): PlayerStats {
  return {
    level: 1,
    currentExp: 0,
    expToNext: getExpNeeded(1),
    maxHp: 100,
    hp: 100,
    stamina: 100,
    gold: 50, // modest starting stash
    souls: 0,
    equippedWeapon: 'pistol_scrap',
    weaponUpgrades: { pistol_scrap: 0 },
    weaponEnchantments: {},
    ownedWeapons: ['pistol_scrap'],
    equippedArmor: 'leather_harness',
    ownedArmors: ['leather_harness'],
    potions: {
      regen: 2,
      frenzy: 1,
      agility: 1,
    },
    skill1: 'claws',
    skill2: 'shield',
    activeSkillCooldowns: {},
    activeBuffs: {
      regenTimer: 0,
      frenzyTimer: 0,
      agilityTimer: 0,
      shieldTimer: 0,
      shieldHp: 0,
    },
    statusEffects: {
      slowedTimer: 0,
      burnedTimer: 0,
      frozenTimer: 0,
    },
    highestWorld: 1,
    highestLevel: 1,
    completedLevels: {},
    heroicModeUnlocked: false,
    isHeroicMode: false,
    hasCustomized: false,
    appearance: { ...DEFAULT_CAT_APPEARANCE },
  };
}

export function loadSavedStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Recalculate maxHp properly
      parsed.maxHp = calculateMaxHp(parsed.level || 1, parsed.equippedArmor || 'leather_harness');
      if (parsed.hp > parsed.maxHp || !parsed.hp) parsed.hp = parsed.maxHp;
      return {
        ...getInitialPlayerStats(),
        ...parsed,
        weaponEnchantments: parsed.weaponEnchantments && typeof parsed.weaponEnchantments === 'object' ? parsed.weaponEnchantments : {},
        appearance: { ...DEFAULT_CAT_APPEARANCE, ...(parsed.appearance || {}) },
      };
    }
  } catch (err) {
    console.error('Failed to load save game:', err);
  }
  return getInitialPlayerStats();
}

export function savePlayerStats(stats: PlayerStats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch (err) {
    console.error('Failed to save game:', err);
  }
}

export function addPlayerExp(
  stats: PlayerStats,
  exp: number,
  onLevelUp?: (newLevel: number) => void
): PlayerStats {
  let { level, currentExp, expToNext, maxHp, hp } = stats;
  currentExp += exp;
  let leveledUp = false;

  while (currentExp >= expToNext && level < 100) {
    currentExp -= expToNext;
    level += 1;
    expToNext = getExpNeeded(level);
    leveledUp = true;
  }

  if (leveledUp) {
    maxHp = calculateMaxHp(level, stats.equippedArmor);
    hp = maxHp; // Full heal on level up
    soundEngine.playLevelUp();
    if (onLevelUp) onLevelUp(level);
  }

  const updated = {
    ...stats,
    level,
    currentExp,
    expToNext,
    maxHp,
    hp,
  };
  savePlayerStats(updated);
  return updated;
}

export function buyWeapon(stats: PlayerStats, weaponId: string): { success: boolean; stats: PlayerStats; error?: string } {
  const weapon = WEAPONS_DATA.find(w => w.id === weaponId);
  if (!weapon) return { success: false, stats, error: 'Arma no encontrada' };
  if (stats.ownedWeapons.includes(weaponId)) return { success: false, stats, error: 'Ya posees esta arma' };
  if (stats.gold < weapon.cost) return { success: false, stats, error: 'Oro insuficiente' };

  soundEngine.playPickup(false);
  const updated: PlayerStats = {
    ...stats,
    gold: stats.gold - weapon.cost,
    ownedWeapons: [...stats.ownedWeapons, weaponId],
    equippedWeapon: weaponId,
    weaponUpgrades: { ...stats.weaponUpgrades, [weaponId]: 0 },
  };
  savePlayerStats(updated);
  return { success: true, stats: updated };
}

export function upgradeWeapon(stats: PlayerStats, weaponId: string): { success: boolean; stats: PlayerStats; error?: string } {
  if (!stats.ownedWeapons.includes(weaponId)) return { success: false, stats, error: 'No tienes esta arma' };
  const currentUpgrade = stats.weaponUpgrades[weaponId] || 0;
  if (currentUpgrade >= 5) return { success: false, stats, error: 'Mejora máxima alcanzada (+5)' };

  const upgradeCost = Math.floor(150 * Math.pow(1.8, currentUpgrade));
  if (stats.gold < upgradeCost) return { success: false, stats, error: `Necesitas ${upgradeCost} de Oro` };

  soundEngine.playPickup(false);
  const updated: PlayerStats = {
    ...stats,
    gold: stats.gold - upgradeCost,
    weaponUpgrades: {
      ...stats.weaponUpgrades,
      [weaponId]: currentUpgrade + 1,
    },
  };
  savePlayerStats(updated);
  return { success: true, stats: updated };
}

export function buyArmor(stats: PlayerStats, armorId: string): { success: boolean; stats: PlayerStats; error?: string } {
  const armor = ARMORS_DATA.find(a => a.id === armorId);
  if (!armor) return { success: false, stats, error: 'Armadura no encontrada' };
  if (stats.ownedArmors.includes(armorId)) return { success: false, stats, error: 'Ya posees esta armadura' };
  if (stats.gold < armor.cost) return { success: false, stats, error: 'Oro insuficiente' };

  soundEngine.playPickup(false);
  const updated: PlayerStats = {
    ...stats,
    gold: stats.gold - armor.cost,
    ownedArmors: [...stats.ownedArmors, armorId],
    equippedArmor: armorId,
  };
  updated.maxHp = calculateMaxHp(updated.level, armorId);
  updated.hp = updated.maxHp;
  savePlayerStats(updated);
  return { success: true, stats: updated };
}

export function buyPotion(
  stats: PlayerStats,
  type: keyof PotionInventory,
  world: number = 1
): { success: boolean; stats: PlayerStats; error?: string } {
  const baseCosts = { regen: 100, frenzy: 150, agility: 120 };
  const worldCostMultiplier = [1, 1, 2.5, 5, 8, 12][world] || 1;
  const cost = Math.floor(baseCosts[type] * (worldCostMultiplier / 2.5 + 0.6));

  if (stats.gold < cost) return { success: false, stats, error: `Necesitas ${cost} de Oro` };

  soundEngine.playPickup(false);
  const updated: PlayerStats = {
    ...stats,
    gold: stats.gold - cost,
    potions: {
      ...stats.potions,
      [type]: (stats.potions[type] || 0) + 1,
    },
  };
  savePlayerStats(updated);
  return { success: true, stats: updated };
}

const ENCHANT_IDS: EnchantmentId[] = ['flama', 'hielo', 'recarga', 'tormenta', 'vampirismo', 'perforacion'];

export function parseWeaponEnchantment(value?: string): { id: EnchantmentId; tier: 1 | 2 | 3 } | null {
  if (!value || typeof value !== 'string') return null;
  const match = value.match(/^(flama|hielo|recarga|tormenta|vampirismo|perforacion)_([123])$/);
  if (!match) return null;
  const id = match[1] as EnchantmentId;
  const tier = Number(match[2]) as 1 | 2 | 3;
  if (!ENCHANT_IDS.includes(id)) return null;
  return { id, tier };
}

export function enchantWeapon(
  stats: PlayerStats,
  weaponId: string,
  enchantId: EnchantmentId
): { success: boolean; stats: PlayerStats; error?: string; tier?: 1 | 2 | 3 } {
  if (!stats.ownedWeapons.includes(weaponId)) {
    return { success: false, stats, error: 'No posees esta arma.' };
  }
  const enchData = ENCHANTMENTS_DATA.find((e) => e.id === enchantId);
  if (!enchData) {
    return { success: false, stats, error: 'Encantamiento desconocido.' };
  }

  const current = parseWeaponEnchantment(stats.weaponEnchantments?.[weaponId]);
  const nextTier = current && current.id === enchantId ? (current.tier + 1) : 1;
  if (nextTier > 3) {
    return { success: false, stats, error: 'Este encantamiento ya está al nivel máximo (Grado III).' };
  }

  const tierInfo = enchData.tiers[nextTier - 1];
  if (!tierInfo) {
    return { success: false, stats, error: 'Grado inválido.' };
  }
  if (stats.souls < tierInfo.soulCost) {
    return { success: false, stats, error: `Necesitas ${tierInfo.soulCost} Almas para forjar este sello.` };
  }

  soundEngine.playLevelUp();
  const updated: PlayerStats = {
    ...stats,
    souls: stats.souls - tierInfo.soulCost,
    weaponEnchantments: {
      ...(stats.weaponEnchantments || {}),
      [weaponId]: `${enchantId}_${nextTier}`,
    },
  };
  savePlayerStats(updated);
  return { success: true, stats: updated, tier: nextTier as 1 | 2 | 3 };
}

export function removeWeaponEnchantment(stats: PlayerStats, weaponId: string): PlayerStats {
  const nextMap = { ...(stats.weaponEnchantments || {}) };
  delete nextMap[weaponId];
  const updated: PlayerStats = {
    ...stats,
    weaponEnchantments: nextMap,
  };
  savePlayerStats(updated);
  return updated;
}

export function healAtAlchemist(
  stats: PlayerStats,
  world: number = 1
): { success: boolean; stats: PlayerStats; error?: string } {
  const cost = 45 + (world - 1) * 35;
  if (stats.hp >= stats.maxHp) {
    return { success: false, stats, error: 'Tu salud ya está al 100%.' };
  }
  if (stats.gold < cost) {
    return { success: false, stats, error: `Necesitas ${cost} de Oro.` };
  }
  soundEngine.playPickup(false);
  const updated: PlayerStats = {
    ...stats,
    gold: stats.gold - cost,
    hp: stats.maxHp,
    stamina: 100,
  };
  savePlayerStats(updated);
  return { success: true, stats: updated };
}

export function trainExpAtDojo(
  stats: PlayerStats,
  world: number = 1
): { success: boolean; stats: PlayerStats; error?: string; leveledUp?: boolean } {
  const cost = 120 + (world - 1) * 90;
  if (stats.level >= 100) {
    return { success: false, stats, error: 'Has alcanzado el nivel máximo (100).' };
  }
  if (stats.gold < cost) {
    return { success: false, stats, error: `Necesitas ${cost} de Oro para entrenar.` };
  }
  const expGain = Math.floor(45 * Math.pow(1.22, world - 1) + stats.level * 12);
  let leveledUp = false;
  const baseUpdated: PlayerStats = {
    ...stats,
    gold: stats.gold - cost,
  };
  const finalStats = addPlayerExp(baseUpdated, expGain, () => {
    leveledUp = true;
  });
  return { success: true, stats: finalStats, leveledUp };
}
