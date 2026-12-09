import {
  AlertTriangle,
  Check,
  Crown,
  Database,
  Eye,
  KeyRound,
  Lock,
  Palette,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  UserCog,
  Zap,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AdminPlayerSummary,
  changeAccountPassword,
  changeUsername,
  getAuthProviderInfo,
  isSupremeAdminEmail,
  listAllPlayersForAdmin,
  sendVerificationEmailToCurrentUser,
  verifyAdminCode,
} from './api';
import { soundEngine } from './audio';
import {
  ARMORS_DATA,
  BOSSES_DATA,
  CAT_ACCESSORIES,
  CAT_BREEDS,
  CAT_EYE_COLORS,
  CAT_FUR_PALETTES,
  ENCHANTMENTS_DATA,
  WEAPONS_DATA,
} from './data';
import { calculateMaxHp, getExpNeeded } from './gameState';
import { createTartaroModel } from './models3d';
import { ProceduralTextureLibrary } from './textures3d';
import { AuthUser, CatAccessoryId, CatAppearance, CatBreedId, PlayerStats } from './types';

interface CatCustomizer3DProps {
  initialAppearance: CatAppearance;
  equippedWeaponId: string;
  isFirstTime: boolean;
  authUser: AuthUser | null;
  stats: PlayerStats;
  adminUnlocked: boolean;
  onAdminUnlock: () => void;
  onAdminLock: () => void;
  onUsernameUpdated: (username: string) => void;
  onResetProgress: (keepAppearance: boolean) => void;
  onAdminUpdateStats: (nextStats: PlayerStats) => void;
  onAdminJumpToLevel: (level: number) => void;
  onSaveAppearance: (appearance: CatAppearance) => void;
  onCancel?: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl2') || probe.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    const isSw = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSw;
  } catch {
    return false;
  }
}

type CustomTab = 'breed' | 'fur' | 'eyes' | 'accessory' | 'account' | 'admin';

export const CatCustomizer3D: React.FC<CatCustomizer3DProps> = ({
  initialAppearance,
  equippedWeaponId,
  isFirstTime,
  authUser,
  stats,
  adminUnlocked,
  onAdminUnlock,
  onAdminLock,
  onUsernameUpdated,
  onResetProgress,
  onAdminUpdateStats,
  onAdminJumpToLevel,
  onSaveAppearance,
  onCancel,
}) => {
  const [appearance, setAppearance] = useState<CatAppearance>(initialAppearance);
  const [activeTab, setActiveTab] = useState<CustomTab>('breed');
  const [inspectNotice, setInspectNotice] = useState<string>('Revisando su nuevo estilo...');

  // Account management state
  const [newUsername, setNewUsername] = useState<string>(authUser?.username || '');
  const [usernameFeedback, setUsernameFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [usernameBusy, setUsernameBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordFeedback, setPasswordFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [keepAppearanceOnReset, setKeepAppearanceOnReset] = useState(true);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);

  // Supreme Admin state (exclusively for ngandres92@gmail.com)
  const isSupremeAdmin = Boolean(
    authUser && (authUser.isSupremeAdmin || isSupremeAdminEmail(authUser.email))
  );
  const [adminCodeInput, setAdminCodeInput] = useState('');
  const [adminCodeError, setAdminCodeError] = useState<string | null>(null);
  const [adminCodeBusy, setAdminCodeBusy] = useState(false);
  const [adminActionMsg, setAdminActionMsg] = useState<string | null>(null);
  const [adminJumpSector, setAdminJumpSector] = useState<number>(stats.highestLevel || 1);
  const [playersList, setPlayersList] = useState<AdminPlayerSummary[] | null>(null);
  const [playersBusy, setPlayersBusy] = useState(false);
  const [verifySentMsg, setVerifySentMsg] = useState<string | null>(null);

  useEffect(() => {
    if (authUser?.username) {
      setNewUsername(authUser.username);
    }
  }, [authUser?.username]);

  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({
    inspectTimer: 1.5,
    orbitYaw: 0.48,
    targetYaw: 0.48,
    isDragging: false,
    lastPointerX: 0,
    triggerPulse: 1.0,
  });

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    texLib: ProceduralTextureLibrary;
    catGroup: THREE.Group;
    rig: ReturnType<typeof createTartaroModel> | null;
    pulseRing: THREE.Mesh;
    disposeModel: (obj: THREE.Object3D) => void;
  } | null>(null);

  // Initialize Three.js Studio Scene once
  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const isSw = detectSoftwareGl();
    const width = Math.max(1, mountEl.clientWidth);
    const height = Math.max(1, mountEl.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSw ? 1 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSw;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0817);
    scene.fog = new THREE.FogExp2(0x0b0817, 0.045);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.2, 60);
    camera.position.set(0, 1.45, 3.85);
    camera.lookAt(0, 0.78, 0);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.85;

    const texLib = new ProceduralTextureLibrary(isSw ? 1 : 4);

    // 3-Point Warm Key / Cool Fill / Violet Underworld Rim Lighting
    const hemi = new THREE.HemisphereLight(0xd8b4fe, 0x0f172a, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    keyLight.position.set(3.5, 5.5, 4.5);
    keyLight.castShadow = !isSw;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0006;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa855f7, 1.15);
    rimLight.position.set(-4.0, 3.0, -3.5);
    scene.add(rimLight);

    const accentPoint = new THREE.PointLight(0xc084fc, 2.2, 8);
    accentPoint.position.set(-1.5, 1.6, 2.0);
    scene.add(accentPoint);

    // Obsidian Stone Turntable Pedestal with Gilded PBR Normal Map
    const pedestalGroup = new THREE.Group();
    const plinthPair = texLib.getArmorPlatePair('#1e1b2e', '#312e81', 'gilded');
    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.38, 0.28, 36),
      new THREE.MeshStandardMaterial({
        map: plinthPair.map,
        normalMap: plinthPair.normalMap,
        roughness: 0.3,
        metalness: 0.78,
      })
    );
    basePlinth.position.y = -0.14;
    basePlinth.receiveShadow = true;
    pedestalGroup.add(basePlinth);

    const runeRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.028, 10, 48),
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x9333ea,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      })
    );
    runeRing.rotation.x = Math.PI / 2;
    runeRing.position.y = 0.015;
    pedestalGroup.add(runeRing);

    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 40), pulseRingMat);
    pulseRing.rotation.x = -Math.PI / 2;
    pulseRing.position.y = 0.03;
    pedestalGroup.add(pulseRing);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 1.35),
      new THREE.MeshBasicMaterial({
        map: texLib.getContactShadowTexture(),
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.01;
    pedestalGroup.add(contactShadow);

    // Distant floating sanctuary pillars for studio depth with veined stone normal map
    const sanctuaryPair = texLib.getMarbleVeinedPair('#1e1b4b', '#7e22ce');
    const pillarMat = new THREE.MeshStandardMaterial({
      map: sanctuaryPair.map,
      normalMap: sanctuaryPair.normalMap,
      roughness: 0.45,
      metalness: 0.38,
    });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 6.5, 10), pillarMat);
      col.position.set(Math.cos(ang) * 5.8, 2.2, Math.sin(ang) * 5.8 - 1.5);
      pedestalGroup.add(col);
    }

    scene.add(pedestalGroup);

    const catGroup = new THREE.Group();
    scene.add(catGroup);

    const disposeObject3D = (obj: THREE.Object3D) => {
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          geos.add(child.geometry);
          const list = Array.isArray(child.material) ? child.material : [child.material];
          list.forEach((m) => mats.add(m));
        }
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    };

    const initialRig = createTartaroModel(texLib, equippedWeaponId, appearance);
    catGroup.add(initialRig.root);

    sceneRefs.current = {
      scene,
      texLib,
      catGroup,
      rig: initialRig,
      pulseRing,
      disposeModel: disposeObject3D,
    };

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = Math.max(1, mountRef.current.clientWidth);
      const h = Math.max(1, mountRef.current.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext();
      if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (fence) {
          gl.flush();
          const start = performance.now();
          const poll = () => {
            if (disposed) {
              gl.deleteSync(fence);
              return;
            }
            const status = gl.clientWaitSync(fence, 0, 0);
            if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || performance.now() - start > 80) {
              gl.deleteSync(fence);
              frameId = window.setTimeout(cb, 16);
            } else {
              frameId = window.setTimeout(poll, 4);
            }
          };
          frameId = window.setTimeout(poll, 4);
          return;
        }
      }
      frameId = window.setTimeout(cb, 80);
    };

    const tick = (now?: number) => {
      if (disposed) return;
      const tNow = now ?? performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (tNow - lastTime) / 1000));
      lastTime = tNow;
      const elapsed = tNow * 0.001;

      const st = stateRef.current;
      st.orbitYaw = THREE.MathUtils.damp(st.orbitYaw, st.targetYaw, 8, dt);

      const activeRig = sceneRefs.current?.rig;
      if (activeRig) {
        // Default breathing idle pose
        let bodyY = Math.sin(elapsed * 2.5) * 0.02;
        let inspectTwist = 0;
        let headYaw = Math.sin(elapsed * 1.4) * 0.12;
        let headPitch = Math.sin(elapsed * 2.1) * 0.05;
        let headRoll = 0;
        let lArmZ = 0.25 + Math.sin(elapsed * 2.5) * 0.06;
        let lArmY = 0;
        let rArmZ = -0.1 + Math.cos(elapsed * 2.5) * 0.05;
        let rArmY = 0;
        let tailY = Math.sin(elapsed * 3.8) * 0.28;
        let tailZ = Math.cos(elapsed * 2.2) * 0.08;

        // "Revisar su estilo" expressive animation when a style option changes!
        if (st.inspectTimer > 0) {
          st.inspectTimer = Math.max(0, st.inspectTimer - dt);
          const totalDur = 1.75;
          const p = 1 - st.inspectTimer / totalDur; // 0 -> 1

          // Beat 1 (0 - 0.22): Confident celebratory hop
          if (p < 0.22) {
            const hp = p / 0.22;
            bodyY += Math.sin(hp * Math.PI) * 0.24;
            lArmZ = 0.9 * Math.sin(hp * Math.PI);
            rArmZ = 0.7 * Math.sin(hp * Math.PI);
          }

          // Beat 2 (0.18 - 0.58): Turn left & check left paw / coat flank
          if (p >= 0.15 && p < 0.58) {
            const lp = (p - 0.15) / 0.43;
            const curve = Math.sin(lp * Math.PI);
            inspectTwist = 0.75 * curve;
            headYaw = 0.55 * curve;
            headPitch = 0.35 * curve;
            headRoll = -0.22 * curve;
            lArmZ = 1.15 * curve;
            lArmY = 0.45 * curve;
          }

          // Beat 3 (0.55 - 0.96): Turn right, admire opposite flank & strike hero pose
          if (p >= 0.55) {
            const rp = (p - 0.55) / 0.45;
            const curve = Math.sin(rp * Math.PI);
            inspectTwist = -0.78 * curve;
            headYaw = -0.52 * curve;
            headPitch = 0.22 * curve;
            headRoll = 0.24 * curve;
            rArmZ = 0.85 * curve;
            rArmY = -0.35 * curve;
          }

          tailY = Math.sin(elapsed * 11) * 0.52;
          tailZ = 0.22;
        }

        // Smoothly apply pose (rotate model facing camera with baseYaw + inspectTwist)
        activeRig.root.rotation.y = -Math.PI * 0.5 + st.orbitYaw + inspectTwist;
        activeRig.bodyGroup.position.y = bodyY;
        activeRig.headGroup.rotation.set(headRoll, headYaw, headPitch);
        activeRig.leftArm.rotation.set(0, lArmY, lArmZ);
        activeRig.rightArm.rotation.set(0, rArmY, rArmZ);
        if (activeRig.tailGroup) {
          activeRig.tailGroup.rotation.set(0, tailY, tailZ);
        }
      }

      // Expanding pedestal pulse ring on every style change
      if (st.triggerPulse > 0) {
        st.triggerPulse = Math.max(0, st.triggerPulse - dt * 1.4);
        const prog = 1 - st.triggerPulse;
        pulseRing.scale.setScalar(1 + prog * 1.35);
        pulseRingMat.opacity = st.triggerPulse * 0.75;
      } else {
        pulseRingMat.opacity = 0;
      }

      runeRing.rotation.z = elapsed * 0.4;
      renderer.render(scene, camera);

      if (isSw) {
        afterDraw(() => tick());
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSw) {
      afterDraw(() => tick());
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      if (sceneRefs.current?.rig) {
        sceneRefs.current.disposeModel(sceneRefs.current.rig.root);
      }
      disposeObject3D(pedestalGroup);
      texLib.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, [equippedWeaponId]);

  // Rebuild 3D cat rig whenever appearance changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    if (refs.rig) {
      refs.catGroup.remove(refs.rig.root);
      refs.disposeModel(refs.rig.root);
    }

    const nextRig = createTartaroModel(refs.texLib, equippedWeaponId, appearance);
    refs.catGroup.add(nextRig.root);
    refs.rig = nextRig;
  }, [appearance, equippedWeaponId]);

  const triggerStyleInspect = (label: string) => {
    soundEngine.playPickup(false);
    stateRef.current.inspectTimer = 1.75;
    stateRef.current.triggerPulse = 1.0;
    setInspectNotice(label);
  };

  const handleBreedChange = (breed: CatBreedId) => {
    setAppearance((prev) => ({ ...prev, breed }));
    const found = CAT_BREEDS.find((b) => b.id === breed);
    triggerStyleInspect(`Raza: ${found?.name ?? breed} — ¡Revisando porte!`);
  };

  const handleFurChange = (primary: string, secondary: string, name: string) => {
    setAppearance((prev) => ({
      ...prev,
      furColor: primary,
      furSecondaryColor: secondary,
    }));
    triggerStyleInspect(`Pelaje: ${name} — ¡Admirando su estilo!`);
  };

  const handleEyeChange = (eyeColor: string, name: string) => {
    setAppearance((prev) => ({ ...prev, eyeColor }));
    triggerStyleInspect(`Ojos: ${name} — ¡Mirada del Inframundo!`);
  };

  const handleAccessoryChange = (accessory: CatAccessoryId, name: string) => {
    setAppearance((prev) => ({ ...prev, accessory }));
    triggerStyleInspect(`Accesorio: ${name} — ¡Comprobando ajuste!`);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stateRef.current.isDragging = true;
    stateRef.current.lastPointerX = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stateRef.current.isDragging) return;
    const dx = e.clientX - stateRef.current.lastPointerX;
    stateRef.current.lastPointerX = e.clientX;
    stateRef.current.targetYaw += dx * 0.012;
  };

  const handlePointerUp = () => {
    stateRef.current.isDragging = false;
  };

  // Account Handlers
  const handleUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUsernameFeedback(null);
    setUsernameBusy(true);
    try {
      const res = await changeUsername(newUsername);
      soundEngine.playPickup(false);
      onUsernameUpdated(res.username);
      setUsernameFeedback({ ok: true, text: `Nombre actualizado a "${res.username}".` });
    } catch (err) {
      setUsernameFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'No se pudo cambiar el nombre.',
      });
    } finally {
      setUsernameBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ ok: false, text: 'Las nuevas contraseñas no coinciden.' });
      return;
    }
    setPasswordBusy(true);
    try {
      await changeAccountPassword({
        currentPassword: currentPassword || undefined,
        newPassword,
      });
      soundEngine.playLevelUp();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({ ok: true, text: 'Contraseña actualizada correctamente.' });
    } catch (err) {
      setPasswordFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Error al actualizar la contraseña.',
      });
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleConfirmReset = () => {
    soundEngine.playPickup(false);
    onResetProgress(keepAppearanceOnReset);
    setConfirmResetOpen(false);
    setResetFeedback('Progreso reiniciado al Nivel 1 · Sector 1.');
  };

  // Supreme Admin Handlers
  const handleUnlockAdminMode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminCodeError(null);
    setAdminCodeBusy(true);
    try {
      await verifyAdminCode(adminCodeInput);
      soundEngine.playLevelUp();
      setAdminCodeInput('');
      setAdminActionMsg('Modo Administrador Supremo activado.');
      onAdminUnlock();
    } catch (err) {
      setAdminCodeError(err instanceof Error ? err.message : 'Código inválido.');
    } finally {
      setAdminCodeBusy(false);
    }
  };

  const applyAdminPower = (label: string, mutator: (prev: PlayerStats) => PlayerStats) => {
    const next = mutator(stats);
    onAdminUpdateStats(next);
    soundEngine.playLevelUp();
    setAdminActionMsg(label);
    triggerStyleInspect(`Admin Supremo: ${label}`);
  };

  const handleAdminMaxLevel = () => {
    applyAdminPower('Nivel 100 Máximo y HP completo aplicados.', (prev) => {
      const maxHp = calculateMaxHp(100, prev.equippedArmor);
      return {
        ...prev,
        level: 100,
        currentExp: 0,
        expToNext: getExpNeeded(100),
        maxHp,
        hp: maxHp,
        stamina: 100,
      };
    });
  };

  const handleAdminResources = () => {
    applyAdminPower('+100,000 Oro, +5,000 Almas y 99 Pociones añadidos.', (prev) => ({
      ...prev,
      gold: Math.min(100000000, prev.gold + 100000),
      souls: Math.min(100000000, prev.souls + 5000),
      potions: { regen: 99, frenzy: 99, agility: 99 },
    }));
  };

  const handleAdminFullArsenal = () => {
    applyAdminPower('Todas las armas, armaduras (+5) y encantamientos Grado III equipados.', (prev) => {
      const allWeapons = WEAPONS_DATA.map((w) => w.id);
      const allArmors = ARMORS_DATA.map((a) => a.id);
      const maxUpgrades: Record<string, number> = {};
      const maxEnchants: Record<string, string> = {};
      allWeapons.forEach((w, idx) => {
        maxUpgrades[w] = 5;
        const ench = ENCHANTMENTS_DATA[idx % ENCHANTMENTS_DATA.length];
        maxEnchants[w] = `${ench.id}_3`;
      });
      const topWeapon = 'lightning_rifle';
      const topArmor = 'shadow_mantle';
      const maxHp = calculateMaxHp(prev.level, topArmor);
      return {
        ...prev,
        ownedWeapons: allWeapons,
        equippedWeapon: topWeapon,
        weaponUpgrades: maxUpgrades,
        weaponEnchantments: maxEnchants,
        ownedArmors: allArmors,
        equippedArmor: topArmor,
        maxHp,
        hp: maxHp,
      };
    });
  };

  const handleAdminUnlockAllSectors = () => {
    applyAdminPower('Los 5 Mundos (50 Sectores) y Modo Heroico desbloqueados.', (prev) => {
      const completed = { ...prev.completedLevels };
      for (let i = 1; i <= 50; i++) {
        if (!completed[i]) {
          completed[i] = { stars: 3, highscore: 1000 };
        }
      }
      return {
        ...prev,
        highestWorld: 5,
        highestLevel: 50,
        completedLevels: completed,
        heroicModeUnlocked: true,
      };
    });
  };

  const handleAdminFetchPlayers = async () => {
    setAdminActionMsg(null);
    setVerifySentMsg(null);
    const { emailVerified } = getAuthProviderInfo();
    if (!emailVerified) {
      setAdminActionMsg('Para listar jugadores en Firestore necesitas verificar tu correo electrónico (o entrar con Google).');
      return;
    }
    setPlayersBusy(true);
    try {
      const list = await listAllPlayersForAdmin();
      setPlayersList(list);
    } catch (err) {
      setAdminActionMsg(err instanceof Error ? err.message : 'No se pudo consultar la lista.');
    } finally {
      setPlayersBusy(false);
    }
  };

  const handleSendVerifyEmail = async () => {
    try {
      await sendVerificationEmailToCurrentUser();
      setVerifySentMsg('Correo de verificación enviado. Revisa tu bandeja de entrada y vuelve a iniciar sesión.');
    } catch (err) {
      setVerifySentMsg(err instanceof Error ? err.message : 'No se pudo enviar el correo.');
    }
  };

  const currentBreed = CAT_BREEDS.find((b) => b.id === appearance.breed);
  const { hasPassword, emailVerified } = getAuthProviderInfo();
  const isWidePanelTab = activeTab === 'account' || activeTab === 'admin';

  return (
    <div className="relative w-full h-full bg-slate-950 text-slate-100 overflow-hidden select-none animate-scene-reveal">
      {/* Dedicated Empty WebGL Mount Container */}
      <div
        ref={mountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Top Minimal Header */}
      <header className="relative z-10 flex items-center justify-between px-4 py-3 md:px-8 pointer-events-none">
        <div className="pointer-events-auto">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg md:text-2xl font-black font-cinzel tracking-wider text-purple-300">
              PERSONALIZACIÓN
            </h1>
            {isSupremeAdmin && (
              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                <Crown className="w-3 h-3" />
                <span>Admin Supremo</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            {inspectNotice} · Arrastra para rotar el modelo 3D
          </p>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={() => triggerStyleInspect('¡Posando y revisando estilo completo!')}
            className="px-3.5 py-2 rounded-xl bg-slate-900 border border-purple-500/60 hover:bg-slate-800 text-xs font-bold text-purple-200 flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden sm:inline">Revisar Estilo</span>
          </button>

          {!isFirstTime && onCancel && (
            <button
              onClick={onCancel}
              className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-slate-300 transition cursor-pointer"
            >
              Volver
            </button>
          )}
        </div>
      </header>

      {/* Bottom Unified Personalization Dock */}
      <div
        className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(980px,95vw)] bg-slate-950/94 border ${
          activeTab === 'admin' ? 'border-amber-500/50' : 'border-purple-500/40'
        } rounded-2xl p-3 md:p-4 shadow-2xl ${
          isWidePanelTab ? 'max-h-[76vh] overflow-y-auto' : ''
        }`}
      >
        {/* Category Tabs & Save Action */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-slate-800">
          <div className="flex flex-wrap items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('breed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'breed'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Raza</span>
            </button>

            <button
              onClick={() => setActiveTab('fur')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'fur'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Color de Pelo</span>
            </button>

            <button
              onClick={() => setActiveTab('eyes')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'eyes'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Ojos</span>
            </button>

            <button
              onClick={() => setActiveTab('accessory')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'accessory'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Accesorios</span>
            </button>

            <button
              onClick={() => setActiveTab('account')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'account'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserCog className="w-3.5 h-3.5" />
              <span>Cuenta y Progreso</span>
            </button>

            {isSupremeAdmin && (
              <button
                onClick={() => setActiveTab('admin')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow'
                    : 'bg-amber-950/60 text-amber-300 border border-amber-500/40 hover:bg-amber-900/70'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Modo Administrador</span>
              </button>
            )}
          </div>

          <button
            onClick={() => {
              soundEngine.playLevelUp();
              onSaveAppearance(appearance);
            }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white font-extrabold text-xs md:text-sm tracking-wide shadow-lg flex items-center gap-1.5 transition active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isFirstTime ? 'Guardar Gato y Comenzar' : 'Guardar Estilo 3D'}</span>
          </button>
        </div>

        {/* 1. BREED */}
        {activeTab === 'breed' && (
          <div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {CAT_BREEDS.map((b) => {
                const selected = appearance.breed === b.id;
                return (
                  <button
                    key={b.id}
                    onClick={() => handleBreedChange(b.id)}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      selected
                        ? 'bg-purple-950/90 border-purple-400 text-white shadow-md'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">{b.name}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">{b.tagline}</div>
                  </button>
                );
              })}
            </div>
            {currentBreed && (
              <div className="mt-2 text-[11px] text-slate-400">
                Raza activa: <span className="text-purple-300 font-semibold">{currentBreed.name}</span> — {currentBreed.tagline}
              </div>
            )}
          </div>
        )}

        {/* 2. FUR */}
        {activeTab === 'fur' && (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {CAT_FUR_PALETTES.map((pal) => {
              const selected = appearance.furColor === pal.primary;
              return (
                <button
                  key={pal.id}
                  onClick={() => handleFurChange(pal.primary, pal.secondary, pal.name)}
                  className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition cursor-pointer ${
                    selected
                      ? 'bg-purple-950/90 border-purple-400 text-white shadow-md'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full border border-white/30 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${pal.primary} 55%, ${pal.secondary} 100%)`,
                    }}
                  />
                  <span className="text-xs font-bold truncate">{pal.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 3. EYES */}
        {activeTab === 'eyes' && (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {CAT_EYE_COLORS.map((eye) => {
              const selected = appearance.eyeColor === eye.color;
              return (
                <button
                  key={eye.id}
                  onClick={() => handleEyeChange(eye.color, eye.name)}
                  className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition cursor-pointer ${
                    selected
                      ? 'bg-purple-950/90 border-purple-400 text-white shadow-md'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/40 shrink-0"
                    style={{
                      backgroundColor: eye.color,
                      boxShadow: `0 0 10px ${eye.color}`,
                    }}
                  />
                  <span className="text-xs font-bold truncate">{eye.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 4. ACCESSORIES */}
        {activeTab === 'accessory' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {CAT_ACCESSORIES.map((acc) => {
              const selected = appearance.accessory === acc.id;
              return (
                <button
                  key={acc.id}
                  onClick={() => handleAccessoryChange(acc.id, acc.name)}
                  className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                    selected
                      ? 'bg-purple-950/90 border-purple-400 text-white shadow-md'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{acc.name}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">{acc.description}</div>
                </button>
              );
            })}
          </div>
        )}

        {/* 5. ACCOUNT & PROGRESS RESET */}
        {activeTab === 'account' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Username Card */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-300 flex items-center gap-1.5 mb-2">
                  <UserCog className="w-3.5 h-3.5" />
                  <span>Nombre de Usuario</span>
                </h3>
                {authUser ? (
                  <form onSubmit={handleUsernameSubmit} className="space-y-2">
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={24}
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="Nuevo username"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-400"
                    />
                    <p className="text-[10px] text-slate-400">
                      3–24 caracteres (letras, números o _).
                    </p>
                    {usernameFeedback && (
                      <p
                        className={`text-[11px] font-medium ${
                          usernameFeedback.ok ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {usernameFeedback.text}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={usernameBusy}
                      className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
                    >
                      {usernameBusy ? 'Actualizando...' : 'Cambiar Nombre'}
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-400">
                    Inicia sesión con tu cuenta en la pantalla principal para personalizar tu nombre de usuario en la base de datos.
                  </p>
                )}
              </div>
            </div>

            {/* Password Card */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-300 flex items-center gap-1.5 mb-2">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{hasPassword ? 'Cambiar Contraseña' : 'Crear Contraseña'}</span>
                </h3>
                {authUser ? (
                  <form onSubmit={handlePasswordSubmit} className="space-y-2">
                    {hasPassword && (
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Contraseña actual"
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
                      />
                    )}
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nueva contraseña (mín. 6)"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirmar nueva contraseña"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
                    />
                    {passwordFeedback && (
                      <p
                        className={`text-[11px] font-medium ${
                          passwordFeedback.ok ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {passwordFeedback.text}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={passwordBusy}
                      className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
                    >
                      {passwordBusy
                        ? 'Guardando...'
                        : hasPassword
                        ? 'Actualizar Contraseña'
                        : 'Vincular Contraseña'}
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-400">
                    Las cuentas de invitado no tienen contraseña. Crea o inicia sesión con una cuenta para gestionarla.
                  </p>
                )}
              </div>
            </div>

            {/* Reset Progress Card */}
            <div className="bg-slate-900/90 border border-rose-900/50 rounded-xl p-3.5 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-300 flex items-center gap-1.5 mb-2">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset de Progreso</span>
                </h3>
                <p className="text-[11px] text-slate-400 leading-relaxed mb-2">
                  Reinicia tu nivel (Nv. 1), sectores desbloqueados (Sector 1), armas, armaduras, oro y almas.
                </p>
                <label className="flex items-center gap-2 text-[11px] text-slate-300 mb-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepAppearanceOnReset}
                    onChange={(e) => setKeepAppearanceOnReset(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-950 accent-purple-500"
                  />
                  <span>Conservar apariencia 3D actual</span>
                </label>
                {resetFeedback && (
                  <p className="text-[11px] text-emerald-400 font-semibold mb-2">{resetFeedback}</p>
                )}
              </div>

              {!confirmResetOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setResetFeedback(null);
                    setConfirmResetOpen(true);
                  }}
                  className="w-full py-2 rounded-lg bg-rose-950/80 border border-rose-500/60 hover:bg-rose-900 text-rose-200 text-xs font-bold transition cursor-pointer"
                >
                  Resetear Progreso
                </button>
              ) : (
                <div className="space-y-2 bg-rose-950/60 border border-rose-500/70 rounded-lg p-2.5">
                  <div className="text-[11px] font-bold text-rose-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span>¿Confirmas reiniciar todo tu avance?</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Sí, Resetear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(false)}
                      className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 6. SUPREME ADMIN MODE (Exclusively ngandres92@gmail.com + Passcode 9211) */}
        {activeTab === 'admin' && isSupremeAdmin && (
          <div>
            {!adminUnlocked ? (
              <form
                onSubmit={handleUnlockAdminMode}
                className="max-w-md mx-auto bg-slate-900/95 border border-amber-500/40 rounded-2xl p-4 text-center space-y-3"
              >
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black tracking-wide text-amber-300 uppercase">
                    Modo Administrador Supremo
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Cuenta verificada: <span className="text-slate-200 font-semibold">{authUser?.email}</span>.
                    Ingresa el código de autorización para desbloquear los controles supremos.
                  </p>
                </div>

                <input
                  type="password"
                  inputMode="numeric"
                  required
                  value={adminCodeInput}
                  onChange={(e) => setAdminCodeInput(e.target.value)}
                  placeholder="Código de acceso"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-amber-500/40 text-center text-sm tracking-widest text-white focus:outline-none focus:border-amber-400"
                />

                {adminCodeError && (
                  <div className="text-xs text-rose-400 font-medium">{adminCodeError}</div>
                )}

                <button
                  type="submit"
                  disabled={adminCodeBusy}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:brightness-110 disabled:opacity-50 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg transition cursor-pointer"
                >
                  {adminCodeBusy ? 'Verificando código...' : 'Desbloquear Modo Administrador'}
                </button>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-950/40 border border-amber-500/40 rounded-xl px-3.5 py-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-amber-300">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>MODO ADMINISTRADOR SUPREMO ACTIVO ({authUser?.email})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPickup(false);
                      setAdminActionMsg('Has salido del Modo Administrador. Todos tus valores anteriores han sido restaurados.');
                      onAdminLock();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-950/90 border border-rose-500/60 hover:bg-rose-900 text-[11px] font-bold text-rose-200 cursor-pointer transition"
                  >
                    Salir de Admin y Restaurar Valores
                  </button>
                </div>

                {adminActionMsg && (
                  <div className="px-3 py-2 rounded-lg bg-emerald-950/70 border border-emerald-500/50 text-xs text-emerald-300 font-semibold">
                    {adminActionMsg}
                  </div>
                )}

                {/* Quick Admin God Powers */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={handleAdminMaxLevel}
                    className="p-2.5 rounded-xl bg-slate-900 border border-amber-500/40 hover:bg-amber-950/60 text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5" />
                      <span>Nivel 100 Máximo</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Sube a Nv. 100 y restaura HP/Stamina al 100%
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleAdminResources}
                    className="p-2.5 rounded-xl bg-slate-900 border border-emerald-500/40 hover:bg-emerald-950/60 text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>+100k Oro y +5k Almas</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      También rellena 99 pociones de cada tipo
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleAdminFullArsenal}
                    className="p-2.5 rounded-xl bg-slate-900 border border-purple-500/40 hover:bg-purple-950/60 text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5" />
                      <span>Arsenal Completo +5</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Todas las armas y armaduras al máximo
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleAdminUnlockAllSectors}
                    className="p-2.5 rounded-xl bg-slate-900 border border-sky-500/40 hover:bg-sky-950/60 text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      <span>Abrir 50 Sectores</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Desbloquea los 5 Mundos y Modo Heroico
                    </div>
                  </button>
                </div>

                {/* Direct Sector / Boss Jump + Players DB View */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex flex-col gap-2">
                    <div className="text-xs font-bold text-slate-200">
                      Salto Directo a Sector o Jefe (1–50)
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={adminJumpSector}
                        onChange={(e) => setAdminJumpSector(Number(e.target.value))}
                        className="flex-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
                      >
                        {Array.from({ length: 50 }, (_, idx) => {
                          const lvl = idx + 1;
                          const worldId = Math.ceil(lvl / 10);
                          const boss = BOSSES_DATA.find((b) => b.level === lvl);
                          return (
                            <option key={lvl} value={lvl}>
                              M{worldId} · Sector {lvl}
                              {boss ? ` — ${boss.isWorldBoss ? 'JEFE' : 'Mini-Jefe'}: ${boss.name.split(',')[0]}` : ''}
                            </option>
                          );
                        })}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playLevelUp();
                          onAdminJumpToLevel(adminJumpSector);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Entrar</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-amber-400" />
                        <span>Base de Datos de Jugadores</span>
                      </span>
                      <button
                        type="button"
                        disabled={playersBusy}
                        onClick={handleAdminFetchPlayers}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-amber-300 cursor-pointer"
                      >
                        {playersBusy ? 'Cargando...' : 'Ver Jugadores'}
                      </button>
                    </div>

                    {!emailVerified && (
                      <div className="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
                        <span>Verifica tu correo o usa Google para listar cuentas en Firestore.</span>
                        <button
                          type="button"
                          onClick={handleSendVerifyEmail}
                          className="text-amber-300 underline font-semibold cursor-pointer"
                        >
                          Enviar verificación
                        </button>
                      </div>
                    )}

                    {verifySentMsg && (
                      <div className="text-[11px] text-emerald-400">{verifySentMsg}</div>
                    )}

                    {playersList && (
                      <div className="max-h-24 overflow-y-auto space-y-1 text-[11px]">
                        {playersList.map((pl) => (
                          <div
                            key={pl.uid}
                            className="flex items-center justify-between px-2 py-1 rounded bg-slate-950 border border-slate-800"
                          >
                            <span className="font-bold text-white truncate max-w-[120px]">
                              {pl.username}
                            </span>
                            <span className="text-emerald-400 font-mono">Nv.{pl.level}</span>
                            <span className="text-purple-300 font-mono">S.{pl.highestLevel}</span>
                            <span className="text-amber-400 font-mono">{pl.gold.toLocaleString()} Oro</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
