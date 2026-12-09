/**
 * Horizontal Action-RPG & Progressive Scrolling Shooter Engine
 * Features:
 * - Real progressive side-scrolling level with Exit Gate ("Compuerta de Salida")
 * - Camera follows Tártaro through the level
 * - Visible physical EXP & Gold Orbs dropped by defeated enemies that magnetize to Tártaro
 * - Real-time Level Up system with full heal, stat upgrades, fanfare and visual banners
 * - Multi-layer parallax world backgrounds tailored to each world
 * - 10 Gorilla enemy classes + deep boss mechanics with wall-stun, phases, and vulnerabilities
 */
import { soundEngine } from './audio';
import { ARMORS_DATA, BOSSES_DATA, WEAPONS_DATA, WORLDS_DATA } from './data';
import {
  addPlayerExp,
  calculateCritRate,
  calculateDamageMultiplier,
  parseWeaponEnchantment,
} from './gameState';
import { ThreeSceneManager } from './scene3d';
import {
  BossConfig,
  EnemyEntity,
  EnemyType,
  ExitGateEntity,
  ExpOrbEntity,
  GroundHazard,
  ParticleEntity,
  PlatformEntity,
  PlayerStats,
  ProjectileEntity,
  StatusEffectType,
  VoidPit,
  WorldConfig,
} from './types';

export class GameEngine {
  private mountEl: HTMLElement;
  private overlayCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private scene3d: ThreeSceneManager;
  private animId: number | null = null;
  private isRunning: boolean = false;
  private lastTime: number = 0;

  // World and Stage state
  public world: WorldConfig;
  public level: number = 1;
  public isBossLevel: boolean = false;
  public bossConfig: BossConfig | null = null;

  // Viewport & Scrolling Dimensions
  public arenaWidth: number = 1000;
  public arenaHeight: number = 600;
  public floorY: number = 500;
  public levelLength: number = 2600; // Distance to exit gate
  public cameraX: number = 0;        // Camera horizontal offset

  // Exit Gate / Objective
  public exitGate: ExitGateEntity = {
    x: 2450,
    y: 500,
    width: 80,
    height: 120,
    isLocked: false,
    glowTimer: 0,
  };

  // Player (Tártaro)
  public player = {
    x: 100,          // level X
    y: 500,          // ground Y
    vy: 0,           // jump velocity
    isGrounded: true,
    facing: 1,       // 1 = right, -1 = left
    speed: 380,
    width: 52,
    height: 64,
    isDashing: false,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirection: 1,
    shootCooldown: 0,
    invincibleTimer: 0,
    walkFrame: 0,
    walkTime: 0,
    invertedControlsTimer: 0,
    isExtracting: false,
    extractTimer: 0,
    dropThroughTimer: 0,
  };

  // Player Status Effects
  public playerStatus = {
    slowedTimer: 0,
    burnedTimer: 0,
    burnTickTimer: 0,
    frozenTimer: 0,
  };

  // Input states
  public input = {
    moveX: 0,
    moveY: 0,
    shoot: false,
    dash: false,
  };

  // Entities
  public enemies: EnemyEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public particles: ParticleEntity[] = [];
  public expOrbs: ExpOrbEntity[] = [];
  public hazards: GroundHazard[] = [];
  public platforms: PlatformEntity[] = [];
  public voidPits: VoidPit[] = [];
  private platformOffsets: { id: string; x: number; heightAboveFloor: number; width: number }[] = [];

  // Progression & Stats reference
  public stats: PlayerStats;
  public onStatsChange: (stats: PlayerStats) => void;
  public onStageComplete: () => void;
  public onPlayerDeath: () => void;
  public onBossPhaseChange?: (phase: number) => void;
  public onEnemyDefeated?: (payload: {
    x: number;
    y: number;
    floorY: number;
    isBoss: boolean;
    enemyType: EnemyType;
  }) => void;
  public onPlayerLevelUp?: (payload: {
    x: number;
    y: number;
    floorY: number;
    newLevel: number;
  }) => void;

  // Effects & Level State
  private cameraShake: number = 0;
  private levelTimer: number = 0;
  private spawnTimer: number = 0;
  private totalEnemiesToSpawn: number = 0;
  private enemiesSpawned: number = 0;
  private levelClearTriggered: boolean = false;
  private playerDeadTriggered: boolean = false;
  private reviveUsedThisRun: boolean = false;
  private shieldTextTimer: number = 0;

  constructor(
    mountEl: HTMLElement,
    overlayCanvas: HTMLCanvasElement,
    level: number,
    stats: PlayerStats,
    callbacks: {
      onStatsChange: (s: PlayerStats) => void;
      onStageComplete: () => void;
      onPlayerDeath: () => void;
      onBossPhaseChange?: (p: number) => void;
      onEnemyDefeated?: (payload: {
        x: number;
        y: number;
        floorY: number;
        isBoss: boolean;
        enemyType: EnemyType;
      }) => void;
      onPlayerLevelUp?: (payload: {
        x: number;
        y: number;
        floorY: number;
        newLevel: number;
      }) => void;
    }
  ) {
    this.mountEl = mountEl;
    this.overlayCanvas = overlayCanvas;
    this.ctx = overlayCanvas.getContext('2d')!;
    this.level = level;
    this.stats = stats;
    this.onStatsChange = callbacks.onStatsChange;
    this.onStageComplete = callbacks.onStageComplete;
    this.onPlayerDeath = callbacks.onPlayerDeath;
    this.onBossPhaseChange = callbacks.onBossPhaseChange;
    this.onEnemyDefeated = callbacks.onEnemyDefeated;
    this.onPlayerLevelUp = callbacks.onPlayerLevelUp;

    const worldIndex = Math.min(5, Math.ceil(level / 10));
    this.world = WORLDS_DATA[worldIndex - 1] || WORLDS_DATA[0];

    // Check boss
    this.bossConfig = BOSSES_DATA.find((b) => b.level === level) || null;
    this.isBossLevel = this.bossConfig !== null;

    if (this.isBossLevel) {
      this.levelLength = 1900;
      this.totalEnemiesToSpawn = 1;
      this.exitGate.x = 1740;
      this.exitGate.isLocked = true;
      this.exitGate.lockReason = 'ELIMINA AL JEFE';
    } else {
      // Enlarged horizontal level length
      this.levelLength = 5400 + (level % 10) * 260 + worldIndex * 320;
      this.totalEnemiesToSpawn = 18 + (level % 10) * 2 + worldIndex * 4;
      this.exitGate.x = this.levelLength - 180;
      this.exitGate.isLocked = false;
    }

    this.stats.statusEffects = {
      slowedTimer: 0,
      burnedTimer: 0,
      frozenTimer: 0,
    };

    this.scene3d = new ThreeSceneManager(this.mountEl, this.world, this.stats.equippedWeapon, this.stats.appearance);

    this.generateVoidPits();
    this.generatePlatformLayout();
    this.resizeCanvas();
    this.scene3d.buildLevelEnvironment(
      this.world,
      this.levelLength,
      this.floorY,
      this.voidPits,
      this.platforms,
      this.exitGate
    );
  }

  private getPlatformStyle(): PlatformEntity['style'] {
    const styles: PlatformEntity['style'][] = ['industrial', 'magma', 'concrete', 'fortress', 'celestial'];
    return styles[this.world.id - 1] || 'industrial';
  }

  private generateVoidPits() {
    this.voidPits = [];
    if (this.isBossLevel) return; // Boss arenas remain solid ground for boss charges

    const pitCount = Math.min(9, 4 + Math.floor((this.level % 10) / 2) + this.world.id);
    const startZone = 680;
    const endZone = this.exitGate.x - 360;
    const usableSpan = endZone - startZone;
    const step = usableSpan / pitCount;

    for (let i = 0; i < pitCount; i++) {
      const width = 135 + ((i * 29 + this.level * 17) % 60); // 135px - 195px (jumpable)
      const jitter = ((i * 53 + this.level * 19) % Math.max(40, Math.floor(step * 0.35)));
      const x = Math.round(startZone + i * step + jitter);
      if (x + width < endZone) {
        this.voidPits.push({
          id: `pit_${i}`,
          x,
          width,
        });
      }
    }
  }

  private getVoidPitUnder(x: number, halfFoot = 8): VoidPit | undefined {
    return this.voidPits.find((pit) => x - halfFoot > pit.x && x + halfFoot < pit.x + pit.width);
  }

  private isNearVoidPit(x: number, margin = 32): VoidPit | undefined {
    return this.voidPits.find((pit) => x >= pit.x - margin && x <= pit.x + pit.width + margin);
  }

  private generatePlatformLayout() {
    this.platformOffsets = [];
    if (this.isBossLevel) {
      // Tactical elevated ledges in enlarged boss arenas
      this.platformOffsets = [
        { id: 'boss_plat_1', x: 240, heightAboveFloor: 105, width: 190 },
        { id: 'boss_plat_2', x: 640, heightAboveFloor: 185, width: 210 },
        { id: 'boss_plat_3', x: 1060, heightAboveFloor: 105, width: 190 },
      ];
    } else {
      // Progressive stepping platforms + tactical bridges near/above void pits
      let cursorX = 280;
      let idx = 0;
      while (cursorX < this.levelLength - 340) {
        const tier = idx % 3;
        const heightAboveFloor = tier === 1 ? 180 : 102;
        const width = 150 + ((idx * 37 + this.level * 13) % 85);
        this.platformOffsets.push({
          id: `plat_${idx}`,
          x: cursorX,
          heightAboveFloor,
          width,
        });
        cursorX += width + 130 + ((idx * 29) % 85);
        idx++;
      }

      // Guarantee high-ground stepping bridges near wider void pits
      this.voidPits.forEach((pit, pIdx) => {
        if (pIdx % 2 === 0) {
          const bridgeW = 120;
          const bridgeX = pit.x + pit.width / 2 - bridgeW / 2;
          const overlapsExisting = this.platformOffsets.some(
            (p) => Math.abs(p.x + p.width / 2 - (bridgeX + bridgeW / 2)) < 130
          );
          if (!overlapsExisting) {
            this.platformOffsets.push({
              id: `pit_bridge_${pIdx}`,
              x: bridgeX,
              heightAboveFloor: 96,
              width: bridgeW,
            });
          }
        }
      });
    }
    this.syncPlatformsToFloor();
  }

  private syncPlatformsToFloor() {
    const style = this.getPlatformStyle();
    this.platforms = this.platformOffsets.map((p) => ({
      id: p.id,
      x: p.x,
      y: Math.max(120, this.floorY - p.heightAboveFloor),
      width: p.width,
      height: 16,
      style,
    }));
  }

  public resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.mountEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const oldFloor = this.floorY;
      this.overlayCanvas.width = rect.width * dpr;
      this.overlayCanvas.height = rect.height * dpr;
      this.ctx.resetTransform?.();
      this.ctx.scale(dpr, dpr);
      this.scene3d.resize(rect.width, rect.height);
      this.arenaWidth = rect.width;
      this.arenaHeight = rect.height;
      this.floorY = Math.max(280, rect.height - 90);
      this.exitGate.y = this.floorY;
      this.syncPlatformsToFloor();
      if (this.player.isGrounded) {
        if (Math.abs(this.player.y - oldFloor) < 5) {
          this.player.y = this.floorY;
        } else {
          this.player.y += this.floorY - oldFloor;
        }
      }
      // Keep grounded enemies aligned with floor resize
      this.enemies.forEach((e) => {
        if (e.isGrounded !== false && !e.isFlying) {
          if (Math.abs(e.y - oldFloor) < 6) {
            e.y = this.floorY;
          } else {
            e.y += this.floorY - oldFloor;
          }
        }
      });
    }
  }

  public start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    soundEngine.startMusic(this.isBossLevel ? 'boss' : `world${this.world.id}`);

    if (this.enemiesSpawned === 0) {
      if (this.isBossLevel && this.bossConfig) {
        this.spawnBoss(this.bossConfig);
        this.enemiesSpawned = this.enemies.length;
      } else {
        // Spawn EVERY enemy at once across different locations of the enlarged level
        this.spawnAllLevelEnemies();
      }
    }

    const tick = () => {
      if (!this.isRunning) return;
      const time = performance.now();
      const dt = Math.min(0.1, (time - this.lastTime) / 1000);
      this.lastTime = time;

      this.update(dt);
      this.render();

      if (!this.isRunning) return;
      if (this.scene3d.isSoftwareGl) {
        this.scene3d.afterDraw(tick);
      } else {
        this.animId = requestAnimationFrame(tick);
      }
    };

    if (this.scene3d.isSoftwareGl) {
      this.animId = requestAnimationFrame(tick);
    } else {
      this.animId = requestAnimationFrame(tick);
    }
  }

  public stop() {
    this.isRunning = false;
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    soundEngine.stopMusic();
  }

  public dispose() {
    this.stop();
    this.scene3d.dispose();
  }

  // Active skill triggers
  public activateSkill(skillId: string): boolean {
    const cd = this.stats.activeSkillCooldowns[skillId] || 0;
    if (cd > 0) return false;

    if (skillId === 'fireball') {
      soundEngine.playSkill('fireball');
      [-25, 0, 25].forEach((offsetY) => {
        this.projectiles.push({
          id: Math.random().toString(),
          x: this.player.x + 30 * this.player.facing,
          y: this.player.y - 30 + offsetY,
          z: 0,
          vx: 880 * this.player.facing,
          vy: offsetY * 2,
          vz: 0,
          damage: 55 * calculateDamageMultiplier(this.stats.level, this.stats.equippedWeapon, this.stats.weaponUpgrades),
          isPlayer: true,
          isSpecial: true,
          color: '#f97316',
          radius: 12,
          pierce: 3,
          lifetime: 1.8,
          statusEffect: 'burned',
          statusDuration: 4.0,
        });
      });
      this.stats.activeSkillCooldowns[skillId] = 5 * (1 - this.stats.level * 0.015);
      return true;
    }

    if (skillId === 'claws') {
      soundEngine.playSkill('claws');
      this.enemies.forEach((e) => {
        const inFront = this.player.facing === 1 ? e.x >= this.player.x - 20 : e.x <= this.player.x + 20;
        const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        if (inFront && dist < 260) {
          const dmg = 95 * calculateDamageMultiplier(this.stats.level, this.stats.equippedWeapon, this.stats.weaponUpgrades);
          e.hp -= dmg;
          e.bleedTimer = 4.0;
          this.applyEnemyStatus(e, 'slowed', 4.0);
          this.createDamageNumber(e.x, e.y - 40, Math.round(dmg), '#c084fc');
          this.createSparks(e.x, e.y - 30, '#c084fc', 14);
        }
      });
      this.particles.push({
        x: this.player.x + 70 * this.player.facing,
        y: this.player.y - 32,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        color: '#c084fc',
        size: 90,
        life: 0.35,
        maxLife: 0.35,
        alpha: 1,
      });
      this.stats.activeSkillCooldowns[skillId] = 12 * (1 - this.stats.level * 0.015);
      return true;
    }

    if (skillId === 'shield') {
      soundEngine.playSkill('shield');
      this.stats.activeBuffs.shieldTimer = 8;
      this.stats.activeBuffs.shieldHp = 150 + this.stats.level * 25;
      this.enemies.forEach((e) => {
        const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        if (dist < 280) {
          if (e.slowTimer > 0) {
            this.applyEnemyStatus(e, 'frozen', 2.4);
          } else {
            this.applyEnemyStatus(e, 'slowed', 4.0);
          }
        }
      });
      this.createDamageNumber(this.player.x, this.player.y - 65, '¡ESCUDO GÉLIDO!', '#38bdf8');
      this.stats.activeSkillCooldowns[skillId] = 25 * (1 - this.stats.level * 0.015);
      return true;
    }

    if (skillId === 'meteors') {
      soundEngine.playSkill('meteors');
      this.cameraShake = 0.6;
      this.enemies.forEach((e) => {
        const dmg = 190 * calculateDamageMultiplier(this.stats.level, this.stats.equippedWeapon, this.stats.weaponUpgrades);
        e.hp -= dmg;
        this.applyEnemyStatus(e, 'burned', 5.0);
        this.createDamageNumber(e.x, e.y - 40, Math.round(dmg), '#f97316');
        this.createSparks(e.x, e.y - 20, '#f97316', 20);
      });
      this.stats.activeSkillCooldowns[skillId] = 40 * (1 - this.stats.level * 0.015);
      return true;
    }

    if (skillId === 'frenzy') {
      soundEngine.playSkill('frenzy');
      soundEngine.playMeow(true);
      this.stats.activeBuffs.frenzyTimer = 8;
      this.createDamageNumber(this.player.x, this.player.y - 65, '¡FURIA DIVINA!', '#eab308');
      this.stats.activeSkillCooldowns[skillId] = 60 * (1 - this.stats.level * 0.015);
      return true;
    }

    return false;
  }

  // Quick Potion Consumption
  public usePotion(type: 'regen' | 'frenzy' | 'agility'): boolean {
    if ((this.stats.potions[type] || 0) <= 0) return false;
    soundEngine.playPotion();
    this.stats.potions[type]--;

    if (type === 'regen') {
      this.stats.activeBuffs.regenTimer = 5;
    } else if (type === 'frenzy') {
      this.stats.activeBuffs.frenzyTimer = 12;
    } else if (type === 'agility') {
      this.stats.activeBuffs.agilityTimer = 10;
    }

    this.onStatsChange({ ...this.stats });
    return true;
  }

  // Spawn ALL level enemies at once, distributed across different locations in the enlarged level
  public spawnAllLevelEnemies() {
    if (this.isBossLevel) return;

    const minX = 460;
    const maxX = Math.max(minX + 400, this.exitGate.x - 160);
    const totalCount = this.totalEnemiesToSpawn;
    const sliceWidth = (maxX - minX) / totalCount;

    for (let idx = 0; idx < totalCount; idx++) {
      // Stratified distribution with jitter so every sector of the level has enemies
      let candidateX = minX + idx * sliceWidth + Math.random() * Math.max(40, sliceWidth * 0.8);
      candidateX = Math.max(minX, Math.min(maxX, candidateX));

      // Never spawn on the floor over a void pit: relocate to nearest safe ground or elevated platform
      const pit = this.isNearVoidPit(candidateX, 42);
      let forcedPlatform: PlatformEntity | undefined;
      if (pit) {
        const platAbove = this.platforms.find(
          (p) => candidateX >= p.x + 20 && candidateX <= p.x + p.width - 20
        );
        if (platAbove) {
          forcedPlatform = platAbove;
        } else {
          // Shift cleanly to left or right solid ground outside the pit
          const leftSafe = pit.x - 52;
          const rightSafe = pit.x + pit.width + 52;
          candidateX = leftSafe >= minX && Math.random() < 0.5 ? leftSafe : Math.min(maxX, rightSafe);
          // Re-verify against adjacent pits
          const secondPit = this.isNearVoidPit(candidateX, 40);
          if (secondPit) {
            candidateX = Math.max(minX, secondPit.x - 52);
          }
        }
      }

      this.spawnEnemyAt(candidateX, forcedPlatform);
    }
  }

  // Spawn standard enemy at a specific location (floor or platform)
  private spawnEnemyAt(targetX: number, forcedPlatform?: PlatformEntity) {
    if (this.enemiesSpawned >= this.totalEnemiesToSpawn) return;

    const types: EnemyType[] = [];
    const w = this.world.id;

    if (w === 1) {
      types.push('weak_infantry', 'weak_infantry', 'ranged_archer');
    } else if (w === 2) {
      types.push('weak_infantry', 'reinforced_infantry', 'ranged_archer', 'grenadier');
    } else if (w === 3) {
      types.push('reinforced_infantry', 'kamikaze', 'wizard', 'healer', 'ranged_archer');
    } else if (w === 4) {
      types.push('elite_infantry', 'grenadier', 'kamikaze', 'wizard', 'healer', 'summoner', 'royal_guard');
    } else {
      types.push('elite_infantry', 'royal_guard', 'wizard', 'healer', 'summoner', 'kamikaze');
    }

    const selectedType = types[Math.floor(Math.random() * types.length)];
    this.enemiesSpawned++;

    const isHeroic = this.stats.isHeroicMode;
    const hpMult = isHeroic ? 1.6 : 1.0;
    const dmgMult = isHeroic ? 1.5 : 1.0;

    let hp = 40;
    let speed = 90;
    let damage = 12;
    let goldDrop = 20;
    let expDrop = 35;
    let name = 'Infantería Simia';

    switch (selectedType) {
      case 'weak_infantry':
        hp = 35 * hpMult;
        speed = 115;
        damage = 11 * dmgMult;
        goldDrop = 15;
        expDrop = 25;
        name = 'Infantería Débil';
        break;
      case 'reinforced_infantry':
        hp = 95 * hpMult;
        speed = 92;
        damage = 19 * dmgMult;
        goldDrop = 35;
        expDrop = 55;
        name = 'Infantería Reforzada';
        break;
      case 'elite_infantry':
        hp = 180 * hpMult;
        speed = 140;
        damage = 30 * dmgMult;
        goldDrop = 80;
        expDrop = 125;
        name = 'Infantería Élite';
        break;
      case 'ranged_archer':
        hp = 50 * hpMult;
        speed = 55;
        damage = 14 * dmgMult;
        goldDrop = 30;
        expDrop = 45;
        name = 'Arquero Simio';
        break;
      case 'grenadier':
        hp = 110 * hpMult;
        speed = 65;
        damage = 25 * dmgMult;
        goldDrop = 55;
        expDrop = 80;
        name = 'Lanzagranadas';
        break;
      case 'kamikaze':
        hp = 45 * hpMult;
        speed = 185;
        damage = 45 * dmgMult;
        goldDrop = 65;
        expDrop = 95;
        name = 'Gorila Kamikaze';
        break;
      case 'wizard':
        hp = 140 * hpMult;
        speed = 68;
        damage = 28 * dmgMult;
        goldDrop = 90;
        expDrop = 140;
        name = 'Gorila Mago';
        break;
      case 'healer':
        hp = 130 * hpMult;
        speed = 55;
        damage = 5;
        goldDrop = 85;
        expDrop = 130;
        name = 'Gorila Sanador';
        break;
      case 'summoner':
        hp = 200 * hpMult;
        speed = 45;
        damage = 15;
        goldDrop = 100;
        expDrop = 175;
        name = 'Invocador de Soldados';
        break;
      case 'royal_guard':
        hp = 350 * hpMult;
        speed = 72;
        damage = 35 * dmgMult;
        goldDrop = 150;
        expDrop = 240;
        name = 'Guardia Real Simio';
        break;
    }

    let spawnY = this.floorY;
    if (forcedPlatform) {
      spawnY = forcedPlatform.y;
    } else if (
      selectedType === 'ranged_archer' ||
      selectedType === 'wizard' ||
      selectedType === 'grenadier' ||
      (selectedType === 'weak_infantry' && Math.random() < 0.25)
    ) {
      const nearbyPlat = this.platforms.find((p) => targetX >= p.x + 18 && targetX <= p.x + p.width - 18);
      if (nearbyPlat && Math.random() < 0.65) {
        spawnY = nearbyPlat.y;
      }
    }

    this.enemies.push({
      id: Math.random().toString(),
      type: selectedType,
      name,
      x: targetX,
      y: spawnY,
      vx: 0,
      vy: 0,
      isGrounded: true,
      patrolDir: Math.random() < 0.5 ? -1 : 1,
      attackAnimTimer: 0,
      hp,
      maxHp: hp,
      speed,
      damage,
      goldDrop,
      expDrop,
      actionTimer: Math.random() * 1.8,
      actionCooldown: selectedType === 'weak_infantry' || selectedType === 'reinforced_infantry' ? 1.45 : 2.1,
      isAttacking: false,
      isShielded: selectedType === 'royal_guard' || selectedType === 'reinforced_infantry',
      stateTime: 0,
      bleedTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnTickTimer: 0,
      freezeTimer: 0,
      width: selectedType === 'royal_guard' ? 68 : 52,
      height: selectedType === 'royal_guard' ? 82 : 66,
    });
  }

  // Spawn special Boss (Buffed Health, Damage & Signature Capabilities)
  private spawnBoss(config: BossConfig) {
    const isHeroic = this.stats.isHeroicMode;
    const hp = config.maxHp * (isHeroic ? 1.55 : 1.0);
    const dmgScale = (1 + (config.world - 1) * 0.25) * (isHeroic ? 1.45 : 1.0);

    const isWukong = config.id === 'wukong';
    const isJinYin = config.id === 'twins';

    if (isJinYin) {
      this.enemies.push({
        id: 'jin',
        type: 'boss',
        bossId: 'jin',
        bossPhase: 1,
        name: 'Jin, Lanza Dorada',
        x: 940,
        y: this.floorY,
        hp: hp * 0.52,
        maxHp: hp * 0.52,
        speed: 145,
        damage: Math.round(48 * dmgScale),
        goldDrop: 450,
        expDrop: 750,
        actionTimer: 0.8,
        actionCooldown: 2.0,
        isAttacking: false,
        isShielded: false,
        stateTime: 0,
        bleedTimer: 0,
        slowTimer: 0,
        patrolDir: -1,
        attackAnimTimer: 0,
        width: 78,
        height: 98,
      });

      this.enemies.push({
        id: 'yin',
        type: 'boss',
        bossId: 'yin',
        bossPhase: 1,
        name: 'Yin, Chakram Divino',
        x: 1120,
        y: this.floorY - 75,
        hp: hp * 0.52,
        maxHp: hp * 0.52,
        speed: 120,
        damage: Math.round(44 * dmgScale),
        goldDrop: 450,
        expDrop: 750,
        actionTimer: 1.2,
        actionCooldown: 2.2,
        isAttacking: false,
        isShielded: false,
        isFlying: true,
        stateTime: 0,
        bleedTimer: 0,
        slowTimer: 0,
        patrolDir: -1,
        attackAnimTimer: 0,
        width: 78,
        height: 98,
      });
      return;
    }

    this.enemies.push({
      id: config.id,
      type: 'boss',
      bossId: config.id,
      bossPhase: 1,
      name: config.name,
      x: 1020,
      y: this.floorY,
      hp,
      maxHp: hp,
      speed: config.id === 'krag' ? 128 : config.id === 'wukong' ? 140 : 102,
      damage: Math.round(44 * dmgScale),
      goldDrop: 750 * config.world,
      expDrop: 1200 * config.world,
      actionTimer: 0.9,
      actionCooldown: config.id === 'wukong' ? 1.55 : config.isWorldBoss ? 1.8 : 1.95,
      isAttacking: false,
      isShielded: config.id === 'buro',
      stateTime: 0,
      bleedTimer: 0,
      slowTimer: 0,
      patrolDir: -1,
      attackAnimTimer: 0,
      attackState: 'idle',
      specialTimer: 0,
      width: isWukong ? 132 : 102,
      height: isWukong ? 148 : 114,
    });
  }

  // Spawn glowing EXP, Gold & Soul Orbs upon enemy death
  private dropLoot(e: EnemyEntity) {
    const orbCount = Math.min(8, Math.max(3, Math.floor(e.expDrop / 25)));
    const expPerOrb = Math.ceil(e.expDrop / orbCount);

    // Drop EXP Orbs
    for (let i = 0; i < orbCount; i++) {
      const angle = (Math.random() * Math.PI) + Math.PI; // upward burst
      const speed = Math.random() * 260 + 80;
      this.expOrbs.push({
        id: Math.random().toString(),
        x: e.x + (Math.random() - 0.5) * 20,
        y: e.y - 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        exp: expPerOrb,
        isGold: false,
        color: '#c084fc',
        radius: 6,
        life: 12.0,
        maxLife: 12.0,
      });
    }

    // Drop Gold Coins
    const coinCount = Math.min(6, Math.max(2, Math.floor(e.goldDrop / 20)));
    const goldPerCoin = Math.ceil(e.goldDrop / coinCount);
    for (let i = 0; i < coinCount; i++) {
      const angle = (Math.random() * Math.PI) + Math.PI;
      const speed = Math.random() * 220 + 60;
      this.expOrbs.push({
        id: Math.random().toString(),
        x: e.x + (Math.random() - 0.5) * 20,
        y: e.y - 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        exp: 0,
        isGold: true,
        gold: goldPerCoin,
        color: '#facc15',
        radius: 5,
        life: 12.0,
        maxLife: 12.0,
      });
    }

    // Drop Soul Orbs (used in Nyx's Enchantment Table)
    const activeEnch = parseWeaponEnchantment(this.stats.weaponEnchantments?.[this.stats.equippedWeapon]);
    const vampSoulBonus = activeEnch?.id === 'vampirismo' ? (activeEnch.tier >= 3 ? 2 : 1) : 0;

    let soulTotal = 0;
    if (e.type === 'boss') {
      soulTotal = 18 + this.world.id * 12;
    } else if (
      e.type === 'royal_guard' ||
      e.type === 'summoner' ||
      e.type === 'wizard' ||
      e.type === 'healer' ||
      e.type === 'elite_infantry'
    ) {
      soulTotal = 2 + Math.floor(this.world.id * 0.8);
    } else if (Math.random() < 0.5) {
      soulTotal = 1 + (this.world.id >= 3 ? 1 : 0);
    }
    if (soulTotal > 0 || vampSoulBonus > 0) {
      soulTotal += vampSoulBonus;
      const soulOrbs = e.type === 'boss' ? Math.min(10, Math.ceil(soulTotal / 4)) : Math.min(3, soulTotal);
      const perSoul = Math.max(1, Math.ceil(soulTotal / soulOrbs));
      for (let i = 0; i < soulOrbs; i++) {
        const angle = (Math.random() * Math.PI) + Math.PI;
        const speed = Math.random() * 200 + 70;
        this.expOrbs.push({
          id: Math.random().toString(),
          x: e.x + (Math.random() - 0.5) * 24,
          y: e.y - 32,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          exp: 0,
          isSoul: true,
          souls: perSoul,
          color: '#38bdf8',
          radius: 6,
          life: 14.0,
          maxLife: 14.0,
        });
      }
    }
  }

  // Main Update loop
  private update(dt: number) {
    if (this.playerDeadTriggered) return;
    this.levelTimer += dt;
    this.exitGate.glowTimer += dt;

    // Camera follow Tártaro along horizontal path
    const targetCamX = Math.max(0, Math.min(this.levelLength - this.arenaWidth, this.player.x - this.arenaWidth * 0.35));
    this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 8);

    // Shake dampening
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
    }

    // Check Extraction sequence
    if (this.player.isExtracting) {
      this.player.extractTimer += dt;
      this.player.x += dt * 80;
      if (this.player.extractTimer >= 1.2 && !this.levelClearTriggered) {
        this.levelClearTriggered = true;
        this.onStageComplete();
      }
      return;
    }

    // Cooldown reductions on active skills
    Object.keys(this.stats.activeSkillCooldowns).forEach((k) => {
      if (this.stats.activeSkillCooldowns[k] > 0) {
        this.stats.activeSkillCooldowns[k] = Math.max(0, this.stats.activeSkillCooldowns[k] - dt);
      }
    });

    // Buffs management
    if (this.stats.activeBuffs.regenTimer > 0) {
      this.stats.activeBuffs.regenTimer = Math.max(0, this.stats.activeBuffs.regenTimer - dt);
      const healPerSec = this.stats.maxHp * 0.10;
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healPerSec * dt);
    }
    if (this.stats.activeBuffs.frenzyTimer > 0) {
      this.stats.activeBuffs.frenzyTimer = Math.max(0, this.stats.activeBuffs.frenzyTimer - dt);
    }
    if (this.stats.activeBuffs.agilityTimer > 0) {
      this.stats.activeBuffs.agilityTimer = Math.max(0, this.stats.activeBuffs.agilityTimer - dt);
    }
    if (this.stats.activeBuffs.shieldTimer > 0) {
      this.stats.activeBuffs.shieldTimer = Math.max(0, this.stats.activeBuffs.shieldTimer - dt);
      if (this.stats.activeBuffs.shieldTimer === 0) {
        this.stats.activeBuffs.shieldHp = 0;
      }
    }

    // Stamina regeneration
    if (this.stats.stamina < 100) {
      this.stats.stamina = Math.min(100, this.stats.stamina + dt * 40);
    }

    // Dash timer and i-frames
    if (this.player.isDashing) {
      this.player.dashTimer -= dt;
      this.player.x += this.player.dashDirection * dt * 750;
      this.player.x = Math.max(30, Math.min(this.levelLength - 40, this.player.x));

      if (Math.random() < 0.6) {
        this.particles.push({
          x: this.player.x,
          y: this.player.y - 25,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          color: '#a855f7',
          size: 35,
          life: 0.18,
          maxLife: 0.18,
          alpha: 0.7,
        });
      }

      if (this.player.dashTimer <= 0) {
        this.player.isDashing = false;
      }
    }

    if (this.player.dashCooldown > 0) {
      this.player.dashCooldown = Math.max(0, this.player.dashCooldown - dt);
    }
    if (this.player.invincibleTimer > 0) {
      this.player.invincibleTimer = Math.max(0, this.player.invincibleTimer - dt);
    }
    if (this.shieldTextTimer > 0) {
      this.shieldTextTimer = Math.max(0, this.shieldTextTimer - dt);
    }
    if (this.player.shootCooldown > 0) {
      this.player.shootCooldown = Math.max(0, this.player.shootCooldown - dt);
    }
    if (this.player.invertedControlsTimer > 0) {
      this.player.invertedControlsTimer = Math.max(0, this.player.invertedControlsTimer - dt);
    }
    if (this.player.dropThroughTimer > 0) {
      this.player.dropThroughTimer = Math.max(0, this.player.dropThroughTimer - dt);
    }

    // Player Status Effects Update (Slowed, Burned, Frozen)
    if (this.playerStatus.slowedTimer > 0) {
      this.playerStatus.slowedTimer = Math.max(0, this.playerStatus.slowedTimer - dt);
    }
    if (this.playerStatus.frozenTimer > 0) {
      this.playerStatus.frozenTimer = Math.max(0, this.playerStatus.frozenTimer - dt);
    }
    if (this.playerStatus.burnedTimer > 0) {
      this.playerStatus.burnedTimer = Math.max(0, this.playerStatus.burnedTimer - dt);
      this.playerStatus.burnTickTimer -= dt;
      if (this.playerStatus.burnTickTimer <= 0) {
        this.playerStatus.burnTickTimer = 0.55;
        const burnDmg = Math.max(4, Math.round(this.stats.maxHp * 0.025));
        this.stats.hp = Math.max(1, this.stats.hp - burnDmg);
        this.createDamageNumber(this.player.x, this.player.y - 54, `ARDE -${burnDmg}`, '#fb923c');
        this.createSparks(this.player.x, this.player.y - 30, '#f97316', 5);
      }
    }
    this.stats.statusEffects = {
      slowedTimer: this.playerStatus.slowedTimer,
      burnedTimer: this.playerStatus.burnedTimer,
      frozenTimer: this.playerStatus.frozenTimer,
    };

    // Input Movement
    let mx = this.input.moveX;
    let my = this.input.moveY;

    if (this.player.invertedControlsTimer > 0) {
      mx = -mx;
    }

    const isPlayerFrozen = this.playerStatus.frozenTimer > 0;
    const isPlayerSlowed = this.playerStatus.slowedTimer > 0;
    const speedBonus = this.stats.activeBuffs.agilityTimer > 0 ? 1.4 : 1.0;
    const slowMult = isPlayerFrozen ? 0 : isPlayerSlowed ? 0.58 : 1.0;
    const baseSpeed = this.player.speed * speedBonus * slowMult;

    if (!this.player.isDashing) {
      if (!isPlayerFrozen) {
        this.player.x += mx * dt * baseSpeed;
        this.player.x = Math.max(35, Math.min(this.levelLength - 45, this.player.x));

        if (mx !== 0) {
          this.player.facing = Math.sign(mx);
          this.player.walkTime += dt * 12 * (isPlayerSlowed ? 0.6 : 1.0);
          this.player.walkFrame = Math.floor(this.player.walkTime) % 4;
        }

        // Drop down through an elevated platform when pressing Down
        if (my < -0.45 && this.player.isGrounded && this.player.y < this.floorY - 4) {
          this.player.dropThroughTimer = 0.25;
          this.player.isGrounded = false;
          this.player.vy = 60;
        }

        // Jump
        if (my > 0.3 && this.player.isGrounded) {
          this.player.vy = -650;
          this.player.isGrounded = false;
          soundEngine.playDash();
        }
      }
    }

    // Check if player walked off the edge of an elevated platform OR into a void pit
    if (this.player.isGrounded) {
      if (this.player.y < this.floorY - 4) {
        const stillOnPlat = this.platforms.some(
          (plat) =>
            Math.abs(this.player.y - plat.y) < 5 &&
            this.player.x >= plat.x - 14 &&
            this.player.x <= plat.x + plat.width + 14
        );
        if (!stillOnPlat) {
          this.player.isGrounded = false;
        }
      } else if (this.getVoidPitUnder(this.player.x, 8)) {
        this.player.isGrounded = false;
      }
    }

    // Gravity, One-Way Platform Landing & Void Pit Instadeath
    if (!this.player.isGrounded) {
      const prevY = this.player.y;
      this.player.vy += 1500 * dt;
      this.player.y += this.player.vy * dt;

      if (this.player.vy >= 0 && this.player.dropThroughTimer <= 0) {
        for (const plat of this.platforms) {
          if (
            this.player.x >= plat.x - 14 &&
            this.player.x <= plat.x + plat.width + 14 &&
            prevY <= plat.y + 8 &&
            this.player.y >= plat.y
          ) {
            this.player.y = plat.y;
            this.player.vy = 0;
            this.player.isGrounded = true;
            break;
          }
        }
      }

      // Land on main floor ONLY if not over a void pit
      if (this.player.y >= this.floorY && !this.getVoidPitUnder(this.player.x, 8)) {
        this.player.y = this.floorY;
        this.player.vy = 0;
        this.player.isGrounded = true;
      }

      // Void Pit Instadeath
      if (this.player.y > this.floorY + 115 && !this.playerDeadTriggered) {
        this.playerDeadTriggered = true;
        this.stats.hp = 0;
        this.createDamageNumber(this.player.x, this.floorY - 30, '¡CAÍDA AL VACÍO!', '#ef4444');
        soundEngine.playMeow(false);
        this.onStatsChange({ ...this.stats });
        this.onPlayerDeath();
        return;
      }
    }

    // Dash Action (can also break freeze if stamina available)
    if (this.input.dash && !this.player.isDashing && this.player.dashCooldown <= 0) {
      const freeDash = this.stats.activeBuffs.agilityTimer > 0;
      if (freeDash || this.stats.stamina >= 25) {
        if (!freeDash) this.stats.stamina -= 25;
        this.playerStatus.frozenTimer = 0;
        this.player.isDashing = true;
        this.player.dashTimer = 0.25;
        this.player.dashCooldown = 0.40;
        this.player.invincibleTimer = 0.32;
        this.player.dashDirection = mx !== 0 ? Math.sign(mx) : this.player.facing;
        soundEngine.playDash();
      }
    }

    // Shoot Action
    if (this.input.shoot && this.player.shootCooldown <= 0 && this.player.y <= this.floorY + 10) {
      this.firePlayerWeapon();
    }

    // Update EXP & Gold Orbs (Magnetism & Collection)
    for (let i = this.expOrbs.length - 1; i >= 0; i--) {
      const orb = this.expOrbs[i];
      orb.life -= dt;

      // Physics (Gravity & Floor Bounce, falling through void pits)
      const overPit = this.getVoidPitUnder(orb.x, 2);
      if (orb.y < this.floorY || overPit) {
        orb.vy += 650 * dt;
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        if (orb.y >= this.floorY && !this.getVoidPitUnder(orb.x, 2)) {
          orb.y = this.floorY;
          orb.vy = -orb.vy * 0.45; // bounce
          orb.vx *= 0.6;
        }
        if (orb.y > this.floorY + 130) {
          this.expOrbs.splice(i, 1);
          continue;
        }
      }

      // Magnetism toward Tártaro
      const pCenterX = this.player.x;
      const pCenterY = this.player.y - 30;
      const dist = Math.hypot(pCenterX - orb.x, pCenterY - orb.y);

      if (dist < 260) {
        // Accelerate towards Tártaro
        const angle = Math.atan2(pCenterY - orb.y, pCenterX - orb.x);
        const magnetSpeed = Math.max(350, (300 - dist) * 4);
        orb.x += Math.cos(angle) * magnetSpeed * dt;
        orb.y += Math.sin(angle) * magnetSpeed * dt;
      }

      // Collection
      if (dist < 35) {
        soundEngine.playPickup(Boolean(orb.isGold));

        if (orb.isGold && orb.gold) {
          this.stats.gold += orb.gold;
          this.createDamageNumber(orb.x, orb.y - 15, `+${orb.gold} Oro`, '#facc15');
        } else if (orb.isSoul && orb.souls) {
          this.stats.souls = Math.min(100000000, (this.stats.souls || 0) + orb.souls);
          this.createDamageNumber(orb.x, orb.y - 18, `+${orb.souls} Alma${orb.souls > 1 ? 's' : ''}`, '#38bdf8');
        } else if (orb.exp) {
          // Add EXP and handle real-time level up
          this.stats = addPlayerExp(this.stats, orb.exp, (newLevel) => {
            // Level Up celebratory event!
            this.cameraShake = 0.5;
            this.createDamageNumber(this.player.x, this.player.y - 80, `¡SUBIDA DE NIVEL! NV. ${newLevel}`, '#facc15');
            this.createDamageNumber(this.player.x, this.player.y - 100, `+15 HP MÁX · +2% DAÑO GENERAL`, '#38bdf8');
            // Fireworks & sparkles
            this.createSparks(this.player.x, this.player.y - 40, '#facc15', 25);
            this.createSparks(this.player.x, this.player.y - 40, '#c084fc', 25);
            const projLevelUp = this.scene3d.projectToScreen(this.player.x, this.player.y - 36, this.floorY);
            this.onPlayerLevelUp?.({
              x: projLevelUp.x,
              y: projLevelUp.y,
              floorY: this.floorY,
              newLevel,
            });
          });

          this.createDamageNumber(orb.x, orb.y - 15, `+${orb.exp} EXP`, '#c084fc');
        }

        this.expOrbs.splice(i, 1);
        continue;
      }

      if (orb.life <= 0) {
        this.expOrbs.splice(i, 1);
      }
    }

    // Check Exit Gate reached
    if (this.isBossLevel) {
      // Boss level: Unlock gate when all bosses are dead
      if (this.enemies.length === 0) {
        this.exitGate.isLocked = false;
        this.exitGate.lockReason = undefined;
      }
    }

    if (!this.exitGate.isLocked && Math.abs(this.player.x - this.exitGate.x) < 55 && !this.player.isExtracting) {
      // Start Extraction!
      this.player.isExtracting = true;
      this.player.extractTimer = 0;
      soundEngine.playLevelUp();
      this.createDamageNumber(this.player.x, this.player.y - 80, '¡COMPUERTA ALCANZADA! EXTRACCIÓN...', '#34d399');
      this.createSparks(this.exitGate.x, this.floorY - 60, '#34d399', 30);
    }

    // Update Ground Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.duration -= dt;
      const dist = Math.abs(this.player.x - h.x);
      if (dist < h.radius && Math.abs(this.player.y - h.y) < 35 && this.player.invincibleTimer <= 0) {
        this.hurtPlayer(h.damage * dt);
        if (h.statusEffect) {
          this.applyPlayerStatus(h.statusEffect, h.statusDuration || 2.5);
        }
      }
      if (h.duration <= 0) {
        this.hazards.splice(i, 1);
      }
    }

    // Update Projectiles
    const activeEnch = parseWeaponEnchantment(this.stats.weaponEnchantments?.[this.stats.equippedWeapon]);
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.lifetime -= dt;

      // Boomerang Chakram return logic (Yin boss)
      if (p.boomerang && p.originX !== undefined) {
        if (Math.abs(p.x - p.originX) > 420 && Math.sign(p.vx) === Math.sign(p.x - p.originX)) {
          p.vx = -p.vx;
          p.hitIds = [];
        }
      }

      // Falling meteor / celestial spear ground impact
      if ((p.visualType === 'meteor' || p.visualType === 'boulder') && p.vy > 120 && p.y >= this.floorY - 6) {
        this.createExplosionParticles(p.x, this.floorY - 12, 16);
        this.hazards.push({
          id: Math.random().toString(),
          x: p.x,
          y: this.floorY,
          radius: p.visualType === 'meteor' ? 68 : 48,
          damage: Math.max(24, p.damage * 0.5),
          duration: 2.6,
          maxDuration: 2.6,
          color: 'rgba(249, 115, 22, 0.5)',
          visualType: p.visualType === 'meteor' ? 'magma_pillar' : 'pool',
          statusEffect: 'burned',
          statusDuration: 2.5,
        });
        this.projectiles.splice(i, 1);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Check collision
      if (p.isPlayer) {
        if (!p.hitIds) p.hitIds = [];
        const projEnch = p.enchantId
          ? activeEnch && activeEnch.id === p.enchantId
            ? activeEnch
            : { id: p.enchantId, tier: 1 as const }
          : null;

        for (let j = 0; j < this.enemies.length; j++) {
          const e = this.enemies[j];
          if (p.hitIds.includes(e.id)) continue;

          const xDiff = Math.abs(e.x - p.x);
          const yDiff = Math.abs(e.y - (e.height / 2) - p.y);

          if (xDiff < e.width / 2 + 10 + p.radius * 0.5 && yDiff < e.height / 2 + 10 + p.radius * 0.5) {
            p.hitIds.push(e.id);
            let dmg = p.damage;
            let critRate = calculateCritRate(this.stats.equippedWeapon, this.stats.weaponUpgrades);
            if (projEnch?.id === 'perforacion') {
              critRate += [0.10, 0.18, 0.28][projEnch.tier - 1];
            }
            const isCrit = Math.random() < critRate;
            if (isCrit) dmg *= 1.8;

            // Frozen enemies take shatter bonus (+25% base, +15%/30% extra with Hielo II/III)
            if (e.freezeTimer && e.freezeTimer > 0) {
              const hieloShatter = projEnch?.id === 'hielo' ? [0, 0.15, 0.30][projEnch.tier - 1] : 0;
              dmg *= 1.25 + hieloShatter;
            }

            // Boss / Shield Mechanics
            if (e.bossId === 'buro') {
              const shieldDir = e.patrolDir ?? (e.x >= this.player.x ? -1 : 1);
              if (!e.isStunned && Math.sign(p.vx) !== shieldDir) {
                soundEngine.playEnemyHit();
                this.createDamageNumber(e.x, e.y - 50, '¡BLOQUEADO!', '#94a3b8');
                p.lifetime = 0;
                break;
              } else {
                dmg *= 3.0;
                this.createDamageNumber(e.x, e.y - 60, '¡PUNTO CRÍTICO! x3', '#f59e0b');
              }
            } else if (e.isStunned) {
              dmg *= 2.0;
            } else if (e.isShielded && e.type === 'royal_guard') {
              const guardFacing = e.x >= this.player.x ? -1 : 1;
              if (Math.sign(p.vx) !== guardFacing) {
                soundEngine.playEnemyHit();
                this.createDamageNumber(e.x, e.y - 45, '¡BLOQUEADO!', '#94a3b8');
                p.lifetime = 0;
                break;
              }
            }

            e.hp -= dmg;
            soundEngine.playEnemyHit();
            this.createDamageNumber(e.x, e.y - 35, Math.round(dmg), isCrit ? '#facc15' : p.color);
            this.createSparks(e.x, e.y - 25, p.color, 8);

            // Apply status ONLY from explicit skill or Enchantment Table effect (no innate weapon procs!)
            if (p.statusEffect) {
              this.applyEnemyStatus(e, p.statusEffect, p.statusDuration || 3.0);
            }

            // Enchantment: Recarga Crono-Sónica reduces active skill cooldowns on hit
            if (projEnch?.id === 'recarga') {
              const refund = [0.15, 0.28, 0.45][projEnch.tier - 1];
              Object.keys(this.stats.activeSkillCooldowns).forEach((sk) => {
                if (this.stats.activeSkillCooldowns[sk] > 0) {
                  this.stats.activeSkillCooldowns[sk] = Math.max(0, this.stats.activeSkillCooldowns[sk] - refund);
                }
              });
            }

            // Enchantment: Vampirismo de Almas steals HP on hit
            if (projEnch?.id === 'vampirismo') {
              const stealRatio = [0.04, 0.07, 0.11][projEnch.tier - 1];
              const healAmt = Math.max(1, dmg * stealRatio);
              this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmt);
            }

            // Enchantment: Tormenta de Voltios chains lightning to nearby enemies
            if (p.chainCount && p.chainCount > 0) {
              const chainMult = projEnch?.id === 'tormenta' ? [0.45, 0.60, 0.75][projEnch.tier - 1] : 0.5;
              const candidates = this.enemies
                .filter((other) => other !== e && !p.hitIds!.includes(other.id) && Math.hypot(other.x - e.x, other.y - e.y) < 270)
                .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
                .slice(0, p.chainCount);
              candidates.forEach((target) => {
                p.hitIds!.push(target.id);
                const chainDmg = dmg * chainMult;
                target.hp -= chainDmg;
                this.createDamageNumber(target.x, target.y - 42, `RAYO ${Math.round(chainDmg)}`, '#fde047');
                this.createSparks(target.x, target.y - 28, '#eab308', 10);
              });
            }

            if (this.stats.activeBuffs.frenzyTimer > 0) {
              const steal = dmg * 0.10;
              this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + steal);
            }

            if (p.pierce && p.pierce > 1) {
              p.pierce--;
            } else {
              p.lifetime = 0;
            }
            break;
          }
        }
      } else {
        // Enemy projectile hitting player
        const xDiff = Math.abs(this.player.x - p.x);
        const yDiff = Math.abs(this.player.y - 32 - p.y);

        if (xDiff < 26 + p.radius * 0.35 && yDiff < 32 + p.radius * 0.35 && this.player.invincibleTimer <= 0) {
          this.hurtPlayer(p.damage);
          if (p.statusEffect) {
            this.applyPlayerStatus(p.statusEffect, p.statusDuration || 2.5);
          }
          p.lifetime = 0;
        }
      }

      if (p.lifetime <= 0 || p.x > this.levelLength + 80 || p.x < -80) {
        this.projectiles.splice(i, 1);
      }
    }

    // Update Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.stateTime += dt;

      if (e.attackAnimTimer && e.attackAnimTimer > 0) {
        e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);
      }

      if (e.bleedTimer > 0) {
        e.bleedTimer -= dt;
        e.hp -= 24 * dt;
        if (Math.random() < 0.25) {
          this.createDamageNumber(e.x, e.y - 40, '24', '#c084fc');
        }
      }

      // Status Effect: Slowed
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
      }

      // Status Effect: Burned (Fire DoT scaled by Flama enchantment if active)
      if (e.burnTimer && e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnTickTimer = (e.burnTickTimer || 0) - dt;
        if (e.burnTickTimer <= 0) {
          e.burnTickTimer = 0.5;
          const flamaBase = activeEnch?.id === 'flama' ? [10, 18, 30][activeEnch.tier - 1] : 14;
          const burnDmg = Math.round(
            (flamaBase + this.stats.level * 2.2) *
              calculateDamageMultiplier(this.stats.level, this.stats.equippedWeapon, this.stats.weaponUpgrades) *
              0.55
          );
          e.hp -= burnDmg;
          this.createDamageNumber(e.x + (Math.random() - 0.5) * 14, e.y - e.height - 8, `QUEMA ${burnDmg}`, '#fb923c');
          this.createSparks(e.x, e.y - 30, '#f97316', 5);
        }
      }

      // Status Effect: Frozen
      if (e.freezeTimer && e.freezeTimer > 0) {
        e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      }

      if (e.stunTimer && e.stunTimer > 0) {
        e.stunTimer -= dt;
        if (e.stunTimer <= 0) {
          e.isStunned = false;
        }
      }

      // Check death -> Drops physical EXP & Gold Orbs & triggers VFX burst!
      if (e.hp <= 0) {
        soundEngine.playExplosion();
        this.createExplosionParticles(e.x, e.y - 30, 25);
        const projDefeat = this.scene3d.projectToScreen(e.x, e.y - e.height * 0.45, this.floorY);
        this.onEnemyDefeated?.({
          x: projDefeat.x,
          y: projDefeat.y,
          floorY: this.floorY,
          isBoss: e.type === 'boss',
          enemyType: e.type,
        });
        this.dropLoot(e);

        // Jin & Yin Twin soul fusion
        if (e.bossId === 'jin' || e.bossId === 'yin') {
          const otherTwinId = e.bossId === 'jin' ? 'yin' : 'jin';
          const survivor = this.enemies.find((other) => other.bossId === otherTwinId);
          if (survivor && !survivor.twinFused) {
            survivor.twinFused = true;
            survivor.hp = Math.min(survivor.maxHp, survivor.hp + survivor.maxHp * 0.5);
            survivor.damage *= 1.8;
            survivor.speed *= 1.3;
            this.createDamageNumber(survivor.x, survivor.y - 70, '¡ALMA FUSIONADA! +100% DAÑO', '#fbbf24');
            soundEngine.playSkill('frenzy');
          }
        }

        this.enemies.splice(i, 1);
        continue;
      }

      this.updateEnemyAI(e, dt);
    }

    // Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);

      if (pt.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    this.onStatsChange({ ...this.stats });
  }

  // Pit-avoidance check for grounded enemies
  private canEnemyStepTo(e: EnemyEntity, nextX: number): boolean {
    if (nextX < 50 || nextX > this.levelLength - 70) return false;
    const edgeMargin = e.width * 0.45 + 16;

    if (e.y >= this.floorY - 8) {
      return !this.isNearVoidPit(nextX, edgeMargin);
    }

    // On an elevated platform: stay on platform if a pit lies directly below the drop-off
    const currentPlat = this.platforms.find(
      (p) => Math.abs(e.y - p.y) < 8 && e.x >= p.x - 16 && e.x <= p.x + p.width + 16
    );
    if (currentPlat) {
      if (nextX < currentPlat.x + 12 || nextX > currentPlat.x + currentPlat.width - 12) {
        // Stepping off platform is only allowed if ground below is solid
        return !this.isNearVoidPit(nextX, edgeMargin + 10);
      }
    }
    return true;
  }

  // Hard guarantee: snap an enemy out of any void pit if physics ever drifted near one
  private enforceEnemyNoPitFall(e: EnemyEntity) {
    if (e.y < this.floorY - 8) return;
    const margin = e.width * 0.45 + 14;
    const pit = this.isNearVoidPit(e.x, margin);
    if (pit) {
      const distLeft = Math.abs(e.x - (pit.x - margin));
      const distRight = Math.abs(e.x - (pit.x + pit.width + margin));
      e.x = distLeft <= distRight ? pit.x - margin : pit.x + pit.width + margin;
      e.vx = 0;
    }
  }

  // Smart Horizontal & Vertical Enemy AI with Pit Avoidance
  private updateEnemyAI(e: EnemyEntity, dt: number) {
    if (e.isStunned || (e.freezeTimer && e.freezeTimer > 0)) return;

    const effectiveDt = e.slowTimer > 0 ? dt * 0.55 : dt;

    if (e.type === 'boss') {
      this.updateBossAI(e, effectiveDt);
      return;
    }

    // Handle enemy airborne physics (jumping across pits or onto platforms)
    if (e.isGrounded === false) {
      const prevY = e.y;
      e.vy = (e.vy || 0) + 1500 * effectiveDt;
      e.x += (e.vx || 0) * effectiveDt;
      e.y += e.vy * effectiveDt;
      e.x = Math.max(50, Math.min(this.levelLength - 70, e.x));

      if (e.vy >= 0) {
        for (const plat of this.platforms) {
          if (e.x >= plat.x - 8 && e.x <= plat.x + plat.width + 8 && prevY <= plat.y + 8 && e.y >= plat.y) {
            e.y = plat.y;
            e.vy = 0;
            e.vx = 0;
            e.isGrounded = true;
            break;
          }
        }
      }

      if (e.isGrounded === false && e.y >= this.floorY) {
        // Failsafe: never land inside a void pit
        this.enforceEnemyNoPitFall(e);
        e.y = this.floorY;
        e.vy = 0;
        e.vx = 0;
        e.isGrounded = true;
      }
      return;
    }

    // Verify if standing on a platform and walked slightly off onto solid ground
    if (e.y < this.floorY - 6) {
      const onPlat = this.platforms.some(
        (p) => Math.abs(e.y - p.y) < 8 && e.x >= p.x - 10 && e.x <= p.x + p.width + 10
      );
      if (!onPlat) {
        if (this.isNearVoidPit(e.x, e.width * 0.45 + 14)) {
          this.enforceEnemyNoPitFall(e);
        }
        e.isGrounded = false;
        e.vy = 0;
      }
    }

    const dxToPlayer = this.player.x - e.x;
    const absDx = Math.abs(dxToPlayer);
    const dirToPlayer = dxToPlayer >= 0 ? 1 : -1;
    const isAggro = absDx < 920 || e.hp < e.maxHp;

    // Distant enemies patrol safely on their segment without entering pits
    if (!isAggro) {
      const pDir = e.patrolDir || -1;
      const patrolStep = pDir * e.speed * 0.45 * effectiveDt;
      if (this.canEnemyStepTo(e, e.x + patrolStep)) {
        e.x += patrolStep;
      } else {
        e.patrolDir = -pDir;
      }
      return;
    }

    e.actionTimer += effectiveDt;

    const isRanged = e.type === 'ranged_archer' || e.type === 'wizard' || e.type === 'grenadier';
    const isSupport = e.type === 'healer' || e.type === 'summoner';
    const canJumpPits =
      e.type === 'weak_infantry' ||
      e.type === 'reinforced_infantry' ||
      e.type === 'elite_infantry' ||
      e.type === 'kamikaze';

    // Smart movement selection
    let desiredMoveDir = 0;
    if (e.type === 'healer') {
      const wounded = this.enemies
        .filter((o) => o !== e && o.hp < o.maxHp && Math.abs(o.x - e.x) < 580)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (wounded && Math.abs(wounded.x - e.x) > 120) {
        desiredMoveDir = Math.sign(wounded.x - e.x);
      } else if (absDx < 200) {
        desiredMoveDir = -dirToPlayer; // keep safe distance from player
      }
    } else if (isRanged) {
      if (absDx < 185) {
        desiredMoveDir = -dirToPlayer; // smart kite backwards
      } else if (absDx > 430) {
        desiredMoveDir = dirToPlayer; // close into shooting range
      }
    } else if (isSupport) {
      if (absDx < 210) {
        desiredMoveDir = -dirToPlayer;
      } else if (absDx > 520) {
        desiredMoveDir = dirToPlayer;
      }
    } else {
      // Melee / Kamikaze pursuit from either left or right
      if (absDx > 42) {
        desiredMoveDir = dirToPlayer;
      }
    }

    if (desiredMoveDir !== 0) {
      const step = desiredMoveDir * e.speed * effectiveDt;
      const nextX = e.x + step;

      if (this.canEnemyStepTo(e, nextX)) {
        e.x = nextX;
      } else if (canJumpPits && e.y >= this.floorY - 8) {
        // Smart Pit-Leap AI: check if a pit is blocking us toward the player and jump cleanly over it!
        const aheadPit = this.isNearVoidPit(nextX + desiredMoveDir * 16, e.width * 0.45 + 18);
        if (aheadPit && aheadPit.width <= 215 && desiredMoveDir === dirToPlayer) {
          const airTime = 0.82;
          const jumpDist = aheadPit.width + e.width + 58;
          e.isGrounded = false;
          e.vy = -620;
          e.vx = desiredMoveDir * Math.max(e.speed * 1.35, jumpDist / airTime);
          return;
        }
      }
    }

    // Smart Platform Climb: agile melee enemies can leap onto an overhead platform if Tártaro is above them
    if (
      canJumpPits &&
      e.y >= this.floorY - 8 &&
      this.player.y < e.y - 55 &&
      absDx < 160 &&
      Math.random() < effectiveDt * 1.4
    ) {
      const targetPlat = this.platforms.find(
        (p) => p.y < e.y - 40 && e.x >= p.x - 45 && e.x <= p.x + p.width + 45
      );
      if (targetPlat) {
        const platCenter = targetPlat.x + targetPlat.width / 2;
        e.isGrounded = false;
        e.vy = -610;
        e.vx = Math.sign(platCenter - e.x) * Math.min(200, Math.abs(platCenter - e.x) * 1.5);
        return;
      }
    }

    // Absolute safety check so enemies never drift into a void pit
    this.enforceEnemyNoPitFall(e);

    // Kamikaze dash explosion
    if (e.type === 'kamikaze') {
      if (absDx < 45 && Math.abs(e.y - this.player.y) < 55) {
        soundEngine.playExplosion();
        this.hurtPlayer(e.damage);
        this.applyPlayerStatus('burned', 2.8);
        this.createExplosionParticles(e.x, e.y - 20, 30);
        e.hp = 0;
        return;
      }
    }

    // Attack triggers (now bidirectional!)
    if (e.actionTimer >= e.actionCooldown) {
      e.actionTimer = 0;

      if (e.type === 'ranged_archer') {
        this.projectiles.push({
          id: Math.random().toString(),
          x: e.x + 25 * dirToPlayer,
          y: e.y - 30,
          z: 0,
          vx: 500 * dirToPlayer,
          vy: (this.player.y - 30 - (e.y - 30)) * 0.45,
          vz: 0,
          damage: e.damage,
          isPlayer: false,
          color: '#38bdf8',
          radius: 7,
          lifetime: 2.2,
          statusEffect: 'slowed',
          statusDuration: 2.4,
        });
      } else if (e.type === 'grenadier') {
        const tx = Math.max(60, Math.min(this.levelLength - 80, this.player.x));
        const hazardY = this.getVoidPitUnder(tx, 6) ? e.y : this.floorY;
        this.hazards.push({
          id: Math.random().toString(),
          x: tx,
          y: hazardY,
          radius: 55,
          damage: 22,
          duration: 3.5,
          maxDuration: 3.5,
          color: 'rgba(239, 68, 68, 0.45)',
          statusEffect: 'burned',
          statusDuration: 3.0,
        });
      } else if (e.type === 'wizard') {
        const isCryo = Math.random() < 0.45;
        this.projectiles.push({
          id: Math.random().toString(),
          x: e.x + 20 * dirToPlayer,
          y: e.y - 35,
          z: 0,
          vx: 340 * dirToPlayer,
          vy: (this.player.y - 30 - (e.y - 35)) * 0.75,
          vz: 0,
          damage: e.damage,
          isPlayer: false,
          color: isCryo ? '#38bdf8' : '#a855f7',
          radius: 11,
          lifetime: 3.0,
          statusEffect: isCryo ? 'frozen' : 'slowed',
          statusDuration: isCryo ? 1.05 : 2.8,
        });
      } else if (e.type === 'healer') {
        const wounded = this.enemies
          .filter((o) => o !== e && o.hp < o.maxHp && Math.abs(o.x - e.x) < 550)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (wounded) {
          wounded.hp = Math.min(wounded.maxHp, wounded.hp + 65);
          this.createDamageNumber(wounded.x, wounded.y - 40, '+65 HP', '#10b981');
        }
      } else if (e.type === 'summoner') {
        for (let k = 0; k < 2; k++) {
          let sx = e.x + (k === 0 ? -36 : 36);
          if (this.isNearVoidPit(sx, 32)) {
            sx = e.x;
          }
          this.enemies.push({
            id: Math.random().toString(),
            type: 'weak_infantry',
            name: 'Mono Espadachín',
            x: sx,
            y: e.y,
            vx: 0,
            vy: 0,
            isGrounded: true,
            patrolDir: dirToPlayer,
            attackAnimTimer: 0,
            hp: 25,
            maxHp: 25,
            speed: 140,
            damage: 9,
            goldDrop: 8,
            expDrop: 15,
            actionTimer: 0,
            actionCooldown: 1.5,
            isAttacking: false,
            isShielded: false,
            stateTime: 0,
            bleedTimer: 0,
            slowTimer: 0,
            burnTimer: 0,
            burnTickTimer: 0,
            freezeTimer: 0,
            width: 44,
            height: 54,
          });
        }
      } else if (
        e.type === 'weak_infantry' ||
        e.type === 'reinforced_infantry' ||
        e.type === 'elite_infantry' ||
        e.type === 'royal_guard'
      ) {
        if (absDx < 70 && Math.abs(e.y - this.player.y) < 62) {
          e.attackAnimTimer = 0.28;
          this.hurtPlayer(e.damage);
          this.cameraShake = e.type === 'royal_guard' ? 0.35 : 0.18;
        }
      }
    }
  }

  // Upgraded Boss & Mini-Boss AI (Unique Special Attacks + Increased Difficulty + Visual Choreographies)
  private updateBossAI(b: EnemyEntity, dt: number) {
    const bossId = b.bossId;
    const hpRatio = b.hp / b.maxHp;
    const dirToPlayer = this.player.x >= b.x ? 1 : -1;
    const absDx = Math.abs(this.player.x - b.x);
    const effectiveCd = b.actionCooldown * (hpRatio < 0.5 ? 0.66 : 0.92);

    b.actionTimer += dt;
    b.specialTimer = Math.max(0, (b.specialTimer || 0) - dt);
    if (b.specialTimer <= 0 && b.attackState && b.attackState !== 'charging' && b.attackState !== 'shield_bash') {
      b.attackState = 'idle';
    }

    if (bossId === 'wukong') {
      let phase = 1;
      if (hpRatio <= 0.34) phase = 3;
      else if (hpRatio <= 0.72) phase = 2;

      if (b.bossPhase !== phase) {
        b.bossPhase = phase;
        b.isFlying = phase === 2;
        soundEngine.playMeow(true);
        this.cameraShake = 0.95;
        this.createDamageNumber(
          b.x,
          b.y - 115,
          phase === 2 ? '¡FASE 2: NUBE KINTO CELESTIAL!' : '¡FASE 3: FORMA ASURA INFERNAL!',
          '#facc15'
        );
        if (this.onBossPhaseChange) this.onBossPhaseChange(phase);
      }
    }

    // KRAG (M1 Lv5): Embiste Sísmica + Salto Terremoto con Ondas + Lluvia de Escombros
    if (bossId === 'krag') {
      if (b.attackState === 'charging') {
        const rushDir = b.patrolDir || -1;
        b.x += rushDir * 620 * dt;
        if (Math.abs(b.x - this.player.x) < 64 && Math.abs(b.y - this.player.y) < 75) {
          this.hurtPlayer(Math.max(54, b.damage * 1.45));
          this.applyPlayerStatus('slowed', 2.2);
          b.attackState = 'idle';
          b.actionTimer = 0;
        } else if (b.x <= 80 || b.x >= this.levelLength - 90) {
          b.x = Math.max(82, Math.min(this.levelLength - 92, b.x));
          b.isStunned = true;
          b.stunTimer = 2.4;
          b.attackState = 'idle';
          b.actionTimer = 0;
          this.cameraShake = 0.75;
          soundEngine.playExplosion();
          this.createDamageNumber(b.x, b.y - 75, '¡ATURDIDO! (2x DAÑO)', '#facc15');
        }
        return;
      }

      if (b.actionTimer >= effectiveCd) {
        b.actionTimer = 0;
        const roll = Math.random();
        if (roll < 0.42) {
          b.attackState = 'charging';
          b.patrolDir = dirToPlayer;
          this.createDamageNumber(b.x, b.y - 70, '¡EMBESTIDA SÍSMICA!', '#ef4444');
        } else if (roll < 0.78) {
          b.attackState = 'leap_slam';
          b.specialTimer = 0.75;
          b.attackAnimTimer = 0.65;
          this.cameraShake = 0.75;
          soundEngine.playExplosion();
          this.createDamageNumber(b.x, b.y - 82, '¡MARTILLAZO TERREMOTO!', '#f97316');
          [-1, 1].forEach((dir) => {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dir * 32,
              y: this.floorY - 20,
              z: 0,
              vx: dir * 560,
              vy: 0,
              vz: 0,
              damage: Math.max(42, b.damage * 1.15),
              isPlayer: false,
              visualType: 'shockwave',
              color: '#f97316',
              radius: 26,
              lifetime: 2.3,
              statusEffect: 'burned',
              statusDuration: 2.4,
            });
          });
          this.hazards.push({
            id: Math.random().toString(),
            x: b.x,
            y: this.floorY,
            radius: 130,
            damage: 28,
            duration: 1.8,
            maxDuration: 1.8,
            visualType: 'shock_ring',
            color: 'rgba(249, 115, 22, 0.55)',
          });
        } else {
          b.attackState = 'boulder_rain';
          b.specialTimer = 0.6;
          b.attackAnimTimer = 0.45;
          this.createDamageNumber(b.x, b.y - 75, '¡LLUVIA DE CANTERA!', '#fbbf24');
          for (let r = -1; r <= 1; r++) {
            this.projectiles.push({
              id: Math.random().toString(),
              x: Math.max(90, Math.min(this.levelLength - 110, this.player.x + r * 115)),
              y: this.floorY - 410 - Math.abs(r) * 55,
              z: 0,
              vx: 0,
              vy: 560,
              vz: 0,
              damage: Math.max(38, b.damage),
              isPlayer: false,
              visualType: 'boulder',
              color: '#a8a29e',
              radius: 20,
              lifetime: 1.4,
            });
          }
        }
      }
      return;
    }

    // GENERAL GOR'TASH (M1 Lv10): Pilares de Magma + Barrido de Metralla 7-Vías + Escuadrón
    if (bossId === 'gortash') {
      if (b.actionTimer >= effectiveCd) {
        b.actionTimer = 0;
        b.attackAnimTimer = 0.45;
        this.cameraShake = 0.6;

        const roll = Math.random();
        if (roll < 0.42) {
          b.attackState = 'mortar';
          b.specialTimer = 0.85;
          for (let m = 0; m < 4; m++) {
            this.hazards.push({
              id: Math.random().toString(),
              x: Math.max(80, Math.min(this.levelLength - 100, this.player.x + (m - 1.5) * 95)),
              y: this.floorY,
              radius: 62,
              damage: Math.max(36, b.damage * 0.85),
              duration: 3.4,
              maxDuration: 3.4,
              visualType: 'magma_pillar',
              color: 'rgba(249, 115, 22, 0.58)',
              statusEffect: 'burned',
              statusDuration: 3.0,
            });
          }
          this.createDamageNumber(b.x, b.y - 80, '¡PILARES DE ARTILLERÍA!', '#f97316');
        } else if (hpRatio < 0.65 && roll < 0.65 && this.enemies.length < 4) {
          b.attackState = 'summon';
          b.specialTimer = 0.7;
          this.createDamageNumber(b.x, b.y - 85, '¡ESCUADRÓN DE CHOQUE!', '#facc15');
          for (let s = -1; s <= 1; s += 2) {
            this.enemies.push({
              id: Math.random().toString(),
              type: 'reinforced_infantry',
              name: 'Soldado de Asalto',
              x: b.x + s * 65,
              y: this.floorY,
              vx: 0,
              vy: 0,
              isGrounded: true,
              patrolDir: dirToPlayer,
              attackAnimTimer: 0,
              hp: 90,
              maxHp: 90,
              speed: 155,
              damage: 20,
              goldDrop: 22,
              expDrop: 38,
              actionTimer: 0,
              actionCooldown: 1.35,
              isAttacking: false,
              isShielded: false,
              stateTime: 0,
              bleedTimer: 0,
              slowTimer: 0,
              burnTimer: 0,
              burnTickTimer: 0,
              freezeTimer: 0,
              width: 52,
              height: 66,
            });
          }
        } else {
          b.attackState = 'barrage';
          b.specialTimer = 0.65;
          [-75, -45, -20, 0, 20, 45, 75].forEach((angleY) => {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dirToPlayer * 40,
              y: b.y - 45 + angleY * 0.35,
              z: 0,
              vx: dirToPlayer * 680,
              vy: angleY * 2.5,
              vz: 0,
              damage: Math.max(32, b.damage * 0.78),
              isPlayer: false,
              visualType: 'bomb',
              color: '#ef4444',
              radius: 11,
              lifetime: 2.0,
              statusEffect: Math.random() < 0.5 ? 'burned' : undefined,
              statusDuration: 2.4,
            });
          });
        }
      }
      return;
    }

    // VULCANO (M2 Lv15): Torbellino de Fragua + Erupción de Magma + Rocas Volcánicas
    if (bossId === 'vulcano') {
      if (b.attackState === 'whirlwind') {
        b.x += dirToPlayer * 235 * dt;
        if (absDx < 85 && Math.abs(b.y - this.player.y) < 85) {
          this.hurtPlayer(Math.max(46, b.damage) * dt * 2.2);
          this.applyPlayerStatus('burned', 2.4);
        }
        if (Math.random() < dt * 4.5) {
          this.projectiles.push({
            id: Math.random().toString(),
            x: b.x,
            y: b.y - 48,
            z: 0,
            vx: (Math.random() < 0.5 ? -1 : 1) * 460,
            vy: -140,
            vz: 0,
            damage: Math.max(38, b.damage * 0.9),
            isPlayer: false,
            visualType: 'boulder',
            color: '#fb923c',
            radius: 19,
            lifetime: 1.8,
            statusEffect: 'burned',
            statusDuration: 2.4,
          });
        }
        return;
      }

      if (b.actionTimer >= effectiveCd) {
        b.actionTimer = 0;
        b.attackAnimTimer = 0.5;
        this.cameraShake = 0.65;
        soundEngine.playExplosion();

        if (Math.random() < 0.45) {
          b.attackState = 'whirlwind';
          b.specialTimer = 2.0;
          this.createDamageNumber(b.x, b.y - 82, '¡TORBELLINO DE FRAGUA!', '#fb923c');
        } else {
          b.attackState = 'eruption';
          b.specialTimer = 0.8;
          const hazardCount = hpRatio < 0.6 ? 3 : 2;
          for (let k = 0; k < hazardCount; k++) {
            this.hazards.push({
              id: Math.random().toString(),
              x: Math.max(80, Math.min(this.levelLength - 100, this.player.x + (k - (hazardCount - 1) / 2) * 115)),
              y: this.floorY,
              radius: 75,
              damage: Math.max(40, b.damage * 0.85),
              duration: 3.8,
              maxDuration: 3.8,
              visualType: 'magma_pillar',
              color: 'rgba(249, 115, 22, 0.6)',
              statusEffect: 'burned',
              statusDuration: 3.2,
            });
          }
          [-1, 1].forEach((dir) => {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dir * 35,
              y: this.floorY - 24,
              z: 0,
              vx: dir * (hpRatio < 0.55 ? 560 : 480),
              vy: 0,
              vz: 0,
              damage: Math.max(44, b.damage),
              isPlayer: false,
              visualType: 'shockwave',
              color: '#fb923c',
              radius: 26,
              lifetime: 2.5,
              statusEffect: 'burned',
              statusDuration: 3.0,
            });
          });
        }
      }
      return;
    }

    // BARÓN VON SIMIAN (M2 Lv20): Vuelo Bombardeo + Picada Supersónica + Lazo Crio
    if (bossId === 'vonsimian') {
      if (b.attackState === 'dive') {
        b.y = Math.min(this.floorY, b.y + 420 * dt);
        b.x += dirToPlayer * 380 * dt;
        if (Math.abs(b.x - this.player.x) < 64 && Math.abs(b.y - this.player.y) < 75) {
          this.hurtPlayer(Math.max(58, b.damage * 1.3));
          this.applyPlayerStatus('burned', 2.8);
        }
        if (b.y >= this.floorY - 4) {
          b.y = this.floorY;
          b.isFlying = false;
          b.isStunned = true;
          b.stunTimer = 2.6;
          b.attackState = 'idle';
          b.stateTime = 0;
          this.cameraShake = 0.7;
          soundEngine.playExplosion();
          this.createDamageNumber(b.x, b.y - 78, '¡IMPACTO DE TURBINA! (2x DAÑO)', '#facc15');
        }
        return;
      }

      if (b.isFlying) {
        b.y = this.floorY - 155 + Math.sin(this.levelTimer * 3.8) * 34;
        if (absDx > 140) {
          b.x += dirToPlayer * 190 * dt;
        }
        if (b.actionTimer >= (hpRatio < 0.5 ? 1.0 : 1.3)) {
          b.actionTimer = 0;
          b.attackState = 'carpet_bomb';
          b.specialTimer = 0.5;
          for (let k = -1; k <= 1; k++) {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dirToPlayer * 20,
              y: b.y - 16,
              z: 0,
              vx: dirToPlayer * 450 + (this.player.x - b.x) * 0.35 + k * 90,
              vy: (this.player.y - 30 - b.y) * 0.95 + Math.abs(k) * 50,
              vz: 0,
              damage: Math.max(40, b.damage * 0.85),
              isPlayer: false,
              visualType: 'bomb',
              color: '#f97316',
              radius: 13,
              lifetime: 2.3,
              statusEffect: k === 0 ? 'burned' : 'slowed',
              statusDuration: 2.5,
            });
          }
        }
        if (b.stateTime > 6.5) {
          b.attackState = 'dive';
          this.createDamageNumber(b.x, b.y - 68, '¡PICADA SUPERSÓNICA!', '#ef4444');
        }
      } else {
        if (b.actionTimer >= effectiveCd && !b.isStunned) {
          b.actionTimer = 0;
          b.attackAnimTimer = 0.35;
          [-18, 18].forEach((off) => {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dirToPlayer * 25,
              y: b.y - 40 + off,
              z: 0,
              vx: dirToPlayer * 580,
              vy: 0,
              vz: 0,
              damage: Math.max(42, b.damage * 0.9),
              isPlayer: false,
              visualType: 'bolt',
              color: '#38bdf8',
              radius: 13,
              lifetime: 2.0,
              statusEffect: 'slowed',
              statusDuration: 2.6,
            });
          });
        }
        if (b.stateTime > 4.2 && !b.isStunned) {
          b.isFlying = true;
          b.stateTime = 0;
          this.createDamageNumber(b.x, b.y - 75, '¡DESPEGUE JETPACK!', '#38bdf8');
        }
      }
      return;
    }

    // CABO BABOON (M3 Lv25): Francotirador Láser + Voltereta Táctica + Minas Crio
    if (bossId === 'baboon') {
      if (!b.laserCharging && b.actionTimer >= (hpRatio < 0.5 ? 1.25 : 1.75)) {
        b.laserCharging = true;
        b.laserTimer = hpRatio < 0.5 ? 1.15 : 1.5;
        b.targetLaserY = this.player.y - 30;
        b.attackState = 'sniper_aim';
        b.specialTimer = b.laserTimer + 0.25;

        // Smart backflip away from player if too close
        if (absDx < 220) {
          const hopTarget = b.x - dirToPlayer * 240;
          b.x = Math.max(110, Math.min(this.levelLength - 120, hopTarget));
          this.createDamageNumber(b.x, b.y - 75, '¡EVASIÓN TÁCTICA!', '#38bdf8');
        }

        // Plant 2 Cryo Mines near player
        [-70, 70].forEach((offset) => {
          this.hazards.push({
            id: Math.random().toString(),
            x: Math.max(80, Math.min(this.levelLength - 100, this.player.x + offset)),
            y: this.floorY,
            radius: 56,
            damage: 32,
            duration: 3.6,
            maxDuration: 3.6,
            visualType: 'cryo_mine',
            color: 'rgba(56, 189, 248, 0.52)',
            statusEffect: hpRatio < 0.55 ? 'frozen' : 'slowed',
            statusDuration: 1.9,
          });
        });
      }
      if (b.laserCharging && b.laserTimer !== undefined) {
        b.laserTimer -= dt;
        b.targetLaserY = this.player.y - 30;
        if (b.laserTimer <= 0) {
          b.laserCharging = false;
          b.actionTimer = 0;
          b.attackAnimTimer = 0.35;
          b.attackState = 'sniper_fire';
          b.specialTimer = 0.45;
          soundEngine.playShoot('plasma_cannon');
          this.cameraShake = 0.55;
          this.projectiles.push({
            id: Math.random().toString(),
            x: b.x + dirToPlayer * 26,
            y: b.targetLaserY,
            z: 0,
            vx: dirToPlayer * 1320,
            vy: 0,
            vz: 0,
            damage: Math.max(86, b.damage * 1.65),
            isPlayer: false,
            visualType: 'beam',
            color: '#ef4444',
            radius: 12,
            lifetime: 1.4,
            statusEffect: 'burned',
            statusDuration: 2.5,
          });
        }
      }
      return;
    }

    // MADAME CHIMP (M3 Lv30): Vórtice Psíquico Gravitacional + Inversión + Nova Espiral de 14 Orbes
    if (bossId === 'madamechimp') {
      b.y = this.floorY - 34 + Math.sin(this.levelTimer * 3.2) * 18;
      if (b.vortexActive) {
        const pullDir = Math.sign(b.x - this.player.x);
        this.player.x = Math.max(35, Math.min(this.levelLength - 45, this.player.x + pullDir * 120 * dt));
      }
      if (b.actionTimer >= effectiveCd) {
        b.actionTimer = 0;
        b.attackAnimTimer = 0.55;
        b.attackState = 'vortex_nova';
        b.specialTimer = 1.1;
        b.vortexActive = true;
        this.player.invertedControlsTimer = 4.2;
        this.createDamageNumber(this.player.x, this.player.y - 75, '¡VÓRTICE PSÍQUICO!', '#a855f7');
        soundEngine.playSkill('claws');

        this.hazards.push({
          id: Math.random().toString(),
          x: Math.max(120, Math.min(this.levelLength - 140, this.player.x)),
          y: this.floorY,
          radius: 82,
          damage: 34,
          duration: 3.0,
          maxDuration: 3.0,
          visualType: 'vortex',
          color: 'rgba(168, 85, 247, 0.55)',
          statusEffect: 'slowed',
          statusDuration: 2.6,
        });

        const orbTotal = hpRatio < 0.55 ? 14 : 10;
        for (let a = 0; a < orbTotal; a++) {
          const angle = (a / orbTotal) * Math.PI * 2 + this.levelTimer;
          const isFrost = a % 3 === 0;
          this.projectiles.push({
            id: Math.random().toString(),
            x: b.x,
            y: b.y - 48,
            z: 0,
            vx: Math.cos(angle) * 380,
            vy: Math.sin(angle) * 380,
            vz: 0,
            damage: Math.max(38, b.damage * 0.8),
            isPlayer: false,
            visualType: 'orb',
            color: isFrost ? '#38bdf8' : '#c084fc',
            radius: 13,
            lifetime: 2.6,
            statusEffect: isFrost ? 'frozen' : 'slowed',
            statusDuration: isFrost ? 1.3 : 2.4,
          });
        }
      }
      return;
    }

    // COMANDANTE BURO (M4 Lv35): Embestida Muralla + Pulso Aegis Crio-Sísmico (Punto Crítico x3 por la espalda!)
    if (bossId === 'buro') {
      if (b.attackState === 'shield_bash') {
        const rushDir = b.patrolDir || -1;
        b.x += rushDir * 440 * dt;
        if (Math.abs(b.x - this.player.x) < 66 && Math.abs(b.y - this.player.y) < 75) {
          this.hurtPlayer(Math.max(66, b.damage * 1.35));
          this.applyPlayerStatus('slowed', 2.4);
          b.attackState = 'idle';
          b.actionTimer = 0;
        }
        if (b.stateTime > 1.25 || b.x <= 90 || b.x >= this.levelLength - 100) {
          b.attackState = 'idle';
          b.actionTimer = 0;
          b.stateTime = 0;
        }
        return;
      }

      if (b.actionTimer >= effectiveCd) {
        b.actionTimer = 0;
        b.stateTime = 0;
        b.patrolDir = dirToPlayer;
        b.attackAnimTimer = 0.5;
        if (absDx > 150 && Math.random() < 0.55) {
          b.attackState = 'shield_bash';
          this.createDamageNumber(b.x, b.y - 82, '¡EMBESTIDA MURALLA!', '#38bdf8');
        } else {
          b.attackState = 'aegis_pulse';
          b.specialTimer = 0.85;
          this.createDamageNumber(b.x, b.y - 82, '¡PULSO AEGIS CRIO!', '#38bdf8');
          [-1, 1].forEach((dir) => {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dir * 40,
              y: this.floorY - 22,
              z: 0,
              vx: dir * 560,
              vy: 0,
              vz: 0,
              damage: Math.max(48, b.damage),
              isPlayer: false,
              visualType: 'shockwave',
              color: '#38bdf8',
              radius: 26,
              lifetime: 2.2,
              statusEffect: 'frozen',
              statusDuration: 1.25,
            });
          });
        }
        this.cameraShake = 0.6;
        this.hazards.push({
          id: Math.random().toString(),
          x: this.player.x,
          y: this.floorY,
          radius: 78,
          damage: 38,
          duration: 3.4,
          maxDuration: 3.4,
          visualType: 'cryo_mine',
          color: 'rgba(56, 189, 248, 0.55)',
          statusEffect: 'slowed',
          statusDuration: 2.8,
        });
      }
      return;
    }

    // GOLIATH CYBER-KONG (M4 Lv40): Cañón Cyber-Láser de Barrido + Pilares de Trueno + Ácido
    if (bossId === 'goliath') {
      if (b.actionTimer >= effectiveCd) {
        b.actionTimer = 0;
        b.attackAnimTimer = 0.55;
        this.cameraShake = 0.78;
        soundEngine.playExplosion();

        const useSweep = Math.random() < 0.5;
        if (useSweep) {
          b.attackState = 'laser_sweep';
          b.specialTimer = 0.9;
          this.createDamageNumber(b.x, b.y - 90, '¡RAYO DE PURGA CYBER-KONG!', '#22c55e');
          [-26, 0, 26].forEach((yVel) => {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dirToPlayer * 52,
              y: b.y - 52 + yVel * 0.5,
              z: 0,
              vx: dirToPlayer * 960,
              vy: yVel * 1.8,
              vz: 0,
              damage: Math.max(66, b.damage * 1.25),
              isPlayer: false,
              visualType: 'beam',
              color: '#22c55e',
              radius: 22,
              lifetime: 1.9,
              statusEffect: 'burned',
              statusDuration: 2.6,
            });
          });
          this.hazards.push({
            id: Math.random().toString(),
            x: Math.max(80, Math.min(this.levelLength - 100, this.player.x)),
            y: this.floorY,
            radius: 78,
            damage: 42,
            duration: 3.2,
            maxDuration: 3.2,
            visualType: 'thunder_pillar',
            color: 'rgba(34, 197, 94, 0.55)',
            statusEffect: 'slowed',
            statusDuration: 2.2,
          });
        } else {
          b.attackState = 'plasma_barrage';
          b.specialTimer = 0.7;
          const angles = hpRatio < 0.55 ? [-48, -16, 16, 48] : [-25, 25];
          angles.forEach((yVel) => {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dirToPlayer * 45,
              y: b.y - 46,
              z: 0,
              vx: dirToPlayer * 690,
              vy: yVel * 2.5,
              vz: 0,
              damage: Math.max(60, b.damage),
              isPlayer: false,
              visualType: 'orb',
              color: '#34d399',
              radius: 24,
              lifetime: 2.2,
              statusEffect: 'burned',
              statusDuration: 2.5,
            });
          });
          this.hazards.push({
            id: Math.random().toString(),
            x: Math.max(80, Math.min(this.levelLength - 100, this.player.x)),
            y: this.floorY,
            radius: 90,
            damage: 38,
            duration: 3.5,
            maxDuration: 3.5,
            visualType: 'pool',
            color: 'rgba(34, 197, 94, 0.45)',
            statusEffect: 'burned',
            statusDuration: 2.6,
          });
        }
      }
      return;
    }

    // JIN & YIN (M5 Lv45 Twin Bosses)
    if (bossId === 'jin') {
      if (absDx > 85) {
        b.x += dirToPlayer * b.speed * dt;
      }
      if (b.actionTimer >= effectiveCd) {
        b.actionTimer = 0;
        b.attackAnimTimer = 0.45;
        b.attackState = 'spear_lunge';
        b.specialTimer = 0.65;
        b.x = Math.max(70, Math.min(this.levelLength - 80, b.x + dirToPlayer * 145));
        if (Math.abs(b.x - this.player.x) < 105 && Math.abs(b.y - this.player.y) < 85) {
          this.hurtPlayer(Math.max(58, b.damage));
        }
        this.projectiles.push({
          id: Math.random().toString(),
          x: b.x + dirToPlayer * 38,
          y: b.y - 40,
          z: 0,
          vx: dirToPlayer * 760,
          vy: 0,
          vz: 0,
          damage: Math.max(54, b.damage * 1.05),
          isPlayer: false,
          visualType: 'spear',
          color: '#fbbf24',
          radius: 18,
          lifetime: 1.9,
          statusEffect: 'burned',
          statusDuration: 2.4,
        });
        if (hpRatio < 0.65 || b.twinFused) {
          this.hazards.push({
            id: Math.random().toString(),
            x: this.player.x,
            y: this.floorY,
            radius: 65,
            damage: 36,
            duration: 2.5,
            maxDuration: 2.5,
            visualType: 'magma_pillar',
            color: 'rgba(251, 191, 36, 0.55)',
          });
        }
      }
      return;
    }

    if (bossId === 'yin') {
      b.y = this.floorY - 95 + Math.sin(this.levelTimer * 3.5) * 28;
      b.x += Math.cos(this.levelTimer * 1.4) * 105 * dt;
      if (b.actionTimer >= effectiveCd) {
        b.actionTimer = 0;
        b.attackAnimTimer = 0.45;
        b.attackState = 'chakram_throw';
        b.specialTimer = 0.8;
        [-40, 0, 40].forEach((offset, idx) => {
          this.projectiles.push({
            id: Math.random().toString(),
            x: b.x + dirToPlayer * 28,
            y: b.y - 35,
            z: 0,
            originX: b.x,
            boomerang: idx === 1,
            vx: dirToPlayer * (idx === 1 ? 580 : 500),
            vy: (this.player.y - 30 - b.y) * 0.68 + offset * 1.7,
            vz: 0,
            damage: Math.max(50, b.damage * 1.05),
            isPlayer: false,
            visualType: 'chakram',
            color: idx === 1 ? '#eab308' : '#38bdf8',
            radius: idx === 1 ? 22 : 15,
            lifetime: idx === 1 ? 2.8 : 2.2,
            statusEffect: offset === 0 ? 'frozen' : 'slowed',
            statusDuration: offset === 0 ? 1.35 : 2.5,
          });
        });
      }
      return;
    }

    // WUKONG (M5 Lv50 Final Emperor Boss - 3 Phases!)
    if (bossId === 'wukong') {
      if (b.bossPhase === 2) {
        b.y = this.floorY - 125 + Math.sin(this.levelTimer * 3.1) * 28;
        if (absDx > 160) {
          b.x += dirToPlayer * 145 * dt;
        }
      } else {
        b.y = this.floorY;
        if (absDx > 140) {
          b.x += dirToPlayer * (b.bossPhase === 3 ? 165 : 95) * dt;
        }
      }

      // Gravity vortex pull in Phase 2 & 3
      if (b.bossPhase && b.bossPhase >= 2) {
        this.player.x = Math.max(
          35,
          Math.min(this.levelLength - 45, this.player.x + Math.sign(b.x - this.player.x) * (b.bossPhase === 3 ? 115 : 85) * dt)
        );
      }

      if (b.actionTimer >= effectiveCd) {
        b.actionTimer = 0;
        b.attackAnimTimer = 0.55;
        this.cameraShake = 0.85;
        soundEngine.playExplosion();

        if (b.bossPhase === 1) {
          b.attackState = 'staff_slam';
          b.specialTimer = 0.85;
          this.createDamageNumber(b.x, b.y - 105, '¡RUYI JINGU BANG GIGANTE!', '#fbbf24');
          this.projectiles.push({
            id: Math.random().toString(),
            x: b.x + dirToPlayer * 45,
            y: this.floorY - 38,
            z: 0,
            vx: dirToPlayer * 880,
            vy: 0,
            vz: 0,
            damage: Math.max(66, b.damage * 1.25),
            isPlayer: false,
            visualType: 'shockwave',
            color: '#fbbf24',
            radius: 32,
            lifetime: 1.6,
          });
          this.hazards.push({
            id: Math.random().toString(),
            x: this.player.x,
            y: this.floorY,
            radius: 75,
            damage: 38,
            duration: 2.8,
            maxDuration: 2.8,
            visualType: 'thunder_pillar',
            color: 'rgba(250, 204, 21, 0.55)',
            statusEffect: 'slowed',
            statusDuration: 2.2,
          });
        } else if (b.bossPhase === 2) {
          b.attackState = 'nimbus_barrage';
          b.specialTimer = 0.8;
          this.createDamageNumber(b.x, b.y - 110, '¡TORMENTA DE LA NUBE KINTO!', '#c084fc');
          [-85, -45, 0, 45, 85].forEach((yOff) => {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dirToPlayer * 35,
              y: b.y - 45 + yOff * 0.35,
              z: 0,
              vx: dirToPlayer * 620,
              vy: (this.player.y - 30 - b.y) * 0.72 + yOff * 2.1,
              vz: 0,
              damage: Math.max(54, b.damage * 0.95),
              isPlayer: false,
              visualType: 'orb',
              color: yOff === 0 ? '#fbbf24' : '#a855f7',
              radius: 17,
              lifetime: 2.3,
              statusEffect: yOff === 0 ? 'burned' : 'slowed',
              statusDuration: 2.4,
            });
          });
          this.hazards.push({
            id: Math.random().toString(),
            x: Math.max(80, Math.min(this.levelLength - 100, this.player.x)),
            y: this.floorY,
            radius: 76,
            damage: 40,
            duration: 3.0,
            maxDuration: 3.0,
            visualType: 'thunder_pillar',
            color: 'rgba(168, 85, 247, 0.55)',
          });
        } else {
          // Phase 3: Asura Triple Sunbeams + Falling Inferno Meteors + Thunder Pillar
          b.attackState = 'asura_storm';
          b.specialTimer = 1.0;
          this.createDamageNumber(b.x, b.y - 120, '¡LLUVIA DE METEOROS ASURA!', '#ef4444');
          [-80, 0, 80].forEach((beamY, idx) => {
            this.projectiles.push({
              id: Math.random().toString(),
              x: b.x + dirToPlayer * 50,
              y: this.floorY - 52 + beamY * 0.65,
              z: 0,
              vx: dirToPlayer * 840,
              vy: 0,
              vz: 0,
              damage: Math.max(76, b.damage * 1.35),
              isPlayer: false,
              visualType: 'beam',
              color: idx === 1 ? '#ef4444' : '#eab308',
              radius: 26,
              lifetime: 1.9,
              statusEffect: idx === 1 ? 'burned' : 'frozen',
              statusDuration: idx === 1 ? 3.0 : 1.15,
            });
          });
          for (let m = -1; m <= 1; m++) {
            this.projectiles.push({
              id: Math.random().toString(),
              x: Math.max(90, Math.min(this.levelLength - 110, this.player.x + m * 135)),
              y: this.floorY - 430 - Math.abs(m) * 45,
              z: 0,
              vx: 0,
              vy: 590,
              vz: 0,
              damage: Math.max(64, b.damage * 1.15),
              isPlayer: false,
              visualType: 'meteor',
              color: '#f97316',
              radius: 24,
              lifetime: 1.4,
            });
          }
          this.hazards.push({
            id: Math.random().toString(),
            x: this.player.x,
            y: this.floorY,
            radius: 95,
            damage: 48,
            duration: 3.4,
            maxDuration: 3.4,
            visualType: 'shock_ring',
            color: 'rgba(239, 68, 68, 0.58)',
            statusEffect: 'burned',
            statusDuration: 3.0,
          });
        }
      }
      return;
    }

    // Default Boss Fallback
    if (b.actionTimer >= effectiveCd) {
      b.actionTimer = 0;
      this.projectiles.push({
        id: Math.random().toString(),
        x: b.x + dirToPlayer * 30,
        y: b.y - 35,
        z: 0,
        vx: dirToPlayer * 520,
        vy: 0,
        vz: 0,
        damage: b.damage,
        isPlayer: false,
        color: '#f97316',
        radius: 16,
        lifetime: 2.0,
      });
    }
  }

  // Fire Cat Weapon (Pure physical weapons + Soul Enchantment Table effects ONLY)
  private firePlayerWeapon() {
    const weaponId = this.stats.equippedWeapon;
    const weaponDef = WEAPONS_DATA.find((w) => w.id === weaponId) || WEAPONS_DATA[0];
    const dmgMult = calculateDamageMultiplier(this.stats.level, weaponId, this.stats.weaponUpgrades);
    const frenzyBonus = this.stats.activeBuffs.frenzyTimer > 0 ? 1.4 : 1.0;
    const fireRateReduction = this.stats.activeBuffs.frenzyTimer > 0 ? 0.5 : 1.0;

    let baseDmg = weaponDef.baseDamage;
    let rate = weaponDef.fireRate;
    const spread = weaponDef.spread;
    let speed = weaponDef.bulletSpeed;
    let color = weaponDef.color;

    const ench = parseWeaponEnchantment(this.stats.weaponEnchantments?.[weaponId]);
    let enchantStatus: StatusEffectType | undefined;
    let enchantStatusDur = 3.0;
    let pierce = 1;
    let chainCount = 0;
    let visualType: ProjectileEntity['visualType'] = 'orb';

    if (ench) {
      if (ench.id === 'flama') {
        baseDmg *= [1.10, 1.20, 1.32][ench.tier - 1];
        color = '#fb923c';
        enchantStatus = 'burned';
        enchantStatusDur = 4.0;
      } else if (ench.id === 'hielo') {
        color = '#38bdf8';
        const freezeChance = [0.18, 0.30, 0.45][ench.tier - 1];
        const isFrozen = Math.random() < freezeChance;
        enchantStatus = isFrozen ? 'frozen' : 'slowed';
        enchantStatusDur = isFrozen ? [1.6, 2.0, 2.5][ench.tier - 1] : 3.2;
      } else if (ench.id === 'recarga') {
        rate *= [0.82, 0.70, 0.58][ench.tier - 1];
        speed *= [1.20, 1.35, 1.50][ench.tier - 1];
        color = '#c084fc';
      } else if (ench.id === 'tormenta') {
        color = '#eab308';
        chainCount = ench.tier;
        visualType = 'bolt';
      } else if (ench.id === 'vampirismo') {
        color = '#f43f5e';
      } else if (ench.id === 'perforacion') {
        color = '#10b981';
        pierce = 1 + ench.tier;
      }
    }

    this.player.shootCooldown = rate * fireRateReduction;
    soundEngine.playShoot(weaponId);

    const dmg = baseDmg * dmgMult * frenzyBonus;
    const fireX = this.player.x + 28 * this.player.facing;
    const fireY = this.player.y - 34;

    if (spread === 1) {
      this.projectiles.push({
        id: Math.random().toString(),
        x: fireX,
        y: fireY,
        z: 0,
        vx: speed * this.player.facing,
        vy: 0,
        vz: 0,
        damage: dmg,
        isPlayer: true,
        color,
        radius: ench ? 7 : 6,
        pierce,
        hitIds: [],
        chainCount,
        enchantId: ench?.id,
        visualType,
        lifetime: 1.6,
        statusEffect: enchantStatus,
        statusDuration: enchantStatusDur,
      });
    } else {
      for (let s = -2; s <= 2; s++) {
        this.projectiles.push({
          id: Math.random().toString(),
          x: fireX,
          y: fireY,
          z: 0,
          vx: speed * this.player.facing,
          vy: s * 80,
          vz: 0,
          damage: dmg,
          isPlayer: true,
          color,
          radius: 5,
          pierce,
          hitIds: [],
          chainCount: s === 0 ? chainCount : 0,
          enchantId: ench?.id,
          visualType,
          lifetime: 1.2,
          statusEffect: enchantStatus,
          statusDuration: enchantStatusDur,
        });
      }
    }
  }

  private applyPlayerStatus(effect: StatusEffectType, duration: number) {
    if (this.player.invincibleTimer > 0 && effect === 'frozen') return;
    if (effect === 'slowed') {
      if (this.playerStatus.slowedTimer <= 0.1) {
        this.createDamageNumber(this.player.x, this.player.y - 72, 'RALENTIZADO', '#60a5fa');
      }
      this.playerStatus.slowedTimer = Math.max(this.playerStatus.slowedTimer, duration);
    } else if (effect === 'burned') {
      if (this.playerStatus.burnedTimer <= 0.1) {
        this.createDamageNumber(this.player.x, this.player.y - 72, '¡QUEMADURA!', '#fb923c');
      }
      this.playerStatus.burnedTimer = Math.max(this.playerStatus.burnedTimer, duration);
    } else if (effect === 'frozen') {
      if (this.playerStatus.frozenTimer <= 0.1) {
        this.createDamageNumber(this.player.x, this.player.y - 72, '¡CONGELADO!', '#67e8f9');
      }
      this.playerStatus.frozenTimer = Math.max(this.playerStatus.frozenTimer, duration);
    }
  }

  private applyEnemyStatus(e: EnemyEntity, effect: StatusEffectType, duration: number) {
    const scale = e.type === 'boss' ? 0.55 : 1.0;
    const dur = duration * scale;
    if (effect === 'slowed') {
      if (e.slowTimer <= 0.1) {
        this.createDamageNumber(e.x, e.y - e.height - 20, 'LENTO', '#60a5fa');
      }
      e.slowTimer = Math.max(e.slowTimer, dur);
    } else if (effect === 'burned') {
      if (!e.burnTimer || e.burnTimer <= 0.1) {
        this.createDamageNumber(e.x, e.y - e.height - 20, 'QUEMADO', '#fb923c');
      }
      e.burnTimer = Math.max(e.burnTimer || 0, dur);
    } else if (effect === 'frozen') {
      if (!e.freezeTimer || e.freezeTimer <= 0.1) {
        this.createDamageNumber(e.x, e.y - e.height - 20, 'CONGELADO', '#67e8f9');
      }
      e.freezeTimer = Math.max(e.freezeTimer || 0, dur);
    }
  }

  // Damage Player
  private hurtPlayer(amount: number) {
    if (this.player.invincibleTimer > 0) return;

    const armor = ARMORS_DATA.find((a) => a.id === this.stats.equippedArmor);
    if (armor && armor.dodgeChance > 0 && Math.random() < armor.dodgeChance) {
      this.createDamageNumber(this.player.x, this.player.y - 50, '¡ESQUIVADO!', '#38bdf8');
      return;
    }

    let finalDmg = amount;
    if (armor && armor.physDmgReduction > 0) {
      finalDmg *= 1 - armor.physDmgReduction;
    }

    if (this.stats.activeBuffs.shieldHp > 0) {
      if (this.stats.activeBuffs.shieldHp >= finalDmg) {
        this.stats.activeBuffs.shieldHp -= finalDmg;
        if (finalDmg >= 1 && this.shieldTextTimer <= 0) {
          this.createDamageNumber(this.player.x, this.player.y - 50, `-${Math.round(finalDmg)} (Escudo)`, '#38bdf8');
          this.shieldTextTimer = 0.4;
        }
        return;
      } else {
        finalDmg -= this.stats.activeBuffs.shieldHp;
        this.stats.activeBuffs.shieldHp = 0;
      }
    }

    this.stats.hp = Math.max(0, this.stats.hp - finalDmg);
    this.player.invincibleTimer = 0.45;
    this.cameraShake = 0.35;
    soundEngine.playMeow(false);
    this.createDamageNumber(this.player.x, this.player.y - 50, `-${Math.round(finalDmg)}`, '#ef4444');

    if (this.stats.hp <= 0) {
      if (armor && armor.hasRevive && !this.reviveUsedThisRun) {
        this.reviveUsedThisRun = true;
        this.stats.hp = Math.floor(this.stats.maxHp * 0.5);
        this.player.invincibleTimer = 2.0;
        this.createDamageNumber(this.player.x, this.player.y - 70, '¡RESURRECCIÓN DEL TÁRTARO!', '#c084fc');
        soundEngine.playLevelUp();
      } else if (!this.playerDeadTriggered) {
        this.playerDeadTriggered = true;
        this.onPlayerDeath();
      }
    }
  }

  private createDamageNumber(x: number, y: number, text: string | number, color: string) {
    this.particles.push({
      x,
      y,
      z: 0,
      vx: (Math.random() - 0.5) * 40,
      vy: -60,
      vz: 0,
      color,
      size: 16,
      life: 0.85,
      maxLife: 0.85,
      alpha: 1,
      text: text.toString(),
    });
  }

  private createSparks(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        z: 0,
        vx: (Math.random() - 0.5) * 300,
        vy: (Math.random() - 0.5) * 200,
        vz: 0,
        color,
        size: Math.random() * 4 + 2,
        life: 0.35,
        maxLife: 0.35,
        alpha: 1,
      });
    }
  }

  private createExplosionParticles(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        z: 0,
        vx: (Math.random() - 0.5) * 400,
        vy: -Math.random() * 250,
        vz: 0,
        color: ['#f97316', '#ef4444', '#fbbf24', '#a855f7'][Math.floor(Math.random() * 4)],
        size: Math.random() * 8 + 4,
        life: 0.55,
        maxLife: 0.55,
        alpha: 1,
      });
    }
  }

  // -------------------------------------------------------------
  // 3D WEBGL SCENE SYNC + CRISP 2D COMBAT TEXT & HUD OVERLAY
  // -------------------------------------------------------------
  private render() {
    this.scene3d.syncAndRender({
      time: this.levelTimer,
      dt: 0.016,
      floorY: this.floorY,
      cameraX: this.cameraX,
      arenaWidth: this.arenaWidth,
      levelLength: this.levelLength,
      cameraShake: this.cameraShake,
      world: this.world,
      exitGate: this.exitGate,
      player: {
        x: this.player.x,
        y: this.player.y,
        vy: this.player.vy,
        facing: this.player.facing,
        isGrounded: this.player.isGrounded,
        isDashing: this.player.isDashing,
        dashTimer: this.player.dashTimer,
        dashDirection: this.player.dashDirection,
        walkTime: this.player.walkTime,
        shootCooldown: this.player.shootCooldown,
        invincibleTimer: this.player.invincibleTimer,
        isExtracting: this.player.isExtracting,
        equippedWeapon: this.stats.equippedWeapon,
        shieldHp: this.stats.activeBuffs.shieldHp,
        frenzyActive: this.stats.activeBuffs.frenzyTimer > 0,
        slowed: this.playerStatus.slowedTimer > 0,
        burned: this.playerStatus.burnedTimer > 0,
        frozen: this.playerStatus.frozenTimer > 0,
      },
      enemies: this.enemies,
      projectiles: this.projectiles,
      expOrbs: this.expOrbs,
      hazards: this.hazards,
      particles: this.particles,
    });

    const dpr = window.devicePixelRatio || 1;
    const width = this.overlayCanvas.width / dpr;
    const height = this.overlayCanvas.height / dpr;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, width, height);

    // Floating Combat Damage Numbers & Status Callouts projected cleanly from 3D world space
    for (const pt of this.particles) {
      if (!pt.text) continue;
      const screenPos = this.scene3d.projectToScreen(pt.x, pt.y, this.floorY);
      if (screenPos.x < -80 || screenPos.x > width + 80 || screenPos.y < -40 || screenPos.y > height + 40) continue;
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.font = `bold ${Math.round(pt.size)}px "Outfit", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.strokeText(pt.text, screenPos.x, screenPos.y);
      ctx.fillStyle = pt.color;
      ctx.fillText(pt.text, screenPos.x, screenPos.y);
      ctx.restore();
    }

    // Stage Distance Progress Bar HUD
    this.renderStageProgressHUD(ctx, width);

    // Psychic Distortion Vignette if inverted controls active
    if (this.player.invertedControlsTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, width, height);
      ctx.fillStyle = '#c084fc';
      ctx.font = 'bold 14px "Cinzel", serif';
      ctx.textAlign = 'center';
      ctx.fillText('¡CONFUSIÓN PSÍQUICA ACTIVADA!', width / 2, 85);
      ctx.restore();
    }
  }

  // Render Stage Distance Progress Bar at Top Center
  private renderStageProgressHUD(ctx: CanvasRenderingContext2D, screenW: number) {
    const progress = Math.max(0, Math.min(1, this.player.x / this.exitGate.x));
    const barW = Math.min(260, screenW * 0.35);
    const barH = 8;
    const barX = (screenW - barW) / 2;
    const barY = 56;

    ctx.save();
    // Background capsule
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(barX - 10, barY - 14, barW + 20, 28, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Progress bar fill
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fillRect(barX, barY - 2, barW, barH);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(barX, barY - 2, barW * progress, barH);

    // Vector Sprite Icons: Cat Runner Silhouette & Exit Gate Arch
    const catX = barX + barW * progress;
    const catY = barY + 2;
    ctx.fillStyle = '#c084fc';
    ctx.strokeStyle = '#f5d0fe';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(catX, catY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(catX - 4.5, catY - 3);
    ctx.lineTo(catX - 5.5, catY - 8);
    ctx.lineTo(catX - 1.5, catY - 4.5);
    ctx.moveTo(catX + 4.5, catY - 3);
    ctx.lineTo(catX + 5.5, catY - 8);
    ctx.lineTo(catX + 1.5, catY - 4.5);
    ctx.fill();

    const gateX = barX + barW + 4;
    const gateY = barY + 2;
    ctx.strokeStyle = this.exitGate.isLocked ? '#f87171' : '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gateX, gateY - 1, 4.5, Math.PI, 0);
    ctx.lineTo(gateX + 4.5, gateY + 5);
    ctx.moveTo(gateX - 4.5, gateY - 1);
    ctx.lineTo(gateX - 4.5, gateY + 5);
    ctx.stroke();

    // Text Label
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '9px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`AVANCE DEL SECTOR · ${Math.round(progress * 100)}%`, screenW / 2, barY - 4);
    ctx.restore();
  }
}

