import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DEFAULT_CAT_APPEARANCE } from './gameState';
import { createTartaroModel } from './models3d';
import { ProceduralTextureLibrary } from './textures3d';
import { CatAppearance } from './types';

interface Presentation3DProps {
  appearance?: CatAppearance;
  equippedWeaponId?: string;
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

export const Presentation3D: React.FC<Presentation3DProps> = ({
  appearance,
  equippedWeaponId = 'basic_pistol',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const appearanceKey = JSON.stringify(appearance || DEFAULT_CAT_APPEARANCE);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = Math.max(1, mount.clientWidth || window.innerWidth);
    const height = Math.max(1, mount.clientHeight || window.innerHeight);
    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070412);
    scene.fog = new THREE.FogExp2(0x0d0822, 0.0125);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;
    pmremGenerator.dispose();

    const texLib = new ProceduralTextureLibrary(isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4));
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const registerAniso = (tex?: THREE.Texture | null) => {
      if (tex) tex.anisotropy = Math.min(8, maxAniso || 4);
      return tex ?? null;
    };

    // Camera framing: foreground cliff cat on bottom-left gazing across valley toward the castle sitting on the flat mountain pass plateau
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    const baseCamPos = new THREE.Vector3(-4.55, 2.32, 5.35);
    const baseCamTarget = new THREE.Vector3(3.1, 3.65, -18.5);
    camera.position.copy(baseCamPos);
    camera.lookAt(baseCamTarget);

    // Panoramic Dramatic Twilight Sky Dome (replaces blank dark void)
    const skyPanoTex = texLib.getIntroSkyTexture();
    registerAniso(skyPanoTex);
    const skyDome = new THREE.Mesh(
      new THREE.CylinderGeometry(88, 88, 60, 48, 1, true),
      new THREE.MeshBasicMaterial({
        map: skyPanoTex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      })
    );
    skyDome.position.set(0, 14, -22);
    skyDome.rotation.y = Math.PI * 0.45;
    scene.add(skyDome);

    // 3-Point Key-Art Lighting Rig
    const hemi = new THREE.HemisphereLight(0xa5b4fc, 0x1e132b, 0.82);
    scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xe0e7ff, 1.85);
    moonKey.position.set(16, 26, -24);
    moonKey.castShadow = !isSoftwareGl;
    moonKey.shadow.mapSize.set(1024, 1024);
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.02;
    scene.add(moonKey);

    const rimLight = new THREE.DirectionalLight(0xc084fc, 1.25);
    rimLight.position.set(-12, 10, -8);
    scene.add(rimLight);

    const cliffWarmLight = new THREE.PointLight(0xf59e0b, 2.3, 12, 2);
    cliffWarmLight.position.set(-1.3, 1.45, 2.45);
    scene.add(cliffWarmLight);

    const castleBeaconLight = new THREE.PointLight(0xfbbf24, 8.5, 48, 1.3);
    castleBeaconLight.position.set(7.4, 11.5, -30);
    scene.add(castleBeaconLight);

    // PBR texture sets
    const cliffPair = texLib.getVolcanicRockPair('#171123', '#7c3aed');
    registerAniso(cliffPair.map);
    const ruinPair = texLib.getConcreteRuinPair('#26223a', '#818cf8');
    registerAniso(ruinPair.map);
    const metalPair = texLib.getBrushedMetalPair('#475569', '#1e293b');
    registerAniso(metalPair.map);
    const goldPair = texLib.getArmorPlatePair('#92400e', '#fbbf24', 'gilded');
    registerAniso(goldPair.map);
    const mossPair = texLib.getFurPair('#14532d', '#22c55e');
    registerAniso(mossPair.map);
    const scarfPair = texLib.getRuneClothPair('#581c87', '#e879f9');
    registerAniso(scarfPair.map);

    const obsidianMat = new THREE.MeshStandardMaterial({
      map: cliffPair.map,
      normalMap: cliffPair.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.74,
      metalness: 0.16,
    });

    const stoneMat = new THREE.MeshStandardMaterial({
      map: ruinPair.map,
      normalMap: ruinPair.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.58,
      metalness: 0.24,
    });

    const spireSteelMat = new THREE.MeshStandardMaterial({
      map: metalPair.map,
      normalMap: metalPair.normalMap,
      roughness: 0.24,
      metalness: 0.88,
    });

    const gildedTrimMat = new THREE.MeshStandardMaterial({
      map: goldPair.map,
      normalMap: goldPair.normalMap,
      roughness: 0.22,
      metalness: 0.92,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.3,
    });

    const mossMat = new THREE.MeshStandardMaterial({
      map: mossPair.map,
      normalMap: mossPair.normalMap,
      roughness: 0.85,
    });

    const arcaneWindowMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.1,
    });

    const emberWindowMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf97316,
      emissiveIntensity: 2.1,
      roughness: 0.18,
    });

    // ------------------------------------------------------------------
    // 1. FOREGROUND CLIFF LEDGE + ANCIENT RUNE PARAPET & FOLIAGE
    // ------------------------------------------------------------------
    const cliffGroup = new THREE.Group();
    cliffGroup.position.set(-2.35, 0, 2.1);
    scene.add(cliffGroup);

    const mainLedge = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 5.1, 6.2, 12), obsidianMat);
    mainLedge.position.set(-0.2, -3.12, 0.2);
    mainLedge.rotation.y = 0.4;
    mainLedge.receiveShadow = true;
    cliffGroup.add(mainLedge);

    const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 3.15, 0.48, 12), stoneMat);
    topSlab.position.set(-0.15, -0.22, 0.05);
    topSlab.rotation.y = 0.25;
    topSlab.receiveShadow = true;
    cliffGroup.add(topSlab);

    // Subtle carved rune ring on the lookout cliff surface
    const cliffRuneRing = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.24, 32),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      })
    );
    cliffRuneRing.rotation.x = -Math.PI / 2;
    cliffRuneRing.position.set(-0.05, 0.03, -0.1);
    cliffGroup.add(cliffRuneRing);

    const outCropPositions: [number, number, number, number, number][] = [
      [-1.85, -0.2, 0.85, 0.95, 0.4],
      [1.45, -0.55, -0.85, 0.85, -0.35],
      [-0.85, -0.45, -1.55, 0.72, 0.7],
      [0.45, -0.35, 1.55, 0.65, -0.2],
    ];
    outCropPositions.forEach(([ox, oy, oz, os, rot]) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(os, 0), obsidianMat);
      rock.position.set(ox, oy, oz);
      rock.scale.set(1.2, 0.72, 1.0);
      rock.rotation.set(0.2, rot, 0.15);
      rock.castShadow = true;
      rock.receiveShadow = true;
      cliffGroup.add(rock);
    });

    // Emerald mountain moss / shrub tufts around cliff rocks
    [
      [-1.4, 0.06, 0.5, 0.36],
      [-1.15, 0.04, -1.0, 0.3],
      [1.25, 0.04, 0.18, 0.32],
    ].forEach(([gx, gy, gz, gs]) => {
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(gs, 1), mossMat);
      tuft.scale.set(1.3, 0.65, 1.1);
      tuft.position.set(gx, gy, gz);
      cliffGroup.add(tuft);
    });

    // Broken rune stone pillar + glowing arcane crystal on left cliff flank
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.48, 0.54), stoneMat);
    pillar.position.set(-1.75, 0.7, -0.55);
    pillar.rotation.set(0.05, 0.35, -0.06);
    pillar.castShadow = true;
    cliffGroup.add(pillar);

    const pillarCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), arcaneWindowMat);
    pillarCap.position.set(-1.78, 1.66, -0.55);
    cliffGroup.add(pillarCap);

    // Lantern brazier illuminating Tártaro's side
    const brazierBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.24, 8), spireSteelMat);
    brazierBowl.position.set(1.05, 0.14, 0.48);
    cliffGroup.add(brazierBowl);

    const brazierFlame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 7), emberWindowMat);
    brazierFlame.position.set(1.05, 0.4, 0.48);
    cliffGroup.add(brazierFlame);

    // ------------------------------------------------------------------
    // 2. HERO CAT (TÁRTARO) GAZING ACROSS THE VALLEY AT THE CASTLE
    // ------------------------------------------------------------------
    const castleX = 7.2;
    const valleyPlateauY = 1.6;
    const castleZ = -31.5;
    const catPosX = -2.38;
    const catPosZ = 1.98;

    const activeAppearance: CatAppearance = {
      ...DEFAULT_CAT_APPEARANCE,
      ...(appearance || {}),
    };
    const catRig = createTartaroModel(texLib, equippedWeaponId, activeAppearance);
    catRig.root.position.set(catPosX, 0.02, catPosZ);
    catRig.root.scale.setScalar(1.1);
    const faceCastleYaw = Math.atan2(-(castleZ - catPosZ), castleX - catPosX);
    catRig.root.rotation.y = faceCastleYaw;
    scene.add(catRig.root);

    // Ground contact shadow beneath Tártaro
    const catShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 1.05),
      new THREE.MeshBasicMaterial({
        map: texLib.getContactShadowTexture(),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    catShadow.rotation.x = -Math.PI / 2;
    catShadow.position.set(catPosX, 0.032, catPosZ);
    scene.add(catShadow);

    // Dynamic windswept hero scarf/cloak ribbon with woven rune cloth texture
    const scarfMat = new THREE.MeshStandardMaterial({
      map: scarfPair.map,
      normalMap: scarfPair.normalMap,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.48,
      roughness: 0.52,
      side: THREE.DoubleSide,
    });
    const scarfGeo = new THREE.PlaneGeometry(1.02, 0.3, 10, 2);
    const scarfRibbon = new THREE.Mesh(scarfGeo, scarfMat);
    scarfRibbon.position.set(-0.58, 0.94, 0.02);
    scarfRibbon.rotation.y = Math.PI * 0.08;
    catRig.bodyGroup.add(scarfRibbon);
    const scarfBasePos = Float32Array.from(scarfGeo.attributes.position.array as Float32Array);

    // ------------------------------------------------------------------
    // 3. FLAT VALLEY PLATEAU NESTLED BETWEEN TWO TOWERING MOUNTAINS + CASTLE
    // ------------------------------------------------------------------
    const valleyGroup = new THREE.Group();
    valleyGroup.position.set(castleX, 0, castleZ);
    scene.add(valleyGroup);

    // Broad, FLAT Stone Valley Saddle / Plain resting BETWEEN the left and right mountain peaks
    const flatPlainSlab = new THREE.Mesh(new THREE.BoxGeometry(22.0, 5.2, 16.5), obsidianMat);
    flatPlainSlab.position.set(0, valleyPlateauY - 2.6, 0);
    flatPlainSlab.receiveShadow = true;
    valleyGroup.add(flatPlainSlab);

    const flatCourtyardTerrace = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.72, 13.4), stoneMat);
    flatCourtyardTerrace.position.set(0, valleyPlateauY + 0.36, 0);
    flatCourtyardTerrace.receiveShadow = true;
    valleyGroup.add(flatCourtyardTerrace);

    // Horizontal causeway viaduct leading forward across the valley floor toward foreground
    const viaductDeck = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.56, 13.5), stoneMat);
    viaductDeck.position.set(0, valleyPlateauY + 0.2, 10.6);
    valleyGroup.add(viaductDeck);
    for (const pz of [7.5, 11.2, 14.8]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.5, 1.2), obsidianMat);
      pier.position.set(0, valleyPlateauY - 2.55, pz);
      valleyGroup.add(pier);
    }

    // COLOSSAL LEFT FLANKING MOUNTAIN rising dramatically beside the flat castle plain
    const leftMountainMain = new THREE.Mesh(new THREE.ConeGeometry(13.8, 25.5, 10), obsidianMat);
    leftMountainMain.position.set(-16.8, 7.6, -2.5);
    leftMountainMain.rotation.y = 0.35;
    leftMountainMain.receiveShadow = true;
    valleyGroup.add(leftMountainMain);

    const leftMountainShoulder = new THREE.Mesh(new THREE.ConeGeometry(9.6, 17.0, 8), obsidianMat);
    leftMountainShoulder.position.set(-11.2, 3.2, 3.4);
    leftMountainShoulder.rotation.y = 0.7;
    valleyGroup.add(leftMountainShoulder);

    // COLOSSAL RIGHT FLANKING MOUNTAIN rising dramatically on the other side of the flat castle plain
    const rightMountainMain = new THREE.Mesh(new THREE.ConeGeometry(14.8, 27.5, 10), obsidianMat);
    rightMountainMain.position.set(17.8, 8.2, -1.8);
    rightMountainMain.rotation.y = -0.25;
    rightMountainMain.receiveShadow = true;
    valleyGroup.add(rightMountainMain);

    const rightMountainShoulder = new THREE.Mesh(new THREE.ConeGeometry(10.2, 18.2, 8), obsidianMat);
    rightMountainShoulder.position.set(11.8, 3.6, 3.6);
    rightMountainShoulder.rotation.y = -0.6;
    valleyGroup.add(rightMountainShoulder);

    // Low distant mountain pass wall behind the valley
    const backPassRidgeL = new THREE.Mesh(new THREE.ConeGeometry(12, 16, 8), obsidianMat);
    backPassRidgeL.position.set(-10.5, 2.5, -18.5);
    const backPassRidgeR = new THREE.Mesh(new THREE.ConeGeometry(12.5, 16.5, 8), obsidianMat);
    backPassRidgeR.position.set(11.5, 2.8, -18.5);
    valleyGroup.add(backPassRidgeL, backPassRidgeR);

    // Midground dark valley ridges separating cliff foreground and mountain pass
    const midRidge1 = new THREE.Mesh(new THREE.ConeGeometry(9.5, 9.2, 7), obsidianMat);
    midRidge1.position.set(-10.5, -5.6, -14.5);
    scene.add(midRidge1);

    const midRidge2 = new THREE.Mesh(new THREE.ConeGeometry(8.5, 8.2, 6), obsidianMat);
    midRidge2.position.set(15.2, -6.0, -16.5);
    scene.add(midRidge2);

    // 3D Castle Citadel resting SQUARELY on the flat stone courtyard between the two mountains
    const castleGroup = new THREE.Group();
    castleGroup.position.set(0, valleyPlateauY + 0.72, -0.4);
    castleGroup.rotation.y = -0.26;
    valleyGroup.add(castleGroup);

    // Outer bastion curtain wall & crenellations grounded flat at y = 0
    const outerWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 2.2, 8.4), stoneMat);
    outerWall.position.y = 1.1;
    outerWall.castShadow = true;
    outerWall.receiveShadow = true;
    castleGroup.add(outerWall);

    for (let cx = -4.5; cx <= 4.5; cx += 1.5) {
      const merlonFront = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.55), stoneMat);
      merlonFront.position.set(cx, 2.52, 4.05);
      const merlonBack = merlonFront.clone();
      merlonBack.position.z = -4.05;
      castleGroup.add(merlonFront, merlonBack);
    }

    // Grand Central Keep
    const centralKeep = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 4.0), stoneMat);
    centralKeep.position.set(0, 3.8, -0.3);
    centralKeep.castShadow = true;
    castleGroup.add(centralKeep);

    // Keep Corner Buttresses
    [
      [-2.15, -2.35],
      [2.15, -2.35],
      [-2.15, 1.75],
      [2.15, 1.75],
    ].forEach(([bx, bz]) => {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.6, 0.7), spireSteelMat);
      buttress.position.set(bx, 3.9, bz);
      castleGroup.add(buttress);
    });

    // Central High Gothic Roof + Gilded Spire
    const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.6, 4), spireSteelMat);
    keepRoof.position.set(0, 9.2, -0.3);
    keepRoof.rotation.y = Math.PI / 4;
    castleGroup.add(keepRoof);

    const centralFinial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.5, 6), gildedTrimMat);
    centralFinial.position.set(0, 12.1, -0.3);
    castleGroup.add(centralFinial);

    // Glowing cathedral beacon windows on the Keep facing Tártaro
    [-1.05, 0, 1.05].forEach((wx, idx) => {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, idx === 1 ? 2.1 : 1.35, 0.25),
        idx === 1 ? arcaneWindowMat : emberWindowMat
      );
      win.position.set(wx, idx === 1 ? 4.8 : 4.2, 1.72);
      castleGroup.add(win);
    });

    // Grand Arched Gatehouse opening straight onto the flat viaduct
    const gateArch = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.9, 1.4), spireSteelMat);
    gateArch.position.set(0, 1.45, 4.25);
    castleGroup.add(gateArch);

    const gateGlow = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.85, 0.35), emberWindowMat);
    gateGlow.position.set(0, 1.15, 4.85);
    castleGroup.add(gateGlow);

    // 4 Corner Citadel Watchtowers grounded on the flat courtyard
    const towerCoords: [number, number, number][] = [
      [-5.1, 5.2, 4.0],
      [5.1, 5.6, 4.0],
      [-5.1, 6.2, -4.0],
      [5.1, 5.4, -4.0],
    ];
    towerCoords.forEach(([tx, th, tz], idx) => {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, th, 8), stoneMat);
      tower.position.set(tx, th * 0.5, tz);
      castleGroup.add(tower);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.22, 3.0, 8), spireSteelMat);
      spire.position.set(tx, th + 1.5, tz);
      castleGroup.add(spire);

      const lantern = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 0),
        idx % 2 === 0 ? arcaneWindowMat : emberWindowMat
      );
      lantern.position.set(tx, th - 0.15, tz + 0.95);
      castleGroup.add(lantern);
    });

    // Rotating Arcane Halo Crown over the castle spire
    const castleHalo = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.13, 10, 32), gildedTrimMat);
    castleHalo.position.set(0, 11.4, -0.3);
    castleHalo.rotation.x = Math.PI / 3;
    castleGroup.add(castleHalo);

    const castleCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), arcaneWindowMat);
    castleCrystal.position.set(0, 11.4, -0.3);
    castleGroup.add(castleCrystal);

    // ------------------------------------------------------------------
    // 4. GIANT MOON + RADIAL GLOW, LIGHT RAYS, MIST LAYERS & RISING EMBERS
    // ------------------------------------------------------------------
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(6.6, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0xf3e8ff, fog: false })
    );
    moonMesh.position.set(12.5, 21.0, -68);
    scene.add(moonMesh);

    const softGlowTex = texLib.getSoftGlowTexture();
    const moonGlowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshBasicMaterial({
        map: softGlowTex,
        color: 0xc084fc,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        fog: false,
      })
    );
    moonGlowPlane.position.copy(moonMesh.position);
    moonGlowPlane.lookAt(baseCamPos);
    scene.add(moonGlowPlane);

    const moonHalo = new THREE.Mesh(
      new THREE.RingGeometry(6.75, 10.6, 48),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      })
    );
    moonHalo.position.copy(moonMesh.position);
    moonHalo.lookAt(baseCamPos);
    scene.add(moonHalo);

    // Diagonal atmospheric moonbeam light shafts descending over the valley castle
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xd8b4fe,
      transparent: true,
      opacity: 0.055,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (const bx of [2.5, 7.2, 12.0]) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(4.8, 36, 16, 1, true), beamMat);
      beam.position.set(bx, 11.5, -28);
      beam.rotation.z = -0.22;
      scene.add(beam);
    }

    // Stars (InstancedMesh)
    const starCount = 180;
    const starGeo = new THREE.OctahedronGeometry(0.11, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, fog: false });
    const starsMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      dummy.position.set(
        (Math.random() - 0.5) * 95,
        8 + Math.random() * 34,
        -48 - Math.random() * 35
      );
      const s = 0.45 + Math.random() * 1.1;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      starsMesh.setMatrixAt(i, dummy.matrix);
    }
    starsMesh.computeBoundingSphere();
    scene.add(starsMesh);

    // Soft radial mist texture for atmospheric valley layers
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 256;
    mistCanvas.height = 128;
    const mCtx = mistCanvas.getContext('2d')!;
    const mGrad = mCtx.createRadialGradient(128, 64, 12, 128, 64, 124);
    mGrad.addColorStop(0, 'rgba(139, 92, 246, 0.36)');
    mGrad.addColorStop(0.55, 'rgba(49, 46, 129, 0.18)');
    mGrad.addColorStop(1, 'rgba(15, 10, 30, 0)');
    mCtx.fillStyle = mGrad;
    mCtx.fillRect(0, 0, 256, 128);
    const mistTex = new THREE.CanvasTexture(mistCanvas);
    mistTex.colorSpace = THREE.SRGBColorSpace;

    const mistLayers: { mesh: THREE.Mesh; baseX: number; speed: number; phase: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const mMat = new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.4 - i * 0.03,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mPlane = new THREE.Mesh(new THREE.PlaneGeometry(26 + i * 3, 6.2), mMat);
      const bx = -4 + (i - 2.5) * 4.5;
      mPlane.position.set(bx, -0.6 + i * 0.45, -7.5 - i * 3.8);
      scene.add(mPlane);
      mistLayers.push({ mesh: mPlane, baseX: bx, speed: 0.25 + i * 0.06, phase: i * 1.3 });
    }

    // Drifting glowing embers rising in the cliff breeze (InstancedMesh)
    const emberCount = 52;
    const emberGeo = new THREE.OctahedronGeometry(0.055, 0);
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const emberMesh = new THREE.InstancedMesh(emberGeo, emberMat, emberCount);
    const emberData = Array.from({ length: emberCount }, () => ({
      x: -7 + Math.random() * 18,
      y: -0.5 + Math.random() * 6.5,
      z: -10 + Math.random() * 14,
      speedY: 0.55 + Math.random() * 0.85,
      speedX: 0.35 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      scale: 0.55 + Math.random() * 0.9,
    }));
    emberMesh.frustumCulled = false;
    scene.add(emberMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = Math.max(1, mountRef.current.clientWidth || window.innerWidth);
      const h = Math.max(1, mountRef.current.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let animId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        animId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          animId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          animId = window.setTimeout(cb, 80);
        }
      };
      animId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.getElapsedTime();

      pointerSmooth.x = THREE.MathUtils.damp(pointerSmooth.x, pointerTarget.x, 3.2, dt);
      pointerSmooth.y = THREE.MathUtils.damp(pointerSmooth.y, pointerTarget.y, 3.2, dt);

      camera.position.x = baseCamPos.x + Math.sin(t * 0.35) * 0.22 + pointerSmooth.x * 0.42;
      camera.position.y = baseCamPos.y + Math.cos(t * 0.48) * 0.1 + -pointerSmooth.y * 0.22;
      camera.position.z = baseCamPos.z + Math.sin(t * 0.26) * 0.18;
      camera.lookAt(
        baseCamTarget.x + pointerSmooth.x * 0.55,
        baseCamTarget.y - pointerSmooth.y * 0.28,
        baseCamTarget.z
      );

      catRig.bodyGroup.position.y = Math.sin(t * 2.1) * 0.022;
      catRig.headGroup.rotation.y = Math.sin(t * 0.72) * 0.09;
      catRig.headGroup.rotation.z = 0.06 + Math.sin(t * 1.1) * 0.03;
      if (catRig.tailGroup) {
        catRig.tailGroup.rotation.z = 0.35 + Math.sin(t * 2.4) * 0.24;
        catRig.tailGroup.rotation.y = Math.cos(t * 1.6) * 0.32;
      }
      if (catRig.rightArm) {
        catRig.rightArm.rotation.z = -0.15 + Math.sin(t * 1.9) * 0.04;
      }

      const posAttr = scarfGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = scarfBasePos[i * 3];
        const by = scarfBasePos[i * 3 + 1];
        const waveFactor = Math.max(0, 0.52 - bx);
        const wz = Math.sin(t * 5.2 + bx * 5.0) * 0.16 * waveFactor;
        const wy = by + Math.cos(t * 4.1 + bx * 4.5) * 0.08 * waveFactor;
        posAttr.setXYZ(i, bx, wy, wz);
      }
      posAttr.needsUpdate = true;
      scarfGeo.computeVertexNormals();

      pillarCap.rotation.y = t * 1.1;
      pillarCap.position.y = 1.66 + Math.sin(t * 2.4) * 0.06;
      brazierFlame.scale.set(
        1 + Math.sin(t * 14) * 0.12,
        1 + Math.cos(t * 17) * 0.18,
        1 + Math.sin(t * 12) * 0.12
      );
      cliffWarmLight.intensity = 2.0 + Math.sin(t * 11) * 0.32;

      castleHalo.rotation.z = t * 0.9;
      castleHalo.rotation.y = t * 0.5;
      castleCrystal.rotation.y = -t * 1.4;
      castleCrystal.position.y = 11.4 + Math.sin(t * 2.0) * 0.22;
      castleBeaconLight.intensity = 7.4 + Math.sin(t * 2.6) * 1.5;

      for (const m of mistLayers) {
        m.mesh.position.x = m.baseX + Math.sin(t * m.speed + m.phase) * 3.2;
      }

      for (let i = 0; i < emberCount; i++) {
        const ed = emberData[i];
        ed.y += ed.speedY * dt;
        ed.x += ed.speedX * dt;
        if (ed.y > 7.5) {
          ed.y = -0.6;
          ed.x = -7 + Math.random() * 14;
        }
        dummy.position.set(
          ed.x + Math.sin(t * 2.1 + ed.phase) * 0.35,
          ed.y,
          ed.z + Math.cos(t * 1.7 + ed.phase) * 0.25
        );
        dummy.rotation.set(t + ed.phase, t * 1.2, 0);
        dummy.scale.setScalar(ed.scale * (0.7 + 0.3 * Math.sin(t * 5 + ed.phase)));
        dummy.updateMatrix();
        emberMesh.setMatrixAt(i, dummy.matrix);
      }
      emberMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        animId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      clearTimeout(animId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });

      mistTex.dispose();
      envTarget.dispose();
      texLib.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [appearanceKey, equippedWeaponId]);

  if (webglFailed) {
    return (
      <div
        className="absolute inset-0 w-full h-full"
        style={{
          background:
            'radial-gradient(circle at 72% 26%, rgba(168, 85, 247, 0.38) 0%, rgba(49, 46, 129, 0.45) 35%, #070512 100%)',
        }}
      />
    );
  }

  return <div ref={mountRef} className="absolute inset-0 w-full h-full overflow-hidden" />;
};
