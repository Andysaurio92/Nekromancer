import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOSSES_DATA } from './data';
import { createTartaroModel } from './models3d';
import { ProceduralTextureLibrary } from './textures3d';
import { CatAppearance, PlayerStats, WorldConfig } from './types';

export type HubNpcKey = 'barnaby' | 'nyx' | 'bigotes' | 'orion';

export interface HubLandmark {
  id: string;
  kind: 'level' | 'shop' | 'customizer' | 'story' | 'enchant' | 'alchemy' | 'dojo';
  label: string;
  subtitle: string;
  npcKey?: HubNpcKey;
  npcName?: string;
  npcRole?: string;
  levelNumber?: number;
  isLocked?: boolean;
  isBoss?: boolean;
  isMiniBoss?: boolean;
  isCompleted?: boolean;
  isCurrentTarget?: boolean;
  stars?: number;
  x: number;
  z: number;
  radius: number;
}

export const HUB_NPC_DIALOGUES: Record<HubNpcKey, string[]> = {
  barnaby: [
    '«Mis ojos no ven la luz del sol, pero por el olor de la pólvora sé exactamente qué calibre necesitas hoy.»',
    '«Los gorilas de Wukong blindaron sus patrullas. Pasa por mi banco de forja y sube tu arma a +5 antes de cruzar el Gran Portal.»',
    '«Cada placa y cañón de mi puesto fue rescatado de los talleres imperiales. Acero rebelde contra la tiranía simia.»',
    '«Combina una buena armadura felina con un sello de Nyx: sin defensa no hay dios felino que resista al jefe del sector.»',
  ],
  nyx: [
    '«Las almas que arrebatas en batalla susurran en mi altar. Tráemelas y forjaré Flama, Hielo o Tormenta en tu arma.»',
    '«Ningún arma conserva magia antigua por defecto; solo las almas purificadas deciden el poder elemental que despiertas.»',
    '«Congela a los generales con Hielo o absorbe vitalidad con Vampirismo de Almas. Todo sello puede ascender hasta Grado III.»',
    '«¿Quieres cambiar de elemento? Purifico las runas de cualquier arma sin costo alguno para que experimentes libremente.»',
  ],
  bigotes: [
    '«¡Salud al cien por cien y frascos sellados al vacío! Un guerrero del Inframundo jamás entra herido al Gran Portal.»',
    '«Destilé tres elixires tácticos: [1] Regeneración, [2] Frenesí letal y [3] Agilidad con Dash infinito sin estamina.»',
    '«Consejo clínico: si quedas atrapado en hielo criogénico, ejecuta un Dash felino para romper el cristal al instante.»',
    '«Mis bigotes detectan venenos ácidos y magma a kilómetros. Nunca salgas sin reservas de pociones en tu cinturón.»',
  ],
  orion: [
    '«Fuerza sin disciplina es solo ruido. En mi Dojo perfeccionás tus técnicas [E] y [R] y reducirás cada enfriamiento.»',
    '«Tengo un expediente completo con las debilidades y ataques especiales de cada Mini-Jefe y Jefe de Mundo.»',
    '«Cada sesión de entrenamiento eleva tu nivel base, otorgando más HP máximo y mayor potencia en todas tus armas.»',
    '«Cuando el Gran Portal apunte a un Jefe de Mundo, estudia su patrón en el Dojo antes de dar el paso decisivo.»',
  ],
};

interface OpenWorld3DProps {
  world: WorldConfig;
  stats: PlayerStats;
  selectedPortalLevel?: number;
  appearance?: CatAppearance;
  paused?: boolean;
  moveInputRef: React.MutableRefObject<{ x: number; y: number }>;
  onProximityChange: (landmark: HubLandmark | null) => void;
  onActivateLandmark: (landmark: HubLandmark) => void;
}

const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();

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

function drawCanvasStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  filled: boolean
) {
  const innerR = outerR * 0.44;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.8)';
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function makePortalLabelTexture(
  title: string,
  subtitle: string,
  accentColor: string,
  stars: number,
  locked: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 172;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = locked ? 'rgba(15, 23, 42, 0.9)' : 'rgba(9, 12, 24, 0.94)';
  ctx.beginPath();
  ctx.roundRect(14, 14, canvas.width - 28, canvas.height - 28, 22);
  ctx.fill();

  ctx.strokeStyle = locked ? '#475569' : accentColor;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = locked ? '#94a3b8' : '#f8fafc';
  ctx.font = '800 30px Outfit, sans-serif';
  ctx.fillText(title, canvas.width / 2, 62);

  ctx.fillStyle = locked ? '#64748b' : accentColor;
  ctx.font = '700 21px Outfit, sans-serif';
  ctx.fillText(subtitle, canvas.width / 2, 100);

  if (!locked && stars > 0) {
    const startX = canvas.width / 2 - 34;
    for (let s = 0; s < 3; s++) {
      drawCanvasStar(ctx, startX + s * 34, 130, 11, s < stars);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function resolveWorldTargetLevel(
  worldId: number,
  stats: PlayerStats,
  requestedLevel?: number
): number {
  const startLvl = (worldId - 1) * 10 + 1;
  const endLvl = startLvl + 9;
  const maxUnlockedInWorld = Math.min(endLvl, Math.max(startLvl, stats.highestLevel));
  if (
    requestedLevel !== undefined &&
    requestedLevel >= startLvl &&
    requestedLevel <= endLvl &&
    requestedLevel <= stats.highestLevel
  ) {
    return requestedLevel;
  }
  return maxUnlockedInWorld;
}

export function buildWorldLandmarks(
  worldId: number,
  stats: PlayerStats,
  selectedPortalLevel?: number
): HubLandmark[] {
  const targetLvl = resolveWorldTargetLevel(worldId, stats, selectedPortalLevel);
  const isUnlocked = stats.highestLevel >= targetLvl;
  const boss = BOSSES_DATA.find((b) => b.level === targetLvl);
  const isWorldBoss = Boolean(boss && boss.isWorldBoss);
  const isMiniBoss = Boolean(boss && !boss.isWorldBoss);
  const stars = stats.completedLevels[targetLvl]?.stars || 0;
  const isCompleted = stars > 0;
  const isCurrentTarget = targetLvl === stats.highestLevel;

  // Symmetric Gran Plaza Layout: all shops, NPCs & monuments face forward (+Z), Gran Portal at the back center (0, -12.5)
  return [
    {
      id: 'npc_shop',
      kind: 'shop',
      npcKey: 'barnaby',
      npcName: 'El Contrabandista Barnaby',
      npcRole: 'Armero & Topo Rebelde',
      label: 'TIENDA DE BARNABY',
      subtitle: 'Armas, Armaduras y Mejoras',
      x: -9.5,
      z: 4.5,
      radius: 2.6,
    },
    {
      id: 'npc_dojo',
      kind: 'dojo',
      npcKey: 'orion',
      npcName: 'Maestro Orion',
      npcRole: 'Estratega de la Resistencia',
      label: 'DOJO DEL MAESTRO ORION',
      subtitle: 'Habilidades, EXP y Jefes',
      x: -9.5,
      z: -4.2,
      radius: 2.6,
    },
    {
      id: 'npc_enchant',
      kind: 'enchant',
      npcKey: 'nyx',
      npcName: 'Nyx, Tejedora de Almas',
      npcRole: 'Maestra de Encantamientos',
      label: 'MESA DE ENCANTAMIENTOS',
      subtitle: 'Sellos de Flama, Hielo y Más',
      x: 9.5,
      z: 4.5,
      radius: 2.6,
    },
    {
      id: 'npc_alchemy',
      kind: 'alchemy',
      npcKey: 'bigotes',
      npcName: 'Dr. Bigotes',
      npcRole: 'Alquimista y Médico Felino',
      label: 'BOTICA DEL DR. BIGOTES',
      subtitle: 'Curación Total y Pociones',
      x: 9.5,
      z: -4.2,
      radius: 2.6,
    },
    {
      id: 'shrine_style',
      kind: 'customizer',
      label: 'ALTAR DE PERSONALIZACIÓN',
      subtitle: 'Apariencia 3D, Cuenta y Progreso',
      x: -5.2,
      z: -8.6,
      radius: 2.4,
    },
    {
      id: 'monolith_story',
      kind: 'story',
      label: 'MONOLITO DEL ORIGEN',
      subtitle: 'Repetir Cinemática',
      x: 5.2,
      z: -8.6,
      radius: 2.3,
    },
    {
      id: 'portal_deploy',
      kind: 'level',
      label: isWorldBoss
        ? `PORTAL AL JEFE · SECTOR ${targetLvl}`
        : isMiniBoss
        ? `PORTAL MINI-JEFE · SECTOR ${targetLvl}`
        : `GRAN PORTAL · SECTOR ${targetLvl}`,
      subtitle: !isUnlocked
        ? 'Sector Bloqueado'
        : boss
        ? `${boss.name.split(',')[0]} · ${isCurrentTarget ? 'Objetivo Actual' : 'Listo'}`
        : isCurrentTarget
        ? 'Nivel Correspondiente · Siguiente Objetivo'
        : isCompleted
        ? 'Nivel Completado · Repetir'
        : 'Listo para Desplegar',
      levelNumber: targetLvl,
      isLocked: !isUnlocked,
      isBoss: isWorldBoss,
      isMiniBoss,
      isCompleted,
      isCurrentTarget,
      stars,
      x: 0,
      z: -12.5,
      radius: 4.0,
    },
  ];
}

interface HubNpcRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  rightArm: THREE.Group;
  propGroup?: THREE.Object3D;
}

function createUniqueHubNpc(kind: HubNpcKey, texLib: ProceduralTextureLibrary): HubNpcRig {
  const group = new THREE.Group();
  const headGroup = new THREE.Group();
  const rightArm = new THREE.Group();
  let propGroup: THREE.Object3D | undefined;

  if (kind === 'barnaby') {
    const furPair = texLib.getFurPair('#6d3d1d', '#9e6835');
    const tunicPair = texLib.getTunicFabricPair('#45230e', '#f59e0b');
    const apronPair = texLib.getLeatherBootPair('#29180d', '#f59e0b');
    const metalPair = texLib.getBrushedMetalPair('#475569', '#94a3b8');
    const goldPair = texLib.getArmorPlatePair('#b45309', '#f59e0b', 'gilded');
    const leatherMat = new THREE.MeshStandardMaterial({
      map: furPair.map,
      normalMap: furPair.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.62,
    });
    const tunicMat = new THREE.MeshStandardMaterial({
      map: tunicPair.map,
      normalMap: tunicPair.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.56,
    });
    const apronMat = new THREE.MeshStandardMaterial({
      map: apronPair.map,
      normalMap: apronPair.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.42,
      metalness: 0.28,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      map: metalPair.map,
      normalMap: metalPair.normalMap,
      roughness: 0.28,
      metalness: 0.84,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      map: goldPair.map,
      normalMap: goldPair.normalMap,
      color: 0xf59e0b,
      roughness: 0.22,
      metalness: 0.9,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.65,
      roughness: 0.1,
    });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.38, 12), apronMat);
    legs.position.y = 0.19;
    legs.castShadow = true;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.62, 14), tunicMat);
    torso.position.y = 0.68;
    torso.castShadow = true;

    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.48), apronMat);
    apron.position.set(0.28, 0.62, 0);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.44), steelMat);
    pack.position.set(-0.34, 0.74, 0);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 10), brassMat);
    tank.position.set(-0.38, 0.88, 0.14);

    headGroup.position.set(0.02, 1.18, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), leatherMat);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 10), leatherMat);
    snout.rotation.z = -Math.PI / 2;
    snout.position.set(0.26, -0.04, 0);
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.32 })
    );
    nose.position.set(0.36, -0.04, 0);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.285, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      brassMat
    );
    helmet.position.y = 0.04;

    const goggleRimL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 12), brassMat);
    goggleRimL.rotation.z = Math.PI / 2;
    goggleRimL.position.set(0.22, 0.06, 0.1);
    const goggleRimR = goggleRimL.clone();
    goggleRimR.position.z = -0.1;
    const goggleGlassL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), lensMat);
    goggleGlassL.position.set(0.26, 0.06, 0.1);
    const goggleGlassR = goggleGlassL.clone();
    goggleGlassR.position.z = -0.1;
    headGroup.add(head, snout, nose, helmet, goggleRimL, goggleRimR, goggleGlassL, goggleGlassR);

    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.28, 6, 10), leatherMat);
    armL.position.set(0.04, 0.72, 0.4);
    armL.rotation.x = 0.25;

    rightArm.position.set(0.04, 0.82, -0.4);
    const armRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.28, 6, 10), leatherMat);
    armRMesh.position.set(0.14, -0.06, 0);
    armRMesh.rotation.z = Math.PI / 3;
    const wrenchHandle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), steelMat);
    wrenchHandle.position.set(0.34, 0.12, 0);
    wrenchHandle.rotation.z = 0.5;
    const wrenchHead = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 12, Math.PI * 1.45), brassMat);
    wrenchHead.position.set(0.54, 0.34, 0);
    rightArm.add(armRMesh, wrenchHandle, wrenchHead);

    group.add(legs, torso, apron, pack, tank, headGroup, armL, rightArm);
  } else if (kind === 'nyx') {
    const robePair = texLib.getRuneClothPair('#3b0764', '#e879f9');
    const shawlPair = texLib.getTunicFabricPair('#4c1d95', '#22d3ee');
    const furPair = texLib.getFurPair('#1e1b4b', '#6d28d9');
    const carbonPair = texLib.getWeaponCarbonPair('#0f172a', '#1e293b');
    const robeMat = new THREE.MeshStandardMaterial({
      map: robePair.map,
      normalMap: robePair.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.4,
      metalness: 0.3,
    });
    const shawlMat = new THREE.MeshStandardMaterial({
      map: shawlPair.map,
      normalMap: shawlPair.normalMap,
      roughness: 0.48,
      metalness: 0.22,
    });
    const furMat = new THREE.MeshStandardMaterial({
      map: furPair.map,
      normalMap: furPair.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.56,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.92 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.1,
      roughness: 0.1,
    });

    const robeSkirt = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 16), robeMat);
    robeSkirt.position.y = 0.475;
    robeSkirt.castShadow = true;

    const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.32, 12), shawlMat);
    shoulders.position.y = 0.96;

    headGroup.position.set(0, 1.28, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), furMat);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.1 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), eyeMat);
    eyeL.position.set(0.19, 0.02, 0.08);
    const eyeR = eyeL.clone();
    eyeR.position.z = -0.08;

    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.05, 18), robeMat);
    hatBrim.position.y = 0.15;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.06, 16), goldMat);
    hatBand.position.y = 0.19;
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.56, 14), robeMat);
    hatCone.position.set(-0.04, 0.45, 0);
    hatCone.rotation.z = 0.14;
    headGroup.add(head, eyeL, eyeR, hatBrim, hatBand, hatCone);

    rightArm.position.set(0.12, 0.88, -0.36);
    const staffShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 1.65, 8),
      new THREE.MeshStandardMaterial({
        map: carbonPair.map,
        normalMap: carbonPair.normalMap,
        metalness: 0.8,
        roughness: 0.26,
      })
    );
    staffShaft.position.set(0.2, 0.05, 0);
    const staffGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), crystalMat);
    staffGem.position.set(0.2, 1.0, 0);
    rightArm.add(staffShaft, staffGem);

    const tomeGroup = new THREE.Group();
    tomeGroup.position.set(0.22, 1.1, 0.52);
    const coverL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.3), robeMat);
    coverL.rotation.z = -0.35;
    coverL.position.x = -0.1;
    const coverR = coverL.clone();
    coverR.rotation.z = 0.35;
    coverR.position.x = 0.1;
    const pageGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.02, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xe879f9, emissiveIntensity: 1.3 })
    );
    tomeGroup.add(coverL, coverR, pageGlow);
    propGroup = tomeGroup;

    group.add(robeSkirt, shoulders, headGroup, rightArm, tomeGroup);
  } else if (kind === 'bigotes') {
    const coatPair = texLib.getTunicFabricPair('#f8fafc', '#10b981');
    const beltPair = texLib.getLeatherBootPair('#064e3b', '#34d399');
    const furPair = texLib.getFurPair('#e2e8f0', '#ffffff');
    const coatMat = new THREE.MeshStandardMaterial({
      map: coatPair.map,
      normalMap: coatPair.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.48,
    });
    const furMat = new THREE.MeshStandardMaterial({
      map: furPair.map,
      normalMap: furPair.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.58,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      map: beltPair.map,
      normalMap: beltPair.normalMap,
      roughness: 0.38,
      metalness: 0.25,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.9 });
    const vialMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.9,
      roughness: 0.14,
    });

    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.35, 0.92, 14), coatMat);
    coat.position.y = 0.46;
    coat.castShadow = true;

    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.3), trimMat);
    lapel.position.set(0.25, 0.56, 0);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.32, 0.09, 14), trimMat);
    belt.position.y = 0.54;
    for (const vz of [-0.18, 0, 0.18]) {
      const miniVial = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 8), vialMat);
      miniVial.position.set(0.3, 0.54, vz);
      group.add(miniVial);
    }

    headGroup.position.set(0, 1.14, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), furMat);
    const earGeo = new THREE.ConeGeometry(0.075, 0.19, 6);
    const earL = new THREE.Mesh(earGeo, furMat);
    earL.position.set(0, 0.24, 0.12);
    const earR = earL.clone();
    earR.position.z = -0.12;

    const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    for (const side of [-1, 1]) {
      const wTop = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.28), whiskerMat);
      wTop.position.set(0.19, -0.04, side * 0.18);
      wTop.rotation.x = side * 0.18;
      headGroup.add(wTop);
    }

    const specL = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 8, 16), goldMat);
    specL.rotation.y = Math.PI / 2;
    specL.position.set(0.22, 0.04, 0.08);
    const specR = specL.clone();
    specR.position.z = -0.08;
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.4 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eyeL.position.set(0.2, 0.04, 0.08);
    const eyeR = eyeL.clone();
    eyeR.position.z = -0.08;
    headGroup.add(head, earL, earR, specL, specR, eyeL, eyeR);

    rightArm.position.set(0.08, 0.82, -0.34);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 6, 10), coatMat);
    armMesh.position.set(0.14, -0.04, 0);
    armMesh.rotation.z = Math.PI / 3;
    const flaskBulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), vialMat);
    flaskBulb.position.set(0.32, 0.08, 0);
    const flaskNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.14, 10), coatMat);
    flaskNeck.position.set(0.32, 0.22, 0);
    rightArm.add(armMesh, flaskBulb, flaskNeck);
    propGroup = flaskBulb;

    group.add(coat, lapel, belt, headGroup, rightArm);
  } else {
    const giFabricPair = texLib.getTunicFabricPair('#0f172a', '#e11d48');
    const giPair = texLib.getArmorPlatePair('#0f172a', '#1e3a5f', 'cyber');
    const furPair = texLib.getFurPair('#1e293b', '#64748b');
    const bladePair = texLib.getDamascusBladePair('#38bdf8', '#e0f2fe');
    const giBodyMat = new THREE.MeshStandardMaterial({
      map: giFabricPair.map,
      normalMap: giFabricPair.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.48,
      metalness: 0.22,
    });
    const giMat = new THREE.MeshStandardMaterial({
      map: giPair.map,
      normalMap: giPair.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.3,
      metalness: 0.72,
    });
    const furMat = new THREE.MeshStandardMaterial({
      map: furPair.map,
      normalMap: furPair.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.56,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0x9f1239,
      emissiveIntensity: 0.55,
      roughness: 0.42,
    });
    const bladeMat = new THREE.MeshStandardMaterial({
      map: bladePair.map,
      normalMap: bladePair.normalMap,
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.25,
      metalness: 0.9,
      roughness: 0.16,
    });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.42, 12), giBodyMat);
    legs.position.y = 0.21;
    legs.castShadow = true;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.58, 12), giBodyMat);
    torso.position.y = 0.7;
    torso.castShadow = true;

    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 12), crimsonMat);
    sash.position.y = 0.48;

    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.24), giMat);
    pauldronL.position.set(0, 0.96, 0.34);
    pauldronL.rotation.x = 0.25;
    const pauldronR = pauldronL.clone();
    pauldronR.position.z = -0.34;
    pauldronR.rotation.x = -0.25;

    for (const dir of [-1, 1]) {
      const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 1.35, 8), bladeMat);
      scabbard.position.set(-0.28, 0.88, 0);
      scabbard.rotation.x = dir * 0.55;
      group.add(scabbard);
    }

    headGroup.position.set(0, 1.18, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), furMat);
    const earGeo = new THREE.ConeGeometry(0.075, 0.2, 6);
    const earL = new THREE.Mesh(earGeo, furMat);
    earL.position.set(0, 0.24, 0.13);
    const earR = earL.clone();
    earR.position.z = -0.13;

    const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.238, 0.08, 16), crimsonMat);
    headband.position.y = 0.08;
    const ribbon1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.03), crimsonMat);
    ribbon1.position.set(-0.3, 0.02, 0.06);
    ribbon1.rotation.z = 0.35;
    const ribbon2 = ribbon1.clone();
    ribbon2.position.z = -0.06;
    ribbon2.rotation.z = 0.5;

    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.9 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    eyeL.position.set(0.2, 0.01, 0.08);
    const eyeR = eyeL.clone();
    eyeR.position.z = -0.08;
    headGroup.add(head, earL, earR, headband, ribbon1, ribbon2, eyeL, eyeR);

    rightArm.position.set(0.08, 0.84, -0.34);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 6, 10), furMat);
    armMesh.position.set(0.14, -0.06, 0);
    armMesh.rotation.z = Math.PI / 3.2;
    const katana = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 0.025), bladeMat);
    katana.position.set(0.45, 0.12, 0);
    katana.rotation.z = 0.4;
    rightArm.add(armMesh, katana);

    group.add(legs, torso, sash, pauldronL, pauldronR, headGroup, rightArm);
  }

  return { group, headGroup, rightArm, propGroup };
}

interface PlazaCitizenRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  shadowMesh: THREE.Mesh;
}

interface WalkingPlazaNpc {
  rig: PlazaCitizenRig;
  waypoints: [number, number][];
  wpIdx: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  pauseTimer: number;
  phase: number;
}

function createPlazaCitizenNpc(
  variant: {
    furHex: string;
    furHiHex: string;
    tunicHex: string;
    trimHex: string;
    eyeHex: number;
    hatKind: 'hood' | 'beret' | 'helm' | 'none';
    hasLantern?: boolean;
  },
  texLib: ProceduralTextureLibrary
): PlazaCitizenRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const furPair = texLib.getFurPair(variant.furHex, variant.furHiHex);
  const tunicPair = texLib.getTunicFabricPair(variant.tunicHex, variant.trimHex);
  const bootPair = texLib.getLeatherBootPair('#2b1509', variant.trimHex);

  const furMat = new THREE.MeshStandardMaterial({
    map: furPair.map,
    normalMap: furPair.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.62,
  });
  const tunicMat = new THREE.MeshStandardMaterial({
    map: tunicPair.map,
    normalMap: tunicPair.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.54,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    map: bootPair.map,
    normalMap: bootPair.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.48,
    metalness: 0.18,
  });

  // Ground contact shadow
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.78),
    new THREE.MeshBasicMaterial({
      map: texLib.getContactShadowTexture(),
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.022;
  group.add(shadowMesh);

  const legGeo = new THREE.CapsuleGeometry(0.068, 0.22, 6, 10);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(0, 0.4, 0.12);
  const lLegM = new THREE.Mesh(legGeo, furMat);
  lLegM.position.y = -0.18;
  lLegM.castShadow = true;
  const lBoot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), bootMat);
  lBoot.scale.set(1.25, 0.7, 1.0);
  lBoot.position.set(0.03, -0.34, 0);
  leftLeg.add(lLegM, lBoot);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0, 0.4, -0.12);
  const rLegM = new THREE.Mesh(legGeo, furMat);
  rLegM.position.y = -0.18;
  rLegM.castShadow = true;
  const rBoot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), bootMat);
  rBoot.scale.set(1.25, 0.7, 1.0);
  rBoot.position.set(0.03, -0.34, 0);
  rightLeg.add(rLegM, rBoot);
  bodyGroup.add(rightLeg);

  // Articulated Cat Villager/Scout Torso
  const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.26, 0.56, 14), tunicMat);
  tunic.position.y = 0.66;
  tunic.castShadow = true;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.225, 0.075, 14), bootMat);
  belt.position.y = 0.52;
  bodyGroup.add(tunic, belt);

  // Tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-0.2, 0.48, 0);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.18, 0.08, 0.04),
    new THREE.Vector3(-0.32, 0.28, -0.03),
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.038, 6, false), furMat);
  tailGroup.add(tailMesh);
  bodyGroup.add(tailGroup);

  // Head + Cat Ears + Hat/Hood Variant
  const headGroup = new THREE.Group();
  headGroup.position.set(0.02, 1.06, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), furMat);
  head.castShadow = true;
  const earGeo = new THREE.ConeGeometry(0.065, 0.17, 6);
  const earL = new THREE.Mesh(earGeo, furMat);
  earL.position.set(0, 0.21, 0.11);
  earL.rotation.x = 0.22;
  const earR = earL.clone();
  earR.position.z = -0.11;
  earR.rotation.x = -0.22;

  const eyeMat = new THREE.MeshStandardMaterial({
    color: variant.eyeHex,
    emissive: variant.eyeHex,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
  eyeL.position.set(0.17, 0.03, 0.075);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.075;
  headGroup.add(head, earL, earR, eyeL, eyeR);

  if (variant.hatKind === 'hood') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.36, 12), tunicMat);
    hood.position.set(-0.04, 0.18, 0);
    hood.rotation.z = 0.28;
    headGroup.add(hood);
  } else if (variant.hatKind === 'beret') {
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.08, 14), tunicMat);
    beret.position.set(-0.02, 0.2, 0);
    beret.rotation.z = 0.18;
    headGroup.add(beret);
  } else if (variant.hatKind === 'helm') {
    const steelPair = texLib.getBrushedMetalPair('#475569', '#94a3b8');
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({
        map: steelPair.map,
        normalMap: steelPair.normalMap,
        metalness: 0.85,
        roughness: 0.24,
      })
    );
    helm.position.y = 0.03;
    headGroup.add(helm);
  }
  bodyGroup.add(headGroup);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.056, 0.22, 6, 8);
  const leftArm = new THREE.Group();
  leftArm.position.set(0.02, 0.86, 0.24);
  const lArmM = new THREE.Mesh(armGeo, furMat);
  lArmM.position.y = -0.14;
  leftArm.add(lArmM);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.02, 0.86, -0.24);
  const rArmM = new THREE.Mesh(armGeo, furMat);
  rArmM.position.y = -0.14;
  rightArm.add(rArmM);

  if (variant.hasLantern) {
    const lanternOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({
        color: variant.eyeHex,
        emissive: variant.eyeHex,
        emissiveIntensity: 1.8,
      })
    );
    lanternOrb.position.set(0.14, -0.28, 0);
    rightArm.add(lanternOrb);
  }
  bodyGroup.add(rightArm);

  return { group, bodyGroup, leftLeg, rightLeg, leftArm, rightArm, headGroup, tailGroup, shadowMesh };
}

export const OpenWorld3D: React.FC<OpenWorld3DProps> = ({
  world,
  stats,
  selectedPortalLevel,
  appearance,
  paused = false,
  moveInputRef,
  onProximityChange,
  onActivateLandmark,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const latestCallbacks = useRef({ onProximityChange, onActivateLandmark });
  latestCallbacks.current = { onProximityChange, onActivateLandmark };

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Player spawns at the southern plaza entrance facing north (-Z) toward the Gran Portal
  const playerPosRef = useRef({
    x: 0,
    z: 7.5,
    facingYaw: Math.PI / 2,
    targetX: null as number | null,
    targetZ: null as number | null,
    pendingLandmark: null as HubLandmark | null,
  });

  const sceneDataRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    texLib: ProceduralTextureLibrary;
    envGroup: THREE.Group;
    catGroup: THREE.Group;
    playerRig: ReturnType<typeof createTartaroModel>;
    playerShadow: THREE.Mesh;
    playerLight: THREE.PointLight;
    dirLight: THREE.DirectionalLight;
    animatedRings: THREE.Object3D[];
    npcActors: { rig: HubNpcRig; baseY: number; phase: number; kind: HubNpcKey }[];
    walkingNpcs: WalkingPlazaNpc[];
    critterActors: { group: THREE.Object3D; homeX: number; homeZ: number; radius: number; speed: number; phase: number }[];
    clickableMeshes: { mesh: THREE.Object3D; landmark: HubLandmark }[];
    ambientPoints: THREE.Points | null;
    landmarks: HubLandmark[];
    lastProximityId: string | null;
    disposeObject3D: (obj: THREE.Object3D) => void;
    labelTextures: THREE.CanvasTexture[];
  } | null>(null);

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
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = !isSw;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 175);
    camera.position.set(0, 10.2, 21.3);
    camera.lookAt(0, 1.3, -1.5);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.78;

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const texLib = new ProceduralTextureLibrary(isSw ? 1 : Math.min(8, maxAniso));

    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.76);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.5);
    dirLight.position.set(8, 22, 16);
    dirLight.castShadow = !isSw;
    dirLight.shadow.mapSize.set(1024, 1024);
    const d = 22;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0006;
    scene.add(dirLight);
    scene.add(dirLight.target);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.58);
    rimLight.position.set(-10, 12, -18);
    scene.add(rimLight);

    const playerLight = new THREE.PointLight(0xa855f7, 2.4, 9);
    playerLight.position.set(0, 1.85, 8.2);
    scene.add(playerLight);

    const envGroup = new THREE.Group();
    scene.add(envGroup);

    const catGroup = new THREE.Group();
    scene.add(catGroup);

    const playerRig = createTartaroModel(texLib, stats.equippedWeapon, appearance);
    catGroup.add(playerRig.root);

    const playerShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.9),
      new THREE.MeshBasicMaterial({
        map: texLib.getContactShadowTexture(),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    playerShadow.rotation.x = -Math.PI / 2;
    playerShadow.position.y = 0.025;
    scene.add(playerShadow);

    const disposeObject3D = (obj: THREE.Object3D) => {
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh || child instanceof THREE.Points) {
          geos.add(child.geometry);
          const list = Array.isArray(child.material) ? child.material : [child.material];
          list.forEach((m) => mats.add(m));
        } else if (child instanceof THREE.Sprite) {
          mats.add(child.material);
        }
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    };

    sceneDataRef.current = {
      scene,
      camera,
      texLib,
      envGroup,
      catGroup,
      playerRig,
      playerShadow,
      playerLight,
      dirLight,
      animatedRings: [],
      npcActors: [],
      walkingNpcs: [],
      critterActors: [],
      clickableMeshes: [],
      ambientPoints: null,
      landmarks: [],
      lastProximityId: null,
      disposeObject3D,
      labelTextures: [],
    };

    const keys = { up: false, down: false, left: false, right: false };
    const clearMovementKeys = () => {
      keys.up = false;
      keys.down = false;
      keys.left = false;
      keys.right = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) {
        clearMovementKeys();
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') keys.up = true;
      if (k === 's' || k === 'arrowdown') keys.down = true;
      if (k === 'a' || k === 'arrowleft') keys.left = true;
      if (k === 'd' || k === 'arrowright') keys.right = true;
      if (k === 'e' || k === 'enter') {
        const sData = sceneDataRef.current;
        if (sData?.lastProximityId) {
          const found = sData.landmarks.find((l) => l.id === sData.lastProximityId);
          if (found) latestCallbacks.current.onActivateLandmark(found);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') keys.up = false;
      if (k === 's' || k === 'arrowdown') keys.down = false;
      if (k === 'a' || k === 'arrowleft') keys.left = false;
      if (k === 'd' || k === 'arrowright') keys.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearMovementKeys);

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = Math.max(1, mountRef.current.clientWidth);
      const h = Math.max(1, mountRef.current.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);

      const sData = sceneDataRef.current;
      if (!sData) return;

      for (const item of sData.clickableMeshes) {
        const hits = _raycaster.intersectObject(item.mesh, true);
        if (hits.length > 0) {
          const p = playerPosRef.current;
          const dist = Math.hypot(p.x - item.landmark.x, p.z - item.landmark.z);
          if (dist <= item.landmark.radius + 1.4) {
            latestCallbacks.current.onActivateLandmark(item.landmark);
          } else {
            p.targetX = item.landmark.x;
            p.targetZ = item.landmark.z;
            p.pendingLandmark = item.landmark;
          }
          return;
        }
      }

      if (_raycaster.ray.intersectPlane(_groundPlane, _hitPoint)) {
        const clampedX = Math.max(-15.5, Math.min(15.5, _hitPoint.x));
        const clampedZ = Math.max(-13.5, Math.min(10.5, _hitPoint.z));
        playerPosRef.current.targetX = clampedX;
        playerPosRef.current.targetZ = clampedZ;
        playerPosRef.current.pendingLandmark = null;
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let camSmoothX = 0;
    let camSmoothZ = 21.3;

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

      const sData = sceneDataRef.current;
      const p = playerPosRef.current;
      if (sData) {
        if (pausedRef.current) {
          clearMovementKeys();
          p.targetX = null;
          p.targetZ = null;
          p.pendingLandmark = null;
        }

        let mx = pausedRef.current ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + moveInputRef.current.x;
        let mz = pausedRef.current ? 0 : (keys.down ? 1 : 0) - (keys.up ? 1 : 0) + moveInputRef.current.y;

        if (Math.abs(mx) > 0.05 || Math.abs(mz) > 0.05) {
          p.targetX = null;
          p.targetZ = null;
          p.pendingLandmark = null;
        } else if (!pausedRef.current && p.targetX !== null && p.targetZ !== null) {
          const dx = p.targetX - p.x;
          const dz = p.targetZ - p.z;
          const dLen = Math.hypot(dx, dz);
          if (dLen > 0.45) {
            mx = dx / dLen;
            mz = dz / dLen;
          } else {
            const pending = p.pendingLandmark;
            p.targetX = null;
            p.targetZ = null;
            p.pendingLandmark = null;
            if (pending) {
              latestCallbacks.current.onActivateLandmark(pending);
            }
          }
        }

        const mag = Math.hypot(mx, mz);
        const speed = 7.6;
        if (mag > 0.05) {
          const nx = mx / Math.max(1, mag);
          const nz = mz / Math.max(1, mag);
          p.x = Math.max(-15.5, Math.min(15.5, p.x + nx * speed * dt));
          p.z = Math.max(-13.5, Math.min(10.5, p.z + nz * speed * dt));
          const targetYaw = Math.atan2(-nz, nx);
          let diff = targetYaw - p.facingYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.facingYaw += diff * Math.min(1, dt * 12);
        }

        const rig = sData.playerRig;
        rig.root.position.set(p.x, 0, p.z);
        rig.root.rotation.y = p.facingYaw;

        if (mag > 0.08) {
          const swing = Math.sin(elapsed * 13);
          rig.leftLeg.rotation.z = swing * 0.65;
          rig.rightLeg.rotation.z = -swing * 0.65;
          rig.leftArm.rotation.z = -swing * 0.4;
          rig.rightArm.rotation.z = swing * 0.25;
          rig.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 13)) * 0.08;
        } else {
          rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0, 10, dt);
          rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0, 10, dt);
          rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0, 10, dt);
          rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0, 10, dt);
          rig.bodyGroup.position.y = Math.sin(elapsed * 2.8) * 0.025;
        }
        if (rig.tailGroup) {
          rig.tailGroup.rotation.y = Math.sin(elapsed * (mag > 0.08 ? 9 : 3.5)) * 0.35;
        }

        sData.playerShadow.position.set(p.x, 0.025, p.z);
        sData.playerLight.position.set(p.x, 1.85, p.z + 0.9);
        sData.dirLight.position.set(p.x * 0.5 + 8, 22, p.z * 0.4 + 14);
        sData.dirLight.target.position.set(p.x * 0.5, 0, p.z * 0.4 - 2);

        // Grand Plaza frontal symmetric camera framing
        camSmoothX = THREE.MathUtils.damp(camSmoothX, p.x * 0.55, 5.5, dt);
        camSmoothZ = THREE.MathUtils.damp(camSmoothZ, p.z + 13.8, 5.5, dt);
        camera.position.set(camSmoothX, 10.2, camSmoothZ);
        camera.lookAt(camSmoothX * 0.75, 1.3, p.z * 0.45 - 3.8);

        for (let i = 0; i < sData.animatedRings.length; i++) {
          const r = sData.animatedRings[i];
          r.rotation.z = elapsed * (i % 2 === 0 ? 0.9 : -0.7);
          r.rotation.y = elapsed * (i % 2 === 0 ? 0.55 : -0.45);
        }

        // Distinct idle animations for each Unique Shop NPC facing the player (+Z)
        for (let i = 0; i < sData.npcActors.length; i++) {
          const npc = sData.npcActors[i];
          const t = elapsed + npc.phase;
          if (npc.kind === 'nyx') {
            npc.rig.group.position.y = npc.baseY + 0.08 + Math.sin(t * 2.4) * 0.08;
            if (npc.rig.propGroup) {
              npc.rig.propGroup.position.y = 1.1 + Math.sin(t * 3.1) * 0.1;
              npc.rig.propGroup.rotation.y = t * 0.9;
            }
          } else if (npc.kind === 'barnaby') {
            npc.rig.group.position.y = npc.baseY + Math.sin(t * 2.6) * 0.03;
            npc.rig.rightArm.rotation.z = Math.sin(t * 3.4) * 0.25;
            npc.rig.headGroup.rotation.y = Math.sin(t * 1.4) * 0.28;
          } else if (npc.kind === 'bigotes') {
            npc.rig.group.position.y = npc.baseY + Math.sin(t * 2.5) * 0.035;
            npc.rig.rightArm.rotation.z = Math.sin(t * 4.2) * 0.18;
            npc.rig.headGroup.rotation.y = Math.sin(t * 1.6) * 0.22;
          } else {
            npc.rig.group.position.y = npc.baseY + Math.sin(t * 2.1) * 0.025;
            npc.rig.headGroup.rotation.y = Math.sin(t * 1.1) * 0.2;
            npc.rig.rightArm.rotation.z = Math.sin(t * 2.2) * 0.1;
          }
        }

        for (let i = 0; i < sData.critterActors.length; i++) {
          const c = sData.critterActors[i];
          const ang = elapsed * c.speed + c.phase;
          const nx = c.homeX + Math.cos(ang) * c.radius;
          const nz = c.homeZ + Math.sin(ang) * c.radius;
          c.group.position.set(nx, Math.abs(Math.sin(elapsed * 5.2 + c.phase)) * 0.16, nz);
          c.group.rotation.y = -ang + Math.PI / 2;
        }

        // Animated patrolling citizen NPCs strolling along the Gran Plaza avenues
        for (let i = 0; i < sData.walkingNpcs.length; i++) {
          const w = sData.walkingNpcs[i];
          if (w.pauseTimer > 0) {
            w.pauseTimer -= dt;
            w.rig.leftLeg.rotation.z = THREE.MathUtils.damp(w.rig.leftLeg.rotation.z, 0, 8, dt);
            w.rig.rightLeg.rotation.z = THREE.MathUtils.damp(w.rig.rightLeg.rotation.z, 0, 8, dt);
            w.rig.leftArm.rotation.z = THREE.MathUtils.damp(w.rig.leftArm.rotation.z, 0, 8, dt);
            w.rig.rightArm.rotation.z = THREE.MathUtils.damp(w.rig.rightArm.rotation.z, 0, 8, dt);
            w.rig.bodyGroup.position.y = Math.sin(elapsed * 2.4 + w.phase) * 0.018;
            w.rig.headGroup.rotation.y = Math.sin(elapsed * 1.4 + w.phase) * 0.28;
          } else {
            const [tx, tz] = w.waypoints[w.wpIdx];
            const dx = tx - w.x;
            const dz = tz - w.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.28) {
              w.wpIdx = (w.wpIdx + 1) % w.waypoints.length;
              w.pauseTimer = (w.wpIdx % 2 === 0) ? 1.1 : 0.25;
            } else {
              const vx = (dx / dist) * w.speed;
              const vz = (dz / dist) * w.speed;
              w.x += vx * dt;
              w.z += vz * dt;
              const targetYaw = Math.atan2(-vz, vx);
              let diff = targetYaw - w.yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              w.yaw += diff * Math.min(1, dt * 8);

              const stride = Math.sin(elapsed * 7.8 + w.phase);
              w.rig.leftLeg.rotation.z = stride * 0.55;
              w.rig.rightLeg.rotation.z = -stride * 0.55;
              w.rig.leftArm.rotation.z = -stride * 0.36;
              w.rig.rightArm.rotation.z = stride * 0.36;
              w.rig.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 7.8 + w.phase)) * 0.045;
              w.rig.headGroup.rotation.y = Math.sin(elapsed * 2.1 + w.phase) * 0.1;
            }
          }
          w.rig.group.position.set(w.x, 0, w.z);
          w.rig.bodyGroup.rotation.y = w.yaw;
          w.rig.tailGroup.rotation.y = Math.sin(elapsed * 3.8 + w.phase) * 0.32;
        }

        if (sData.ambientPoints) {
          const posAttr = sData.ambientPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < arr.length; i += 3) {
            if (world.id === 2 || world.id === 4) {
              arr[i + 1] += dt * 1.4;
              if (arr[i + 1] > 14) arr[i + 1] = 0.2;
            } else {
              arr[i + 1] -= dt * (world.id === 1 ? 7.5 : 2.2);
              if (arr[i + 1] < 0) arr[i + 1] = 14;
            }
          }
          posAttr.needsUpdate = true;
        }

        let nearest: HubLandmark | null = null;
        let bestDist = Infinity;
        for (const lm of sData.landmarks) {
          const d = Math.hypot(p.x - lm.x, p.z - lm.z);
          if (d <= lm.radius && d < bestDist) {
            bestDist = d;
            nearest = lm;
          }
        }
        const nextProxId = nearest?.id ?? null;
        if (nextProxId !== sData.lastProximityId) {
          sData.lastProximityId = nextProxId;
          latestCallbacks.current.onProximityChange(nearest);
        }
      }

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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearMovementKeys);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);

      if (sceneDataRef.current) {
        sceneDataRef.current.labelTextures.forEach((t) => t.dispose());
        disposeObject3D(sceneDataRef.current.envGroup);
        disposeObject3D(sceneDataRef.current.catGroup);
        if (sceneDataRef.current.ambientPoints) {
          disposeObject3D(sceneDataRef.current.ambientPoints);
        }
      }
      texLib.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      sceneDataRef.current = null;
    };
  }, []);

  useEffect(() => {
    const sData = sceneDataRef.current;
    if (!sData) return;
    sData.catGroup.remove(sData.playerRig.root);
    sData.disposeObject3D(sData.playerRig.root);
    const nextRig = createTartaroModel(sData.texLib, stats.equippedWeapon, appearance);
    sData.catGroup.add(nextRig.root);
    sData.playerRig = nextRig;
  }, [appearance, stats.equippedWeapon]);

  useEffect(() => {
    const sData = sceneDataRef.current;
    if (!sData) return;

    while (sData.envGroup.children.length > 0) {
      const ch = sData.envGroup.children[0];
      sData.envGroup.remove(ch);
      sData.disposeObject3D(ch);
    }
    sData.labelTextures.forEach((t) => t.dispose());
    sData.labelTextures = [];
    sData.animatedRings = [];
    sData.npcActors = [];
    sData.walkingNpcs = [];
    sData.critterActors = [];
    sData.clickableMeshes = [];
    sData.lastProximityId = null;

    const skyMap: Record<number, number> = {
      1: 0x0b1120,
      2: 0x260906,
      3: 0x061d12,
      4: 0x100824,
      5: 0x352207,
    };
    const bgHex = skyMap[world.id] ?? 0x0b1120;
    sData.scene.background = new THREE.Color(bgHex);
    sData.scene.fog = new THREE.FogExp2(bgHex, world.id === 5 ? 0.011 : 0.0145);

    // ------------------------------------------------------------------
    // THEMED 3D PLAZA PANORAMIC SKY & DISTANT WORLD MONUMENTS
    // ------------------------------------------------------------------
    const skyPanoTex = sData.texLib.getWorldSkyPanoramaTexture(world.id);
    const skyBackdropDome = new THREE.Mesh(
      new THREE.CylinderGeometry(64, 64, 44, 32, 1, true),
      new THREE.MeshBasicMaterial({
        map: skyPanoTex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      })
    );
    skyBackdropDome.position.set(0, 12, -10);
    sData.envGroup.add(skyBackdropDome);

    const wTex = sData.texLib.getWorldTextures(world.id);
    const groundMat = new THREE.MeshStandardMaterial({
      map: wTex.groundMap,
      normalMap: wTex.groundNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: wTex.groundRoughnessMap,
      emissiveMap: wTex.groundEmissiveMap ?? null,
      emissive: wTex.groundEmissiveMap ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveIntensity: wTex.groundEmissiveMap ? (world.id === 2 || world.id === 4 ? 0.9 : 0.6) : 0,
      roughness: world.id === 5 ? 0.32 : 0.68,
      metalness: world.id === 4 ? 0.48 : 0.16,
    });

    // Main Gran Plaza Floor Platform
    const ground = new THREE.Mesh(new THREE.BoxGeometry(44, 1.5, 36), groundMat);
    ground.position.set(0, -0.75, -1.5);
    ground.receiveShadow = true;
    sData.envGroup.add(ground);

    const accentHex =
      world.id === 1
        ? 0x38bdf8
        : world.id === 2
        ? 0xf97316
        : world.id === 3
        ? 0x34d399
        : world.id === 4
        ? 0xa855f7
        : 0xfacc15;

    // Cohesive Gran Plaza Paving: Main Avenue + Cross Promenades + Central Medallion
    const avenueMat = new THREE.MeshStandardMaterial({
      map: wTex.platformMap,
      normalMap: wTex.platformNormalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.36,
      metalness: world.id === 4 ? 0.68 : 0.28,
    });

    // North-South Grand Processional Avenue toward the Gran Portal
    const mainAvenue = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.06, 23.0), avenueMat);
    mainAvenue.position.set(0, 0.012, -1.0);
    mainAvenue.receiveShadow = true;
    sData.envGroup.add(mainAvenue);

    // Front & Rear Cross-Walkways linking Left and Right Promenade Shops
    const frontCross = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.055, 2.8), avenueMat);
    frontCross.position.set(0, 0.01, 4.5);
    frontCross.receiveShadow = true;

    const rearCross = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.055, 2.8), avenueMat);
    rearCross.position.set(0, 0.01, -4.2);
    rearCross.receiveShadow = true;
    sData.envGroup.add(frontCross, rearCross);

    // Central Emblematic Plaza Medallion
    const medallionMat = new THREE.MeshStandardMaterial({
      map: wTex.plazaMap,
      normalMap: wTex.plazaNormalMap,
      emissiveMap: wTex.plazaEmissiveMap,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.3,
      metalness: world.id === 5 ? 0.35 : 0.55,
    });
    const centralMedallion = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.35, 0.05, 36), medallionMat);
    centralMedallion.position.set(0, 0.028, 0.25);
    centralMedallion.receiveShadow = true;
    sData.envGroup.add(centralMedallion);

    // World-Themed Symmetric Perimeters (Back z = -17.2, West x = -16.8, East x = +16.8)
    if (world.id === 1) {
      const steelPair = sData.texLib.getBrushedMetalPair('#334155', '#1e293b');
      const rustPair = sData.texLib.getArmorPlatePair('#7c2d12', '#451a03', 'hazard');
      const steelMat = new THREE.MeshStandardMaterial({
        map: steelPair.map,
        normalMap: steelPair.normalMap,
        roughness: 0.44,
        metalness: 0.76,
      });
      const rustMat = new THREE.MeshStandardMaterial({
        map: rustPair.map,
        normalMap: rustPair.normalMap,
        roughness: 0.56,
        metalness: 0.52,
      });
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      // Distant Industrial Skyscraper Refinery Skyline + Giant Smokestacks behind Plaza
      for (const fx of [-24, -14, -4, 6, 16, 25]) {
        const fH = 12 + (Math.abs(fx * 3) % 10);
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(5.2, fH, 4.4),
          Math.abs(fx) > 15 ? steelMat : rustMat
        );
        tower.position.set(fx, fH * 0.5 - 3, -32 - (Math.abs(fx) % 7));
        const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 5.5, 10), steelMat);
        chimney.position.set(fx + 1.1, fH - 0.5, tower.position.z);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), bulbMat);
        beacon.position.set(fx + 1.1, fH + 2.4, tower.position.z);
        sData.envGroup.add(tower, chimney, beacon);
      }

      // Back backdrop containers + industrial lamps
      for (const bx of [-14, -7.5, 7.5, 14]) {
        const container = new THREE.Mesh(
          new THREE.BoxGeometry(4.0, 2.8, 2.4),
          Math.abs(bx) > 10 ? steelMat : rustMat
        );
        container.position.set(bx, 1.4, -17.0);
        container.castShadow = true;
        sData.envGroup.add(container);
      }
      // Symmetric West & East factory wings + streetlamps
      for (const side of [-1, 1]) {
        for (const sz of [-11, -0.5, 8.5]) {
          const stack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, 3.8), sz < 0 ? steelMat : rustMat);
          stack.position.set(side * 16.8, 1.6, sz);
          stack.castShadow = true;

          const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.4, 8), steelMat);
          lampPole.position.set(side * 14.2, 2.2, sz + 2.1);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), bulbMat);
          bulb.position.set(side * 14.2, 4.4, sz + 2.1);
          sData.envGroup.add(stack, lampPole, bulb);
        }
      }
    } else if (world.id === 2) {
      const lavaMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 1.55,
        roughness: 0.2,
      });
      // Magma moat behind and flanking the volcanic plaza
      const backLava = new THREE.Mesh(new THREE.PlaneGeometry(76, 22), lavaMat);
      backLava.rotation.x = -Math.PI / 2;
      backLava.position.set(0, -0.42, -26);
      sData.envGroup.add(backLava);

      const basaltPair = sData.texLib.getVolcanicRockPair('#291515', '#f97316');
      const basaltMat = new THREE.MeshStandardMaterial({
        map: basaltPair.map,
        normalMap: basaltPair.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughness: 0.78,
        metalness: 0.2,
      });

      // Massive Erupting Volcanic Caldera & Flanking Peaks behind the Plaza
      const megaVolcano = new THREE.Mesh(new THREE.ConeGeometry(14, 17, 9, 1, true), basaltMat);
      megaVolcano.position.set(0, 6.2, -39);
      const calderaGlow = new THREE.Mesh(new THREE.CircleGeometry(4.2, 18), lavaMat);
      calderaGlow.rotation.x = -Math.PI / 2;
      calderaGlow.position.set(0, 13.8, -39);
      const lavaFall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 13.5, 0.8), lavaMat);
      lavaFall.position.set(0, 6.5, -31.8);
      lavaFall.rotation.x = -0.35;
      sData.envGroup.add(megaVolcano, calderaGlow, lavaFall);
      for (const vx of [-18, -11, 11, 18]) {
        const subPeak = new THREE.Mesh(new THREE.ConeGeometry(7.2, 11.5, 7), basaltMat);
        subPeak.position.set(vx, 4.2, -34 - Math.abs(vx) * 0.2);
        sData.envGroup.add(subPeak);
      }

      for (const bx of [-14, -8, 8, 14]) {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(1.15, 5.4, 6), basaltMat);
        spire.position.set(bx, 2.5, -16.8);
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), lavaMat);
        crystal.position.set(bx * 0.85, 1.0, -14.8);
        sData.envGroup.add(spire, crystal);
      }
      for (const side of [-1, 1]) {
        for (const sz of [-11, -0.5, 8.5]) {
          const spire = new THREE.Mesh(new THREE.ConeGeometry(1.05, 4.8, 6), basaltMat);
          spire.position.set(side * 16.5, 2.3, sz);
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), lavaMat);
          crystal.position.set(side * 14.5, 0.9, sz + 1.8);
          sData.envGroup.add(spire, crystal);
        }
      }
    } else if (world.id === 3) {
      const concPair = sData.texLib.getConcreteRuinPair('#2e3d34', '#34d399');
      const mossPair = sData.texLib.getFurPair('#15803d', '#22c55e');
      const woodTrunkPair = sData.texLib.getWoodPlankPair('#3f220c', '#241205');
      const concMat = new THREE.MeshStandardMaterial({
        map: concPair.map,
        normalMap: concPair.normalMap,
        roughness: 0.78,
      });
      const mossMat = new THREE.MeshStandardMaterial({
        map: mossPair.map,
        normalMap: mossPair.normalMap,
        roughness: 0.86,
      });
      const trunkMat = new THREE.MeshStandardMaterial({
        map: woodTrunkPair.map,
        normalMap: woodTrunkPair.normalMap,
        roughness: 0.82,
      });
      const acidMat = new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x16a34a,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      });

      // Distant Ancient Jungle Temple Ziggurat & Colossal Canopy Trees
      for (let tier = 0; tier < 4; tier++) {
        const tw = 15 - tier * 3.1;
        const step = new THREE.Mesh(new THREE.BoxGeometry(tw, 2.4, tw * 0.75), concMat);
        step.position.set(0, tier * 2.4 + 0.5, -36);
        sData.envGroup.add(step);
      }
      const templeShrine = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), acidMat);
      templeShrine.position.set(0, 11.2, -36);
      sData.animatedRings.push(templeShrine);
      sData.envGroup.add(templeShrine);

      for (const tx of [-22, -13, 13, 22]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, 15, 10), trunkMat);
        trunk.position.set(tx, 6, -32);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 1), mossMat);
        crown.position.set(tx, 14.2, -32);
        sData.envGroup.add(trunk, crown);
      }

      for (const bx of [-14, -8, 8, 14]) {
        const ruin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.2, 2.0), concMat);
        ruin.position.set(bx, 2.6, -16.8);
        const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 1), mossMat);
        canopy.position.set(bx, 5.5, -16.6);
        const pool = new THREE.Mesh(new THREE.CircleGeometry(1.2, 18), acidMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(bx * 0.85, 0.03, -14.2);
        sData.envGroup.add(ruin, canopy, pool);
      }
      for (const side of [-1, 1]) {
        for (const sz of [-10.5, 0, 8.5]) {
          const ruin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.6, 1.8), concMat);
          ruin.position.set(side * 16.5, 2.3, sz);
          const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), mossMat);
          canopy.position.set(side * 16.5, 4.9, sz);
          sData.envGroup.add(ruin, canopy);
        }
      }
    } else if (world.id === 4) {
      const alloyPair = sData.texLib.getArmorPlatePair('#1e1b4b', '#312e81', 'cyber');
      const alloyMat = new THREE.MeshStandardMaterial({
        map: alloyPair.map,
        normalMap: alloyPair.normalMap,
        roughness: 0.26,
        metalness: 0.88,
      });
      const neonMat = new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x9333ea,
        emissiveIntensity: 1.6,
        roughness: 0.15,
      });
      const cyanNeonMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.8,
        roughness: 0.12,
      });

      // Distant Cyber-Citadel Megastructures + Holographic Orbital Ring
      for (const cx of [-22, -12, 0, 12, 22]) {
        const h = cx === 0 ? 22 : 14 + (Math.abs(cx) % 7);
        const skyScraper = new THREE.Mesh(new THREE.BoxGeometry(4.5, h, 4.2), alloyMat);
        skyScraper.position.set(cx, h * 0.5 - 3, cx === 0 ? -38 : -33);
        const holoBand = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.45, 4.45), cx % 12 === 0 ? cyanNeonMat : neonMat);
        holoBand.position.set(cx, h * 0.62, skyScraper.position.z);
        sData.envGroup.add(skyScraper, holoBand);
      }
      const holoOrbit = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.18, 10, 48), cyanNeonMat);
      holoOrbit.position.set(0, 13.5, -36);
      holoOrbit.rotation.x = Math.PI / 2.6;
      sData.animatedRings.push(holoOrbit);
      sData.envGroup.add(holoOrbit);

      for (const bx of [-14, -8, 8, 14]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.3, 5.8, 1.3), alloyMat);
        pylon.position.set(bx, 2.9, -16.8);
        const band = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.3, 1.42), neonMat);
        band.position.set(bx, 4.0, -16.8);
        sData.envGroup.add(pylon, band);
      }
      for (const side of [-1, 1]) {
        for (const sz of [-10.5, 0, 8.5]) {
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.2, 1.2), alloyMat);
          pylon.position.set(side * 16.4, 2.6, sz);
          const band = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.28, 1.32), neonMat);
          band.position.set(side * 16.4, 3.6, sz);
          sData.envGroup.add(pylon, band);
        }
      }
    } else {
      const marblePair = sData.texLib.getMarbleVeinedPair('#fef3c7', '#d97706');
      const goldPair = sData.texLib.getArmorPlatePair('#b45309', '#f59e0b', 'gilded');
      const marbleMat = new THREE.MeshStandardMaterial({
        map: marblePair.map,
        normalMap: marblePair.normalMap,
        roughness: 0.22,
        metalness: 0.22,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        map: goldPair.map,
        normalMap: goldPair.normalMap,
        color: 0xfacc15,
        roughness: 0.18,
        metalness: 0.92,
        emissive: 0x92400e,
        emissiveIntensity: 0.28,
      });
      const cloudMat = new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        roughness: 0.9,
        transparent: true,
        opacity: 0.62,
      });

      // Distant Floating Olympus Marble Parthenon + Sun Halo
      const skyBase = new THREE.Mesh(new THREE.CylinderGeometry(11, 6, 4, 12), marbleMat);
      skyBase.position.set(0, 7.5, -36);
      const templeRoof = new THREE.Mesh(new THREE.ConeGeometry(8.5, 3.8, 4), goldMat);
      templeRoof.rotation.y = Math.PI / 4;
      templeRoof.position.set(0, 15.2, -36);
      sData.envGroup.add(skyBase, templeRoof);
      for (const tx of [-5.5, -2, 2, 5.5]) {
        const tCol = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5.2, 12), marbleMat);
        tCol.position.set(tx, 11.4, -33.5);
        sData.envGroup.add(tCol);
      }
      const sunRing = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.22, 10, 42), goldMat);
      sunRing.position.set(0, 13.8, -38);
      sData.animatedRings.push(sunRing);
      sData.envGroup.add(sunRing);

      for (const bx of [-14, -8, 8, 14]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 6.2, 14), marbleMat);
        col.position.set(bx, 3.1, -16.6);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 1.45), goldMat);
        cap.position.set(bx, 6.2, -16.6);
        const cloud = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 10), cloudMat);
        cloud.scale.set(1.8, 0.45, 1.2);
        cloud.position.set(bx, -0.5, -19.5);
        sData.envGroup.add(col, cap, cloud);
      }
      for (const side of [-1, 1]) {
        for (const sz of [-10.5, 0, 8.5]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.54, 5.6, 14), marbleMat);
          col.position.set(side * 16.4, 2.8, sz);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.38, 1.3), goldMat);
          cap.position.set(side * 16.4, 5.6, sz);
          sData.envGroup.add(col, cap);
        }
      }
    }

    // Symmetric Courtyard Lantern Watchtowers & Supply Crates flanking Plaza Entrance
    const cratePair = sData.texLib.getWoodPlankPair('#6b3412', '#3f1e08');
    const towerPair = sData.texLib.getBrushedMetalPair('#1e293b', '#334155');
    const crateMat = new THREE.MeshStandardMaterial({
      map: cratePair.map,
      normalMap: cratePair.normalMap,
      roughness: 0.68,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: towerPair.map,
      normalMap: towerPair.normalMap,
      roughness: 0.38,
      metalness: 0.72,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 1.45,
    });
    const towerSpots: [number, number][] = [
      [-13.5, 9.2],
      [13.5, 9.2],
      [-13.5, -9.2],
      [13.5, -9.2],
    ];
    towerSpots.forEach(([sx, sz], s) => {
      const watchtower = new THREE.Group();
      watchtower.position.set(sx, 0, sz);
      const basePost = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 3.6, 8), towerMat);
      basePost.position.y = 1.8;
      basePost.castShadow = true;
      const lanternTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), beaconMat);
      lanternTop.position.y = 4.05;
      sData.animatedRings.push(lanternTop);
      watchtower.add(basePost, lanternTop);
      sData.envGroup.add(watchtower);

      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.8, 0.85), crateMat);
      crate.position.set(sx + (sx < 0 ? 1.15 : -1.15), 0.4, sz * 0.92);
      crate.rotation.y = s * 0.4;
      crate.castShadow = true;
      sData.envGroup.add(crate);
    });

    // Friendly Rescued Animals roaming happily around the Plaza
    const critterFurPair = sData.texLib.getFurPair('#e2e8f0', '#ffffff');
    const critterConfigs = [
      { homeX: -4.8, homeZ: 2.8, radius: 1.4, speed: 0.65, color: 0xe2e8f0, earH: 0.28 },
      { homeX: 4.8, homeZ: 2.8, radius: 1.5, speed: 0.55, color: 0xf59e0b, earH: 0.14 },
      { homeX: -4.8, homeZ: -2.5, radius: 1.4, speed: 0.7, color: 0x38bdf8, earH: 0.12 },
      { homeX: 4.8, homeZ: -2.5, radius: 1.4, speed: 0.6, color: 0xfef3c7, earH: 0.26 },
    ];
    critterConfigs.forEach((cfg, idx) => {
      const critter = new THREE.Group();
      const cMat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        normalMap: critterFurPair.normalMap,
        roughness: 0.6,
      });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), cMat);
      body.position.y = 0.24;
      body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), cMat);
      head.position.set(0.16, 0.42, 0);
      const earGeo = new THREE.ConeGeometry(0.05, cfg.earH, 6);
      const earL = new THREE.Mesh(earGeo, cMat);
      earL.position.set(0.14, 0.58, 0.08);
      const earR = earL.clone();
      earR.position.z = -0.08;
      critter.add(body, head, earL, earR);
      critter.position.set(cfg.homeX, 0, cfg.homeZ);
      sData.envGroup.add(critter);
      sData.critterActors.push({
        group: critter,
        homeX: cfg.homeX,
        homeZ: cfg.homeZ,
        radius: cfg.radius,
        speed: cfg.speed,
        phase: idx * 1.7,
      });
    });

    // Build Interactive Gran Plaza Landmarks (all facing +Z forward, Gran Portal centered in back)
    const landmarks = buildWorldLandmarks(world.id, stats, selectedPortalLevel);
    sData.landmarks = landmarks;

    for (const lm of landmarks) {
      const group = new THREE.Group();
      group.position.set(lm.x, 0, lm.z);

      let ringColor = accentHex;
      if (lm.kind === 'shop') ringColor = 0xf59e0b;
      else if (lm.kind === 'enchant') ringColor = 0xc026d3;
      else if (lm.kind === 'alchemy') ringColor = 0x10b981;
      else if (lm.kind === 'dojo') ringColor = 0x38bdf8;
      else if (lm.kind === 'customizer') ringColor = 0xd946ef;
      else if (lm.kind === 'story') ringColor = 0x60a5fa;
      else if (lm.isLocked) ringColor = 0x475569;
      else if (lm.isBoss) ringColor = 0xfacc15;
      else if (lm.isMiniBoss) ringColor = 0xe879f9;
      else if (lm.isCurrentTarget) ringColor = 0x22d3ee;
      else if (lm.isCompleted) ringColor = 0x10b981;

      if (lm.kind === 'shop') {
        // Upgraded Armory Facade, Striped Awning Canopy, Signboard & Barnaby IN FRONT (+Z)
        const facadePair = sData.texLib.getShopFacadePair('shop', '#f59e0b');
        const awningPair = sData.texLib.getShopAwningPair('#7c2d12', '#f59e0b');
        const woodPair = sData.texLib.getWoodPlankPair('#78350f', '#451a03');
        const anvilPair = sData.texLib.getBrushedMetalPair('#334155', '#94a3b8');

        const backWall = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 2.35, 0.36),
          new THREE.MeshStandardMaterial({
            map: facadePair.map,
            normalMap: facadePair.normalMap,
            normalScale: new THREE.Vector2(1.0, 1.0),
            roughness: 0.46,
            metalness: 0.42,
          })
        );
        backWall.position.set(0, 1.18, -2.28);
        backWall.castShadow = true;

        const counter = new THREE.Mesh(
          new THREE.BoxGeometry(2.85, 1.05, 1.25),
          new THREE.MeshStandardMaterial({
            map: woodPair.map,
            normalMap: woodPair.normalMap,
            normalScale: new THREE.Vector2(0.95, 0.95),
            roughness: 0.54,
          })
        );
        counter.position.set(0, 0.525, -1.55);
        counter.castShadow = true;

        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(3.35, 0.36, 2.15),
          new THREE.MeshStandardMaterial({
            map: awningPair.map,
            normalMap: awningPair.normalMap,
            normalScale: new THREE.Vector2(0.9, 0.9),
            roughness: 0.62,
          })
        );
        canopy.rotation.x = 0.14;
        canopy.position.set(0, 2.46, -1.52);

        const signTex = sData.texLib.getShopSignTexture('ARMERÍA', 'FORJA REBELDE', '#f59e0b');
        const signboard = new THREE.Mesh(
          new THREE.PlaneGeometry(2.2, 0.68),
          new THREE.MeshBasicMaterial({ map: signTex })
        );
        signboard.position.set(0, 2.86, -0.58);

        const anvil = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.52, 0.44),
          new THREE.MeshStandardMaterial({
            map: anvilPair.map,
            normalMap: anvilPair.normalMap,
            metalness: 0.88,
            roughness: 0.24,
          })
        );
        anvil.position.set(-1.42, 0.26, -0.75);

        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 12, 10),
          new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.9 })
        );
        lantern.position.set(1.22, 1.72, -1.0);

        const barnabyRig = createUniqueHubNpc('barnaby', sData.texLib);
        barnabyRig.group.position.set(0, 0, 0.55);
        barnabyRig.group.rotation.y = -Math.PI / 2;
        sData.npcActors.push({ rig: barnabyRig, baseY: 0, phase: 0.4, kind: 'barnaby' });
        group.add(backWall, counter, canopy, signboard, anvil, lantern, barnabyRig.group);
      } else if (lm.kind === 'enchant') {
        // Arcane Slate Backdrop Arch, Runic Altar, Crystal & Nyx IN FRONT (+Z)
        const facadePair = sData.texLib.getShopFacadePair('enchant', '#e879f9');
        const altarPair = sData.texLib.getRuneClothPair('#1e1b4b', '#c026d3');
        const backdropArch = new THREE.Mesh(
          new THREE.BoxGeometry(3.1, 2.45, 0.34),
          new THREE.MeshStandardMaterial({
            map: facadePair.map,
            normalMap: facadePair.normalMap,
            normalScale: new THREE.Vector2(1.0, 1.0),
            roughness: 0.35,
            metalness: 0.55,
          })
        );
        backdropArch.position.set(0, 1.22, -2.28);
        backdropArch.castShadow = true;

        const signTex = sData.texLib.getShopSignTexture('ALTAR ARCANO', 'ENCANTAMIENTOS', '#e879f9');
        const signboard = new THREE.Mesh(
          new THREE.PlaneGeometry(2.25, 0.68),
          new THREE.MeshBasicMaterial({ map: signTex })
        );
        signboard.position.set(0, 2.75, -1.98);

        const tableBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 1.18, 1.08, 8),
          new THREE.MeshStandardMaterial({
            map: altarPair.map,
            normalMap: altarPair.normalMap,
            normalScale: new THREE.Vector2(0.95, 0.95),
            roughness: 0.3,
            metalness: 0.74,
          })
        );
        tableBase.position.set(0, 0.54, -1.55);
        tableBase.castShadow = true;

        const soulCrystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45, 0),
          new THREE.MeshStandardMaterial({
            color: 0xe879f9,
            emissive: 0xc026d3,
            emissiveIntensity: 2.1,
            roughness: 0.14,
          })
        );
        soulCrystal.position.set(0, 1.8, -1.55);

        const runeRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.06, 10, 28),
          new THREE.MeshStandardMaterial({
            color: 0x22d3ee,
            emissive: 0x06b6d4,
            emissiveIntensity: 1.8,
          })
        );
        runeRing.position.set(0, 1.8, -1.55);
        sData.animatedRings.push(soulCrystal, runeRing);

        const nyxRig = createUniqueHubNpc('nyx', sData.texLib);
        nyxRig.group.position.set(0, 0, 0.55);
        nyxRig.group.rotation.y = -Math.PI / 2;
        sData.npcActors.push({ rig: nyxRig, baseY: 0, phase: 1.2, kind: 'nyx' });
        group.add(backdropArch, signboard, tableBase, soulCrystal, runeRing, nyxRig.group);
      } else if (lm.kind === 'alchemy') {
        // Apothecary Glazed Cabinet Wall, Striped Awning, Cauldron & Dr. Bigotes IN FRONT (+Z)
        const facadePair = sData.texLib.getShopFacadePair('alchemy', '#34d399');
        const awningPair = sData.texLib.getShopAwningPair('#064e3b', '#34d399');
        const ironPair = sData.texLib.getBrushedMetalPair('#1e293b', '#475569');

        const backCabinet = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 2.35, 0.42),
          new THREE.MeshStandardMaterial({
            map: facadePair.map,
            normalMap: facadePair.normalMap,
            normalScale: new THREE.Vector2(1.0, 1.0),
            roughness: 0.32,
            metalness: 0.25,
          })
        );
        backCabinet.position.set(0, 1.18, -2.24);
        backCabinet.castShadow = true;

        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(3.35, 0.34, 1.95),
          new THREE.MeshStandardMaterial({
            map: awningPair.map,
            normalMap: awningPair.normalMap,
            roughness: 0.58,
          })
        );
        awning.rotation.x = 0.14;
        awning.position.set(0, 2.46, -1.52);

        const signTex = sData.texLib.getShopSignTexture('BOTICA VITAL', 'ELIXIRES Y CURA', '#34d399');
        const signboard = new THREE.Mesh(
          new THREE.PlaneGeometry(2.2, 0.68),
          new THREE.MeshBasicMaterial({ map: signTex })
        );
        signboard.position.set(0, 2.86, -0.68);

        const cauldron = new THREE.Mesh(
          new THREE.CylinderGeometry(0.78, 0.58, 0.94, 16),
          new THREE.MeshStandardMaterial({
            map: ironPair.map,
            normalMap: ironPair.normalMap,
            roughness: 0.32,
            metalness: 0.82,
          })
        );
        cauldron.position.set(0, 0.47, -1.55);
        cauldron.castShadow = true;

        const brew = new THREE.Mesh(
          new THREE.CircleGeometry(0.68, 18),
          new THREE.MeshStandardMaterial({
            color: 0x34d399,
            emissive: 0x10b981,
            emissiveIntensity: 2.0,
          })
        );
        brew.rotation.x = -Math.PI / 2;
        brew.position.set(0, 0.96, -1.55);

        const elixirOrb = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 10),
          new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x10b981, emissiveIntensity: 1.75 })
        );
        elixirOrb.position.set(0, 1.68, -1.55);
        sData.animatedRings.push(elixirOrb);

        const bigotesRig = createUniqueHubNpc('bigotes', sData.texLib);
        bigotesRig.group.position.set(0, 0, 0.55);
        bigotesRig.group.rotation.y = -Math.PI / 2;
        sData.npcActors.push({ rig: bigotesRig, baseY: 0, phase: 2.0, kind: 'bigotes' });
        group.add(backCabinet, awning, signboard, cauldron, brew, elixirOrb, bigotesRig.group);
      } else if (lm.kind === 'dojo') {
        // Dojo Shoji Pavilion Wall, Timber Pillars, Dummy & Maestro Orion IN FRONT (+Z)
        const facadePair = sData.texLib.getShopFacadePair('dojo', '#38bdf8');
        const deckPair = sData.texLib.getArmorPlatePair('#0f172a', '#1e3a5f', 'cyber');
        const woodPair = sData.texLib.getWoodPlankPair('#78350f', '#451a03');

        const shojiScreen = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 2.35, 0.28),
          new THREE.MeshStandardMaterial({
            map: facadePair.map,
            normalMap: facadePair.normalMap,
            normalScale: new THREE.Vector2(1.0, 1.0),
            roughness: 0.44,
            metalness: 0.24,
          })
        );
        shojiScreen.position.set(0, 1.18, -2.28);
        shojiScreen.castShadow = true;

        const roofEave = new THREE.Mesh(
          new THREE.BoxGeometry(3.6, 0.26, 2.2),
          new THREE.MeshStandardMaterial({ map: woodPair.map, normalMap: woodPair.normalMap, roughness: 0.55 })
        );
        roofEave.position.set(0, 2.46, -1.56);

        const signTex = sData.texLib.getShopSignTexture('DOJO ORION', 'TÉCNICAS Y JEFES', '#38bdf8');
        const signboard = new THREE.Mesh(
          new THREE.PlaneGeometry(2.2, 0.68),
          new THREE.MeshBasicMaterial({ map: signTex })
        );
        signboard.position.set(0, 2.84, -0.62);

        const matDeck = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.16, 1.8),
          new THREE.MeshStandardMaterial({
            map: deckPair.map,
            normalMap: deckPair.normalMap,
            roughness: 0.38,
            metalness: 0.55,
          })
        );
        matDeck.position.set(0, 0.08, -1.55);

        const dummyPost = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.2, 1.65, 10),
          new THREE.MeshStandardMaterial({ map: woodPair.map, normalMap: woodPair.normalMap, roughness: 0.65 })
        );
        dummyPost.position.set(-0.9, 0.88, -1.6);

        const dummyArms = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.14, 0.14),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.68, roughness: 0.3 })
        );
        dummyArms.position.set(-0.9, 1.28, -1.6);

        const bannerPole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 })
        );
        bannerPole.position.set(1.1, 1.35, -1.75);

        const orionRig = createUniqueHubNpc('orion', sData.texLib);
        orionRig.group.position.set(0, 0, 0.55);
        orionRig.group.rotation.y = -Math.PI / 2;
        sData.npcActors.push({ rig: orionRig, baseY: 0, phase: 2.8, kind: 'orion' });
        group.add(shojiScreen, roofEave, signboard, matDeck, dummyPost, dummyArms, bannerPole, orionRig.group);
      } else if (lm.kind === 'customizer') {
        const gildedPair = sData.texLib.getArmorPlatePair('#1e1b4b', '#312e81', 'gilded');
        const plinth = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.35, 0.35, 24),
          new THREE.MeshStandardMaterial({
            map: gildedPair.map,
            normalMap: gildedPair.normalMap,
            roughness: 0.26,
            metalness: 0.82,
          })
        );
        plinth.position.y = 0.175;
        const mirrorRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.1, 12, 32),
          new THREE.MeshStandardMaterial({
            color: 0xe879f9,
            emissive: 0xc026d3,
            emissiveIntensity: 1.5,
            roughness: 0.15,
            metalness: 0.8,
          })
        );
        mirrorRing.position.y = 1.45;
        sData.animatedRings.push(mirrorRing);
        group.add(plinth, mirrorRing);
      } else if (lm.kind === 'story') {
        const obeliskPair = sData.texLib.getBrushedMetalPair('#0f172a', '#1e293b');
        const obelisk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.56, 2.8, 6),
          new THREE.MeshStandardMaterial({
            map: obeliskPair.map,
            normalMap: obeliskPair.normalMap,
            roughness: 0.3,
            metalness: 0.78,
          })
        );
        obelisk.position.y = 1.4;
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.35, 0),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.7 })
        );
        orb.position.y = 3.2;
        sData.animatedRings.push(orb);
        group.add(obelisk, orb);
      } else {
        // ONE MONUMENTAL GRAND LEVEL PORTAL centered at the back of the Gran Plaza facing forward (+Z)
        const portalScale = 2.35;
        const framePair = sData.texLib.getArmorPlatePair('#0f172a', '#1e293b', world.id === 5 ? 'gilded' : 'cyber');
        const frameMat = new THREE.MeshStandardMaterial({
          map: framePair.map,
          normalMap: framePair.normalMap,
          roughness: 0.24,
          metalness: 0.88,
        });
        const trimMat = new THREE.MeshStandardMaterial({
          color: ringColor,
          emissive: ringColor,
          emissiveIntensity: lm.isLocked ? 0.2 : 1.4,
          roughness: 0.18,
          metalness: 0.65,
        });

        const baseDais = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.45, 0.24, 18), frameMat);
        baseDais.position.y = 0.12;
        baseDais.receiveShadow = true;

        const innerDais = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.68, 0.24, 18), frameMat);
        innerDais.position.y = 0.3;

        // Forward-descending ceremonial stairs (+Z)
        const stairMat = new THREE.MeshStandardMaterial({
          map: wTex.platformMap,
          normalMap: wTex.platformNormalMap,
          roughness: 0.38,
          metalness: 0.4,
        });
        const stepLower = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.3), stairMat);
        stepLower.position.set(0, 0.07, 3.05);
        const stepUpper = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 0.85), stairMat);
        stepUpper.position.set(0, 0.18, 2.35);

        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(0.95 * portalScale, 0.12 * portalScale, 12, 38, Math.PI),
          frameMat
        );
        arch.position.y = 1.35 * portalScale;

        const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.34 * portalScale, 1.45 * portalScale, 0.46), frameMat);
        leftCol.position.set(-0.95 * portalScale, 0.72 * portalScale, 0);
        const rightCol = new THREE.Mesh(new THREE.BoxGeometry(0.34 * portalScale, 1.45 * portalScale, 0.46), frameMat);
        rightCol.position.set(0.95 * portalScale, 0.72 * portalScale, 0);

        const crystalL = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), trimMat);
        crystalL.position.set(-0.95 * portalScale, 1.62 * portalScale, 0);
        const crystalR = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), trimMat);
        crystalR.position.set(0.95 * portalScale, 1.62 * portalScale, 0);

        const outerVortex = new THREE.Mesh(new THREE.TorusGeometry(0.78 * portalScale, 0.085, 12, 34), trimMat);
        outerVortex.position.y = 1.35 * portalScale;

        const innerVortex = new THREE.Mesh(
          new THREE.TorusGeometry(0.58 * portalScale, 0.065, 10, 28),
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: ringColor,
            emissiveIntensity: 1.85,
            roughness: 0.15,
          })
        );
        innerVortex.position.y = 1.35 * portalScale;

        sData.animatedRings.push(outerVortex, innerVortex, crystalL, crystalR);

        const innerCore = new THREE.Mesh(
          new THREE.CircleGeometry(0.72 * portalScale, 32),
          new THREE.MeshBasicMaterial({
            color: ringColor,
            transparent: true,
            opacity: lm.isLocked ? 0.15 : 0.5,
            side: THREE.DoubleSide,
          })
        );
        innerCore.position.y = 1.35 * portalScale;

        group.add(
          baseDais,
          innerDais,
          stepLower,
          stepUpper,
          arch,
          leftCol,
          rightCol,
          crystalL,
          crystalR,
          outerVortex,
          innerVortex,
          innerCore
        );
      }

      // Ground proximity circle centered on the NPC / Shrine / Grand Portal
      const ringRadius = lm.kind === 'level' ? 3.2 : 1.45;
      const zoneRing = new THREE.Mesh(
        new THREE.RingGeometry(ringRadius - 0.18, ringRadius, 36),
        new THREE.MeshBasicMaterial({
          color: ringColor,
          transparent: true,
          opacity: lm.isLocked ? 0.22 : lm.kind === 'level' ? 0.85 : 0.62,
          side: THREE.DoubleSide,
        })
      );
      zoneRing.rotation.x = -Math.PI / 2;
      zoneRing.position.y = 0.045;
      group.add(zoneRing);

      // Overhead Label Sprite
      const hexStr = '#' + new THREE.Color(ringColor).getHexString();
      const labelTex = makePortalLabelTexture(
        lm.label,
        lm.subtitle,
        hexStr,
        lm.stars || 0,
        Boolean(lm.isLocked)
      );
      sData.labelTextures.push(labelTex);
      const labelSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
      );
      labelSprite.scale.set(lm.kind === 'level' ? 4.8 : 3.0, lm.kind === 'level' ? 1.45 : 0.92, 1);
      labelSprite.position.set(0, lm.kind === 'level' ? 6.1 : lm.kind === 'shop' ? 3.55 : 3.0, 0);
      labelSprite.renderOrder = 25;
      group.add(labelSprite);

      sData.envGroup.add(group);
      sData.clickableMeshes.push({ mesh: group, landmark: lm });
    }

    // Populate the Gran Plaza with Strolling Animated Citizen / Rebel NPCs
    const worldTunicPalette: Record<number, { tunicA: string; tunicB: string; trim: string; eye: number }> = {
      1: { tunicA: '#1e3a5f', tunicB: '#475569', trim: '#38bdf8', eye: 0x38bdf8 },
      2: { tunicA: '#7c2d12', tunicB: '#451a03', trim: '#f97316', eye: 0xfbbf24 },
      3: { tunicA: '#064e3b', tunicB: '#1e293b', trim: '#34d399', eye: 0x34d399 },
      4: { tunicA: '#3b0764', tunicB: '#1e1b4b', trim: '#22d3ee', eye: 0xe879f9 },
      5: { tunicA: '#92400e', tunicB: '#fef3c7', trim: '#f59e0b', eye: 0xfacc15 },
    };
    const wPal = worldTunicPalette[world.id] || worldTunicPalette[1];
    const walkerConfigs: {
      furHex: string;
      furHiHex: string;
      tunicHex: string;
      hatKind: 'hood' | 'beret' | 'helm' | 'none';
      hasLantern?: boolean;
      speed: number;
      waypoints: [number, number][];
    }[] = [
      {
        furHex: '#7c2d12',
        furHiHex: '#ea580c',
        tunicHex: wPal.tunicA,
        hatKind: 'hood',
        hasLantern: true,
        speed: 1.9,
        waypoints: [[-5.6, 5.2], [5.6, 5.2], [5.6, -4.5], [-5.6, -4.5]],
      },
      {
        furHex: '#334155',
        furHiHex: '#94a3b8',
        tunicHex: wPal.tunicB,
        hatKind: 'helm',
        speed: 2.15,
        waypoints: [[5.8, 3.8], [-5.8, 3.8], [-5.8, 8.2], [5.8, 8.2]],
      },
      {
        furHex: '#1f122b',
        furHiHex: '#7e22ce',
        tunicHex: wPal.tunicA,
        hatKind: 'beret',
        hasLantern: true,
        speed: 1.7,
        waypoints: [[-6.8, 0.2], [-2.5, 4.4], [-2.5, -5.8], [-6.8, -2.5]],
      },
      {
        furHex: '#d4d4d8',
        furHiHex: '#ffffff',
        tunicHex: wPal.tunicB,
        hatKind: 'none',
        speed: 1.85,
        waypoints: [[6.8, -2.5], [2.5, -5.8], [2.5, 4.4], [6.8, 0.2]],
      },
      {
        furHex: '#854d0e',
        furHiHex: '#facc15',
        tunicHex: wPal.tunicA,
        hatKind: 'hood',
        speed: 1.65,
        waypoints: [[-3.4, -7.4], [3.4, -7.4], [3.8, -2.2], [-3.8, -2.2]],
      },
    ];
    walkerConfigs.forEach((wc, idx) => {
      const citizen = createPlazaCitizenNpc(
        {
          furHex: wc.furHex,
          furHiHex: wc.furHiHex,
          tunicHex: wc.tunicHex,
          trimHex: wPal.trim,
          eyeHex: wPal.eye,
          hatKind: wc.hatKind,
          hasLantern: wc.hasLantern,
        },
        sData.texLib
      );
      const [sx, sz] = wc.waypoints[0];
      citizen.group.position.set(sx, 0, sz);
      sData.envGroup.add(citizen.group);
      sData.walkingNpcs.push({
        rig: citizen,
        waypoints: wc.waypoints,
        wpIdx: 1,
        x: sx,
        z: sz,
        yaw: 0,
        speed: wc.speed,
        pauseTimer: idx * 0.4,
        phase: idx * 1.3,
      });
    });

    if (sData.ambientPoints) {
      sData.scene.remove(sData.ambientPoints);
      sData.disposeObject3D(sData.ambientPoints);
      sData.ambientPoints = null;
    }
    const pCount = 180;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = -20 + Math.random() * 40;
      pPos[i * 3 + 1] = Math.random() * 14;
      pPos[i * 3 + 2] = -18 + Math.random() * 32;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: accentHex,
      size: world.id === 1 ? 0.1 : 0.16,
      transparent: true,
      opacity: 0.72,
    });
    const points = new THREE.Points(pGeo, pMat);
    sData.ambientPoints = points;
    sData.scene.add(points);
  }, [world, selectedPortalLevel, stats.highestLevel, stats.completedLevels]);

  return <div ref={mountRef} className="w-full h-full block touch-none cursor-pointer" />;
};
