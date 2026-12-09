/**
 * Type Definitions for NEKROMANCER: Rise of the Feline God
 */

export type ScreenState =
  | 'PRESENTATION'
  | 'TITLE'
  | 'CHARACTER_CUSTOMIZER'
  | 'INTRO_CINEMATIC'
  | 'OVERWORLD'
  | 'BATTLE'
  | 'BOSS_CINEMATIC'
  | 'VICTORY_SCREEN'
  | 'DEFEAT_SCREEN'
  | 'ENDING_CINEMATIC'
  | 'SHOP';

export type CatBreedId = 'bombay' | 'maine_coon' | 'siamese' | 'sphynx' | 'persian';
export type CatAccessoryId = 'none' | 'cloak' | 'crown' | 'visor' | 'scarf' | 'horns' | 'halo';

export interface CatAppearance {
  breed: CatBreedId;
  furColor: string;
  furSecondaryColor: string;
  eyeColor: string;
  accessory: CatAccessoryId;
}

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  isNewAccount?: boolean;
  isSupremeAdmin?: boolean;
}

export interface WeaponData {
  id: string;
  name: string;
  worldReq: number;
  baseDamage: number;
  fireRate: number; // seconds between shots
  spread: number;   // projectile count
  bulletSpeed: number;
  cost: number;
  description: string;
  color: string;
}

export interface ArmorData {
  id: string;
  name: string;
  worldReq: number;
  maxHpBonus: number;
  speedBonus: number;
  physDmgReduction: number;
  dodgeChance: number;
  hasRevive: boolean;
  cost: number;
  description: string;
}

export interface SkillData {
  id: string;
  name: string;
  unlockLevel: number;
  cooldown: number; // seconds
  description: string;
  icon: string;
}

export type EnchantmentId =
  | 'flama'
  | 'hielo'
  | 'recarga'
  | 'tormenta'
  | 'vampirismo'
  | 'perforacion';

export interface EnchantmentTierInfo {
  tier: 1 | 2 | 3;
  soulCost: number;
  summary: string;
}

export interface EnchantmentData {
  id: EnchantmentId;
  name: string;
  subtitle: string;
  accentColor: string;
  glowHex: string;
  description: string;
  tiers: EnchantmentTierInfo[];
}

export interface PotionInventory {
  regen: number;
  frenzy: number;
  agility: number;
}

export interface PlayerStats {
  level: number;
  currentExp: number;
  expToNext: number;
  maxHp: number;
  hp: number;
  stamina: number; // 0 - 100 for dash
  gold: number;
  souls: number;
  equippedWeapon: string;
  weaponUpgrades: Record<string, number>; // weaponId -> upgrade level (0 to 5)
  weaponEnchantments?: Record<string, string>; // weaponId -> `${enchantId}_${tier}`
  ownedWeapons: string[];
  equippedArmor: string;
  ownedArmors: string[];
  potions: PotionInventory;
  skill1: string; // 'claws' or unlocked
  skill2: string; // 'shield', 'meteors', or 'frenzy'
  activeSkillCooldowns: Record<string, number>;
  activeBuffs: {
    regenTimer: number;
    frenzyTimer: number;
    agilityTimer: number;
    shieldTimer: number;
    shieldHp: number;
  };
  statusEffects?: {
    slowedTimer: number;
    burnedTimer: number;
    frozenTimer: number;
  };
  highestWorld: number; // 1 to 5
  highestLevel: number; // 1 to 50
  completedLevels: Record<number, { stars: number; highscore: number }>;
  heroicModeUnlocked: boolean;
  isHeroicMode: boolean;
  hasCustomized?: boolean;
  appearance?: CatAppearance;
}

export type StatusEffectType = 'slowed' | 'burned' | 'frozen';

export interface PlatformEntity {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  style: 'industrial' | 'magma' | 'concrete' | 'fortress' | 'celestial';
}

export interface VoidPit {
  id: string;
  x: number;
  width: number;
}

export type EnemyType = 
  | 'weak_infantry'
  | 'reinforced_infantry'
  | 'elite_infantry'
  | 'ranged_archer'
  | 'grenadier'
  | 'kamikaze'
  | 'wizard'
  | 'healer'
  | 'summoner'
  | 'royal_guard'
  | 'guerrilla_monkey' // summoned minion
  | 'boss';

export interface EnemyEntity {
  id: string;
  type: EnemyType;
  name: string;
  x: number;      // horizontal position
  y: number;      // vertical position / lane
  z?: number;     // optional depth / lane offset
  vx?: number;
  vy?: number;
  isGrounded?: boolean;
  patrolDir?: number;
  attackAnimTimer?: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  goldDrop: number;
  expDrop: number;
  actionTimer: number;
  actionCooldown: number;
  isAttacking: boolean;
  isShielded: boolean;
  stateTime: number;
  bleedTimer: number;
  slowTimer: number;
  burnTimer?: number;
  burnTickTimer?: number;
  freezeTimer?: number;
  bossPhase?: number;
  bossId?: string;
  width: number;
  height: number;
  targetX?: number;
  targetY?: number;
  isDead?: boolean;
  // Enhanced boss mechanics
  stunTimer?: number;
  isStunned?: boolean;
  laserCharging?: boolean;
  laserTimer?: number;
  targetLaserX?: number;
  targetLaserY?: number;
  isFlying?: boolean;
  flyY?: number;
  overheatTimer?: number;
  twinFused?: boolean;
  vortexActive?: boolean;
  attackState?: string;
  specialTimer?: number;
}

export interface ProjectileEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  isPlayer: boolean;
  isSpecial?: boolean;
  isHoming?: boolean;
  bounces?: number;
  color: string;
  radius: number;
  pierce?: number;
  hitIds?: string[];
  boomerang?: boolean;
  originX?: number;
  lifetime: number;
  chainCount?: number;
  aoeRadius?: number;
  enchantId?: EnchantmentId;
  visualType?: 'orb' | 'shockwave' | 'chakram' | 'spear' | 'meteor' | 'beam' | 'bomb' | 'boulder' | 'bolt';
  statusEffect?: StatusEffectType;
  statusDuration?: number;
}

export interface ParticleEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  alpha: number;
  text?: string; // Floating combat text / damage numbers
}

export interface ExpOrbEntity {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  exp: number;
  isGold?: boolean;
  gold?: number;
  isSoul?: boolean;
  souls?: number;
  color: string;
  radius: number;
  life: number;
  maxLife: number;
}

export interface ExitGateEntity {
  x: number;
  y: number;
  width: number;
  height: number;
  isLocked: boolean;
  lockReason?: string;
  glowTimer: number;
}

export interface GroundHazard {
  id: string;
  x: number;
  y: number;
  z?: number;
  width?: number;
  radius: number;
  damage: number;
  duration: number;
  maxDuration: number;
  color: string;
  label?: string;
  visualType?: 'pool' | 'magma_pillar' | 'cryo_mine' | 'vortex' | 'thunder_pillar' | 'shock_ring';
  statusEffect?: StatusEffectType;
  statusDuration?: number;
}

export interface BossConfig {
  id: string;
  level: number;
  name: string;
  subtitle: string;
  world: number;
  isWorldBoss: boolean;
  maxHp: number;
  cinematicIntro: {
    dialogue: { speaker: string; text: string }[];
    motivation: string;
  };
}

export interface WorldConfig {
  id: number;
  name: string;
  subtitle: string;
  theme: string;
  skyColorTop: string;
  skyColorBottom: string;
  groundColor1: string;
  groundColor2: string;
  gridColor: string;
  ambientParticle: 'rain' | 'ash' | 'acid' | 'sparks' | 'golden_feathers';
}
