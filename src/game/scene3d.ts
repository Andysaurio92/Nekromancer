import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActorRig3D,
  buildPlayerWeaponMesh,
  createEnemyModel,
  createTartaroModel,
  updateEnemyInfoSprite,
} from './models3d';
import { ProceduralTextureLibrary } from './textures3d';
import {
  CatAppearance,
  EnemyEntity,
  ExitGateEntity,
  ExpOrbEntity,
  GroundHazard,
  ParticleEntity,
  PlatformEntity,
  ProjectileEntity,
  VoidPit,
  WorldConfig,
} from './types';

export const WORLD_SCALE = 0.02; // 50 px = 1.0 3D meter

const _tmpColor = new THREE.Color();
const _projVec = new THREE.Vector3();
const _tintFrozen = new THREE.Color(0x22d3ee);
const _tintBurned = new THREE.Color(0xf97316);
const _tintSlowed = new THREE.Color(0x3b82f6);
const _tintHit = new THREE.Color(0xffffff);

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl2') || probe.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    const isSw = /SwiftShader|llvmpipe|Software/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSw;
  } catch {
    return false;
  }
}

export interface Sync3DState {
  time: number;
  dt: number;
  floorY: number;
  cameraX: number;
  arenaWidth: number;
  levelLength: number;
  cameraShake: number;
  world: WorldConfig;
  exitGate: ExitGateEntity;
  player: {
    x: number;
    y: number;
    vy: number;
    facing: number;
    isGrounded: boolean;
    isDashing: boolean;
    dashTimer: number;
    dashDirection: number;
    walkTime: number;
    shootCooldown: number;
    invincibleTimer: number;
    isExtracting: boolean;
    equippedWeapon: string;
    shieldHp: number;
    frenzyActive: boolean;
    slowed: boolean;
    burned: boolean;
    frozen: boolean;
  };
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  expOrbs: ExpOrbEntity[];
  hazards: GroundHazard[];
  particles: ParticleEntity[];
}

export class ThreeSceneManager {
  public readonly isSoftwareGl: boolean;
  private mountEl: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private texLib: ProceduralTextureLibrary;

  private dirLight: THREE.DirectionalLight;
  private playerLight: THREE.PointLight;
  private searchLight?: THREE.Mesh;

  private worldEnvGroup = new THREE.Group();
  private gateGroup = new THREE.Group();
  private gateVortex!: THREE.Mesh;
  private gateVortexMat!: THREE.MeshStandardMaterial;
  private gateTorus!: THREE.Mesh;
  private gateLight!: THREE.PointLight;
  private gateLabelCanvas!: HTMLCanvasElement;
  private gateLabelTexture!: THREE.CanvasTexture;
  private lastGateLabelKey = '';

  private playerRig: ActorRig3D;
  private playerShadow: THREE.Mesh;
  private enemyRigs = new Map<string, { rig: ActorRig3D; shadow: THREE.Mesh }>();

  // Pooled & Shared Geometries / Materials
  private sharedProjGeo = new THREE.SphereGeometry(1, 12, 10);
  private sharedChakramGeo = new THREE.TorusGeometry(0.85, 0.18, 8, 20);
  private sharedShockwaveGeo = new THREE.TorusGeometry(0.9, 0.22, 8, 18, Math.PI);
  private sharedSpearGeo = new THREE.ConeGeometry(0.32, 2.2, 8);
  private sharedMeteorGeo = new THREE.DodecahedronGeometry(1.0, 0);
  private sharedBeamGeo = new THREE.CylinderGeometry(0.28, 0.28, 2.4, 10);
  private sharedBoulderGeo = new THREE.IcosahedronGeometry(1.05, 0);
  private sharedBoltGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.8, 8);

  private sharedExpGeo = new THREE.OctahedronGeometry(0.18, 0);
  private sharedSoulGeo = new THREE.OctahedronGeometry(0.23, 0);
  private sharedCoinGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.06, 16);
  private sharedShadowGeo = new THREE.PlaneGeometry(1, 1);
  private sharedHazardRingGeo = new THREE.RingGeometry(0.84, 1.0, 28);
  private sharedHazardDiscGeo = new THREE.CircleGeometry(0.88, 28);
  private sharedHazardPillarGeo = new THREE.CylinderGeometry(0.28, 0.52, 4.0, 12);
  private sharedHazardCrystalGeo = new THREE.OctahedronGeometry(0.45, 0);
  private sharedParticleGeo = new THREE.SphereGeometry(1, 8, 6);
  private sharedLaserGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 10);

  private projMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private particleMatCache = new Map<string, THREE.MeshBasicMaterial>();
  private orbExpMat: THREE.MeshStandardMaterial;
  private orbGoldMat: THREE.MeshStandardMaterial;
  private orbSoulMat: THREE.MeshStandardMaterial;
  private shadowMat: THREE.MeshBasicMaterial;

  private projectileMeshes = new Map<string, THREE.Mesh>();
  private orbMeshes = new Map<string, THREE.Mesh>();
  private hazardGroups = new Map<string, { group: THREE.Group; mat: THREE.MeshBasicMaterial; accentMat?: THREE.MeshBasicMaterial; visualType: string }>();
  private particlePool: THREE.Mesh[] = [];
  private laserBeam: THREE.Mesh;

  private ambientPoints?: THREE.Points;
  private ambientPositions?: Float32Array;
  private ambientWorldId = 1;

  private camSmoothX = 6;
  private camSmoothY = 4.6;
  private disposed = false;

  constructor(mountEl: HTMLElement, world: WorldConfig, equippedWeaponId: string, appearance?: CatAppearance) {
    this.mountEl = mountEl;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(1, mountEl.clientWidth);
    const height = Math.max(1, mountEl.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1 : 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    mountEl.innerHTML = '';
    mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 220);
    this.camera.position.set(6, 4.8, 17.5);
    this.camera.lookAt(6, 2.2, 0);

    // PMREM Environment for crisp PBR reflections
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.texLib = new ProceduralTextureLibrary(this.isSoftwareGl ? 1 : Math.min(8, maxAniso));

    // Three-point + Underworld Accent Lighting
    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.62);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    this.dirLight.position.set(8, 18, 14);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 48;
    const d = 16;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0008;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-10, 9, -12);
    this.scene.add(rimLight);

    this.playerLight = new THREE.PointLight(0xa855f7, 2.2, 7.5);
    this.playerLight.position.set(2, 1.8, 1.2);
    this.scene.add(this.playerLight);

    // Shared Materials
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.texLib.getContactShadowTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.orbExpMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.4,
    });
    this.orbGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.92,
    });
    this.orbSoulMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.1,
      roughness: 0.12,
      metalness: 0.75,
    });

    // Sniper Laser Beam
    const laserMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85,
    });
    this.laserBeam = new THREE.Mesh(this.sharedLaserGeo, laserMat);
    this.laserBeam.rotation.z = Math.PI / 2;
    this.laserBeam.visible = false;
    this.scene.add(this.laserBeam);

    // Pre-allocate Particle Pool (zero GC per frame)
    for (let i = 0; i < 160; i++) {
      const m = new THREE.Mesh(this.sharedParticleGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
      m.visible = false;
      this.scene.add(m);
      this.particlePool.push(m);
    }

    // Build Player Tártaro 3D Rig
    this.playerRig = createTartaroModel(this.texLib, equippedWeaponId, appearance);
    this.scene.add(this.playerRig.root);

    this.playerShadow = new THREE.Mesh(this.sharedShadowGeo, this.shadowMat);
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.scale.set(1.2, 0.9, 1);
    this.playerShadow.position.y = 0.02;
    this.scene.add(this.playerShadow);

    this.scene.add(this.worldEnvGroup);
    this.initExitGateMesh();
    this.scene.add(this.gateGroup);
    this.applyWorldTheme(world);
  }

  private initExitGateMesh() {
    const gateArmorPair = this.texLib.getArmorPlatePair('#1e293b', '#334155', 'cyber');
    const frameMat = new THREE.MeshStandardMaterial({
      map: gateArmorPair.map,
      normalMap: gateArmorPair.normalMap,
      roughness: 0.26,
      metalness: 0.85,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.7, 0.55), frameMat);
    leftPillar.position.set(-0.95, 1.35, 0);
    leftPillar.castShadow = true;

    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.7, 0.55), frameMat);
    rightPillar.position.set(0.95, 1.35, 0);
    rightPillar.castShadow = true;

    const arch = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.42, 0.7), frameMat);
    arch.position.set(0, 2.75, 0);
    arch.castShadow = true;

    const archGlow = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.74), trimMat);
    archGlow.position.set(0, 2.75, 0);

    this.gateTorus = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.08, 12, 32), trimMat);
    this.gateTorus.position.set(0, 1.32, 0);

    this.gateVortexMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.72,
      roughness: 0.1,
    });
    this.gateVortex = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.14, 24), this.gateVortexMat);
    this.gateVortex.rotation.x = Math.PI / 2;
    this.gateVortex.position.set(0, 1.32, 0);

    this.gateLight = new THREE.PointLight(0x10b981, 3.0, 7.5);
    this.gateLight.position.set(0, 1.5, 1.2);

    this.gateLabelCanvas = document.createElement('canvas');
    this.gateLabelCanvas.width = 512;
    this.gateLabelCanvas.height = 128;
    this.gateLabelTexture = new THREE.CanvasTexture(this.gateLabelCanvas);
    this.gateLabelTexture.colorSpace = THREE.SRGBColorSpace;
    const labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.gateLabelTexture, transparent: true, depthTest: false })
    );
    labelSprite.scale.set(3.4, 0.85, 1);
    labelSprite.position.set(0, 3.55, 0);
    labelSprite.renderOrder = 20;

    this.gateGroup.add(leftPillar, rightPillar, arch, archGlow, this.gateTorus, this.gateVortex, this.gateLight, labelSprite);
  }

  private applyWorldTheme(world: WorldConfig) {
    this.ambientWorldId = world.id;
    const skyColors: Record<number, number> = {
      1: 0x0b1120,
      2: 0x2a0a07,
      3: 0x071f13,
      4: 0x100826,
      5: 0x3b2608,
    };
    const bgHex = skyColors[world.id] ?? 0x0b1120;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, world.id === 5 ? 0.011 : 0.015);
  }

  public buildLevelEnvironment(
    world: WorldConfig,
    levelLength: number,
    floorY: number,
    voidPits: VoidPit[],
    platforms: PlatformEntity[],
    exitGate: ExitGateEntity
  ) {
    this.applyWorldTheme(world);

    // Clear previous environment children and dispose their unique geometries/materials
    while (this.worldEnvGroup.children.length > 0) {
      const child = this.worldEnvGroup.children[0];
      this.worldEnvGroup.remove(child);
      this.disposeObject3D(child);
    }

    const totalW = levelLength * WORLD_SCALE;
    const textures = this.texLib.getWorldTextures(world.id);
    const groundMat = new THREE.MeshStandardMaterial({
      map: textures.groundMap,
      normalMap: textures.groundNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.groundRoughnessMap,
      emissiveMap: textures.groundEmissiveMap ?? null,
      emissive: textures.groundEmissiveMap ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveIntensity: textures.groundEmissiveMap ? (world.id === 2 || world.id === 4 ? 0.95 : 0.65) : 0,
      roughness: world.id === 5 ? 0.35 : 0.72,
      metalness: world.id === 4 ? 0.45 : 0.14,
    });

    // 1. Solid Ground Segments between Void Pits (flush at Y = 0)
    const sortedPits = [...voidPits].sort((a, b) => a.x - b.x);
    let cursorPx = -300;
    const groundDepth = 10;
    const groundThick = 6;

    const addGroundSlab = (startPx: number, endPx: number) => {
      const wPx = endPx - startPx;
      if (wPx <= 4) return;
      const wM = wPx * WORLD_SCALE;
      const geo = new THREE.BoxGeometry(wM, groundThick, groundDepth);
      const mesh = new THREE.Mesh(geo, groundMat);
      mesh.position.set((startPx + wPx / 2) * WORLD_SCALE, -groundThick / 2, 0);
      mesh.receiveShadow = true;
      this.worldEnvGroup.add(mesh);
    };

    for (const pit of sortedPits) {
      addGroundSlab(cursorPx, pit.x);
      cursorPx = pit.x + pit.width;

      // Void Pit Shaft Walls + Caution Ledges + Glowing Abyss Mist
      const pitCenterM = (pit.x + pit.width / 2) * WORLD_SCALE;
      const pitWM = pit.width * WORLD_SCALE;
      const abyssMat = new THREE.MeshBasicMaterial({ color: 0x020617 });
      const pitBackWall = new THREE.Mesh(new THREE.PlaneGeometry(pitWM, 12), abyssMat);
      pitBackWall.position.set(pitCenterM, -6, -3.5);
      this.worldEnvGroup.add(pitBackWall);

      const mistColor = world.id === 2 ? 0xf97316 : world.id === 3 ? 0x22c55e : world.id === 4 ? 0xa855f7 : world.id === 5 ? 0xfacc15 : 0xef4444;
      const pitMist = new THREE.Mesh(
        new THREE.PlaneGeometry(pitWM * 0.96, 1.4),
        new THREE.MeshBasicMaterial({ color: mistColor, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
      );
      pitMist.rotation.x = -Math.PI / 2;
      pitMist.position.set(pitCenterM, -2.2, 0);
      this.worldEnvGroup.add(pitMist);

      // Caution hazard curbs
      const hazardPair = this.texLib.getArmorPlatePair('#7f1d1d', '#ef4444', 'hazard');
      const curbMat = new THREE.MeshStandardMaterial({
        map: hazardPair.map,
        normalMap: hazardPair.normalMap,
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.6,
        roughness: 0.35,
      });
      const leftCurb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 2.2), curbMat);
      leftCurb.position.set(pit.x * WORLD_SCALE - 0.08, 0.04, 0);
      const rightCurb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 2.2), curbMat);
      rightCurb.position.set((pit.x + pit.width) * WORLD_SCALE + 0.08, 0.04, 0);
      this.worldEnvGroup.add(leftCurb, rightCurb);
    }
    addGroundSlab(cursorPx, levelLength + 400);

    // 2. Elevated 3D Platforms
    const platMat = new THREE.MeshStandardMaterial({
      map: textures.platformMap,
      normalMap: textures.platformNormalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.38,
      metalness: world.id === 1 || world.id === 4 ? 0.68 : 0.24,
    });
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });

    for (const p of platforms) {
      const wM = p.width * WORLD_SCALE;
      const topY = (floorY - p.y) * WORLD_SCALE;
      const thickness = 0.34;
      const cx = (p.x + p.width / 2) * WORLD_SCALE;

      const slab = new THREE.Mesh(new THREE.BoxGeometry(wM, thickness, 1.9), platMat);
      slab.position.set(cx, topY - thickness / 2, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;
      this.worldEnvGroup.add(slab);

      // Decorative trim strip / glowing underside
      const glowColor =
        p.style === 'magma' ? 0xf97316 : p.style === 'fortress' ? 0x38bdf8 : p.style === 'celestial' ? 0xfbbf24 : p.style === 'concrete' ? 0x22c55e : 0xeab308;
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(wM + 0.06, 0.08, 1.96),
        new THREE.MeshStandardMaterial({ color: glowColor, emissive: glowColor, emissiveIntensity: 0.55, roughness: 0.3 })
      );
      trim.position.set(cx, topY - thickness + 0.02, 0);
      this.worldEnvGroup.add(trim);

      if (p.style === 'concrete') {
        for (let vx = -wM * 0.4; vx <= wM * 0.4; vx += 0.85) {
          const vLen = 0.38 + (Math.abs(Math.sin(cx + vx)) * 0.35);
          const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.01, vLen, 6), vineMat);
          vine.position.set(cx + vx, topY - thickness - vLen / 2, 0.72);
          this.worldEnvGroup.add(vine);
        }
      }
    }

    // 3. Background 3D Architecture Scenery Tailored to Each World (Z = -5 to -24)
    this.buildWorldScenery(world.id, totalW);

    // 4. Ambient 3D Particles System (Rain / Embers / Acid / Sparks / Golden Feathers)
    this.buildAmbientParticles(world.id);

    // Place Gate
    this.gateGroup.position.set(exitGate.x * WORLD_SCALE, 0, 0);
  }

  private buildWorldScenery(wId: number, totalW: number) {
    const startM = -8;
    const endM = totalW + 14;

    if (wId === 1) {
      // Industrial slums: Moon, modern brushed-steel factories with glowing windows, smokestacks & streetlamps
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 20, 16),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
      );
      moon.position.set(totalW * 0.45, 11.5, -24);
      this.worldEnvGroup.add(moon);

      const steelPair = this.texLib.getArmorPlatePair('#0f172a', '#1e293b', 'hazard');
      const polePair = this.texLib.getBrushedMetalPair('#334155', '#475569');
      const bMat = new THREE.MeshStandardMaterial({
        map: steelPair.map,
        normalMap: steelPair.normalMap,
        roughness: 0.52,
        metalness: 0.62,
      });
      const winMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const poleMat = new THREE.MeshStandardMaterial({
        map: polePair.map,
        normalMap: polePair.normalMap,
        metalness: 0.78,
        roughness: 0.34,
      });
      const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      for (let x = startM; x < endM; x += 6.2) {
        const h = 4.5 + ((Math.abs(Math.floor(x * 7)) % 5) * 1.1);
        const factory = new THREE.Mesh(new THREE.BoxGeometry(4.4, h, 3.2), bMat);
        factory.position.set(x, h / 2 - 0.5, -10.5);
        this.worldEnvGroup.add(factory);

        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 2.2, 10), poleMat);
        stack.position.set(x - 1.0, h + 0.5, -10.5);
        this.worldEnvGroup.add(stack);

        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), winMat);
        win.position.set(x + 0.8, h * 0.55, -8.85);
        this.worldEnvGroup.add(win);

        // Midground streetlamp
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.8, 8), poleMat);
        pole.position.set(x + 2.2, 1.9, -4.4);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.25), lampBulbMat);
        head.position.set(x + 2.35, 3.8, -4.4);
        this.worldEnvGroup.add(pole, head);
      }
    } else if (wId === 2) {
      // Magma mines: Volcanic basalt pillars with magma-crack normal maps & glowing waterfalls
      const rockPair = this.texLib.getVolcanicRockPair('#2c0d07', '#f97316');
      const rockMat = new THREE.MeshStandardMaterial({
        map: rockPair.map,
        normalMap: rockPair.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.78,
        metalness: 0.18,
      });
      const lavaMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 1.6,
        roughness: 0.25,
      });

      for (let x = startM; x < endM; x += 7.5) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 12, 8), rockMat);
        pillar.position.set(x, 5.5, -9.5);
        this.worldEnvGroup.add(pillar);

        const stalactite = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.6, 7), rockMat);
        stalactite.rotation.x = Math.PI;
        stalactite.position.set(x + 3.2, 10.2, -7.2);
        this.worldEnvGroup.add(stalactite);

        if (Math.floor(x) % 2 === 0) {
          const lavaFall = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 11), lavaMat);
          lavaFall.position.set(x + 3.6, 4.8, -11.5);
          this.worldEnvGroup.add(lavaFall);
        }
      }
    } else if (wId === 3) {
      // Concrete jungle: Brutalist stone ruins with normal-mapped concrete + moss canopies
      const ruinPair = this.texLib.getConcreteRuinPair('#1e293b', '#10b981');
      const barkPair = this.texLib.getWoodPlankPair('#451a03', '#271002');
      const mossPair = this.texLib.getFurPair('#15803d', '#22c55e');
      const ruinMat = new THREE.MeshStandardMaterial({
        map: ruinPair.map,
        normalMap: ruinPair.normalMap,
        roughness: 0.76,
        metalness: 0.14,
      });
      const mossMat = new THREE.MeshStandardMaterial({
        map: mossPair.map,
        normalMap: mossPair.normalMap,
        roughness: 0.85,
      });
      const trunkMat = new THREE.MeshStandardMaterial({
        map: barkPair.map,
        normalMap: barkPair.normalMap,
        roughness: 0.85,
      });

      for (let x = startM; x < endM; x += 6.5) {
        const h = 5.5 + ((Math.abs(Math.floor(x * 5)) % 4) * 1.4);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(3.8, h, 3.4), ruinMat);
        tower.position.set(x, h / 2 - 0.5, -11);
        this.worldEnvGroup.add(tower);

        const mossCap = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.55, 3.5), mossMat);
        mossCap.position.set(x, h - 0.4, -11);
        this.worldEnvGroup.add(mossCap);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 3.2, 8), trunkMat);
        trunk.position.set(x + 3.0, 1.5, -5.0);
        const crown = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), mossMat);
        crown.position.set(x + 3.0, 3.4, -5.0);
        this.worldEnvGroup.add(trunk, crown);
      }
    } else if (wId === 4) {
      // Armored Cyber Citadel: Titanium monoliths with cyber circuit normal maps & sweeping spotlight
      const wallPair = this.texLib.getArmorPlatePair('#120b24', '#312e81', 'cyber');
      const wallMat = new THREE.MeshStandardMaterial({
        map: wallPair.map,
        normalMap: wallPair.normalMap,
        roughness: 0.28,
        metalness: 0.84,
      });
      const neonPurple = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
      const neonCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      for (let x = startM; x < endM; x += 6.0) {
        const monolith = new THREE.Mesh(new THREE.BoxGeometry(4.2, 10, 3.0), wallMat);
        monolith.position.set(x, 4.5, -10.5);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 8.2, 0.2), neonPurple);
        strip.position.set(x - 1.1, 4.2, -8.9);
        const strip2 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 8.2, 0.2), neonCyan);
        strip2.position.set(x + 1.1, 4.2, -8.9);
        this.worldEnvGroup.add(monolith, strip, strip2);
      }

      this.searchLight = new THREE.Mesh(
        new THREE.ConeGeometry(3.2, 14, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
      );
      this.searchLight.position.set(12, 7, -6.5);
      this.worldEnvGroup.add(this.searchLight);
    } else {
      // World 5: Celestial Golden Palace: Sun disc, veined marble colonnade, gilded capitals & clouds
      const sunDisc = new THREE.Mesh(
        new THREE.CircleGeometry(3.6, 32),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      sunDisc.position.set(totalW * 0.5, 9.5, -22);
      this.worldEnvGroup.add(sunDisc);

      const marblePair = this.texLib.getMarbleVeinedPair('#fef3c7', '#d97706');
      const goldPair = this.texLib.getArmorPlatePair('#b45309', '#f59e0b', 'gilded');
      const colMat = new THREE.MeshStandardMaterial({
        map: marblePair.map,
        normalMap: marblePair.normalMap,
        roughness: 0.22,
        metalness: 0.2,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        map: goldPair.map,
        normalMap: goldPair.normalMap,
        roughness: 0.18,
        metalness: 0.92,
      });
      const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9, transparent: true, opacity: 0.45 });

      for (let x = startM; x < endM; x += 6.5) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 8.5, 14), colMat);
        pillar.position.set(x, 4.2, -7.2);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 1.4), goldMat);
        cap.position.set(x, 8.5, -7.2);
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 1.3), goldMat);
        base.position.set(x, 0.2, -7.2);
        const cloud = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10), cloudMat);
        cloud.scale.set(1.6, 0.55, 1.0);
        cloud.position.set(x + 3.0, -0.4, -12);
        this.worldEnvGroup.add(pillar, cap, base, cloud);
      }
    }
  }

  private buildAmbientParticles(wId: number) {
    const count = this.isSoftwareGl ? 70 : 180;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 32;
      positions[i * 3 + 1] = Math.random() * 11;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const colors: Record<number, number> = {
      1: 0x94a3b8,
      2: 0xfb923c,
      3: 0x4ade80,
      4: 0xc084fc,
      5: 0xfacc15,
    };
    const mat = new THREE.PointsMaterial({
      color: colors[wId] ?? 0xffffff,
      size: wId === 1 ? 0.14 : 0.2,
      map: this.texLib.getSoftGlowTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.ambientPoints = new THREE.Points(geo, mat);
    this.ambientPositions = positions;
    this.worldEnvGroup.add(this.ambientPoints);
  }

  public resize(width: number, height: number) {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private getProjMaterial(color: string): THREE.MeshStandardMaterial {
    let mat = this.projMatCache.get(color);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.65,
        roughness: 0.18,
        metalness: 0.3,
      });
      this.projMatCache.set(color, mat);
    }
    return mat;
  }

  private getParticleMaterial(color: string): THREE.MeshBasicMaterial {
    let mat = this.particleMatCache.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      this.particleMatCache.set(color, mat);
    }
    return mat;
  }

  private applyRigStatus(
    rig: ActorRig3D,
    status: { frozen: boolean; burned: boolean; slowed: boolean; hitFlash?: boolean },
    time: number
  ) {
    rig.statusVisuals.icePrism.visible = status.frozen;
    rig.statusVisuals.fireGroup.visible = status.burned;
    rig.statusVisuals.slowRing.visible = status.slowed;

    if (status.frozen) {
      rig.statusVisuals.icePrism.rotation.y = time * 0.4;
    }
    if (status.burned) {
      rig.statusVisuals.fireGroup.rotation.y = time * 4.5;
      rig.statusVisuals.fireGroup.scale.y = 0.9 + Math.sin(time * 18) * 0.18;
    }
    if (status.slowed) {
      rig.statusVisuals.slowRing.scale.setScalar(1 + Math.sin(time * 6) * 0.12);
    }

    for (let i = 0; i < rig.tintMaterials.length; i++) {
      const m = rig.tintMaterials[i];
      _tmpColor.copy(rig.baseColors[i]);
      if (status.frozen) {
        _tmpColor.lerp(_tintFrozen, 0.52);
      } else if (status.burned) {
        _tmpColor.lerp(_tintBurned, 0.42);
      } else if (status.slowed) {
        _tmpColor.lerp(_tintSlowed, 0.42);
      } else if (status.hitFlash) {
        _tmpColor.lerp(_tintHit, 0.45);
      }
      m.color.copy(_tmpColor);
    }
  }

  private updateGateVisual(exitGate: ExitGateEntity, time: number) {
    const isReady = !exitGate.isLocked;
    const key = `${isReady ? 1 : 0}_${exitGate.lockReason || ''}`;
    const targetColor = isReady ? 0x10b981 : 0xef4444;
    this.gateVortexMat.color.setHex(targetColor);
    this.gateVortexMat.emissive.setHex(targetColor);
    this.gateLight.color.setHex(targetColor);
    this.gateTorus.rotation.z = time * (isReady ? 1.8 : 0.4);
    this.gateVortex.scale.setScalar(0.95 + Math.sin(time * 4) * 0.08);

    if (this.lastGateLabelKey !== key) {
      this.lastGateLabelKey = key;
      const ctx = this.gateLabelCanvas.getContext('2d')!;
      ctx.clearRect(0, 0, this.gateLabelCanvas.width, this.gateLabelCanvas.height);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.beginPath();
      ctx.roundRect(40, 14, 432, 92, 18);
      ctx.fill();
      ctx.strokeStyle = isReady ? '#10b981' : '#ef4444';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = isReady ? '#34d399' : '#f87171';
      ctx.font = 'bold 26px "Outfit", sans-serif';
      const titleText = isReady ? 'COMPUERTA ABIERTA' : 'BLOQUEADA';
      ctx.fillText(titleText, 270, 56);

      // Draw crisp vector gate/lock emblem on left of title
      const iconX = isReady ? 104 : 154;
      const iconY = 46;
      ctx.strokeStyle = isReady ? '#34d399' : '#f87171';
      ctx.lineWidth = 3;
      if (isReady) {
        ctx.beginPath();
        ctx.arc(iconX, iconY + 3, 10, Math.PI, 0);
        ctx.lineTo(iconX + 10, iconY + 13);
        ctx.moveTo(iconX - 10, iconY + 3);
        ctx.lineTo(iconX - 10, iconY + 13);
        ctx.stroke();
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(iconX, iconY + 4, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(iconX, iconY - 3, 7, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = '#f87171';
        ctx.fillRect(iconX - 9, iconY - 3, 18, 14);
      }

      ctx.fillStyle = isReady ? '#a7f3d0' : '#fca5a5';
      ctx.font = 'bold 20px "Outfit", sans-serif';
      ctx.fillText(exitGate.lockReason || '¡INGRESA PARA EXTRAERTE!', 256, 88);
      this.gateLabelTexture.needsUpdate = true;
    }
  }

  public syncAndRender(state: Sync3DState) {
    if (this.disposed) return;

    const { time, dt, floorY, cameraX, arenaWidth, cameraShake, exitGate, player, enemies, projectiles, expOrbs, hazards, particles } = state;

    // 1. Update Damped Perspective Camera
    const targetCamX = (cameraX + arenaWidth * 0.48) * WORLD_SCALE;
    const pWorldY = (floorY - player.y) * WORLD_SCALE;
    const targetCamY = 4.5 + Math.max(0, pWorldY * 0.4);
    this.camSmoothX = THREE.MathUtils.damp(this.camSmoothX, targetCamX, 9, dt);
    this.camSmoothY = THREE.MathUtils.damp(this.camSmoothY, targetCamY, 6, dt);

    const shakeX = cameraShake > 0 ? (Math.random() - 0.5) * cameraShake * 0.65 : 0;
    const shakeY = cameraShake > 0 ? (Math.random() - 0.5) * cameraShake * 0.65 : 0;

    this.camera.position.set(this.camSmoothX + shakeX, this.camSmoothY + shakeY, 17.5);
    this.camera.lookAt(this.camSmoothX, this.camSmoothY - 1.9, 0);

    // Move Key Directional Light with camera so shadows stay sharp everywhere along the 5,400px+ corridor
    this.dirLight.position.set(this.camSmoothX + 7, 17, 13);
    this.dirLight.target.position.set(this.camSmoothX, 0, 0);

    // 2. Ambient World Particles + Fortress Searchlight
    if (this.ambientPoints && this.ambientPositions) {
      this.ambientPoints.position.set(this.camSmoothX, 0, 0);
      const pos = this.ambientPositions;
      const speedY = this.ambientWorldId === 1 ? -11 : this.ambientWorldId === 2 ? 2.8 : this.ambientWorldId === 3 ? -7 : -1.8;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i + 1] += speedY * dt;
        if (this.ambientWorldId === 5) pos[i] += Math.sin(time + i) * 0.6 * dt;
        if (pos[i + 1] < 0) pos[i + 1] = 11;
        if (pos[i + 1] > 11) pos[i + 1] = 0;
      }
      this.ambientPoints.geometry.attributes.position.needsUpdate = true;
    }
    if (this.searchLight) {
      this.searchLight.position.x = this.camSmoothX;
      this.searchLight.rotation.z = Math.sin(time * 1.4) * 0.45;
    }

    // 3. Exit Gate
    this.updateGateVisual(exitGate, time);

    // 4. Sync Player Rig (Tártaro)
    const pWorldX = player.x * WORLD_SCALE;
    this.playerRig.root.position.set(pWorldX, pWorldY, 0);
    this.playerRig.bodyGroup.rotation.y = player.facing >= 0 ? 0 : Math.PI;
    this.playerLight.position.set(pWorldX, pWorldY + 1.4, 1.4);

    if (this.playerRig.equippedWeaponId !== player.equippedWeapon && this.playerRig.weaponPivot && this.playerRig.weaponMeshGroup) {
      this.playerRig.weaponPivot.remove(this.playerRig.weaponMeshGroup);
      this.disposeObject3D(this.playerRig.weaponMeshGroup);
      this.playerRig.weaponMeshGroup = buildPlayerWeaponMesh(player.equippedWeapon, this.texLib);
      this.playerRig.weaponPivot.add(this.playerRig.weaponMeshGroup);
      this.playerRig.equippedWeaponId = player.equippedWeapon;
    }

    // Player articulated limb animation
    if (player.isDashing) {
      this.playerRig.bodyGroup.rotation.z = -player.dashDirection * (1 - player.dashTimer / 0.25) * Math.PI * 2;
    } else {
      this.playerRig.bodyGroup.rotation.z = 0;
      const walkSwing = player.frozen ? 0 : Math.sin(player.walkTime * 1.15) * 0.65;
      this.playerRig.leftLeg.rotation.z = walkSwing;
      this.playerRig.rightLeg.rotation.z = -walkSwing;
      this.playerRig.leftArm.rotation.z = -walkSwing * 0.4;
      this.playerRig.rightArm.rotation.z = player.shootCooldown > 0.04 ? 0.28 : 0;
      if (this.playerRig.tailGroup) {
        this.playerRig.tailGroup.rotation.z = Math.sin(time * 5) * 0.22;
      }
      this.playerRig.bodyGroup.position.y = player.isGrounded ? Math.abs(Math.sin(player.walkTime * 1.15)) * 0.06 : 0;
    }

    if (this.playerRig.shieldAura) {
      this.playerRig.shieldAura.visible = player.shieldHp > 0;
      this.playerRig.shieldAura.rotation.y = time * 2.2;
    }
    this.applyRigStatus(
      this.playerRig,
      {
        frozen: player.frozen,
        burned: player.burned,
        slowed: player.slowed,
        hitFlash: player.invincibleTimer > 0 && Math.floor(time * 18) % 2 === 0,
      },
      time
    );

    this.playerShadow.visible = player.isGrounded && pWorldY >= -0.05;
    this.playerShadow.position.set(pWorldX, Math.max(0.02, pWorldY + 0.02), 0);

    // 5. Sync Enemies & Bosses
    const activeEnemyIds = new Set<string>();
    for (const e of enemies) {
      activeEnemyIds.add(e.id);
      let entry = this.enemyRigs.get(e.id);
      if (!entry) {
        const rig = createEnemyModel(e, this.texLib);
        const shadow = new THREE.Mesh(this.sharedShadowGeo, this.shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        const sSize = e.type === 'boss' ? 2.6 : 1.35;
        shadow.scale.set(sSize, sSize * 0.72, 1);
        this.scene.add(rig.root);
        this.scene.add(shadow);
        entry = { rig, shadow };
        this.enemyRigs.set(e.id, entry);
      }

      const ex = e.x * WORLD_SCALE;
      const ey = (floorY - e.y) * WORLD_SCALE;
      entry.rig.root.position.set(ex, ey, 0);

      const facing = Math.abs(e.x - player.x) < 920 ? (e.x >= player.x ? -1 : 1) : e.patrolDir || -1;
      const whirlSpin = e.bossId === 'vulcano' && e.attackState === 'whirlwind' ? time * 16 : 0;
      entry.rig.bodyGroup.rotation.y = (facing >= 0 ? 0 : Math.PI) + whirlSpin;

      const isFrozen = Boolean(e.freezeTimer && e.freezeTimer > 0);
      const stride = isFrozen || e.isStunned ? 0 : Math.sin(e.stateTime * 6) * 0.52;
      entry.rig.leftLeg.rotation.z = stride;
      entry.rig.rightLeg.rotation.z = -stride;

      const isSwinging = Boolean(e.attackAnimTimer && e.attackAnimTimer > 0);
      if (e.bossId === 'vulcano' && e.attackState === 'whirlwind') {
        entry.rig.rightArm.rotation.z = 1.45;
        entry.rig.leftArm.rotation.z = -1.45;
      } else if (e.bossId === 'buro' && (e.attackState === 'shield_bash' || e.attackState === 'aegis_pulse')) {
        entry.rig.leftArm.rotation.z = 0.72;
        entry.rig.rightArm.rotation.z = -0.35;
      } else if (e.bossId === 'jin' && e.attackState === 'spear_lunge') {
        entry.rig.rightArm.rotation.z = -1.35;
        entry.rig.leftArm.rotation.z = -0.25;
      } else if (e.bossId === 'wukong' && e.attackState === 'staff_slam') {
        entry.rig.rightArm.rotation.z = -1.45;
        entry.rig.leftArm.rotation.z = 0.65;
      } else if ((e.type === 'wizard' || e.type === 'healer' || e.type === 'summoner') && isSwinging) {
        entry.rig.rightArm.rotation.z = 0.95 + Math.sin(time * 16) * 0.25;
        entry.rig.leftArm.rotation.z = 0.45;
      } else if (isSwinging) {
        const swing = Math.sin((e.attackAnimTimer || 0) * 18) * 1.25;
        entry.rig.rightArm.rotation.z = swing;
        entry.rig.leftArm.rotation.z = e.type === 'elite_infantry' ? -swing : stride * 0.35;
      } else {
        entry.rig.rightArm.rotation.z = -stride * 0.35;
        entry.rig.leftArm.rotation.z = stride * 0.35;
      }

      // Reset default body transforms before applying boss/class pose
      entry.rig.bodyGroup.position.y = 0;
      entry.rig.bodyGroup.rotation.z = e.isStunned ? Math.sin(time * 22) * 0.12 : 0;

      // Per-class non-boss animated details
      if (!e.bossId) {
        if (e.type === 'kamikaze') {
          entry.rig.bodyGroup.rotation.z = -0.24;
          if (entry.rig.extraParts[0]) {
            entry.rig.extraParts[0].scale.setScalar(0.85 + Math.abs(Math.sin(time * 18)) * 0.65);
          }
        } else if ((e.type === 'wizard' || e.type === 'healer' || e.type === 'summoner') && entry.rig.extraParts.length >= 2) {
          entry.rig.extraParts[0].rotation.y = time * 4;
          entry.rig.extraParts[1].rotation.z = time * 3.5;
        } else if (e.type === 'ranged_archer' && entry.rig.extraParts[0]) {
          entry.rig.extraParts[0].scale.setScalar(isSwinging ? 1.35 : 0.9);
        }
      }

      // Special Boss 3D animations & Extra Elements
      if (e.bossId === 'krag') {
        if (e.attackState === 'charging') {
          entry.rig.bodyGroup.rotation.z = -0.38;
        } else if (e.attackState === 'leap_slam') {
          entry.rig.bodyGroup.position.y = Math.abs(Math.sin(time * 10)) * 0.9;
          entry.rig.rightArm.rotation.z = -1.6;
        } else if (e.attackState === 'boulder_rain') {
          entry.rig.leftArm.rotation.z = 0.8 + Math.sin(time * 18) * 0.4;
          entry.rig.rightArm.rotation.z = -0.8 - Math.sin(time * 18) * 0.4;
        }
        if (entry.rig.extraParts[0]) {
          entry.rig.extraParts[0].rotation.z = time * 4;
          entry.rig.extraParts[0].scale.setScalar(e.attackState === 'leap_slam' ? 1.45 : 1.0);
        }
      } else if (e.bossId === 'gortash') {
        if (e.attackState === 'mortar') entry.rig.bodyGroup.rotation.z = 0.16;
        if (entry.rig.extraParts[0]) {
          entry.rig.extraParts[0].scale.setScalar(e.attackState === 'mortar' ? 1.5 : 1.0);
        }
      } else if (e.bossId === 'vulcano' && entry.rig.extraParts[0]) {
        entry.rig.extraParts[0].scale.setScalar(1 + Math.sin(time * 10) * 0.08);
      } else if (e.bossId === 'vonsimian') {
        if (e.attackState === 'dive') {
          entry.rig.bodyGroup.rotation.z = -0.62;
        } else if (e.isFlying) {
          entry.rig.bodyGroup.rotation.z = Math.sin(time * 5) * 0.18;
        }
        if (entry.rig.extraParts.length >= 2) {
          entry.rig.extraParts.forEach((fl) => {
            fl.visible = Boolean(e.isFlying);
            fl.scale.y = 0.8 + Math.sin(time * 24) * 0.35;
          });
        }
      } else if (e.bossId === 'baboon') {
        if (e.attackState === 'sniper_aim') {
          entry.rig.bodyGroup.position.y = -0.25;
        }
        if (entry.rig.extraParts[0]) {
          entry.rig.extraParts[0].scale.setScalar(e.laserCharging ? 1.6 : 1.0);
        }
      } else if (e.bossId === 'madamechimp') {
        entry.rig.bodyGroup.position.y = 0.22 + Math.sin(time * 3) * 0.12;
        if (entry.rig.extraParts[0]) entry.rig.extraParts[0].rotation.z = time * 3.5;
        if (entry.rig.extraParts[1]) {
          entry.rig.extraParts[1].rotation.y = -time * (e.attackState === 'vortex_nova' ? 8 : 2.5);
        }
      } else if (e.bossId === 'buro' && entry.rig.extraParts[1]) {
        entry.rig.extraParts[1].visible = e.attackState === 'aegis_pulse' || e.attackState === 'shield_bash';
      } else if (e.bossId === 'goliath') {
        if (entry.rig.extraParts[0]) {
          entry.rig.extraParts[0].scale.setScalar(e.attackState === 'laser_sweep' ? 1.38 : 1.0 + Math.sin(time * 8) * 0.1);
        }
        if (entry.rig.extraParts[1]) {
          entry.rig.extraParts[1].rotation.z = e.attackState === 'laser_sweep' ? -0.22 : 0;
        }
      } else if (e.bossId === 'yin' && entry.rig.extraParts[0]) {
        entry.rig.extraParts[0].rotation.z = time * (e.attackState === 'chakram_throw' ? 18 : 8);
      } else if (e.bossId === 'wukong' && entry.rig.extraParts.length >= 5) {
        const isP2 = e.bossPhase === 2;
        const isP3 = e.bossPhase === 3;
        entry.rig.extraParts[0].visible = isP3;
        entry.rig.extraParts[1].visible = isP3;
        entry.rig.extraParts[2].visible = isP2;
        entry.rig.extraParts[4].visible = isP3;
        if (isP2) {
          entry.rig.extraParts[2].position.y = -0.22 + Math.sin(time * 4) * 0.1;
        }
        if (isP3) {
          entry.rig.extraParts[0].rotation.z = Math.sin(time * 8) * 0.7;
          entry.rig.extraParts[1].rotation.z = -Math.sin(time * 8) * 0.7;
          entry.rig.extraParts[4].rotation.z = time * 4.5;
        }
        entry.rig.extraParts[3].scale.y = e.attackState === 'staff_slam' ? 2.4 : 1.0;
      }

      this.applyRigStatus(
        entry.rig,
        {
          frozen: isFrozen,
          burned: Boolean(e.burnTimer && e.burnTimer > 0),
          slowed: e.slowTimer > 0,
        },
        time
      );
      updateEnemyInfoSprite(entry.rig, e);

      entry.shadow.visible = ey < 0.25;
      entry.shadow.position.set(ex, 0.02, 0);
    }

    // Remove dead enemy rigs cleanly
    for (const [id, entry] of this.enemyRigs.entries()) {
      if (!activeEnemyIds.has(id)) {
        this.scene.remove(entry.rig.root);
        this.scene.remove(entry.shadow);
        if (entry.rig.infoTexture) entry.rig.infoTexture.dispose();
        if (entry.rig.infoSprite) entry.rig.infoSprite.material.dispose();
        this.disposeObject3D(entry.rig.root);
        this.enemyRigs.delete(id);
      }
    }

    // 6. Sniper Laser (Cabo Baboon)
    const baboon = enemies.find((e) => e.bossId === 'baboon' && e.laserCharging && e.targetLaserY !== undefined);
    if (baboon && baboon.targetLaserY !== undefined) {
      const startX = (baboon.x - 20) * WORLD_SCALE;
      const startY = (floorY - (baboon.y - 40)) * WORLD_SCALE;
      const endX = cameraX * WORLD_SCALE;
      const endY = (floorY - baboon.targetLaserY) * WORLD_SCALE;
      const dx = endX - startX;
      const dy = endY - startY;
      const len = Math.max(0.5, Math.hypot(dx, dy));
      this.laserBeam.visible = true;
      this.laserBeam.position.set((startX + endX) / 2, (startY + endY) / 2, 0.1);
      this.laserBeam.scale.set(1, len, 1);
      this.laserBeam.rotation.z = Math.atan2(dy, dx) + Math.PI / 2;
    } else {
      this.laserBeam.visible = false;
    }

    // 7. Projectiles (Distinct 3D shapes per visualType)
    const activeProjIds = new Set<string>();
    for (const p of projectiles) {
      activeProjIds.add(p.id);
      let mesh = this.projectileMeshes.get(p.id);
      if (!mesh) {
        const vType = p.visualType || 'orb';
        const geo =
          vType === 'chakram'
            ? this.sharedChakramGeo
            : vType === 'shockwave'
            ? this.sharedShockwaveGeo
            : vType === 'spear'
            ? this.sharedSpearGeo
            : vType === 'meteor'
            ? this.sharedMeteorGeo
            : vType === 'beam'
            ? this.sharedBeamGeo
            : vType === 'boulder'
            ? this.sharedBoulderGeo
            : vType === 'bolt'
            ? this.sharedBoltGeo
            : this.sharedProjGeo;
        mesh = new THREE.Mesh(geo, this.getProjMaterial(p.color));
        this.scene.add(mesh);
        this.projectileMeshes.set(p.id, mesh);
      }
      const rM = Math.max(0.11, p.radius * WORLD_SCALE * 1.15);
      mesh.position.set(p.x * WORLD_SCALE, (floorY - p.y) * WORLD_SCALE, p.z * WORLD_SCALE);

      const vType = p.visualType || 'orb';
      if (vType === 'chakram') {
        mesh.scale.setScalar(rM * 1.25);
        mesh.rotation.set(0.25, 0, time * 16);
      } else if (vType === 'meteor' || vType === 'boulder') {
        mesh.scale.setScalar(rM * 1.1);
        mesh.rotation.set(time * 5, time * 7, 0);
      } else if (vType === 'spear' || vType === 'beam' || vType === 'bolt') {
        mesh.scale.set(rM, rM * 1.15, rM);
        mesh.rotation.set(0, 0, Math.atan2(-p.vy, p.vx) - Math.PI / 2);
      } else if (vType === 'shockwave') {
        mesh.scale.set(rM, rM * 1.6, rM);
        mesh.rotation.set(0, 0, p.vx >= 0 ? -Math.PI / 2 : Math.PI / 2);
      } else {
        mesh.scale.set(rM * 1.3, rM, rM);
      }
    }
    for (const [id, mesh] of this.projectileMeshes.entries()) {
      if (!activeProjIds.has(id)) {
        this.scene.remove(mesh);
        this.projectileMeshes.delete(id);
      }
    }

    // 8. EXP, Gold & Soul Orbs
    const activeOrbIds = new Set<string>();
    for (const orb of expOrbs) {
      activeOrbIds.add(orb.id);
      let mesh = this.orbMeshes.get(orb.id);
      if (!mesh) {
        const geo = orb.isGold ? this.sharedCoinGeo : orb.isSoul ? this.sharedSoulGeo : this.sharedExpGeo;
        const mat = orb.isGold ? this.orbGoldMat : orb.isSoul ? this.orbSoulMat : this.orbExpMat;
        mesh = new THREE.Mesh(geo, mat);
        if (orb.isGold) mesh.rotation.x = Math.PI / 2;
        this.scene.add(mesh);
        this.orbMeshes.set(orb.id, mesh);
      }
      mesh.position.set(orb.x * WORLD_SCALE, (floorY - orb.y) * WORLD_SCALE + 0.18, 0);
      mesh.rotation.y = time * (orb.isSoul ? 5.5 : 4);
      if (orb.isSoul) {
        mesh.position.y += Math.sin(time * 7) * 0.08;
      }
    }
    for (const [id, mesh] of this.orbMeshes.entries()) {
      if (!activeOrbIds.has(id)) {
        this.scene.remove(mesh);
        this.orbMeshes.delete(id);
      }
    }

    // 9. Ground Hazards (Unique 3D Elements per Boss Attack)
    const activeHazardIds = new Set<string>();
    for (const h of hazards) {
      activeHazardIds.add(h.id);
      let entry = this.hazardGroups.get(h.id);
      const vType = h.visualType || 'pool';
      if (!entry) {
        const group = new THREE.Group();
        const hexColor = h.color || (h.statusEffect === 'burned' ? '#f97316' : h.statusEffect === 'frozen' ? '#38bdf8' : '#ef4444');
        const mat = new THREE.MeshBasicMaterial({
          color: hexColor,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(this.sharedHazardRingGeo, mat);
        ring.rotation.x = -Math.PI / 2;
        const disc = new THREE.Mesh(this.sharedHazardDiscGeo, mat);
        disc.rotation.x = -Math.PI / 2;
        group.add(ring, disc);

        let accentMat: THREE.MeshBasicMaterial | undefined;
        if (vType === 'magma_pillar' || vType === 'thunder_pillar') {
          accentMat = new THREE.MeshBasicMaterial({
            color: vType === 'thunder_pillar' ? 0xfef08a : 0xfb923c,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
          });
          const pillar = new THREE.Mesh(this.sharedHazardPillarGeo, accentMat);
          pillar.position.y = 2.0;
          group.add(pillar);
        } else if (vType === 'cryo_mine') {
          accentMat = new THREE.MeshBasicMaterial({
            color: 0xa5f3fc,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
          });
          const crystal = new THREE.Mesh(this.sharedHazardCrystalGeo, accentMat);
          crystal.position.y = 0.52;
          group.add(crystal);
        } else if (vType === 'vortex') {
          accentMat = new THREE.MeshBasicMaterial({
            color: 0xe879f9,
            transparent: true,
            opacity: 0.68,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const innerRing = new THREE.Mesh(this.sharedHazardRingGeo, accentMat);
          innerRing.rotation.x = -Math.PI / 2;
          innerRing.scale.setScalar(0.58);
          innerRing.position.y = 0.08;
          group.add(innerRing);
        }

        this.scene.add(group);
        entry = { group, mat, accentMat, visualType: vType };
        this.hazardGroups.set(h.id, entry);
      }
      const rM = Math.max(0.6, h.radius * WORLD_SCALE);
      entry.group.position.set(h.x * WORLD_SCALE, (floorY - h.y) * WORLD_SCALE + 0.04, 0);
      if (vType === 'shock_ring') {
        const lifeRatio = 1 - Math.max(0, h.duration) / Math.max(0.01, h.maxDuration);
        const expand = 0.65 + lifeRatio * 0.75;
        entry.group.scale.set(rM * expand, 1, 0.55 * rM * expand);
      } else {
        entry.group.scale.set(rM, 1, 0.55 * rM);
      }
      entry.mat.opacity = 0.34 + Math.sin(time * 8) * 0.14;
      if (entry.accentMat) {
        entry.accentMat.opacity = 0.55 + Math.sin(time * 14) * 0.25;
      }
      if (vType === 'vortex' || vType === 'cryo_mine') {
        entry.group.rotation.y = time * 4.2;
      }
    }
    for (const [id, entry] of this.hazardGroups.entries()) {
      if (!activeHazardIds.has(id)) {
        this.scene.remove(entry.group);
        entry.mat.dispose();
        entry.accentMat?.dispose();
        this.hazardGroups.delete(id);
      }
    }

    // 10. Non-Text 3D Particles via Pooled Spheres
    let poolIdx = 0;
    for (let i = 0; i < particles.length && poolIdx < this.particlePool.length; i++) {
      const pt = particles[i];
      if (pt.text) continue; // Floating numbers drawn cleanly on crisp 2D overlay canvas
      const mesh = this.particlePool[poolIdx++];
      mesh.visible = true;
      const mat = this.getParticleMaterial(pt.color);
      if (mesh.material !== mat) mesh.material = mat;
      const rM = Math.max(0.05, Math.min(0.65, pt.size * WORLD_SCALE));
      mesh.scale.setScalar(rM * pt.alpha);
      mesh.position.set(pt.x * WORLD_SCALE, (floorY - pt.y) * WORLD_SCALE, pt.z * WORLD_SCALE + 0.15);
    }
    for (let i = poolIdx; i < this.particlePool.length; i++) {
      this.particlePool[i].visible = false;
    }

    this.renderer.render(this.scene, this.camera);
  }

  public afterDraw(callback: () => void) {
    if (this.disposed) return;
    const gl = this.renderer.getContext();
    if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (fence) {
        gl.flush();
        const started = performance.now();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(fence);
            return;
          }
          const status = gl.clientWaitSync(fence, 0, 0);
          if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || performance.now() - started > 80) {
            gl.deleteSync(fence);
            setTimeout(callback, 16);
          } else {
            setTimeout(poll, 4);
          }
        };
        setTimeout(poll, 4);
        return;
      }
    }
    setTimeout(callback, 80);
  }

  public projectToScreen(simX: number, simY: number, floorY: number): { x: number; y: number } {
    _projVec.set(simX * WORLD_SCALE, (floorY - simY) * WORLD_SCALE, 0);
    _projVec.project(this.camera);
    const w = this.mountEl.clientWidth || 1;
    const h = this.mountEl.clientHeight || 1;
    return {
      x: (_projVec.x * 0.5 + 0.5) * w,
      y: (-_projVec.y * 0.5 + 0.5) * h,
    };
  }

  private disposeObject3D(obj: THREE.Object3D) {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Points) {
        geos.add(child.geometry);
        const list = Array.isArray(child.material) ? child.material : [child.material];
        list.forEach((m) => mats.add(m));
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;

    this.enemyRigs.forEach((entry) => {
      if (entry.rig.infoTexture) entry.rig.infoTexture.dispose();
      if (entry.rig.infoSprite) entry.rig.infoSprite.material.dispose();
      this.disposeObject3D(entry.rig.root);
    });
    this.enemyRigs.clear();

    this.disposeObject3D(this.playerRig.root);
    this.disposeObject3D(this.worldEnvGroup);
    this.disposeObject3D(this.gateGroup);
    if (this.gateLabelTexture) this.gateLabelTexture.dispose();

    this.hazardGroups.forEach((h) => {
      h.mat.dispose();
      h.accentMat?.dispose();
    });
    this.hazardGroups.clear();

    this.projMatCache.forEach((m) => m.dispose());
    this.projMatCache.clear();
    this.particleMatCache.forEach((m) => m.dispose());
    this.particleMatCache.clear();

    this.particlePool.forEach((p) => {
      if (p.material instanceof THREE.Material) p.material.dispose();
    });
    this.particlePool = [];

    this.sharedProjGeo.dispose();
    this.sharedChakramGeo.dispose();
    this.sharedShockwaveGeo.dispose();
    this.sharedSpearGeo.dispose();
    this.sharedMeteorGeo.dispose();
    this.sharedBeamGeo.dispose();
    this.sharedBoulderGeo.dispose();
    this.sharedBoltGeo.dispose();

    this.sharedExpGeo.dispose();
    this.sharedSoulGeo.dispose();
    this.sharedCoinGeo.dispose();
    this.sharedShadowGeo.dispose();
    this.sharedHazardRingGeo.dispose();
    this.sharedHazardDiscGeo.dispose();
    this.sharedHazardPillarGeo.dispose();
    this.sharedHazardCrystalGeo.dispose();
    this.sharedParticleGeo.dispose();
    this.sharedLaserGeo.dispose();

    this.orbExpMat.dispose();
    this.orbGoldMat.dispose();
    this.orbSoulMat.dispose();
    this.shadowMat.dispose();
    if (this.laserBeam.material instanceof THREE.Material) this.laserBeam.material.dispose();

    this.texLib.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
  }
}
