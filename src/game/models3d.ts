import * as THREE from 'three';
import { CatAppearance, EnemyEntity } from './types';
import { ProceduralTextureLibrary } from './textures3d';

export interface StatusVisualGroup {
  icePrism: THREE.Mesh;
  fireGroup: THREE.Group;
  slowRing: THREE.Mesh;
}

export interface ActorRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tailGroup?: THREE.Group;
  weaponPivot?: THREE.Group;
  weaponMeshGroup?: THREE.Group;
  shieldAura?: THREE.Mesh;
  extraParts: THREE.Object3D[];
  tintMaterials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  statusVisuals: StatusVisualGroup;
  infoSprite?: THREE.Sprite;
  infoCanvas?: HTMLCanvasElement;
  infoTexture?: THREE.CanvasTexture;
  lastHudKey?: string;
  equippedWeaponId?: string;
}

function makeMat(
  color: number | string,
  opts: {
    roughness?: number;
    metalness?: number;
    emissive?: number | string;
    emissiveIntensity?: number;
    map?: THREE.Texture | null;
    normalMap?: THREE.Texture | null;
    normalScale?: number;
    clearcoat?: number;
    transparent?: boolean;
    opacity?: number;
  } = {}
): THREE.MeshStandardMaterial {
  const nScale = opts.normalMap ? new THREE.Vector2(opts.normalScale ?? 0.85, opts.normalScale ?? 0.85) : undefined;
  if (opts.clearcoat !== undefined) {
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: opts.roughness ?? 0.55,
      metalness: opts.metalness ?? 0.1,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      map: opts.map ?? null,
      normalMap: opts.normalMap ?? null,
      ...(nScale ? { normalScale: nScale } : {}),
      clearcoat: opts.clearcoat,
      clearcoatRoughness: 0.2,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
    });
  }
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    metalness: opts.metalness ?? 0.1,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    map: opts.map ?? null,
    normalMap: opts.normalMap ?? null,
    ...(nScale ? { normalScale: nScale } : {}),
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

function createSwordMesh(
  texLib: ProceduralTextureLibrary,
  bladeColor: number,
  guardColor: number,
  emissiveColor: number,
  length: number,
  width: number
): THREE.Group {
  const sword = new THREE.Group();
  const gripPair = texLib.getWoodPlankPair('#5b2c10', '#2e1305');
  const metalPair = texLib.getBrushedMetalPair('#cbd5e1', '#64748b');
  const bladePair = texLib.getDamascusBladePair('#e2e8f0', '#ffffff');

  // Leather/wood grip + pommel
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.45, width * 0.5, length * 0.22, 10),
    makeMat(0xffffff, { map: gripPair.map, normalMap: gripPair.normalMap, roughness: 0.78, metalness: 0.08 })
  );
  grip.position.y = length * 0.11;
  sword.add(grip);

  const pommel = new THREE.Mesh(
    new THREE.SphereGeometry(width * 0.72, 12, 10),
    makeMat(guardColor, { map: metalPair.map, normalMap: metalPair.normalMap, roughness: 0.24, metalness: 0.88 })
  );
  sword.add(pommel);

  // Crossguard
  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(width * 4.2, width * 0.85, width * 1.4),
    makeMat(guardColor, { map: metalPair.map, normalMap: metalPair.normalMap, roughness: 0.22, metalness: 0.9 })
  );
  guard.position.y = length * 0.24;
  sword.add(guard);

  // Tapered Damascus beveled metallic blade
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.35, length * 0.68, width * 0.35),
    makeMat(bladeColor, {
      map: bladePair.map,
      normalMap: bladePair.normalMap,
      normalScale: 0.6,
      roughness: 0.16,
      metalness: 0.92,
      clearcoat: 0.7,
      emissive: emissiveColor,
      emissiveIntensity: emissiveColor ? 0.55 : 0.05,
    })
  );
  blade.position.y = length * 0.58;
  blade.castShadow = true;
  sword.add(blade);

  // Sharp pyramid tip
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(width * 0.95, length * 0.18, 4),
    makeMat(bladeColor, {
      map: bladePair.map,
      normalMap: bladePair.normalMap,
      roughness: 0.14,
      metalness: 0.94,
      emissive: emissiveColor,
      emissiveIntensity: emissiveColor ? 0.65 : 0.05,
    })
  );
  tip.rotation.y = Math.PI / 4;
  tip.position.y = length * 1.0;
  sword.add(tip);

  return sword;
}

function createStatusVisuals(radius: number, height: number): StatusVisualGroup {
  // 1. Faceted Crystal Ice Shell (Frozen)
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.38,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const icePrism = new THREE.Mesh(
    new THREE.OctahedronGeometry(Math.max(radius * 1.35, height * 0.52), 1),
    iceMat
  );
  icePrism.scale.set(0.85, 1.15, 0.85);
  icePrism.position.y = height * 0.52;
  icePrism.visible = false;

  // 2. Volumetric 3D Fire Tongues (Burned)
  const fireGroup = new THREE.Group();
  const flameColors = [0xf97316, 0xef4444, 0xfacc15];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.28, height * 0.45, 8),
      makeMat(flameColors[i % flameColors.length], {
        emissive: flameColors[i % flameColors.length],
        emissiveIntensity: 1.4,
        roughness: 0.3,
        transparent: true,
        opacity: 0.85,
      })
    );
    cone.position.set(Math.cos(angle) * radius * 0.72, height * 0.28 + (i % 2) * 0.18, Math.sin(angle) * radius * 0.72);
    fireGroup.add(cone);
  }
  fireGroup.visible = false;

  // 3. Orbiting Frost/Slowed Ring
  const slowRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.18, 0.05, 10, 28),
    makeMat(0x38bdf8, {
      emissive: 0x3b82f6,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      transparent: true,
      opacity: 0.88,
    })
  );
  slowRing.rotation.x = Math.PI / 2;
  slowRing.position.y = 0.08;
  slowRing.visible = false;

  return { icePrism, fireGroup, slowRing };
}

export function buildPlayerWeaponMesh(weaponId: string, texLib?: ProceduralTextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const colors: Record<string, { body: number; glow: number }> = {
    pistol_scrap: { body: 0x64748b, glow: 0xa855f7 },
    pistol_shadow: { body: 0x312e81, glow: 0xc084fc },
    shotgun_fang: { body: 0x7c2d12, glow: 0xf97316 },
    gatling_kitty: { body: 0x14532d, glow: 0x22c55e },
    plasma_cannon: { body: 0x0c4a6e, glow: 0x38bdf8 },
    lightning_rifle: { body: 0x713f12, glow: 0xfacc15 },
  };
  const cfg = colors[weaponId] || colors.pistol_scrap;

  const isHeavy =
    weaponId === 'shotgun_fang' ||
    weaponId === 'gatling_kitty' ||
    weaponId === 'plasma_cannon' ||
    weaponId === 'lightning_rifle';
  const barrelLen = isHeavy ? 0.78 : 0.46;
  const barrelRad = weaponId === 'plasma_cannon' ? 0.12 : weaponId === 'gatling_kitty' ? 0.1 : 0.065;

  const carbonPair = texLib?.getWeaponCarbonPair('#1e293b', '#334155');
  const brushedPair = texLib?.getBrushedMetalPair('#94a3b8', '#e2e8f0');

  const receiver = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.16, 0.14),
    makeMat(cfg.body, {
      map: carbonPair?.map ?? null,
      normalMap: carbonPair?.normalMap ?? null,
      roughness: 0.28,
      metalness: 0.85,
      clearcoat: 0.45,
    })
  );
  receiver.position.set(0.14, 0, 0);
  g.add(receiver);

  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.18, 0.1),
    makeMat(0x1e293b, {
      map: carbonPair?.map ?? null,
      normalMap: carbonPair?.normalMap ?? null,
      roughness: 0.7,
      metalness: 0.25,
    })
  );
  grip.position.set(0.04, -0.1, 0);
  grip.rotation.z = -0.25;
  g.add(grip);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelRad * 0.85, barrelRad, barrelLen, 14),
    makeMat(0xcbd5e1, {
      map: brushedPair?.map ?? null,
      normalMap: brushedPair?.normalMap ?? null,
      roughness: 0.2,
      metalness: 0.92,
      clearcoat: 0.6,
    })
  );
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.set(0.22 + barrelLen * 0.45, 0.02, 0);
  g.add(barrel);

  // Glowing energy coil / muzzle core
  const core = new THREE.Mesh(
    new THREE.TorusGeometry(barrelRad * 1.15, 0.026, 8, 18),
    makeMat(cfg.glow, { emissive: cfg.glow, emissiveIntensity: 1.8, roughness: 0.15 })
  );
  core.rotation.y = Math.PI / 2;
  core.position.set(0.2 + barrelLen * 0.75, 0.02, 0);
  g.add(core);

  return g;
}

export function createTartaroModel(
  texLib: ProceduralTextureLibrary,
  equippedWeaponId: string,
  appearance?: CatAppearance
): ActorRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const breed = appearance?.breed ?? 'bombay';
  const furPrimary = appearance?.furColor ?? '#1b122b';
  const furSecondary = appearance?.furSecondaryColor ?? '#4c1d95';
  const eyeHex = appearance?.eyeColor ?? '#e879f9';
  const accessory = appearance?.accessory ?? 'cloak';

  // Breed-specific physical proportions & ear geometry
  const breedScale =
    breed === 'maine_coon'
      ? { torsoR: 0.27, shoulderW: 1.15, headScale: 1.05, earW: 0.105, earH: 0.25, tailR: 0.068, slender: 1.05 }
      : breed === 'siamese'
      ? { torsoR: 0.2, shoulderW: 0.9, headScale: 0.94, earW: 0.1, earH: 0.27, tailR: 0.036, slender: 0.9 }
      : breed === 'sphynx'
      ? { torsoR: 0.21, shoulderW: 0.92, headScale: 0.96, earW: 0.135, earH: 0.31, tailR: 0.032, slender: 0.92 }
      : breed === 'persian'
      ? { torsoR: 0.275, shoulderW: 1.14, headScale: 1.1, earW: 0.088, earH: 0.16, tailR: 0.064, slender: 1.08 }
      : { torsoR: 0.24, shoulderW: 1.0, headScale: 1.0, earW: 0.095, earH: 0.22, tailR: 0.048, slender: 1.0 };

  const furPair = texLib.getFurPair(furPrimary, furSecondary);
  const furTex = furPair.map;
  const furMat = makeMat(0xffffff, {
    map: furTex,
    normalMap: furPair.normalMap,
    normalScale: 0.95,
    roughness: breed === 'sphynx' ? 0.38 : 0.64,
    metalness: breed === 'sphynx' ? 0.14 : 0.06,
  });
  const pointMat = makeMat(furSecondary, {
    map: texLib.getFurPair(furSecondary, furPrimary).map,
    normalMap: furPair.normalMap,
    normalScale: 0.9,
    roughness: 0.58,
    metalness: 0.08,
  });
  const catArmorPair = texLib.getArmorPlatePair('#312e81', '#1e1b4b', 'cyber');
  const armorMat = makeMat(0xffffff, {
    map: catArmorPair.map,
    normalMap: catArmorPair.normalMap,
    normalScale: 1.0,
    roughness: 0.24,
    metalness: 0.84,
    clearcoat: 0.72,
  });
  const leatherBootPair = texLib.getLeatherBootPair('#3b1c0a', '#fbbf24');
  const bootMat = makeMat(0xffffff, {
    map: leatherBootPair.map,
    normalMap: leatherBootPair.normalMap,
    normalScale: 0.95,
    roughness: 0.52,
    metalness: 0.18,
  });
  const trimMat = makeMat(eyeHex, {
    emissive: eyeHex,
    emissiveIntensity: 0.95,
    roughness: 0.22,
    metalness: 0.72,
  });

  // Legs (articulated at hip + stitched leather combat boots)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.46, 0.14 * breedScale.slender);
  const legGeo = new THREE.CapsuleGeometry(0.085 * breedScale.slender, 0.26, 6, 12);
  const lLegMesh = new THREE.Mesh(legGeo, furMat);
  lLegMesh.position.y = -0.22;
  lLegMesh.castShadow = true;
  leftLeg.add(lLegMesh);
  const pawMat = breed === 'siamese' ? pointMat : bootMat;
  const lPaw = new THREE.Mesh(new THREE.SphereGeometry(0.105 * breedScale.slender, 12, 10), pawMat);
  lPaw.scale.set(1.25, 0.68, 1.02);
  lPaw.position.set(0.04, -0.4, 0);
  leftLeg.add(lPaw);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(-0.1, 0.46, -0.14 * breedScale.slender);
  const rLegMesh = new THREE.Mesh(legGeo, furMat);
  rLegMesh.position.y = -0.22;
  rLegMesh.castShadow = true;
  rightLeg.add(rLegMesh);
  const rPaw = new THREE.Mesh(new THREE.SphereGeometry(0.105 * breedScale.slender, 12, 10), pawMat);
  rPaw.scale.set(1.25, 0.68, 1.02);
  rPaw.position.set(0.04, -0.4, 0);
  rightLeg.add(rPaw);
  bodyGroup.add(rightLeg);

  // Torso + Armored Chestplate + Leather Waist Belt
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(breedScale.torsoR, 0.34, 8, 16), furMat);
  torso.position.y = 0.72;
  torso.scale.set(1, 1, breedScale.shoulderW);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const chestArmor = new THREE.Mesh(
    new THREE.CylinderGeometry(breedScale.torsoR * 1.04, breedScale.torsoR * 0.88, 0.38, 16),
    armorMat
  );
  chestArmor.position.y = 0.76;
  chestArmor.scale.set(1, 1, breedScale.shoulderW);
  chestArmor.castShadow = true;
  bodyGroup.add(chestArmor);

  const waistBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(breedScale.torsoR * 0.94, breedScale.torsoR * 0.96, 0.085, 16),
    bootMat
  );
  waistBelt.position.y = 0.56;
  waistBelt.scale.set(1, 1, breedScale.shoulderW);
  bodyGroup.add(waistBelt);

  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), trimMat);
  chestGem.position.set(breedScale.torsoR * 0.96, 0.82, 0);
  bodyGroup.add(chestGem);

  // Maine Coon fluffy mane ruff
  if (breed === 'maine_coon') {
    const mane = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.085, 10, 20),
      makeMat(furSecondary, { map: furTex, roughness: 0.78 })
    );
    mane.rotation.x = Math.PI / 2;
    mane.position.set(0.02, 0.98, 0);
    bodyGroup.add(mane);
  }

  // Body Accessory: Cloak or Scarf
  if (accessory === 'cloak') {
    const cloakPair = texLib.getRuneClothPair('#581c87', '#c084fc');
    const cape = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 0.76, 12, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
      makeMat(0xffffff, {
        map: cloakPair.map,
        normalMap: cloakPair.normalMap,
        roughness: 0.68,
        metalness: 0.18,
        emissive: 0x3b0764,
        emissiveIntensity: 0.35,
      })
    );
    cape.position.set(-0.18, 0.62, 0);
    cape.rotation.z = 0.3;
    cape.rotation.y = Math.PI;
    bodyGroup.add(cape);
  } else if (accessory === 'scarf') {
    const scarfPair = texLib.getRuneClothPair('#dc2626', '#fca5a5');
    const scarfCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.068, 10, 20),
      makeMat(0xffffff, {
        map: scarfPair.map,
        normalMap: scarfPair.normalMap,
        roughness: 0.58,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.32,
      })
    );
    scarfCollar.rotation.x = Math.PI / 2;
    scarfCollar.position.set(0.02, 0.96, 0);
    bodyGroup.add(scarfCollar);

    const scarfTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.11, 0.08),
      makeMat(0xffffff, {
        map: scarfPair.map,
        normalMap: scarfPair.normalMap,
        roughness: 0.58,
        emissive: 0x991b1b,
        emissiveIntensity: 0.28,
      })
    );
    scarfTail.position.set(-0.26, 0.84, 0.08);
    scarfTail.rotation.z = 0.45;
    bodyGroup.add(scarfTail);
  }

  // Curved Animated Tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-0.22, 0.5, 0);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.22, 0.08, 0.05),
    new THREE.Vector3(-0.38, 0.32, -0.05),
    new THREE.Vector3(-0.46, 0.56, 0),
  ]);
  const tailMesh = new THREE.Mesh(
    new THREE.TubeGeometry(tailCurve, 16, breedScale.tailR, 8, false),
    breed === 'siamese' ? pointMat : furMat
  );
  tailMesh.castShadow = true;
  tailGroup.add(tailMesh);
  bodyGroup.add(tailGroup);

  // Sculpted Cat Head + Breed Ears + Custom Glowing Eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0.02, 1.14, 0);
  headGroup.scale.setScalar(breedScale.headScale);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), furMat);
  cranium.scale.set(breed === 'persian' ? 1.08 : 1.05, breed === 'persian' ? 0.92 : 0.95, breed === 'persian' ? 1.12 : 1.0);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const muzzleMat = breed === 'siamese' ? pointMat : furMat;
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), muzzleMat);
  muzzle.position.set(breed === 'persian' ? 0.15 : 0.18, -0.05, 0);
  muzzle.scale.set(breed === 'persian' ? 0.85 : 1.1, 0.75, breed === 'persian' ? 1.25 : 1.05);
  headGroup.add(muzzle);

  // Persian plush cheek puffs
  if (breed === 'persian') {
    const cheekGeo = new THREE.SphereGeometry(0.095, 12, 10);
    const lCheek = new THREE.Mesh(cheekGeo, furMat);
    lCheek.position.set(0.12, -0.08, 0.14);
    const rCheek = new THREE.Mesh(cheekGeo, furMat);
    rCheek.position.set(0.12, -0.08, -0.14);
    headGroup.add(lCheek, rCheek);
  }

  const earGeo = new THREE.ConeGeometry(breedScale.earW, breedScale.earH, 6);
  const earMat = breed === 'siamese' ? pointMat : furMat;
  const leftEar = new THREE.Mesh(earGeo, earMat);
  leftEar.position.set(-0.02, 0.2 + breedScale.earH * 0.25, 0.14);
  leftEar.rotation.x = breed === 'sphynx' ? 0.38 : 0.22;
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, earMat);
  rightEar.position.set(-0.02, 0.2 + breedScale.earH * 0.25, -0.14);
  rightEar.rotation.x = breed === 'sphynx' ? -0.38 : -0.22;
  headGroup.add(rightEar);

  // Maine Coon ear lynx tufts
  if (breed === 'maine_coon') {
    const tuftGeo = new THREE.ConeGeometry(0.032, 0.11, 5);
    const lTuft = new THREE.Mesh(tuftGeo, trimMat);
    lTuft.position.set(-0.02, 0.39, 0.18);
    lTuft.rotation.x = 0.22;
    const rTuft = new THREE.Mesh(tuftGeo, trimMat);
    rTuft.position.set(-0.02, 0.39, -0.18);
    rTuft.rotation.x = -0.22;
    headGroup.add(lTuft, rTuft);
  }

  // Custom Glowing Eyes
  const eyeMat = makeMat(eyeHex, { emissive: eyeHex, emissiveIntensity: 2.2, roughness: 0.1 });
  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), eyeMat);
  lEye.position.set(0.19, 0.04, 0.09);
  headGroup.add(lEye);
  const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), eyeMat);
  rEye.position.set(0.19, 0.04, -0.09);
  headGroup.add(rEye);

  // Head Accessories: Crown / Visor / Horns / Halo
  if (accessory === 'crown') {
    const crownBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.13, 0.075, 14),
      makeMat(0xfbbf24, { roughness: 0.2, metalness: 0.9, emissive: 0x92400e, emissiveIntensity: 0.35 })
    );
    crownBase.position.set(0.01, 0.25, 0);
    headGroup.add(crownBase);
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.03, 0.11, 5),
        makeMat(s === 0 ? 0xa855f7 : 0xfde047, {
          roughness: 0.2,
          metalness: 0.85,
          emissive: s === 0 ? 0x9333ea : 0x000000,
          emissiveIntensity: 0.9,
        })
      );
      spike.position.set(0.01 + Math.cos(ang) * 0.11, 0.32, Math.sin(ang) * 0.11);
      headGroup.add(spike);
    }
  } else if (accessory === 'visor') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.085, 0.27),
      makeMat(0x22d3ee, {
        emissive: 0x06b6d4,
        emissiveIntensity: 1.35,
        roughness: 0.1,
        metalness: 0.4,
        transparent: true,
        opacity: 0.86,
      })
    );
    visor.position.set(0.21, 0.045, 0);
    headGroup.add(visor);
  } else if (accessory === 'horns') {
    const hornMat = makeMat(0x1e1b4b, {
      roughness: 0.28,
      metalness: 0.72,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.55,
    });
    const hornGeo = new THREE.ConeGeometry(0.048, 0.26, 8);
    const lHorn = new THREE.Mesh(hornGeo, hornMat);
    lHorn.position.set(0.08, 0.27, 0.11);
    lHorn.rotation.set(0.35, 0, -0.35);
    const rHorn = new THREE.Mesh(hornGeo, hornMat);
    rHorn.position.set(0.08, 0.27, -0.11);
    rHorn.rotation.set(-0.35, 0, -0.35);
    headGroup.add(lHorn, rHorn);
  } else if (accessory === 'halo') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.025, 10, 28),
      makeMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 1.8, roughness: 0.1 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.42, 0);
    headGroup.add(halo);
  }

  bodyGroup.add(headGroup);

  // Arms + Weapon Mount
  const leftArm = new THREE.Group();
  leftArm.position.set(0.04, 0.92, 0.24 * breedScale.shoulderW);
  const armGeo = new THREE.CapsuleGeometry(0.068, 0.22, 6, 10);
  const lArmMesh = new THREE.Mesh(armGeo, furMat);
  lArmMesh.position.set(0.12, -0.08, 0);
  lArmMesh.rotation.z = Math.PI / 3;
  leftArm.add(lArmMesh);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.06, 0.92, -0.22 * breedScale.shoulderW);
  const rArmMesh = new THREE.Mesh(armGeo, furMat);
  rArmMesh.position.set(0.14, -0.04, 0);
  rArmMesh.rotation.z = Math.PI / 2.3;
  rightArm.add(rArmMesh);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.24, -0.02, 0.14);
  const weaponMeshGroup = buildPlayerWeaponMesh(equippedWeaponId, texLib);
  weaponPivot.add(weaponMeshGroup);
  rightArm.add(weaponPivot);
  bodyGroup.add(rightArm);

  // Aura del Rey Muerto Shield Sphere
  const shieldAura = new THREE.Mesh(
    new THREE.SphereGeometry(0.86, 24, 18),
    makeMat(0x38bdf8, {
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.25,
      roughness: 0.15,
    })
  );
  shieldAura.position.y = 0.72;
  shieldAura.visible = false;
  root.add(shieldAura);

  const statusVisuals = createStatusVisuals(0.45, 1.35);
  root.add(statusVisuals.icePrism);
  root.add(statusVisuals.fireGroup);
  root.add(statusVisuals.slowRing);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tailGroup,
    weaponPivot,
    weaponMeshGroup,
    shieldAura,
    extraParts: [],
    tintMaterials: [furMat, armorMat],
    baseColors: [furMat.color.clone(), armorMat.color.clone()],
    statusVisuals,
    equippedWeaponId,
  };
}

export function createEnemyModel(e: EnemyEntity, texLib: ProceduralTextureLibrary): ActorRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const extraParts: THREE.Object3D[] = [];
  const tintMaterials: THREE.MeshStandardMaterial[] = [];

  const isBoss = e.type === 'boss';
  const scale = isBoss
    ? e.bossId === 'wukong'
      ? 2.05
      : e.bossId === 'goliath'
      ? 1.9
      : 1.68
    : e.type === 'royal_guard'
    ? 1.25
    : 1.0;

  // Palette per enemy type or bossId
  let bodyColor = 0x5c3a21;
  let armorColor = 0x334155;
  let eyeColor = 0xfb923c;

  if (!isBoss) {
    switch (e.type) {
      case 'weak_infantry':
        bodyColor = 0x6b4423;
        armorColor = 0x65a30d;
        eyeColor = 0xfb923c;
        break;
      case 'reinforced_infantry':
        bodyColor = 0x475569;
        armorColor = 0x94a3b8;
        eyeColor = 0xf97316;
        break;
      case 'elite_infantry':
        bodyColor = 0x0f172a;
        armorColor = 0xdc2626;
        eyeColor = 0xef4444;
        break;
      case 'ranged_archer':
        bodyColor = 0x1e3a5f;
        armorColor = 0x0ea5e9;
        eyeColor = 0x38bdf8;
        break;
      case 'grenadier':
        bodyColor = 0xca8a04;
        armorColor = 0x18181b;
        eyeColor = 0x38bdf8;
        break;
      case 'kamikaze':
        bodyColor = 0x7f1d1d;
        armorColor = 0xef4444;
        eyeColor = 0xfef08a;
        break;
      case 'wizard':
        bodyColor = 0x4c1d95;
        armorColor = 0xc084fc;
        eyeColor = 0xe879f9;
        break;
      case 'healer':
        bodyColor = 0xe2e8f0;
        armorColor = 0x10b981;
        eyeColor = 0x34d399;
        break;
      case 'summoner':
        bodyColor = 0x7f1d1d;
        armorColor = 0xf59e0b;
        eyeColor = 0xef4444;
        break;
      case 'royal_guard':
        bodyColor = 0x1e293b;
        armorColor = 0xeab308;
        eyeColor = 0xfacc15;
        break;
    }
  } else {
    const bossPalette: Record<string, [number, number, number]> = {
      krag: [0x57361c, 0x94a3b8, 0xef4444],
      gortash: [0x3f3f46, 0xf97316, 0xef4444],
      vulcano: [0x7c2d12, 0xf97316, 0xfef08a],
      vonsimian: [0x1e3a8a, 0x94a3b8, 0x38bdf8],
      baboon: [0x14532d, 0x334155, 0xef4444],
      madamechimp: [0x581c87, 0xe879f9, 0xf0abfc],
      buro: [0x1e293b, 0x06b6d4, 0x38bdf8],
      goliath: [0x0f172a, 0x22c55e, 0x4ade80],
      jin: [0xb45309, 0xfbbf24, 0xfef08a],
      yin: [0xa16207, 0x38bdf8, 0xe0f2fe],
      wukong: [0xca8a04, 0xfef08a, 0xef4444],
    };
    const pal = bossPalette[e.bossId || ''] || [0x451a03, 0xf97316, 0xef4444];
    bodyColor = pal[0];
    armorColor = pal[1];
    eyeColor = pal[2];
  }

  const hexBody = `#${bodyColor.toString(16).padStart(6, '0')}`;
  const hexArmor = `#${armorColor.toString(16).padStart(6, '0')}`;
  const hexEye = `#${eyeColor.toString(16).padStart(6, '0')}`;

  const isCaster =
    e.type === 'wizard' || e.type === 'healer' || e.type === 'summoner' || e.bossId === 'madamechimp';
  const isCyber = e.bossId === 'goliath' || e.bossId === 'vonsimian' || e.bossId === 'baboon';
  const isGilded =
    e.type === 'royal_guard' || e.bossId === 'jin' || e.bossId === 'yin' || e.bossId === 'wukong';
  const isHazard =
    e.type === 'reinforced_infantry' || e.type === 'grenadier' || e.bossId === 'krag' || e.bossId === 'gortash' || e.bossId === 'buro';

  const bodyPair = isCaster
    ? texLib.getRuneClothPair(hexBody, hexArmor)
    : isCyber
    ? texLib.getArmorPlatePair('#0f172a', hexBody, 'cyber')
    : isGilded
    ? texLib.getArmorPlatePair(hexBody, '#facc15', 'gilded')
    : isHazard
    ? texLib.getArmorPlatePair('#1e293b', '#475569', 'hazard')
    : texLib.getGorillaFurPair(
        '#3a2516',
        '#6a452a',
        isBoss || e.type === 'elite_infantry',
        e.type === 'elite_infantry' || isBoss ? hexEye : undefined
      );

  const armorPair = isCyber
    ? texLib.getArmorPlatePair('#1e293b', hexArmor, 'cyber')
    : isGilded
    ? texLib.getArmorPlatePair(hexArmor, '#fef08a', 'gilded')
    : isHazard
    ? texLib.getArmorPlatePair('#334155', hexArmor, 'hazard')
    : texLib.getBrushedMetalPair(hexArmor, '#94a3b8');

  const carbonPair = texLib.getWeaponCarbonPair('#18181b', '#27272a');
  const enemyLeatherPair = texLib.getLeatherBootPair('#2e1a12', '#94a3b8');
  const woodPair = texLib.getWoodPlankPair('#78350f', '#451a03');

  const primaryMat = makeMat(isCaster || isCyber || isGilded || isHazard ? 0xffffff : bodyColor, {
    map: bodyPair.map,
    normalMap: bodyPair.normalMap,
    normalScale: 1.05,
    roughness: isCyber ? 0.32 : isCaster ? 0.52 : 0.56,
    metalness: isCyber ? 0.62 : isGilded ? 0.55 : 0.16,
  });
  const accentMat = makeMat(armorColor, {
    map: armorPair.map,
    normalMap: armorPair.normalMap,
    normalScale: 1.05,
    roughness: 0.22,
    metalness: 0.86,
    clearcoat: 0.65,
  });
  const darkMat = makeMat(0x27272a, {
    map: isCyber || isHazard ? carbonPair.map : enemyLeatherPair.map,
    normalMap: isCyber || isHazard ? carbonPair.normalMap : enemyLeatherPair.normalMap,
    normalScale: 0.95,
    roughness: 0.58,
    metalness: isCyber ? 0.42 : 0.18,
  });
  const eyeMat = makeMat(eyeColor, { emissive: eyeColor, emissiveIntensity: 2.2, roughness: 0.1 });
  tintMaterials.push(primaryMat, accentMat);

  // Gorilla Muscular Legs
  const legGeo = new THREE.CapsuleGeometry(0.11 * scale, 0.26 * scale, 6, 12);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(0, 0.48 * scale, 0.22 * scale);
  const lLegM = new THREE.Mesh(legGeo, darkMat);
  lLegM.position.y = -0.22 * scale;
  lLegM.castShadow = true;
  leftLeg.add(lLegM);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0, 0.48 * scale, -0.22 * scale);
  const rLegM = new THREE.Mesh(legGeo, darkMat);
  rLegM.position.y = -0.22 * scale;
  rLegM.castShadow = true;
  rightLeg.add(rLegM);
  bodyGroup.add(rightLeg);

  // Broad Muscular Gorilla Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32 * scale, 0.36 * scale, 8, 16), primaryMat);
  torso.position.y = 0.82 * scale;
  torso.scale.set(0.95, 1.0, 1.15);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Role-specific Torso Gear
  if (e.type === 'wizard' || e.type === 'summoner' || e.type === 'healer') {
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.46 * scale, 0.92 * scale, 16), primaryMat);
    robe.position.y = 0.52 * scale;
    robe.castShadow = true;
    bodyGroup.add(robe);
  }
  if (e.type === 'reinforced_infantry' || e.type === 'elite_infantry' || e.type === 'royal_guard' || isBoss) {
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56 * scale, 0.44 * scale, 0.66 * scale), accentMat);
    chestPlate.position.y = 0.86 * scale;
    chestPlate.castShadow = true;
    bodyGroup.add(chestPlate);
  }
  if (e.type === 'ranged_archer') {
    const quiver = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.08, 0.55, 10),
      makeMat(0x78350f, { roughness: 0.75 })
    );
    quiver.position.set(-0.32, 0.96, 0.14);
    quiver.rotation.z = 0.42;
    bodyGroup.add(quiver);
  }
  if (e.type === 'kamikaze') {
    const tntDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * scale, 0.22 * scale, 0.44 * scale, 14),
      makeMat(0xdc2626, { roughness: 0.4, metalness: 0.45, emissive: 0x991b1b, emissiveIntensity: 0.7 })
    );
    tntDrum.rotation.z = Math.PI / 2;
    tntDrum.position.set(0.18 * scale, 0.82 * scale, 0);
    const beacon = new THREE.Mesh(
      new THREE.TorusGeometry(0.24 * scale, 0.03, 8, 20),
      makeMat(0xfacc15, { emissive: 0xf97316, emissiveIntensity: 1.8 })
    );
    beacon.position.set(0.18 * scale, 0.82 * scale, 0);
    bodyGroup.add(tntDrum, beacon);
  }
  if (e.type === 'healer') {
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.34, 0.1),
      makeMat(0x10b981, { emissive: 0x10b981, emissiveIntensity: 1.2 })
    );
    crossV.position.set(0.32, 0.86, 0);
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.1, 0.34),
      makeMat(0x10b981, { emissive: 0x10b981, emissiveIntensity: 1.2 })
    );
    crossH.position.set(0.32, 0.86, 0);
    bodyGroup.add(crossV, crossH);
  }
  if (e.type === 'grenadier') {
    const pack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.5, 12),
      makeMat(0xef4444, { map: texLib.getArmorPlateTexture('#991b1b', '#f59e0b', 'hazard'), roughness: 0.3, metalness: 0.6 })
    );
    pack.position.set(-0.32, 0.88, 0);
    bodyGroup.add(pack);
  }

  // Sculpted Gorilla Head + Heavy Jaw + Brow
  const headGroup = new THREE.Group();
  headGroup.position.set(0.08 * scale, 1.3 * scale, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.25 * scale, 18, 16), primaryMat);
  skull.castShadow = true;
  headGroup.add(skull);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.26 * scale, 0.16 * scale, 0.28 * scale), darkMat);
  jaw.position.set(0.12 * scale, -0.1 * scale, 0);
  headGroup.add(jaw);

  // Glowing Eyes
  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.048 * scale, 10, 8), eyeMat);
  lEye.position.set(0.21 * scale, 0.04 * scale, 0.1 * scale);
  const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.048 * scale, 10, 8), eyeMat);
  rEye.position.set(0.21 * scale, 0.04 * scale, -0.1 * scale);
  headGroup.add(lEye, rEye);

  // Headgear per role
  if (e.type === 'weak_infantry') {
    const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.11, 16), accentMat);
    bandana.position.y = 0.1;
    headGroup.add(bandana);
  } else if (e.type === 'reinforced_infantry' || e.type === 'royal_guard') {
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.27 * scale, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      accentMat
    );
    headGroup.add(helm);
    if (e.type === 'royal_guard') {
      const plume = new THREE.Mesh(
        new THREE.BoxGeometry(0.32 * scale, 0.22 * scale, 0.08 * scale),
        makeMat(0xdc2626, { roughness: 0.6 })
      );
      plume.position.set(-0.04 * scale, 0.3 * scale, 0);
      headGroup.add(plume);
    }
  } else if (e.type === 'ranged_archer' || e.type === 'wizard') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.3 * scale, 0.48 * scale, 14), accentMat);
    hood.position.set(-0.04 * scale, 0.22 * scale, 0);
    hood.rotation.z = 0.25;
    headGroup.add(hood);
  } else if (e.type === 'summoner') {
    const hornGeo = new THREE.ConeGeometry(0.07 * scale, 0.32 * scale, 10);
    const lHorn = new THREE.Mesh(hornGeo, accentMat);
    lHorn.position.set(0, 0.28 * scale, 0.18 * scale);
    lHorn.rotation.x = 0.45;
    const rHorn = new THREE.Mesh(hornGeo, accentMat);
    rHorn.position.set(0, 0.28 * scale, -0.18 * scale);
    rHorn.rotation.x = -0.45;
    headGroup.add(lHorn, rHorn);
  } else if (e.type === 'kamikaze') {
    const fuseTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 10),
      makeMat(0xfacc15, { emissive: 0xf97316, emissiveIntensity: 2.3 })
    );
    fuseTip.position.set(0.08, 0.34, 0);
    headGroup.add(fuseTip);
    extraParts.push(fuseTip);
  }
  bodyGroup.add(headGroup);

  // Articulated Arms + Role Weapons
  const armGeo = new THREE.CapsuleGeometry(0.1 * scale, 0.38 * scale, 6, 12);
  const leftArm = new THREE.Group();
  leftArm.position.set(0, 1.04 * scale, 0.38 * scale);
  const lArmM = new THREE.Mesh(armGeo, primaryMat);
  lArmM.position.y = -0.2 * scale;
  lArmM.castShadow = true;
  leftArm.add(lArmM);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.04 * scale, 1.04 * scale, -0.38 * scale);
  const rArmM = new THREE.Mesh(armGeo, primaryMat);
  rArmM.position.y = -0.2 * scale;
  rArmM.castShadow = true;
  rightArm.add(rArmM);
  bodyGroup.add(rightArm);

  // Attach Distinct 3D Weapons & Special Parts
  if (!isBoss) {
    if (e.type === 'weak_infantry') {
      const sword = createSwordMesh(texLib, 0xe2e8f0, 0xd97706, 0x000000, 1.08, 0.085);
      sword.position.set(0.14, -0.34, 0);
      sword.rotation.z = -Math.PI * 0.32;
      rightArm.add(sword);
    } else if (e.type === 'reinforced_infantry') {
      const greatsword = createSwordMesh(texLib, 0xf1f5f9, 0xf59e0b, 0x000000, 1.38, 0.115);
      greatsword.position.set(0.16, -0.36, 0);
      greatsword.rotation.z = -Math.PI * 0.3;
      rightArm.add(greatsword);
    } else if (e.type === 'elite_infantry') {
      const pauldronL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 6), accentMat);
      pauldronL.position.set(0, 0.1, 0.08);
      leftArm.add(pauldronL);
      const pauldronR = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 6), accentMat);
      pauldronR.position.set(0, 0.1, -0.08);
      rightArm.add(pauldronR);

      const katanaR = createSwordMesh(texLib, 0xf8fafc, 0xdc2626, 0xef4444, 1.38, 0.075);
      katanaR.position.set(0.16, -0.35, 0);
      katanaR.rotation.z = -Math.PI * 0.28;
      rightArm.add(katanaR);

      const katanaL = createSwordMesh(texLib, 0xf8fafc, 0xdc2626, 0xef4444, 1.18, 0.07);
      katanaL.position.set(0.16, -0.32, 0);
      katanaL.rotation.z = -Math.PI * 0.3;
      leftArm.add(katanaL);
    } else if (e.type === 'ranged_archer') {
      const bow = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.036, 8, 18, Math.PI * 0.9),
        makeMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 1.0, metalness: 0.7 })
      );
      bow.position.set(0.28, -0.22, 0);
      bow.rotation.z = -Math.PI * 0.45;
      const arrowGlow = new THREE.Mesh(
        new THREE.ConeGeometry(0.055, 0.42, 6),
        makeMat(0x67e8f9, { emissive: 0x38bdf8, emissiveIntensity: 1.8 })
      );
      arrowGlow.rotation.z = -Math.PI / 2;
      arrowGlow.position.set(0.45, -0.22, 0);
      rightArm.add(bow, arrowGlow);
      extraParts.push(arrowGlow);
    } else if (e.type === 'grenadier') {
      const launcher = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.72, 12),
        darkMat
      );
      launcher.rotation.z = Math.PI / 2;
      launcher.position.set(0.32, -0.22, 0);
      const muzzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.025, 8, 16),
        makeMat(0xf97316, { emissive: 0xf97316, emissiveIntensity: 1.6 })
      );
      muzzleRing.rotation.y = Math.PI / 2;
      muzzleRing.position.set(0.68, -0.22, 0);
      rightArm.add(launcher, muzzleRing);
      extraParts.push(muzzleRing);
    } else if (e.type === 'wizard' || e.type === 'healer' || e.type === 'summoner') {
      const staffColor = e.type === 'wizard' ? 0xa855f7 : e.type === 'healer' ? 0x10b981 : 0xef4444;
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.04, 1.48, 10),
        makeMat(0xffffff, { map: woodPair.map, normalMap: woodPair.normalMap, roughness: 0.62 })
      );
      rod.position.set(0.18, 0.1, 0);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.15, 1),
        makeMat(staffColor, { emissive: staffColor, emissiveIntensity: 1.9, roughness: 0.15 })
      );
      orb.position.set(0.18, 0.88, 0);
      rightArm.add(rod, orb);

      const runeRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.035, 8, 24),
        makeMat(staffColor, { emissive: staffColor, emissiveIntensity: 1.4, transparent: true, opacity: 0.8 })
      );
      runeRing.rotation.x = Math.PI / 2;
      runeRing.position.y = 0.95;
      bodyGroup.add(runeRing);

      extraParts.push(orb, runeRing);
    } else if (e.type === 'royal_guard') {
      const towerShield = new THREE.Mesh(
        new THREE.BoxGeometry(0.14 * scale, 1.24 * scale, 0.74 * scale),
        darkMat
      );
      towerShield.position.set(0.45 * scale, -0.1 * scale, 0.32 * scale);
      const shieldTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.16 * scale, 1.05 * scale, 0.56 * scale),
        accentMat
      );
      shieldTrim.position.copy(towerShield.position);
      leftArm.add(towerShield, shieldTrim);

      const halberd = createSwordMesh(texLib, 0xe2e8f0, 0xeab308, 0x000000, 1.65 * scale, 0.095);
      halberd.position.set(0.18 * scale, -0.25 * scale, 0);
      halberd.rotation.z = -Math.PI * 0.25;
      rightArm.add(halberd);
    }
  } else {
    // Signature Boss 3D Gear & Special Element References
    if (e.bossId === 'krag') {
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 2.35, 12),
        makeMat(0xffffff, { map: woodPair.map, normalMap: woodPair.normalMap, roughness: 0.66 })
      );
      handle.position.set(0.25, 0.15, 0);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.5, 0.86),
        accentMat
      );
      head.position.set(0.25, 1.2, 0);
      const hammerGlow = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.055, 10, 24),
        makeMat(0xf97316, { emissive: 0xf97316, emissiveIntensity: 2.0 })
      );
      hammerGlow.position.set(0.25, 1.2, 0);
      rightArm.add(handle, head, hammerGlow);
      extraParts.push(hammerGlow);
    } else if (e.bossId === 'gortash') {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 1.35, 14),
        darkMat
      );
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.58, -0.2, 0);
      rightArm.add(barrel);

      const mortarTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.22, 0.95, 14),
        accentMat
      );
      mortarTube.position.set(-0.22, 1.48 * scale, -0.35);
      mortarTube.rotation.z = -0.35;
      const mortarGlow = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.035, 8, 18),
        makeMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.9 })
      );
      mortarGlow.rotation.x = Math.PI / 2;
      mortarGlow.position.set(-0.06, 1.88 * scale, -0.35);
      bodyGroup.add(mortarTube, mortarGlow);
      extraParts.push(mortarGlow);
    } else if (e.bossId === 'baboon') {
      const rifle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.11, 2.05, 14),
        darkMat
      );
      rifle.rotation.z = Math.PI / 2;
      rifle.position.set(0.68, -0.18, 0);
      const scopeLens = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 10),
        makeMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 2.5 })
      );
      scopeLens.position.set(1.22, -0.05, 0);
      rightArm.add(rifle, scopeLens);
      extraParts.push(scopeLens);
    } else if (e.bossId === 'goliath') {
      const cannon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.18, 1.4, 14),
        darkMat
      );
      cannon.rotation.z = Math.PI / 2;
      cannon.position.set(0.58, -0.2, 0);
      rightArm.add(cannon);

      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 16, 16),
        makeMat(0x22c55e, { emissive: 0x22c55e, emissiveIntensity: 2.2 })
      );
      core.position.set(0.45, 0.85 * scale, 0);
      const shoulderPods = new THREE.Group();
      const podGeo = new THREE.BoxGeometry(0.42, 0.26, 0.26);
      const podMat = makeMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 1.8 });
      const lPod = new THREE.Mesh(podGeo, podMat);
      lPod.position.set(0.1, 1.38 * scale, 0.56 * scale);
      const rPod = new THREE.Mesh(podGeo, podMat);
      rPod.position.set(0.1, 1.38 * scale, -0.56 * scale);
      shoulderPods.add(lPod, rPod);
      bodyGroup.add(core, shoulderPods);
      extraParts.push(core, shoulderPods);
    } else if (e.bossId === 'vulcano') {
      const furnace = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.52, 0.74),
        makeMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.9, roughness: 0.28 })
      );
      furnace.position.set(0.25, 0.82 * scale, 0);
      bodyGroup.add(furnace);
      const lavaHammer = createSwordMesh(texLib, 0xf97316, 0x451a03, 0xf97316, 2.1, 0.17);
      lavaHammer.position.set(0.25, -0.35, 0);
      lavaHammer.rotation.z = -Math.PI * 0.25;
      rightArm.add(lavaHammer);
      extraParts.push(furnace);
    } else if (e.bossId === 'vonsimian') {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.1, 0.34 * scale),
        makeMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 2.0 })
      );
      visor.position.set(0.22 * scale, 0.04 * scale, 0);
      headGroup.add(visor);

      const thrusterGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.85, 12);
      const lJet = new THREE.Mesh(thrusterGeo, accentMat);
      lJet.position.set(-0.52, 0.92 * scale, 0.32);
      const rJet = new THREE.Mesh(thrusterGeo, accentMat);
      rJet.position.set(-0.52, 0.92 * scale, -0.32);
      const flameMat = makeMat(0xf97316, { emissive: 0xf97316, emissiveIntensity: 2.3 });
      const lFlame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 10), flameMat);
      lFlame.rotation.x = Math.PI;
      lFlame.position.set(-0.52, 0.92 * scale - 0.68, 0.32);
      const rFlame = lFlame.clone();
      rFlame.position.z = -0.32;
      bodyGroup.add(lJet, rJet, lFlame, rFlame);
      extraParts.push(lFlame, rFlame);
    } else if (e.bossId === 'madamechimp') {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.75, 0.06, 12, 36),
        makeMat(0xc084fc, { emissive: 0xa855f7, emissiveIntensity: 2.1 })
      );
      halo.position.set(0, 1.78 * scale, 0);
      halo.rotation.x = Math.PI / 2.6;

      const crystalOrbit = new THREE.Group();
      crystalOrbit.position.set(0, 1.05 * scale, 0);
      for (let c = 0; c < 3; c++) {
        const ang = (c / 3) * Math.PI * 2;
        const shard = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.19, 0),
          makeMat(0xf0abfc, { emissive: 0xd946ef, emissiveIntensity: 2.0 })
        );
        shard.position.set(Math.cos(ang) * 1.15, Math.sin(c) * 0.25, Math.sin(ang) * 1.15);
        crystalOrbit.add(shard);
      }
      bodyGroup.add(halo, crystalOrbit);
      extraParts.push(halo, crystalOrbit);
    } else if (e.bossId === 'buro') {
      const wallShield = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 2.2, 1.42),
        accentMat
      );
      wallShield.position.set(0.65, 0.1, 0.35);
      const shieldGrid = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 1.9, 1.18),
        makeMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.5, transparent: true, opacity: 0.45 })
      );
      shieldGrid.position.set(0.68, 0.1, 0.35);
      leftArm.add(wallShield, shieldGrid);

      const rearReactor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.56, 16),
        makeMat(0x06b6d4, { emissive: 0x22d3ee, emissiveIntensity: 2.4 })
      );
      rearReactor.position.set(-0.55, 0.95 * scale, 0);
      bodyGroup.add(rearReactor);
      extraParts.push(rearReactor, shieldGrid);
    } else if (e.bossId === 'jin') {
      const spear = createSwordMesh(texLib, 0xfbbf24, 0xb45309, 0xf59e0b, 2.65, 0.11);
      spear.position.set(0.25, -0.3, 0);
      spear.rotation.z = -Math.PI * 0.32;
      const tipGlow = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 10),
        makeMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 2.2 })
      );
      tipGlow.position.set(0.25, 2.25, 0);
      spear.add(tipGlow);
      rightArm.add(spear);
      extraParts.push(tipGlow);
    } else if (e.bossId === 'yin') {
      const chakram = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.065, 12, 32),
        makeMat(0xfbbf24, { emissive: 0x38bdf8, emissiveIntensity: 1.7, metalness: 0.92 })
      );
      chakram.position.set(0.42, 0, 0);
      rightArm.add(chakram);
      extraParts.push(chakram);
    } else if (e.bossId === 'wukong') {
      // Imperial Golden Crown + Extendable Ruyi Jingu Bang Staff + Nimbus Cloud + Phase 3 Asura Arms + Inferno Aura
      const goldPair = texLib.getArmorPlatePair('#b45309', '#facc15', 'gilded');
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.36, 0.36, 8),
        makeMat(0xfacc15, {
          map: goldPair.map,
          normalMap: goldPair.normalMap,
          metalness: 0.94,
          roughness: 0.15,
          emissive: 0xb45309,
          emissiveIntensity: 0.5,
        })
      );
      crown.position.y = 0.48;
      headGroup.add(crown);

      const staff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.095, 3.6, 14),
        makeMat(0xb45309, {
          map: goldPair.map,
          normalMap: goldPair.normalMap,
          metalness: 0.88,
          roughness: 0.18,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.85,
        })
      );
      staff.position.set(0.35, 0.2, 0);
      rightArm.add(staff);

      const asuraLeft = new THREE.Mesh(armGeo, accentMat);
      asuraLeft.position.set(0, 1.38 * scale, 0.68 * scale);
      asuraLeft.rotation.z = 0.4;
      asuraLeft.visible = false;
      const asuraRight = new THREE.Mesh(armGeo, accentMat);
      asuraRight.position.set(0, 1.38 * scale, -0.68 * scale);
      asuraRight.rotation.z = 0.4;
      asuraRight.visible = false;

      const nimbusCloud = new THREE.Group();
      const cloudMat = makeMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.1, transparent: true, opacity: 0.88 });
      const cMain = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), cloudMat);
      cMain.scale.set(1.5, 0.45, 0.9);
      const cLeft = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), cloudMat);
      cLeft.position.set(-0.7, 0.06, 0.25);
      const cRight = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), cloudMat);
      cRight.position.set(0.7, 0.06, -0.25);
      nimbusCloud.add(cMain, cLeft, cRight);
      nimbusCloud.position.y = -0.2;
      nimbusCloud.visible = false;

      const infernoAura = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.075, 10, 32),
        makeMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 2.2, transparent: true, opacity: 0.85 })
      );
      infernoAura.rotation.x = Math.PI / 2;
      infernoAura.position.y = 0.95 * scale;
      infernoAura.visible = false;

      bodyGroup.add(asuraLeft, asuraRight, nimbusCloud, infernoAura);
      // Fixed index contract for scene3d: 0,1 = Asura arms; 2 = Nimbus cloud; 3 = Extendable staff; 4 = Inferno aura
      extraParts.push(asuraLeft, asuraRight, nimbusCloud, staff, infernoAura);
    }
  }

  const actorHeight = 1.65 * scale;
  const statusVisuals = createStatusVisuals(0.45 * scale, actorHeight);
  root.add(statusVisuals.icePrism);
  root.add(statusVisuals.fireGroup);
  root.add(statusVisuals.slowRing);

  // Floating High-DPI Canvas Sprite for Name, HP Bar & Status Icon Badges
  const infoCanvas = document.createElement('canvas');
  infoCanvas.width = 512;
  infoCanvas.height = 128;
  const infoTexture = new THREE.CanvasTexture(infoCanvas);
  infoTexture.colorSpace = THREE.SRGBColorSpace;
  infoTexture.minFilter = THREE.LinearFilter;
  infoTexture.magFilter = THREE.LinearFilter;
  const infoMat = new THREE.SpriteMaterial({
    map: infoTexture,
    transparent: true,
    depthTest: false,
  });
  const infoSprite = new THREE.Sprite(infoMat);
  infoSprite.scale.set(2.8 * Math.min(1.4, scale), 0.7 * Math.min(1.4, scale), 1);
  infoSprite.position.set(0, actorHeight + 0.55, 0);
  infoSprite.renderOrder = 15;
  root.add(infoSprite);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    extraParts,
    tintMaterials,
    baseColors: tintMaterials.map((m) => m.color.clone()),
    statusVisuals,
    infoSprite,
    infoCanvas,
    infoTexture,
  };
}

export function updateEnemyInfoSprite(rig: ActorRig3D, e: EnemyEntity) {
  if (!rig.infoCanvas || !rig.infoTexture) return;

  const hpPct = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
  const isFrozen = Boolean(e.freezeTimer && e.freezeTimer > 0);
  const isBurned = Boolean(e.burnTimer && e.burnTimer > 0);
  const isSlowed = e.slowTimer > 0;
  const isStunned = Boolean(e.isStunned);

  const key = `${Math.round(hpPct * 100)}_${isFrozen ? 1 : 0}_${isBurned ? 1 : 0}_${isSlowed ? 1 : 0}_${isStunned ? 1 : 0}_${e.name}`;
  if (rig.lastHudKey === key) return;
  rig.lastHudKey = key;

  const ctx = rig.infoCanvas.getContext('2d')!;
  const w = rig.infoCanvas.width;
  const h = rig.infoCanvas.height;
  ctx.clearRect(0, 0, w, h);

  // Status icon badges row (crisp canvas vectors)
  const badges: { kind: 'frozen' | 'burned' | 'slowed'; bg: string; border: string }[] = [];
  if (isFrozen) badges.push({ kind: 'frozen', bg: '#083344', border: '#67e8f9' });
  if (isBurned) badges.push({ kind: 'burned', bg: '#431407', border: '#fb923c' });
  if (isSlowed) badges.push({ kind: 'slowed', bg: '#0c4a6e', border: '#60a5fa' });

  if (badges.length > 0) {
    const startX = w / 2 - ((badges.length - 1) * 44) / 2;
    badges.forEach((b, idx) => {
      const bx = startX + idx * 44;
      const by = 24;
      ctx.fillStyle = b.bg;
      ctx.strokeStyle = b.border;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      if (b.kind === 'frozen') {
        ctx.strokeStyle = '#a5f3fc';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        for (let a = 0; a < 3; a++) {
          const ang = (a * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(bx + Math.cos(ang) * 9, by + Math.sin(ang) * 9);
          ctx.lineTo(bx - Math.cos(ang) * 9, by - Math.sin(ang) * 9);
          ctx.stroke();
        }
      } else if (b.kind === 'burned') {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(bx, by - 10);
        ctx.quadraticCurveTo(bx + 9, by, bx, by + 10);
        ctx.quadraticCurveTo(bx - 9, by, bx, by - 10);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(bx, by + 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.moveTo(bx, by - 10);
        ctx.quadraticCurveTo(bx + 8, by + 3, bx, by + 10);
        ctx.quadraticCurveTo(bx - 8, by + 3, bx, by - 10);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // Name / Stun indicator
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (isStunned) {
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 21px "Outfit", sans-serif';
    ctx.fillText('ATURDIDO (2x DAÑO)', w / 2, 66);
    for (const sx of [w / 2 - 126, w / 2 + 126]) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      for (let p = 0; p < 10; p++) {
        const rad = p % 2 === 0 ? 8 : 3.5;
        const a = (p * Math.PI) / 5 - Math.PI / 2;
        if (p === 0) ctx.moveTo(sx + Math.cos(a) * rad, 59 + Math.sin(a) * rad);
        else ctx.lineTo(sx + Math.cos(a) * rad, 59 + Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.font = 'bold 22px "Outfit", sans-serif';
    ctx.fillText(e.name, w / 2 + 2, 68);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(e.name, w / 2, 66);
  }

  // Smooth rounded HP bar
  const barW = 280;
  const barH = 18;
  const barX = (w - barW) / 2;
  const barY = 78;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (hpPct > 0) {
    ctx.fillStyle = isFrozen ? '#38bdf8' : hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#eab308' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(barX + 2, barY + 2, Math.max(8, (barW - 4) * hpPct), barH - 4, 7);
    ctx.fill();
  }

  rig.infoTexture.needsUpdate = true;
}
