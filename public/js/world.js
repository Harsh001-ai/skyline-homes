import * as THREE from 'three';
import {
  createMarblePBR,
  createTravertinePBR,
  createFlutedWoodPBR,
  createWoodFloorPBR,
  createBrushedMetalRoughness,
  createDeckPBR,
  createFabricPBR,
  createRugTexture,
  createPlazaPBR,
  createTowerCurtainTextures,
  createSignTexture,
  createArtworkTexture,
  createQuartzTexture,
  createTVScreenTexture,
  createCurtainTexture,
  createAsphaltRoadTexture,
  createSidewalkTexture,
  createConcreteCladdingPBR,
  createMumbaiHighriseTextures,
  createPalmFrondTexture,
  createWetRoughnessTexture,
  createMumbaiCurbTexture,
  createContactShadowTexture,
  createCrosswalkTexture,
  createEmeraldMarbleTexture,
  createSunburstArchTexture,
  createArchRugTexture,
  createBalconyTileTexture,
  createGrassPBR,
  createGranitePBR,
  createBacksplashTilePBR,
  createRattanPBR,
  createParkBenchWoodPBR,
  createInterlockingPaverPBR,
  createSoilMulchPBR,
  createTactilePavingTexture,
  createCivicStonePBR,
  createHospitalCrossSign,
  createLandmarkSign,
  createVenetianPlasterPBR,
  createStatuarioMarblePBR,
  createHerringboneOakPBR,
  createBlackoutCurtainPBR,
  createTeakWoodPBR,
  createSeamlessPlasterPBR,
  createDoormatPBR,
  createLeafyFoliagePBR,
} from './textures.js';
import {
  createSculptedMonsteraPlant,
  createSculptedDuvet,
  createIndentedPillow,
  createCoffeeTableProps,
  createEspressoMachine,
  createKitchenClutter,
  createLEDWardrobe,
  createHingedLuxuryDoor,
  createSlidingGlassLiftDoor,
  createWallSwitchboard,
  createBedsideProps,
} from './interior-props.js';
import { loadInteriorGLBs } from './interior-loader.js';
import { loadScanPBR, applyScanToMaterial } from './pbr-scans.js';

export const PODIUM_HEIGHT = 11.4;
export const FLOOR_STEP = 5.2;
export const MIN_FLOOR = 2;
export const MAX_FLOOR = 20;
export const FLOOR_HEIGHT = PODIUM_HEIGHT + (12 - 1) * FLOOR_STEP; // Default reference height (Floor 12)

export const UNIT_WINGS = {
  A: { key: 'A', label: 'Unit A', facing: 'Sea Link & Arabian Sea', yaw: 0, premiumCr: 0.65 },
  B: { key: 'B', label: 'Unit B', facing: 'Worli Skyline & Metro', yaw: Math.PI, premiumCr: 0.0 },
  C: { key: 'C', label: 'Unit C', facing: 'Central Park & Bay', yaw: -Math.PI / 2, premiumCr: 0.28 },
};

export function getFloorElevation(floorNum) {
  const clamped = Math.min(MAX_FLOOR, Math.max(MIN_FLOOR, Math.round(floorNum)));
  return PODIUM_HEIGHT + (clamped - 1) * FLOOR_STEP;
}

export const SOFA_SWATCHES = [
  { name: 'Warm Oatmeal Taupe', hex: '#b8ae9e' },
  { name: 'Refined Slate Velvet', hex: '#4a5664' },
  { name: 'Coastal Teal', hex: '#1e7874' },
  { name: 'Marigold', hex: '#d89030' },
  { name: 'Coastal Navy', hex: '#26415f' },
  { name: 'Sand Linen', hex: '#cab79b' },
];

function makeRoundedRectShape(w, d, r) {
  const hw = w / 2; const hd = d / 2;
  const cr = Math.min(r, hw * 0.49, hd * 0.49);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hd);
  s.lineTo(hw - cr, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + cr);
  s.lineTo(hw, hd - cr); s.quadraticCurveTo(hw, hd, hw - cr, hd);
  s.lineTo(-hw + cr, hd); s.quadraticCurveTo(-hw, hd, -hw, hd - cr);
  s.lineTo(-hw, -hd + cr); s.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
  return s;
}

function makeRoundedBlockGeo(w, h, d, r = 0.08, bevel = 0.04, bevelSegs = 3) {
  const geo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w - bevel * 2, d - bevel * 2, r), {
    depth: Math.max(0.01, h - bevel * 2),
    bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevelSegs, curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2); geo.center();
  return geo;
}

function makeOvalGeo(rx, rz, h, bevel = 0.02) {
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, h - bevel * 2),
    bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 32,
  });
  geo.rotateX(-Math.PI / 2); geo.center();
  return geo;
}

function addBox(parent, w, h, d, mat, x, y, z, opts = {}) {
  const geo = opts.round ? makeRoundedBlockGeo(w, h, d, opts.round, opts.bevel ?? 0.03) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.castShadow ?? false;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  if (opts.name) mesh.name = opts.name;
  parent.add(mesh);
  if (opts.collide) {
    opts.collide.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y - h / 2, maxY: y + h / 2 });
  }
  return mesh;
}

function createSculptedVase(mat, scale = 1, hasBranches = true) {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.11, 0), new THREE.Vector2(0.16, 0.14),
    new THREE.Vector2(0.15, 0.28), new THREE.Vector2(0.075, 0.42), new THREE.Vector2(0.065, 0.5), new THREE.Vector2(0.082, 0.54),
  ];
  const vase = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mat);
  vase.castShadow = true; g.add(vase);
  if (hasBranches) {
    const stemMat = new THREE.MeshStandardMaterial({ color: '#6b533b', roughness: 0.85 });
    const bloomMat = new THREE.MeshStandardMaterial({ color: '#f7f3eb', roughness: 0.65 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.46, 0),
        new THREE.Vector3(Math.cos(a) * 0.08, 0.68, Math.sin(a) * 0.08),
        new THREE.Vector3(Math.cos(a) * 0.22, 0.86 + (i % 2) * 0.08, Math.sin(a) * 0.22),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.009, 6, false), stemMat));
      for (let b = 0; b < 3; b++) {
        const bl = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), bloomMat);
        bl.scale.set(1.15, 0.7, 1); bl.position.copy(curve.getPoint(0.55 + b * 0.2)).add(new THREE.Vector3((b - 1) * 0.025, 0.02, 0.02));
        g.add(bl);
      }
    }
  }
  g.scale.setScalar(scale); return g;
}

// Shared alpha-mapped frond texture & vertex-shader wind sway uniform (initialized per world!)
let _palmFrondMat = null;
const _windTimeUniform = { value: 0 };
const _tailTrailUniform = { value: 0.0 };
function getPalmFrondMaterial() {
  if (_palmFrondMat) return _palmFrondMat;
  const tex = createPalmFrondTexture();
  _palmFrondMat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.42,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  _palmFrondMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = _windTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float sway = (uv.y * uv.y) * 0.14 * sin(uWindTime * 1.45 + position.x * 0.9 + position.z * 0.7);
         transformed.x += sway;
         transformed.y += (uv.y * uv.y) * 0.05 * cos(uWindTime * 1.2 + position.z);`
      );
  };
  return _palmFrondMat;
}

// Fuller curved-trunk palm tree with layered alpha-mapped arching fronds & vertex-shader wind sway
function createPalmTree(height = 9.5, curveLean = 1.2) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b533e', roughness: 0.94 });
  const ringMat = new THREE.MeshStandardMaterial({ color: '#4d3a2a', roughness: 0.96 });
  const leafMat = getPalmFrondMaterial();
  const coconutMat = new THREE.MeshStandardMaterial({ color: '#4a3622', roughness: 0.85 });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(curveLean * 0.25, height * 0.34, curveLean * 0.12),
    new THREE.Vector3(curveLean * 0.68, height * 0.68, -curveLean * 0.1),
    new THREE.Vector3(curveLean, height, 0),
  ]);
  const geo = new THREE.TubeGeometry(curve, 16, 0.24, 10, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp(pos.getY(i) / height, 0, 1);
    const c = curve.getPoint(t); const sc = THREE.MathUtils.lerp(1.42, 0.62, t);
    pos.setX(i, c.x + (pos.getX(i) - c.x) * sc); pos.setZ(i, c.z + (pos.getZ(i) - c.z) * sc);
  }
  geo.computeVertexNormals();
  const tr = new THREE.Mesh(geo, trunkMat); tr.castShadow = true; g.add(tr);
  for (let r = 1; r < 12; r++) {
    const t = r / 12;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(THREE.MathUtils.lerp(0.3, 0.16, t), 0.025, 6, 12), ringMat);
    ring.rotation.x = Math.PI / 2; ring.position.copy(curve.getPoint(t)); g.add(ring);
  }

  const crown = new THREE.Group(); crown.position.copy(curve.getPoint(1));
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), coconutMat);
    nut.position.set(Math.cos(ca) * 0.24, -0.22, Math.sin(ca) * 0.24); crown.add(nut);
  }

  // Two lush overlapping tiers of curved alpha-cutout palm fronds!
  const makeArchFrond = (len, width, droop) => {
    const fg = new THREE.PlaneGeometry(width, len, 2, 7);
    fg.translate(0, len / 2, 0);
    const fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const y = fp.getY(i) / len;
      const x = fp.getX(i);
      const archY = Math.sin(y * Math.PI * 0.72) * (len * 0.35) - y * y * droop;
      const vFold = -Math.abs(x) * 0.28; // natural V-fold cross section
      fp.setY(i, archY + vFold);
      fp.setZ(i, y * len * 0.88);
    }
    fg.computeVertexNormals();
    return fg;
  };
  const upperGeo = makeArchFrond(4.1, 1.85, 1.1);
  const lowerGeo = makeArchFrond(4.5, 2.05, 2.25);

  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(upperGeo, leafMat);
    m.rotation.y = (i / 8) * Math.PI * 2;
    m.rotation.x = -0.28;
    crown.add(m);
  }
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(lowerGeo, leafMat);
    m.rotation.y = (i / 9) * Math.PI * 2 + 0.35;
    m.rotation.x = 0.08;
    crown.add(m);
  }
  g.add(crown);
  return g;
}

function createIndoorPlant(scale = 1) {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: '#cdc4b6', roughness: 0.48 });
  const soilMat = new THREE.MeshStandardMaterial({ color: '#33261d', roughness: 1 });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#5c4531', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2e5d38', roughness: 0.38, side: THREE.DoubleSide });
  const potPts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.24, 0), new THREE.Vector2(0.36, 0.25), new THREE.Vector2(0.38, 0.48), new THREE.Vector2(0.34, 0.64), new THREE.Vector2(0.31, 0.64), new THREE.Vector2(0.31, 0.56)];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 24), potMat); pot.castShadow = true; g.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.31, 20), soilMat); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.58; g.add(soil);
  [
    [new THREE.Vector3(0, 0.56, 0), new THREE.Vector3(0.05, 1.05, 0.02), new THREE.Vector3(0.16, 1.62, 0.08)],
    [new THREE.Vector3(0, 0.56, 0), new THREE.Vector3(-0.08, 0.98, -0.05), new THREE.Vector3(-0.22, 1.48, -0.14)],
    [new THREE.Vector3(0, 0.56, 0), new THREE.Vector3(0.02, 0.92, -0.08), new THREE.Vector3(0.04, 1.32, -0.22)],
  ].forEach((pts, bi) => {
    const c = new THREE.CatmullRomCurve3(pts);
    const st = new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.022, 7, false), stemMat); st.castShadow = true; g.add(st);
    for (let i = 0; i < 6; i++) {
      const p = c.getPoint(0.35 + (i / 5) * 0.65); const a = i * 2.1 + bi * 1.3;
      const lf = new THREE.Mesh(makeOvalGeo(0.18, 0.27, 0.012, 0), leafMat);
      lf.position.set(p.x + Math.cos(a) * 0.14, p.y + 0.04, p.z + Math.sin(a) * 0.14);
      lf.rotation.set(0.35 * Math.sin(a), a, 0.35 * Math.cos(a)); g.add(lf);
    }
  });
  g.scale.setScalar(scale); return g;
}

function addDownlight(parent, x, y, z, glowMat, darkMat) {
  const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.03, 16), darkMat); trim.position.set(x, y, z); parent.add(trim);
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.085, 16), glowMat); bulb.rotation.x = Math.PI / 2; bulb.position.set(x, y - 0.016, z); parent.add(bulb);
}

function createDiningChair(fabricMat, legMat, brassMat) {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(makeOvalGeo(0.24, 0.23, 0.075, 0.025), fabricMat); seat.position.y = 0.45; seat.castShadow = true; g.add(seat);
  const bm = fabricMat.clone(); bm.side = THREE.DoubleSide;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.245, 0.34, 20, 1, true, Math.PI * 0.65, Math.PI * 0.7), bm); back.position.set(0, 0.67, 0); g.add(back);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.026, 8, 20, Math.PI * 0.7), fabricMat); rim.rotation.x = Math.PI / 2; rim.rotation.z = Math.PI * 0.15; rim.position.set(0, 0.84, 0); g.add(rim);
  for (const [lx, lz, tilt] of [[-0.17, -0.15, 0.08], [0.17, -0.15, -0.08], [-0.17, 0.16, 0.08], [0.17, 0.16, -0.08]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.44, 8), legMat); leg.position.set(lx, 0.22, lz); leg.rotation.z = tilt; g.add(leg);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.05, 8), brassMat); cap.position.set(lx * 1.08, 0.025, lz); g.add(cap);
  }
  return g;
}

function createLoungeArmchair(woodMat, cushionMat, pillowMat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(makeRoundedBlockGeo(0.92, 0.12, 0.88, 0.12, 0.02), woodMat); base.position.y = 0.28; base.castShadow = true; g.add(base);
  const seat = new THREE.Mesh(makeRoundedBlockGeo(0.78, 0.19, 0.76, 0.1, 0.045), cushionMat); seat.position.set(0, 0.43, 0.03); seat.castShadow = true; g.add(seat);
  const back = new THREE.Mesh(makeRoundedBlockGeo(0.78, 0.46, 0.18, 0.08, 0.045), cushionMat); back.position.set(0, 0.68, -0.32); back.rotation.x = -0.16; back.castShadow = true; g.add(back);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(makeRoundedBlockGeo(0.11, 0.26, 0.72, 0.05, 0.02), woodMat); arm.position.set(s * 0.42, 0.47, -0.02); g.add(arm);
    for (const lz of [-0.32, 0.32]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.28, 10), woodMat); l.position.set(s * 0.36, 0.14, lz); g.add(l); }
  }
  if (pillowMat) {
    const pil = new THREE.Mesh(makeRoundedBlockGeo(0.42, 0.32, 0.12, 0.06, 0.035), pillowMat);
    pil.position.set(0.06, 0.65, -0.16); pil.rotation.set(-0.32, 0.12, 0.08); g.add(pil);
  }
  return g;
}

function createReceptionistRobot(brushedRough) {
  const root = new THREE.Group(); root.position.set(0, 0, -0.62);
  const ceramicMat = new THREE.MeshPhysicalMaterial({ color: '#f4efe7', roughness: 0.18, metalness: 0.06, clearcoat: 0.65, clearcoatRoughness: 0.16 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#c9a667', roughness: 0.26, roughnessMap: brushedRough, metalness: 0.88 });
  const jointMat = new THREE.MeshStandardMaterial({ color: '#272f3a', roughness: 0.38, metalness: 0.72 });
  const visorMat = new THREE.MeshPhysicalMaterial({ color: '#0e1620', roughness: 0.06, metalness: 0.4, clearcoat: 1.0, clearcoatRoughness: 0.06 });
  const glowMat = new THREE.MeshStandardMaterial({ color: '#80e5da', emissive: '#3ec7b9', emissiveIntensity: 1.65, roughness: 0.18 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#baf7f0', emissive: '#5ae0d2', emissiveIntensity: 2.3, roughness: 0.1 });

  const basePts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.4, 0), new THREE.Vector2(0.36, 0.2), new THREE.Vector2(0.28, 0.88), new THREE.Vector2(0.3, 0.92)];
  const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 28), jointMat); base.castShadow = true; root.add(base);
  const waistRing = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.024, 12, 36), brassMat); waistRing.rotation.x = Math.PI / 2; waistRing.position.y = 0.91; root.add(waistRing);

  const body = new THREE.Group(); body.position.y = 0.93; root.add(body);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.45, 16, 28), ceramicMat); torso.position.y = 0.39; torso.scale.set(1.14, 1.0, 0.8); torso.castShadow = true; body.add(torso);
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.014, 10, 32), brassMat); yoke.rotation.x = Math.PI / 2; yoke.position.set(0, 0.67, 0); body.add(yoke);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.016, 12, 32), glowMat); collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.71, 0); body.add(collar);
  const cb = new THREE.Mesh(new THREE.CircleGeometry(0.052, 24), glowMat); cb.position.set(0, 0.47, 0.215); body.add(cb);
  const cr = new THREE.Mesh(new THREE.RingGeometry(0.058, 0.075, 24), brassMat); cr.position.set(0, 0.47, 0.218); body.add(cr);
  // Tara's signature warm orange/gold diagonal sash (matching the Reel!)
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.036, 10, 28), new THREE.MeshStandardMaterial({ color: '#e68c28', roughness: 0.42, metalness: 0.2 }));
  sash.position.set(0, 0.42, 0.0); sash.rotation.set(0.4, 0, 0.92); sash.scale.set(1.06, 1.0, 0.78); body.add(sash);

  const makeArm = (side) => {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.35, 0.56, 0);
    pivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 16), brassMat));
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.24, 10, 16), ceramicMat); upper.position.set(0, -0.18, 0); upper.castShadow = true; pivot.add(upper);
    const elbow = new THREE.Group(); elbow.position.set(0, -0.34, 0);
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), jointMat));
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.22, 10, 16), ceramicMat); fore.position.set(0, -0.16, 0); fore.castShadow = true; elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 14), brassMat); hand.scale.set(0.95, 1.15, 0.72); hand.position.set(0, -0.3, 0.015); elbow.add(hand);
    pivot.add(elbow); return { pivot, elbow };
  };
  const leftArm = makeArm(-1); const rightArm = makeArm(1); body.add(leftArm.pivot, rightArm.pivot);

  const head = new THREE.Group(); head.position.set(0, 0.96, 0); body.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.092, 0.14, 20), jointMat); neck.position.y = -0.15; head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 22), ceramicMat); skull.scale.set(1.12, 0.96, 0.94); skull.castShadow = true; head.add(skull);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.042, 22), brassMat); ear.rotation.z = Math.PI / 2; ear.position.set(s * 0.27, 0, 0); head.add(ear);
    const eg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.046, 20), glowMat); eg.rotation.z = Math.PI / 2; eg.position.set(s * 0.272, 0, 0); head.add(eg);
  }
  const vf = new THREE.Mesh(new THREE.SphereGeometry(0.212, 24, 18), visorMat); vf.scale.set(1.06, 0.68, 0.42); vf.position.set(0, 0.01, 0.172); head.add(vf);
  const eyeGeo = new THREE.CapsuleGeometry(0.025, 0.036, 8, 12);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat); leftEye.position.set(-0.085, 0.036, 0.26);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat); rightEye.position.set(0.085, 0.036, 0.26); head.add(leftEye, rightEye);
  const mouthBars = [];
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.012), eyeMat); b.position.set((i - 2) * 0.03, -0.054, 0.258); head.add(b); mouthBars.push(b); }
  const thinkHalo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 10, 44), glowMat); thinkHalo.rotation.x = Math.PI / 2; thinkHalo.position.set(0, 0.28, 0); thinkHalo.visible = false; head.add(thinkHalo);
  const auraLight = new THREE.PointLight('#6dd6cb', 1.1, 5.2); auraLight.position.set(0, 1.8, 0.55); root.add(auraLight);

  let state = 'idle'; let blinkTimer = 2.4; let isBlinking = false;
  const setState = (next) => {
    state = next;
    if (next === 'listening') { glowMat.color.set('#7be0f5'); glowMat.emissive.set('#2eb7d6'); eyeMat.color.set('#b8f2ff'); eyeMat.emissive.set('#44c8e8'); auraLight.color.set('#59d0eb'); }
    else if (next === 'thinking') { glowMat.color.set('#ffd27d'); glowMat.emissive.set('#e6a235'); eyeMat.color.set('#ffe4a8'); eyeMat.emissive.set('#f0b248'); auraLight.color.set('#f2be5d'); }
    else if (next === 'talking') { glowMat.color.set('#80f0c8'); glowMat.emissive.set('#2eb88c'); eyeMat.color.set('#baffea'); eyeMat.emissive.set('#48dba9'); auraLight.color.set('#5ee0b2'); }
    else { glowMat.color.set('#87e3d9'); glowMat.emissive.set('#44bdb1'); eyeMat.color.set('#b6f7ef'); eyeMat.emissive.set('#5cd6c8'); auraLight.color.set('#6dd6cb'); }
  };
  const bubbleAnchor = new THREE.Object3D(); bubbleAnchor.position.set(0, 2.24, 0); root.add(bubbleAnchor);

  function update(dt, elapsed, targetPos) {
    body.position.y = 0.93 + Math.sin(elapsed * 2.0) * 0.016;
    if (targetPos) {
      const dx = targetPos.x - root.position.x; const dz = targetPos.z - root.position.z;
      const dist = Math.hypot(dx, dz);
      head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, THREE.MathUtils.clamp(Math.atan2(dx, dz), -1.05, 1.05), Math.min(1, dt * 4.5));
      head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, THREE.MathUtils.clamp(-Math.atan2(targetPos.y - (root.position.y + 1.88), Math.max(dist, 1.5)), -0.28, 0.24), Math.min(1, dt * 4.0));
      body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, THREE.MathUtils.clamp(Math.atan2(dx, dz), -1.05, 1.05) * 0.32, Math.min(1, dt * 2.4));
    }
    blinkTimer -= dt;
    if (blinkTimer <= 0) { isBlinking = !isBlinking; blinkTimer = isBlinking ? 0.12 : (2.2 + Math.random() * 2.8); }
    const eyeY = isBlinking ? 0.14 : (state === 'listening' ? 1.28 : (state === 'thinking' ? 0.78 : 1.0));
    leftEye.scale.y = THREE.MathUtils.lerp(leftEye.scale.y, eyeY, Math.min(1, dt * 18));
    rightEye.scale.y = THREE.MathUtils.lerp(rightEye.scale.y, eyeY, Math.min(1, dt * 18));
    thinkHalo.visible = state === 'thinking';
    if (thinkHalo.visible) { thinkHalo.rotation.z = elapsed * 3.2; thinkHalo.rotation.x = Math.PI / 2 + Math.sin(elapsed * 4) * 0.24; }
    mouthBars.forEach((bar, i) => {
      let h = state === 'talking' ? 0.8 + Math.abs(Math.sin(elapsed * 14 + i * 1.15)) * 3.8 : (state === 'thinking' ? 0.7 + Math.max(0, Math.sin(elapsed * 7 - i * 0.9)) * 2.0 : (state === 'listening' ? 1.4 + Math.sin(elapsed * 4 + i * 0.5) * 0.5 : (i === 0 || i === 4 ? 0.75 : (i === 2 ? 1.15 : 0.95))));
      bar.position.y = state !== 'idle' ? -0.054 : (-0.056 + Math.abs(i - 2) * 0.008);
      bar.scale.y = THREE.MathUtils.lerp(bar.scale.y, h, Math.min(1, dt * 16));
    });
    if (state === 'welcoming') {
      rightArm.pivot.rotation.z = THREE.MathUtils.lerp(rightArm.pivot.rotation.z, -0.55 + Math.sin(elapsed * 5.2) * 0.14, dt * 5);
      rightArm.pivot.rotation.x = THREE.MathUtils.lerp(rightArm.pivot.rotation.x, -0.82, dt * 5);
      leftArm.pivot.rotation.z = THREE.MathUtils.lerp(leftArm.pivot.rotation.z, 0.24, dt * 5);
      leftArm.pivot.rotation.x = THREE.MathUtils.lerp(leftArm.pivot.rotation.x, -0.35, dt * 5);
    } else if (state === 'talking') {
      rightArm.pivot.rotation.z = THREE.MathUtils.lerp(rightArm.pivot.rotation.z, -0.38 + Math.sin(elapsed * 4.2) * 0.14, dt * 5);
      rightArm.pivot.rotation.x = THREE.MathUtils.lerp(rightArm.pivot.rotation.x, -0.68 + Math.cos(elapsed * 3.8) * 0.12, dt * 5);
      leftArm.pivot.rotation.z = THREE.MathUtils.lerp(leftArm.pivot.rotation.z, 0.34 - Math.sin(elapsed * 3.4) * 0.12, dt * 5);
      leftArm.pivot.rotation.x = THREE.MathUtils.lerp(leftArm.pivot.rotation.x, -0.56 + Math.sin(elapsed * 4.1) * 0.12, dt * 5);
    } else if (state === 'guiding') {
      leftArm.pivot.rotation.z = THREE.MathUtils.lerp(leftArm.pivot.rotation.z, 0.85, dt * 4);
      leftArm.pivot.rotation.x = THREE.MathUtils.lerp(leftArm.pivot.rotation.x, -0.25, dt * 4);
    } else {
      rightArm.pivot.rotation.z = THREE.MathUtils.lerp(rightArm.pivot.rotation.z, -0.18, dt * 4);
      rightArm.pivot.rotation.x = THREE.MathUtils.lerp(rightArm.pivot.rotation.x, -0.12, dt * 4);
      leftArm.pivot.rotation.z = THREE.MathUtils.lerp(leftArm.pivot.rotation.z, 0.18, dt * 4);
      leftArm.pivot.rotation.x = THREE.MathUtils.lerp(leftArm.pivot.rotation.x, -0.12, dt * 4);
    }
  }
  return { root, bubbleAnchor, setState, getState: () => state, update };
}

let _contactShadowMat = null;
function getContactShadowMaterial() {
  if (!_contactShadowMat) {
    _contactShadowMat = new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.75 });
  }
  return _contactShadowMat;
}

// Realistic smoothed luxury sedan (clearcoat 1.0, dark tinted cabin, spinning wheels, HDR headlights/taillights, ground contact shadow!)
function createCar(bodyHex = '#c8cfd6') {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: bodyHex, roughness: 0.16, metalness: 0.72, clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0c141e', roughness: 0.05, metalness: 0.48, clearcoat: 1.0, envMapIntensity: 1.8 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111316', roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#dce0e6', roughness: 0.18, metalness: 0.94 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff8e4', emissive: '#ffefc2', emissiveIntensity: 2.35, toneMapped: false });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#ff3636', emissive: '#ff1a1a', emissiveIntensity: 2.15, toneMapped: false });
  const tailTrailMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color('#ff2218') }, uOpacity: _tailTrailUniform },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; void main(){ float a = pow(vUv.y, 1.9) * (1.0 - abs(vUv.x - 0.5) * 2.0) * 0.34 * uOpacity; gl_FragColor = vec4(uColor, a); }`,
  });

  // Soft ground contact shadow beneath sedan
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.4), getContactShadowMaterial());
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.y = 0.025; g.add(shadowPlane);

  const lower = new THREE.Mesh(makeRoundedBlockGeo(1.94, 0.54, 4.58, 0.36, 0.12), bodyMat);
  lower.position.y = 0.52; lower.castShadow = true; g.add(lower);
  const hood = new THREE.Mesh(makeRoundedBlockGeo(1.86, 0.24, 1.55, 0.32, 0.08), bodyMat);
  hood.position.set(0, 0.82, 1.38); hood.rotation.x = 0.08; g.add(hood);
  const trunk = new THREE.Mesh(makeRoundedBlockGeo(1.84, 0.22, 0.96, 0.28, 0.06), bodyMat);
  trunk.position.set(0, 0.84, -1.7); g.add(trunk);
  const cabin = new THREE.Mesh(makeRoundedBlockGeo(1.62, 0.56, 2.38, 0.32, 0.1), glassMat);
  cabin.position.set(0, 1.12, -0.2); g.add(cabin);
  const roof = new THREE.Mesh(makeRoundedBlockGeo(1.5, 0.09, 1.75, 0.24, 0.04), bodyMat);
  roof.position.set(0, 1.4, -0.24); g.add(roof);

  // Subtle side mirrors
  for (const sx of [-0.94, 0.94]) {
    const mirror = new THREE.Mesh(makeRoundedBlockGeo(0.24, 0.12, 0.16, 0.04, 0.02), bodyMat);
    mirror.position.set(sx, 0.94, 0.72); g.add(mirror);
  }

  const wheels = [];
  for (const sx of [-0.94, 0.94]) {
    for (const sz of [-1.36, 1.38]) {
      const wg = new THREE.Group();
      wg.position.set(sx, 0.36, sz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16), tireMat);
      tire.rotation.z = Math.PI / 2; wg.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 10), rimMat);
      rim.rotation.z = Math.PI / 2; wg.add(rim);
      g.add(wg);
      wheels.push(wg);
    }
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), headMat);
    hl.position.set(sx * 0.68, 0.66, 2.3); g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.08), tailMat);
    tl.position.set(sx * 0.66, 0.72, -2.3); g.add(tl);
    // Subtle red taillight streak behind moving luxury car
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 3.8), tailTrailMat);
    trail.rotation.x = -Math.PI / 2;
    trail.position.set(sx * 0.66, 0.54, -4.2);
    g.add(trail);
  }
  g.userData.wheels = wheels;
  return g;
}

// Soft additive volumetric light cone shader for streetlamps, uplights & bollards (controlled by uOpacity at dusk/night)
function createVolumetricCone(height, radius, hexColor, baseOpacity, refs) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(hexColor) }, uOpacity: { value: 0.0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vNormal; varying vec3 vView; void main(){ vUv = uv; vNormal = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying vec3 vNormal; varying vec3 vView; void main(){ float edge = pow(abs(dot(vNormal, vView)), 1.4); float vert = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.08, vUv.y); gl_FragColor = vec4(uColor, uOpacity * edge * vert); }`,
  });
  refs.volumetricCones.push({ mat, base: baseOpacity });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 14, 1, true), mat);
  return cone;
}

// True GLSL Parallax Interior-Mapping Shader for surrounding Mumbai skyscrapers!
// Projects recessed 3D apartment rooms with warm/cool variation, ceilings, curtains & sky reflection behind every pane.
function createInteriorMappingMaterial(seed = 1, nightUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNight: nightUniform,
      uSeed: { value: seed * 1.37 },
      uTint: { value: new THREE.Color(seed % 2 === 0 ? '#1b2838' : '#242e3b') },
      uFogColor: { value: new THREE.Color('#080d1a') },
      uFogDensity: { value: 0.00072 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying float vFogDepth;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uNight;
      uniform float uSeed;
      uniform vec3 uTint;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying float vFogDepth;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21) + uSeed);
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        // Scale room grid in world meters so every tower shares consistent architectural window proportions!
        vec2 coord = (abs(N.x) > 0.5 ? vWorldPos.zy : vWorldPos.xy) * vec2(0.24, 0.28);
        vec2 cell = floor(coord);
        vec2 f = fract(coord);

        // Slim sleek curtain-wall mullions & dark night spandrels (no chunky grey checkerboard bars!)
        float isMullion = step(f.x, 0.032) + step(0.968, f.x) + step(f.y, 0.068) + step(0.955, f.y);
        if (isMullion > 0.5) {
          vec3 mullionCol = mix(vec3(0.24, 0.26, 0.30), vec3(0.032, 0.042, 0.062), uNight);
          float fogFactor = 1.0 - exp(-pow(uFogDensity * vFogDepth, 2.0));
          gl_FragColor = vec4(mix(mullionCol, uFogColor, clamp(fogFactor, 0.0, 1.0)), 1.0);
          return;
        }

        // Per-apartment deterministic seed: realistic ~26% night occupancy in warm amber-gold (no blue-white polka dots!)
        float rnd = hash21(cell);
        float isLit = smoothstep(0.68, 0.74, rnd);
        float temp = hash21(cell + 17.3);
        vec3 roomWarm = temp < 0.64 ? vec3(1.0, 0.70, 0.34) : (temp < 0.92 ? vec3(1.0, 0.82, 0.52) : vec3(0.86, 0.91, 1.0));

        // Pseudo-3D ray-box parallax interior depth (ceiling, back wall, side walls, floor!)
        vec2 p = f - 0.5;
        vec2 rayXY = (abs(N.x) > 0.5 ? V.zy : V.xy) / max(0.28, abs(dot(N, V)));
        vec2 hitBack = p - rayXY * 0.24;
        float depthShade = mix(1.0, 0.32, smoothstep(0.0, 0.5, length(hitBack)));
        float ceilGlow = smoothstep(0.24, 0.46, f.y) * 0.88;
        float floorDark = smoothstep(0.28, 0.14, f.y) * 0.45;
        float curtain = step(f.x, 0.15 + 0.09 * hash21(cell + 3.1)) + step(0.85 - 0.09 * hash21(cell + 9.2), f.x);

        // Day glass: crisp sky reflection. Night glass: sleek dark navy with warm glowing recessed interiors!
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 skyRef = mix(vec3(0.42, 0.58, 0.76), vec3(0.04, 0.07, 0.14), uNight);
        vec3 baseGlass = mix(uTint * (1.35 - uNight * 0.72), skyRef, fresnel * 0.68);
        vec3 interiorLit = roomWarm * (depthShade * (0.42 + ceilGlow * 0.58) - floorDark * 0.26);
        interiorLit *= mix(1.0, 0.38, min(curtain, 1.0));

        vec3 col = baseGlass + interiorLit * isLit * uNight * 0.92;
        float fogFactor = 1.0 - exp(-pow(uFogDensity * vFogDepth, 2.0));
        gl_FragColor = vec4(mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0)), 1.0);
      }
    `,
  });
}

// Multi-layered ornamental park tree with textured bark trunk & textured leafy foliage canopy (no smooth green spheres!)
let _leafTexCache = null;
function createOrnamentalTree(scale = 1.0) {
  if (!_leafTexCache) _leafTexCache = createLeafyFoliagePBR(false);
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c412d', roughness: 0.92 });
  const leafDark = new THREE.MeshStandardMaterial({ map: _leafTexCache.map, normalMap: _leafTexCache.normalMap, color: '#8ea888', roughness: 0.86, normalScale: new THREE.Vector2(0.55, 0.55) });
  const leafMid = new THREE.MeshStandardMaterial({ map: _leafTexCache.map, normalMap: _leafTexCache.normalMap, color: '#a8c49a', roughness: 0.84, normalScale: new THREE.Vector2(0.55, 0.55) });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.6, 8), trunkMat);
  trunk.position.y = 1.8; trunk.castShadow = true; g.add(trunk);
  const puffs = [[0, 4.1, 0, 1.9, leafDark], [0.85, 3.65, 0.65, 1.32, leafMid], [-0.85, 3.65, -0.55, 1.34, leafMid], [0.3, 4.88, -0.35, 1.18, leafMid], [-0.45, 3.9, 0.82, 1.12, leafDark]];
  for (const [x, y, z, r, m] of puffs) {
    const sp = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m);
    sp.scale.set(1.12, 0.78, 1.08); sp.position.set(x, y, z); sp.castShadow = true; g.add(sp);
  }
  g.scale.setScalar(scale);
  return g;
}

// Sculpted wooden park bench with weathered teak slats & dark cast-iron legs
function createParkBench(woodMat, metalMat) {
  const g = new THREE.Group();
  for (const sx of [-0.85, 0.85]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.08), metalMat); legF.position.set(sx, 0.225, 0.22); g.add(legF);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 0.08), metalMat); legB.position.set(sx, 0.44, -0.22); g.add(legB);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.56), metalMat); arm.position.set(sx, 0.62, 0.0); g.add(arm);
  }
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 0.11), woodMat);
    slat.position.set(0, 0.46, -0.14 + i * 0.13); slat.castShadow = true; g.add(slat);
  }
  for (let i = 0; i < 3; i++) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.05), woodMat);
    back.position.set(0, 0.62 + i * 0.13, -0.2); back.rotation.x = -0.15; back.castShadow = true; g.add(back);
  }
  return g;
}

// Sculpted Luxury Motor Yacht with curved hull, tinted salon glass, flybridge & trailing foam wake!
function createLuxuryYacht() {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({ color: '#f5f2ec', roughness: 0.2, clearcoat: 0.8 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#1b314a', roughness: 0.3 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0f1c2b', roughness: 0.05, metalness: 0.55, clearcoat: 1.0 });
  const deckMat = new THREE.MeshStandardMaterial({ color: '#9c714a', roughness: 0.65 });
  const glowMat = new THREE.MeshStandardMaterial({ color: '#ffe4aa', emissive: '#ffcf7a', emissiveIntensity: 1.6 });

  const hull = new THREE.Mesh(makeOvalGeo(2.1, 6.8, 1.35, 0.22), hullMat);
  hull.position.y = 0.5; g.add(hull);
  const stripe = new THREE.Mesh(makeOvalGeo(2.12, 6.6, 0.18, 0.04), accentMat);
  stripe.position.y = 0.72; g.add(stripe);
  const deck = new THREE.Mesh(makeOvalGeo(1.85, 6.1, 0.08, 0.02), deckMat);
  deck.position.y = 1.18; g.add(deck);
  const salon = new THREE.Mesh(makeRoundedBlockGeo(2.85, 1.25, 5.2, 0.45, 0.12), hullMat);
  salon.position.set(0, 1.82, -0.4); g.add(salon);
  const winBand = new THREE.Mesh(makeRoundedBlockGeo(2.92, 0.58, 4.4, 0.32, 0.04), glassMat);
  winBand.position.set(0, 1.88, -0.3); g.add(winBand);
  const bridge = new THREE.Mesh(makeRoundedBlockGeo(2.2, 0.85, 2.8, 0.3, 0.08), hullMat);
  bridge.position.set(0, 2.82, -0.8); g.add(bridge);
  const radar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.4, 8), accentMat);
  radar.position.set(0, 3.8, -0.9); g.add(radar);
  const cabinLight = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.14), glowMat);
  cabinLight.position.set(0, 2.38, -2.95); g.add(cabinLight);

  // Subtle V-shaped foam wake trailing behind yacht
  const wakeMat = new THREE.MeshBasicMaterial({ color: '#e6f3fa', transparent: true, opacity: 0.34, depthWrite: false });
  const wakeGeo = new THREE.PlaneGeometry(5.6, 16);
  wakeGeo.rotateX(-Math.PI / 2);
  const wake = new THREE.Mesh(wakeGeo, wakeMat);
  wake.position.set(0, 0.06, -13.5);
  g.add(wake);
  return g;
}

function createSailboat() {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({ color: '#f4f0e8', roughness: 0.22, clearcoat: 0.7 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1b3047', roughness: 0.35 });
  const sailMat = new THREE.MeshStandardMaterial({ color: '#faf6ee', roughness: 0.85, side: THREE.DoubleSide });
  const navGlow = new THREE.MeshStandardMaterial({ color: '#ffdfaa', emissive: '#ffcf78', emissiveIntensity: 1.5 });
  const hull = new THREE.Mesh(makeOvalGeo(1.25, 4.1, 0.92, 0.14), hullMat); hull.position.y = 0.28; g.add(hull);
  const cab = new THREE.Mesh(makeRoundedBlockGeo(1.42, 0.74, 2.3, 0.2, 0.08), hullMat); cab.position.set(0, 0.84, -0.2); g.add(cab);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 7.2, 8), trimMat); mast.position.set(0, 4.2, 0.45); g.add(mast);
  const mainSail = new THREE.BufferGeometry();
  mainSail.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1.4, 0.45, 0, 7.6, 0.45, 0, 1.4, -2.35]), 3)); mainSail.computeVertexNormals();
  const jibSail = new THREE.BufferGeometry();
  jibSail.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1.45, 0.58, 0, 6.6, 0.58, 0, 1.35, 3.3]), 3)); jibSail.computeVertexNormals();
  g.add(new THREE.Mesh(mainSail, sailMat), new THREE.Mesh(jibSail, sailMat));
  const sternLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), navGlow); sternLamp.position.set(0, 1.25, -2.6); g.add(sternLamp);
  return g;
}

export function buildWorld(scene) {
  const collidersGround = []; const collidersFlat = []; const interactiveObjects = [];
  const refs = {
    seaMat: null, seaUniforms: null, towerGlassMat: null,
    cityMaterials: [], bridgeLightMats: [], streetLightMats: [],
    interiorLights: [], exteriorLights: [], lampEmissiveMats: [],
    volumetricCones: [], interiorMappingMats: [],
  };

  const marblePBR = createMarblePBR(5, 5);
  const marbleMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0.0, envMapIntensity: 0.72 }),
    'marble_01', 4, 4, { color: '#ece6dc', normalScale: 0.24 }
  );
  const travPBR = createTravertinePBR(3, 2);
  const travertineMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.0, envMapIntensity: 0.42 }),
    'concrete_wall_008', 3, 2, { color: '#ded4c4', normalScale: 0.34 }
  );
  const flutedPBR = createFlutedWoodPBR(3, 1);
  const flutedMat = new THREE.MeshStandardMaterial({ map: flutedPBR.map, normalMap: flutedPBR.normalMap, aoMap: flutedPBR.aoMap, bumpMap: flutedPBR.bumpMap, bumpScale: 0.055, roughness: 0.48, metalness: 0.06, envMapIntensity: 0.52 });
  const oakPBR = createWoodFloorPBR(5, 5);
  const oakMat = new THREE.MeshStandardMaterial({ map: oakPBR.map, normalMap: oakPBR.normalMap, aoMap: oakPBR.aoMap, bumpMap: oakPBR.bumpMap, bumpScale: 0.02, roughness: 0.3, metalness: 0.04, envMapIntensity: 0.65 });
  const deckPBR = createDeckPBR(2, 6);
  const deckMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.0, envMapIntensity: 0.34 }),
    'dark_wooden_planks', 2, 6, { color: '#c4a484', normalScale: 0.42 }
  );
  const plazaPBR = createPlazaPBR(14, 14);
  const plazaMat = new THREE.MeshStandardMaterial({ map: plazaPBR.map, normalMap: plazaPBR.normalMap, aoMap: plazaPBR.aoMap, bumpMap: plazaPBR.bumpMap, bumpScale: 0.025, roughness: 0.72 });
  const grassPBR = createGrassPBR(12, 12);
  const granitePBR = createGranitePBR(2, 2);
  const graniteMat = new THREE.MeshPhysicalMaterial({ map: granitePBR.map, normalMap: granitePBR.normalMap, roughnessMap: granitePBR.roughnessMap, roughness: 0.22, metalness: 0.08, clearcoat: 0.45, clearcoatRoughness: 0.14, envMapIntensity: 1.15 });
  const backsplashPBR = createBacksplashTilePBR(4, 2);
  const backsplashMat = new THREE.MeshStandardMaterial({ map: backsplashPBR.map, normalMap: backsplashPBR.normalMap, roughnessMap: backsplashPBR.roughnessMap, aoMap: backsplashPBR.aoMap, roughness: 0.28, metalness: 0.04, envMapIntensity: 0.9 });
  const rattanPBR = createRattanPBR(3, 3);
  const rattanMat = new THREE.MeshStandardMaterial({ map: rattanPBR.map, normalMap: rattanPBR.normalMap, aoMap: rattanPBR.aoMap, roughness: 0.82 });
  const benchWoodPBR = createParkBenchWoodPBR();
  const benchWoodMat = new THREE.MeshStandardMaterial({ map: benchWoodPBR.map, normalMap: benchWoodPBR.normalMap, roughness: 0.78 });
  const brushedRough = createBrushedMetalRoughness(2, 2);
  const brassMat = new THREE.MeshStandardMaterial({ color: '#c9a667', roughness: 0.25, roughnessMap: brushedRough, metalness: 0.92, envMapIntensity: 1.45 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e6eaee', roughness: 0.14, roughnessMap: brushedRough, metalness: 0.96, envMapIntensity: 1.55 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1e242d', roughness: 0.36, roughnessMap: brushedRough, metalness: 0.78, envMapIntensity: 0.9 });
  const darkWalnutMat = new THREE.MeshStandardMaterial({ color: '#472f1e', roughness: 0.45 });
  const quartzMat = new THREE.MeshStandardMaterial({ map: createQuartzTexture(), roughness: 0.18, envMapIntensity: 0.85 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: '#f3efe8', roughness: 0.86 });
  const warmWallMat = new THREE.MeshStandardMaterial({ color: '#e6ded1', roughness: 0.82 });
  const curtainMat = new THREE.MeshStandardMaterial({ map: createCurtainTexture(), roughness: 0.94, side: THREE.DoubleSide });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#b8d7e8', transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.12, reflectivity: 0.95, envMapIntensity: 1.6, depthWrite: false });
  // Ultra-clear low-opacity balcony glass railing so the deep-blue Arabian Sea never turns milky grey!
  const balustradeGlassMat = new THREE.MeshPhysicalMaterial({ color: '#385870', transparent: true, opacity: 0.11, roughness: 0.04, metalness: 0.08, side: THREE.DoubleSide, envMapIntensity: 0.7, depthWrite: false });
  const warmGlowMat = new THREE.MeshStandardMaterial({ color: '#fff2d8', emissive: '#ffcf82', emissiveIntensity: 1.4, roughness: 0.22 });
  // Disable MeshPhysicalMaterial.transmission completely (avoids expensive extra full-scene render pass every frame!)
  const frostedGlobeMat = new THREE.MeshStandardMaterial({ color: '#fff6e4', emissive: '#ffd592', emissiveIntensity: 1.05, roughness: 0.32 });
  const redBeaconMat = new THREE.MeshStandardMaterial({ color: '#ff4d4d', emissive: '#ff1f1f', emissiveIntensity: 2.2 });
  refs.lampEmissiveMats.push({ mat: warmGlowMat, base: 1.35 }, { mat: frostedGlobeMat, base: 1.1 });

  // 1. REAL GLSL OCEAN, EXPANDED COASTAL PENINSULAS, PROPER ROADS, CARS, COMPLETE BRIDGE & BOATS
  const seaUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.7, 0.38, -0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff2d2') },
    uSkyColor: { value: new THREE.Color('#8ec0e8') },
    uDeepColor: { value: new THREE.Color('#0c4569') },
    uNight: { value: 0.0 },
    uFogColor: { value: new THREE.Color('#080d1a') },
    uFogDensity: { value: 0.00072 },
  };
  refs.seaUniforms = seaUniforms;

  // Expansive Arabian Sea plane stretching seamlessly to the horizon fog from every balcony & aerial angle!
  const seaGeo = new THREE.PlaneGeometry(6200, 6200, 128, 128);
  seaGeo.rotateX(-Math.PI / 2);
  const realOceanMat = new THREE.ShaderMaterial({
    uniforms: seaUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vFogDepth;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.045 + uTime * 1.15) * 0.32
                + cos(p.z * 0.038 - uTime * 0.92) * 0.28
                + sin((p.x + p.z) * 0.095 + uTime * 1.8) * 0.12;
        p.y += w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime, uNight, uFogDensity;
      uniform vec3 uSunDir, uSunColor, uSkyColor, uDeepColor, uFogColor;
      varying vec3 vWorldPos;
      varying float vFogDepth;
      void main() {
        vec2 p = vWorldPos.xz;
        float n1 = sin(p.x * 0.28 + uTime * 1.6) * cos(p.y * 0.24 - uTime * 1.3);
        float n2 = sin((p.x - p.y) * 0.62 - uTime * 2.2) * 0.5;
        float n3 = cos((p.x + p.y * 1.3) * 1.25 + uTime * 2.9) * 0.25;
        vec3 N = normalize(vec3((n1 + n2 + n3) * 0.14, 1.0, (n1 - n2 + n3) * 0.12));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

        // Deep coastal shallow tint at night so the Arabian Sea stays rich indigo-navy instead of bright cyan!
        float coastDist = abs(vWorldPos.x - (-34.0));
        vec3 shallow = mix(vec3(0.08, 0.38, 0.48), vec3(0.015, 0.045, 0.11), uNight);
        vec3 base = mix(shallow, uDeepColor, smoothstep(0.0, 95.0, coastDist));

        // Sky reflection + sparkling sun/moon glitter path
        vec3 col = mix(base, uSkyColor * (1.0 - uNight * 0.58), clamp(fresnel * 0.8 + 0.06, 0.0, 0.9));
        vec3 H = normalize(normalize(uSunDir) + V);
        float specTight = pow(max(dot(N, H), 0.0), 210.0) * (1.0 - uNight * 0.55);
        float specBroad = pow(max(dot(N, H), 0.0), 28.0) * 0.22 * (1.0 - uNight * 0.7);
        col += uSunColor * (specTight * 2.8 + specBroad);

        // Subtle animated white foam along seawall edge
        float foamWave = sin(p.y * 0.18 + uTime * 2.1) * 1.8;
        float foam = (1.0 - smoothstep(0.0, 5.5, abs(coastDist + foamWave - 1.5))) * 0.45 * (1.0 - uNight * 0.65);
        col = mix(col, vec3(0.86, 0.92, 0.96), foam);

        // Smooth distance fog blend so the open Arabian Sea melts naturally into the horizon
        float fogFactor = 1.0 - exp(-pow(uFogDensity * vFogDepth, 2.0));
        gl_FragColor = vec4(mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0)), 1.0);
      }
    `,
  });
  const seaMesh = new THREE.Mesh(seaGeo, realOceanMat);
  seaMesh.position.set(-520, -1.65, -240);
  scene.add(seaMesh);

  // Moving Luxury Motor Yachts & Sailboats across the Arabian Sea
  const boats = [];
  const yachtSpecs = [
    { x: -64, z: 32, scale: 1.0, speed: 3.4, minZ: -160, maxZ: 140, dir: -1, type: 'yacht' },
    { x: -125, z: -20, scale: 1.15, speed: 2.6, minZ: -190, maxZ: 110, dir: 1, type: 'yacht' },
    { x: -52, z: -48, scale: 0.95, speed: 1.9, minZ: -180, maxZ: 120, dir: -1, type: 'sail' },
    { x: -92, z: 54, scale: 1.12, speed: 1.6, minZ: -150, maxZ: 150, dir: -1, type: 'sail' },
    { x: -152, z: -85, scale: 1.2, speed: 2.1, minZ: -210, maxZ: 80, dir: 1, type: 'sail' },
  ];
  for (const sp of yachtSpecs) {
    const mesh = sp.type === 'yacht' ? createLuxuryYacht() : createSailboat();
    mesh.position.set(sp.x, -1.35, sp.z);
    mesh.scale.setScalar(sp.scale);
    mesh.rotation.y = sp.dir > 0 ? 0 : Math.PI;
    scene.add(mesh);
    boats.push({ ...sp, mesh, baseY: -1.35, phase: Math.random() * 6 });
  }

  // Expanded textured Worli Coastal Landmass (1900x2400m) + Distant Bandra Peninsula (NO flat grey slabs!)
  const concretePBR = createConcreteCladdingPBR(4, 2);
  const concreteMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.02, envMapIntensity: 0.38 }),
    'concrete_wall_008', 4, 2, { color: '#b4afa8', normalScale: 0.4 }
  );
  // Real photographed CC0 cobblestone pavers at human scale (zero fake tiled pattern!)
  const cityGroundMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.02, envMapIntensity: 0.48 }),
    'cobblestone_floor_08', 220, 270, { color: '#848078', normalScale: 0.45 }
  );
  const soilPBR = createSoilMulchPBR(3, 3);
  const soilMat = new THREE.MeshStandardMaterial({ map: soilPBR.map, normalMap: soilPBR.normalMap, roughnessMap: soilPBR.roughnessMap, roughness: 0.94 });
  const tactileMat = new THREE.MeshStandardMaterial({ map: createTactilePavingTexture(4, 1), roughness: 0.65 });
  const civicStonePBR = createCivicStonePBR(4, 2);
  const civicStoneMat = new THREE.MeshStandardMaterial({ map: civicStonePBR.map, normalMap: civicStonePBR.normalMap, roughness: 0.66, metalness: 0.04 });

  const land = new THREE.Mesh(new THREE.BoxGeometry(1900, 2.0, 2400), cityGroundMat);
  land.position.set(918, -1.0, -160); land.receiveShadow = true; scene.add(land);

  // Bandra Peninsula trimmed tightly to hug the actual populated coastline (x=-735..-175, z=-745..-205 — NO empty dark-blue square!)
  const bandraLand = new THREE.Mesh(new THREE.BoxGeometry(560, 2.6, 540), cityGroundMat);
  bandraLand.position.set(-455, -1.1, -475); bandraLand.receiveShadow = true; scene.add(bandraLand);
  // Subtle illuminated Bandra Reclamation waterfront promenade edge wrapping the south & east bay coast
  addBox(scene, 560, 0.6, 3.0, travertineMat, -455, 0.25, -206);
  addBox(scene, 3.0, 0.6, 540, travertineMat, -176, 0.25, -475);

  // Worli Seafront Promenade Seawall & Railing along x = -32
  addBox(scene, 3.2, 2.8, 520, travertineMat, -32.2, 0.35, -35);
  for (let rz = -280; rz <= 210; rz += 8) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.08, 8), darkMetalMat);
    p.position.set(-32.2, 2.15, rz); scene.add(p);
  }
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 500), darkMetalMat);
  railBar.position.set(-32.2, 2.68, -35); scene.add(railBar);

  // Realistic damp asphalt road & plaza (NO mirror effect — subtle diffused PBR sheen + soft roughness variation!)
  // Real photographed asphalt_02 micro-normals & roughness ARM layered under painted Mumbai lane markings!
  const asphaltScan = loadScanPBR('asphalt_02', 3, 60);
  const roadTex = createAsphaltRoadTexture(1, 28, 4);

  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map, normalMap: asphaltScan.normalMap, roughnessMap: asphaltScan.roughnessMap,
    normalScale: new THREE.Vector2(0.55, 0.55), color: '#d0ccc4', roughness: 0.76, metalness: 0.02, envMapIntensity: 0.52,
  });
  const asphaltScanCross = loadScanPBR('asphalt_02', 2, 28);
  const crossRoadTex = createAsphaltRoadTexture(1, 14, 2);
  const crossRoadMat = new THREE.MeshStandardMaterial({
    map: crossRoadTex.map, normalMap: asphaltScanCross.normalMap, roughnessMap: asphaltScanCross.roughnessMap,
    normalScale: new THREE.Vector2(0.5, 0.5), color: '#cbc7be', roughness: 0.8, metalness: 0.02, envMapIntensity: 0.42,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(1, 30), roughness: 0.78 });
  const curbMat = new THREE.MeshStandardMaterial({ map: createMumbaiCurbTexture(22), roughness: 0.68 });
  const streetLampGlow = new THREE.MeshStandardMaterial({ color: '#ffefc8', emissive: '#ffbf66', emissiveIntensity: 1.65, toneMapped: false });
  refs.streetLightMats.push(streetLampGlow);

  // Main 4-lane Worli Sea Face Boulevard running along the coast (x = -22.5)
  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 500), roadMat);
  mainRoad.rotation.x = -Math.PI / 2; mainRoad.position.set(-22.5, 0.06, -40); mainRoad.receiveShadow = true; scene.add(mainRoad);

  // Zebra Crosswalk across coastal boulevard + yellow tactile dot-strip paving + curb storm drains!
  const crosswalkTex = createCrosswalkTexture();
  const cwMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 3.2), new THREE.MeshBasicMaterial({ map: crosswalkTex, transparent: true, opacity: 0.85, depthWrite: false }));
  cwMesh.rotation.x = -Math.PI / 2; cwMesh.position.set(-22.5, 0.08, 42); scene.add(cwMesh);
  for (const tx of [-29.2, -15.8]) {
    const tac = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 3.4), tactileMat);
    tac.rotation.x = -Math.PI / 2; tac.position.set(tx, 0.215, 42); scene.add(tac);
  }
  const drainInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.65, 0.04, 1.1), darkMetalMat, 16);
  const dTmp = new THREE.Object3D();
  for (let i = 0; i < 16; i++) {
    dTmp.position.set(i % 2 === 0 ? -28.0 : -17.0, 0.075, -160 + i * 24);
    dTmp.updateMatrix(); drainInst.setMatrixAt(i, dTmp.matrix);
  }
  scene.add(drainInst);

  // Mumbai-style painted black-and-yellow raised curbs flanking the wet boulevard
  addBox(scene, 0.45, 0.24, 500, curbMat, -28.7, 0.12, -40);
  addBox(scene, 0.45, 0.24, 500, curbMat, -16.3, 0.12, -40);
  // Coastal sidewalks
  addBox(scene, 3.0, 0.2, 500, sidewalkMat, -30.4, 0.1, -40);
  addBox(scene, 2.8, 0.2, 500, sidewalkMat, -14.8, 0.1, -40);

  // Instanced trimmed hedges & flowering bushes along the curbs (60 FPS InstancedMesh!)
  const hedgeGeo = new THREE.SphereGeometry(0.65, 10, 8);
  hedgeGeo.scale(1.3, 0.72, 1.85);
  const hedgeInst = new THREE.InstancedMesh(hedgeGeo, new THREE.MeshStandardMaterial({ color: '#3b4a2b', roughness: 0.92 }), 48);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    const side = i < 24 ? -14.4 : -30.8;
    const zi = -120 + (i % 24) * 14;
    dummy.position.set(side, 0.42, zi);
    dummy.scale.setScalar(0.85 + (i % 3) * 0.15);
    dummy.updateMatrix();
    hedgeInst.setMatrixAt(i, dummy.matrix);
  }
  scene.add(hedgeInst);

  // Curved gooseneck streetlights along the coastal road (Instanced poles + glowing HDR heads + soft volumetric cones!)
  const poleCount = 20;
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 6.2, 8), darkMetalMat, poleCount);
  const lampHeadInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.88, 0.12, 0.34), streetLampGlow, poleCount);
  for (let i = 0; i < poleCount; i++) {
    const lz = -240 + i * 22;
    dummy.position.set(-29.0, 3.1, lz); dummy.scale.setScalar(1); dummy.updateMatrix(); poleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(-26.6, 6.08, lz); dummy.updateMatrix(); lampHeadInst.setMatrixAt(i, dummy.matrix);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.14), darkMetalMat); arm.position.set(-27.7, 6.15, lz); scene.add(arm);
    if (i % 2 === 0 && lz >= -90 && lz <= 90) {
      const cone = createVolumetricCone(6.0, 3.8, '#ffcf82', 0.14, refs);
      cone.position.set(-26.4, 3.05, lz);
      scene.add(cone);
    }
  }
  scene.add(poleInst, lampHeadInst);

  // East-West City Avenues connecting Skyline Homes drop-off plaza straight across Worli -> Prabhadevi -> Lower Parel!
  for (const [cz, w] of [[42, 8.2], [96, 10.5], [-42, 10.5], [-118, 10.5], [-196, 10.5]]) {
    const ave = new THREE.Mesh(new THREE.PlaneGeometry(390, w), crossRoadMat);
    ave.rotation.x = -Math.PI / 2; ave.position.set(172.5, 0.055, cz); ave.receiveShadow = true; scene.add(ave);
  }
  // North-South interior city avenue behind tower
  const innerAve = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 480), roadMat);
  innerAve.rotation.x = -Math.PI / 2; innerAve.position.set(58, 0.055, -40); innerAve.receiveShadow = true; scene.add(innerAve);

  // Connector approach driveway linking coastal highway (-22.5, 42) right into Tower porte-cochère plaza!
  const dropOff = new THREE.Mesh(new THREE.PlaneGeometry(30, 8.2), crossRoadMat);
  dropOff.rotation.x = -Math.PI / 2; dropOff.position.set(-7.5, 0.058, 42); dropOff.receiveShadow = true; scene.add(dropOff);

  // Bandra landing coastal highway (where the Sea Link bridge touches down smoothly, flush inside seawall!)
  const bandraRoad = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 410), roadMat);
  bandraRoad.rotation.x = -Math.PI / 2; bandraRoad.position.set(-190, 0.3, -345); bandraRoad.receiveShadow = true; scene.add(bandraRoad);

  // Sculpted Moving Traffic Cars on the Worli Coastal Road (two-way lanes!)
  const carPalette = ['#e8eaed', '#253242', '#7a1f24', '#9aa3ad', '#1f2328', '#c5a265', '#2a4a63'];
  const roadCars = [];
  for (let i = 0; i < 16; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const laneX = dir > 0 ? -25.4 : -19.6;
    const car = createCar(carPalette[i % carPalette.length]);
    car.position.set(laneX, 0.06, -220 + i * 26);
    car.rotation.y = dir > 0 ? 0 : Math.PI;
    scene.add(car);
    roadCars.push({ mesh: car, dir, z: -220 + i * 26, laneX, speed: 12 + (i % 4) * 2.5 });
  }

  // Real photographed cobblestone arrival plaza with soft damp sheen (no mirror effect!)
  const plazaMatWet = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.02, envMapIntensity: 0.62 }),
    'cobblestone_floor_08', 14, 16, { color: '#a8a298', normalScale: 0.5 }
  );
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(46, 54), plazaMatWet);
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(4, 0.03, 18); plaza.receiveShadow = true; scene.add(plaza);

  // PHYSICS-BASED CIRCULAR MULTI-TIER WATER FOUNTAIN (Gravity-arc droplet & splash/mist particle system!)
  const fx = 0; const fz = 31.0;
  const fOuter = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.9, 0.65, 36), travertineMat);
  fOuter.position.set(fx, 0.32, fz); fOuter.castShadow = true; fOuter.receiveShadow = true; scene.add(fOuter);
  const fTier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.0, 1.35, 24), marbleMat);
  fTier2.position.set(fx, 0.85, fz); scene.add(fTier2);
  const fBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.65, 0.32, 24), travertineMat);
  fBowl.position.set(fx, 1.5, fz); scene.add(fBowl);

  // Animated scrolling-ripple reflective basin water
  const fWaterUniforms = { uTime: { value: 0 } };
  const fWaterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: fWaterUniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vUv;
      void main(){
        vec2 c = vUv - 0.5;
        float r = length(c) * 24.0;
        float wave = sin(r - uTime * 3.8) * 0.5 + 0.5;
        vec3 col = mix(vec3(0.05, 0.24, 0.34), vec3(0.28, 0.62, 0.72), wave * 0.55);
        col += vec3(0.55, 0.44, 0.25) * (1.0 - smoothstep(0.0, 0.45, length(c))) * 0.45;
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
  const fWater = new THREE.Mesh(new THREE.CircleGeometry(5.2, 36), fWaterMat);
  fWater.rotation.x = -Math.PI / 2; fWater.position.set(fx, 0.67, fz); scene.add(fWater);

  // Warm underwater LED uplights illuminating fountain jets from below (HDR glow!)
  const fLedMat = new THREE.MeshStandardMaterial({ color: '#fff0d2', emissive: '#ffcf7d', emissiveIntensity: 1.85, toneMapped: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const led = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), fLedMat);
    led.position.set(fx + Math.cos(a) * 2.4, 0.66, fz + Math.sin(a) * 2.4); scene.add(led);
  }
  const fLight = new THREE.PointLight('#ffd28e', 3.2, 16); fLight.position.set(fx, 1.5, fz); scene.add(fLight);
  refs.exteriorLights.push({ light: fLight, baseIntensity: 2.8 });

  // GPU BufferGeometry gravity-physics parabolic jet particles + splash mist!
  const JET_COUNT = 540;
  const jetPos = new Float32Array(JET_COUNT * 3);
  const jetVel = [];
  const jetLife = new Float32Array(JET_COUNT);
  const jetMaxLife = new Float32Array(JET_COUNT);
  const resetJetParticle = (i, randomPhase = false) => {
    const isOuter = i < 400;
    const isMist = i >= 480;
    if (isMist) {
      const a = Math.random() * Math.PI * 2; const rad = 2.6 + Math.random() * 1.6;
      jetPos[i * 3] = fx + Math.cos(a) * rad;
      jetPos[i * 3 + 1] = 0.72 + Math.random() * 0.2;
      jetPos[i * 3 + 2] = fz + Math.sin(a) * rad;
      jetVel[i] = { vx: Math.cos(a) * 0.4, vy: 0.7 + Math.random() * 0.6, vz: Math.sin(a) * 0.4 };
      jetMaxLife[i] = 0.6 + Math.random() * 0.4;
    } else if (isOuter) {
      const nozzle = i % 12; const a = (nozzle / 12) * Math.PI * 2;
      const spread = (Math.random() - 0.5) * 0.14;
      jetPos[i * 3] = fx + Math.cos(a) * 4.4;
      jetPos[i * 3 + 1] = 0.74;
      jetPos[i * 3 + 2] = fz + Math.sin(a) * 4.4;
      jetVel[i] = { vx: -Math.cos(a + spread) * (2.6 + Math.random() * 0.4), vy: 5.4 + Math.random() * 0.6, vz: -Math.sin(a + spread) * (2.6 + Math.random() * 0.4) };
      jetMaxLife[i] = 1.05 + Math.random() * 0.2;
    } else {
      const a = Math.random() * Math.PI * 2; const rad = Math.random() * 0.3;
      jetPos[i * 3] = fx + Math.cos(a) * rad;
      jetPos[i * 3 + 1] = 1.68;
      jetPos[i * 3 + 2] = fz + Math.sin(a) * rad;
      jetVel[i] = { vx: Math.cos(a) * (0.45 + Math.random() * 0.35), vy: 6.8 + Math.random() * 0.7, vz: Math.sin(a) * (0.45 + Math.random() * 0.35) };
      jetMaxLife[i] = 1.25 + Math.random() * 0.25;
    }
    jetLife[i] = randomPhase ? Math.random() * jetMaxLife[i] : 0;
  };
  for (let i = 0; i < JET_COUNT; i++) resetJetParticle(i, true);
  const jetGeo = new THREE.BufferGeometry();
  jetGeo.setAttribute('position', new THREE.BufferAttribute(jetPos, 3));
  const jetMat = new THREE.PointsMaterial({ color: '#e8f6ff', size: 0.18, transparent: true, opacity: 0.82, depthWrite: false, blending: THREE.AdditiveBlending });
  const jetPoints = new THREE.Points(jetGeo, jetMat);
  scene.add(jetPoints);
  const ripples = [];

  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#394a29', roughness: 0.9 });
  for (const side of [-1, 1]) {
    for (let z = 19; z <= 58; z += 9.5) {
      const px = side * (z < 36 ? 15.6 : 18.8);
      const palm = createPalmTree(8.8 + (z % 4) * 0.85, side * 1.15); palm.position.set(px, 0, z); scene.add(palm);
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.42, 18), travertineMat); pl.position.set(px, 0.21, z); scene.add(pl);
      for (let h = 0; h < 4; h++) {
        const ha = h * 1.6;
        const bush = new THREE.Mesh(new THREE.SphereGeometry(0.48 + (h % 2) * 0.16, 12, 10), hedgeMat);
        bush.scale.set(1.2, 0.72, 1.1); bush.position.set(px + Math.cos(ha) * 0.62, 0.56, z + Math.sin(ha) * 0.62); scene.add(bush);
      }
      const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.92, 14), darkMetalMat); bBody.position.set(side * 6.8, 0.46, z - 2.2); scene.add(bBody);
      const bLens = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.18, 14), warmGlowMat); bLens.position.set(side * 6.8, 0.86, z - 2.2); scene.add(bLens);
      // Clean recessed ground uplight fixture + soft PointLight at base of every palm (NO harsh floating cones!)
      const fix = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.08, 12), darkMetalMat);
      fix.position.set(px + (side > 0 ? -0.95 : 0.95), 0.44, z); scene.add(fix);
      const fixLens = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), warmGlowMat);
      fixLens.position.set(px + (side > 0 ? -0.95 : 0.95), 0.49, z); scene.add(fixLens);
      const up = new THREE.PointLight('#ffd28c', 1.8, 13);
      up.position.set(px + (side > 0 ? -0.6 : 0.6), 1.35, z);
      scene.add(up);
      refs.exteriorLights.push({ light: up, baseIntensity: 1.7 });
    }
  }
  // Keep coastal palms cleanly on the sidewalk (x = -30.2) with subtle base uplighting
  for (let z = -30; z <= 62; z += 15) {
    const palm = createPalmTree(9.6, -1.1); palm.position.set(-30.2, 0.15, z); scene.add(palm);
    const cpUp = new THREE.PointLight('#ffcf86', 1.25, 11); cpUp.position.set(-29.6, 1.3, z); scene.add(cpUp);
    refs.exteriorLights.push({ light: cpUp, baseIntensity: 1.2 });
  }

  // Sleek low cylindrical path bollards & trimmed hedges right beside the fountain (replaces glowing cones!)
  for (const [bx, bz] of [[6.8, 28.5], [7.8, 31.0], [6.8, 33.5], [9.5, 29.8], [10.6, 32.4]]) {
    const lowBol = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.68, 12), darkMetalMat); lowBol.position.set(bx, 0.34, bz); scene.add(lowBol);
    const lowCap = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.12, 12), warmGlowMat); lowCap.position.set(bx, 0.62, bz); scene.add(lowCap);
  }
  for (const [hx, hz, hw, hd] of [[8.4, 27.6, 2.8, 1.05], [8.8, 34.4, 2.6, 1.05], [11.6, 31.0, 1.2, 3.8]]) {
    addBox(scene, hw, 0.72, hd, hedgeMat, hx, 0.36, hz, { round: 0.25, bevel: 0.05 });
  }

  // Extra warm glowing plaza pathway bollards & parked arrival sedans right outside the lobby!
  for (const [bx, bz] of [[-11, 27], [-7, 32], [-3, 36], [3, 36], [8, 32], [11.5, 27], [14, 21], [-14, 21], [0, 39], [-8, 41], [8, 41]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.9, 12), darkMetalMat); post.position.set(bx, 0.45, bz); scene.add(post);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 12), warmGlowMat); lens.position.set(bx, 0.84, bz); scene.add(lens);
  }
  const sedan1 = createCar('#1c222a'); sedan1.position.set(-3.4, 0.04, 25.0); sedan1.rotation.y = Math.PI * 0.44; scene.add(sedan1);
  const sedan2 = createCar('#d8dce0'); sedan2.position.set(4.5, 0.04, 25.8); sedan2.rotation.y = -Math.PI * 0.46; scene.add(sedan2);

  // Subtle warmly lit strolling guests on the entrance plaza matching architectural scale
  const pedMat1 = new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.7 });
  const pedMat2 = new THREE.MeshStandardMaterial({ color: '#8f7d6a', roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#c49876', roughness: 0.7 });
  const addPedestrian = (px, pz, mat, ry = 0) => {
    const pg = new THREE.Group(); pg.position.set(px, 0.04, pz); pg.rotation.y = ry;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.88, 10), mat); torso.position.y = 1.02; pg.add(torso);
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.62, 8), pedMat1); legs.position.y = 0.31; pg.add(legs);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat); hd.position.y = 1.62; pg.add(hd);
    scene.add(pg);
  };
  for (const [px, pz, m, ry] of [[-5.2, 18.2, pedMat1, 0.5], [-4.5, 18.6, pedMat2, -1.2], [3.2, 17.5, pedMat1, -0.4], [5.8, 20.5, pedMat2, 2.1], [-1.8, 21.8, pedMat1, 0.2], [7.2, 28.4, pedMat2, -0.8], [-6.8, 30.2, pedMat1, 0.9]]) {
    addPedestrian(px, pz, m, ry);
  }

  // COMPLETE CONNECTED BANDRA–WORLI SEA LINK BRIDGE
  // Starts seamlessly ON the Worli coastal highway (-22.5, 0.2, 8) -> arches over the Arabian Sea -> lands ON Bandra coast road (-190, 0.3, -245)!
  const seaLink = new THREE.Group();
  const bridgeDeckTex = createAsphaltRoadTexture(1, 24, 4);
  const bridgeRoadMat = new THREE.MeshStandardMaterial({ map: bridgeDeckTex.map, bumpMap: bridgeDeckTex.bumpMap, bumpScale: 0.025, roughness: 0.72 });
  const bridgeConcMat = concreteMat;
  const cableGlowMat = new THREE.MeshStandardMaterial({ color: '#f6e7c8', emissive: '#ffcf82', emissiveIntensity: 0.38, toneMapped: true });
  refs.bridgeLightMats.push(cableGlowMat);

  const deckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-22.5, 0.22, 12),   // Worli Coastal Road On-Ramp
    new THREE.Vector3(-26.5, 4.2, -24),   // Rising approach viaduct
    new THREE.Vector3(-56.0, 11.5, -72),  // Sweeping sea curve
    new THREE.Vector3(-96.0, 14.2, -124), // Main Pylon 1 span
    new THREE.Vector3(-136.0, 13.8, -178),// Main Pylon 2 span
    new THREE.Vector3(-168.0, 7.2, -218), // Descending Bandra approach
    new THREE.Vector3(-190.0, 0.32, -248),// Lands seamlessly on Bandra Highway!
  ]);

  // Continuous solid concrete viaduct segments + asphalt lanes + side crash barriers + piers + lights
  const segCount = 68;
  for (let i = 0; i < segCount; i++) {
    const u0 = i / segCount;
    const u1 = (i + 1) / segCount;
    const p0 = deckCurve.getPoint(u0);
    const p1 = deckCurve.getPoint(u1);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const dir = p1.clone().sub(p0);
    const len = dir.length() + 0.35;

    const seg = new THREE.Group();
    seg.position.copy(mid);
    seg.lookAt(p1);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.45, len), bridgeConcMat);
    slab.position.y = -0.74;
    seg.add(slab);
    const asphalt = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.08, len), bridgeRoadMat);
    asphalt.position.y = 0.02;
    seg.add(asphalt);
    for (const s of [-1, 1]) {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.92, len), bridgeConcMat);
      barrier.position.set(s * 5.55, 0.45, 0);
      seg.add(barrier);
    }
    seaLink.add(seg);

    // Concrete twin piers down to seabed every 4 segments
    if (i > 1 && i < segCount - 1 && i % 4 === 0) {
      const pH = mid.y + 4.5;
      for (const s of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, pH, 10), bridgeConcMat);
        pier.position.set(mid.x + s * 2.8, mid.y - pH / 2 - 0.6, mid.z);
        seaLink.add(pier);
      }
      // Roadway streetlight posts along bridge deck
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 6), darkMetalMat);
      pole.position.set(mid.x, mid.y + 2.3, mid.z);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), streetLampGlow);
      lamp.position.set(mid.x, mid.y + 4.65, mid.z);
      seaLink.add(pole, lamp);
    }
  }

  // Two complete A-frame cable-stayed pylons aligned right along the curve tangent
  for (const [uPos, h] of [[0.46, 68], [0.68, 56]]) {
    const c = deckCurve.getPoint(uPos);
    const tangent = deckCurve.getTangent(uPos).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const pg = new THREE.Group();
    pg.position.set(c.x, 0, c.z);
    for (const s of [-1, 1]) {
      const baseP = right.clone().multiplyScalar(s * 12.5).add(new THREE.Vector3(0, -3, 0));
      const midP = right.clone().multiplyScalar(s * 5.2).add(new THREE.Vector3(0, h * 0.56, 0));
      const topP = right.clone().multiplyScalar(s * 1.1).add(new THREE.Vector3(0, h, 0));
      pg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([baseP, midP, topP]), 14, 1.4, 8, false), bridgeConcMat));
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.2, 2.8), bridgeConcMat);
    cross.position.set(0, h * 0.72, 0);
    cross.lookAt(tangent.clone().multiplyScalar(10).add(cross.position));
    pg.add(cross);

    for (let k = 1; k <= 9; k++) {
      for (const dir of [-1, 1]) {
        const uTarget = THREE.MathUtils.clamp(uPos + dir * (k * 0.022), 0.14, 0.9);
        const targetPt = deckCurve.getPoint(uTarget).sub(new THREE.Vector3(c.x, 0, c.z));
        const st = new THREE.Vector3(0, h * 0.88 - k * 2.2, 0);
        const en = targetPt.add(new THREE.Vector3(0, 0.6, 0));
        const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, st.distanceTo(en), 5), cableGlowMat);
        cab.position.copy(st).add(en).multiplyScalar(0.5);
        cab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), en.clone().sub(st).normalize());
        pg.add(cab);
      }
    }
    const bcn = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 10), redBeaconMat);
    bcn.position.set(0, h + 1.0, 0);
    pg.add(bcn);
    seaLink.add(pg);
  }

  // Real sculpted cars cruising continuously up the ramp & across the entire connected Sea Link!
  const bridgeCars = [];
  for (let i = 0; i < 14; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const car = createCar(carPalette[(i + 2) % carPalette.length]);
    seaLink.add(car);
    bridgeCars.push({ mesh: car, u: i / 14, dir, speed: 0.032 + (i % 3) * 0.008 });
  }
  scene.add(seaLink);

  // GLSL Parallax Interior-Mapped Mumbai High-Rise Skyline (TRUE 3D room depth behind every glass pane!)
  const interiorMapUniforms = { uNight: { value: 1.0 } };
  for (let s = 1; s <= 4; s++) {
    const imMat = createInteriorMappingMaterial(s * 17, interiorMapUniforms.uNight);
    refs.interiorMappingMats.push(imMat);
  }
  const citySlabMat = new THREE.MeshStandardMaterial({ map: travPBR.map, normalMap: travPBR.normalMap, color: '#9c9387', roughness: 0.65, metalness: 0.08 });
  const cityFinMat = new THREE.MeshStandardMaterial({ map: brushedRough, color: '#45484f', roughness: 0.42, metalness: 0.62 });
  let sSeed = 91; const srand = () => ((sSeed = (sSeed * 48271) % 2147483647) / 2147483646);

  // 4 Distinct Sculpted Architectural Skyscraper Typologies (zero plain light blocks!)
  const addCityTower = (bx, bz, bw, bd, bh, styleIdx) => {
    const mat = refs.interiorMappingMats[styleIdx % refs.interiorMappingMats.length];
    const tg = new THREE.Group();
    tg.position.set(bx, 0, bz);

    // Textured multi-step stone/concrete podium base
    const pod = new THREE.Mesh(makeRoundedBlockGeo(bw + 3.2, 6.2, bd + 3.2, 0.9, 0.16), citySlabMat);
    pod.position.y = 3.1; tg.add(pod);
    const podTrim = new THREE.Mesh(makeRoundedBlockGeo(bw + 3.6, 0.55, bd + 3.6, 0.9, 0.06), cityFinMat);
    podTrim.position.y = 6.3; tg.add(podTrim);

    const type = styleIdx % 4;
    if (type === 0) {
      // Type 0: Sculpted Cylindrical Curtain-Wall Tower + vertical structural ribs + rooftop mechanical drum
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(bw * 0.42, bw * 0.52, bh, 20), mat);
      drum.position.y = bh / 2 + 6.0; tg.add(drum);
      for (let r = 0; r < 4; r++) {
        const a = (r / 4) * Math.PI * 2 + 0.4;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.65, bh, 1.1), cityFinMat);
        fin.position.set(Math.cos(a) * bw * 0.45, bh / 2 + 6.0, Math.sin(a) * bw * 0.45);
        fin.rotation.y = -a; tg.add(fin);
      }
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(bw * 0.34, bw * 0.42, 6.5, 18), citySlabMat);
      crown.position.y = bh + 9.0; tg.add(crown);
      const mech = new THREE.Mesh(new THREE.CylinderGeometry(bw * 0.22, bw * 0.24, 4.2, 12), cityFinMat);
      mech.position.y = bh + 13.8; tg.add(mech);
    } else if (type === 1) {
      // Type 1: Stepped Art-Deco Setback Skyscraper + horizontal cornices + corner pilasters + spire
      const h1 = bh * 0.56; const h2 = bh * 0.3; const h3 = bh * 0.14;
      const b1 = new THREE.Mesh(makeRoundedBlockGeo(bw, h1, bd, 0.9, 0.18), mat); b1.position.y = h1 / 2 + 6.0; tg.add(b1);
      const c1 = new THREE.Mesh(makeRoundedBlockGeo(bw + 1.0, 0.85, bd + 1.0, 0.9, 0.08), citySlabMat); c1.position.y = h1 + 6.0; tg.add(c1);
      const b2 = new THREE.Mesh(makeRoundedBlockGeo(bw * 0.78, h2, bd * 0.78, 0.8, 0.16), mat); b2.position.y = h1 + h2 / 2 + 6.2; tg.add(b2);
      const c2 = new THREE.Mesh(makeRoundedBlockGeo(bw * 0.84, 0.8, bd * 0.84, 0.8, 0.08), citySlabMat); c2.position.y = h1 + h2 + 6.2; tg.add(c2);
      const b3 = new THREE.Mesh(makeRoundedBlockGeo(bw * 0.54, h3, bd * 0.54, 0.6, 0.12), citySlabMat); b3.position.y = h1 + h2 + h3 / 2 + 6.4; tg.add(b3);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.95, h1, 0.95), citySlabMat);
        pil.position.set(sx * bw * 0.48, h1 / 2 + 6.0, sz * bd * 0.48); tg.add(pil);
      }
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.65, 16, 8), brassMat); sp.position.y = bh + 14.0; tg.add(sp);
      const bcn = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 8), redBeaconMat); bcn.position.y = bh + 22.0; tg.add(bcn);
    } else if (type === 2) {
      // Type 2: Contemporary Residential High-Rise with projecting horizontal concrete slab bands & rooftop penthouse
      const body = new THREE.Mesh(makeRoundedBlockGeo(bw, bh, bd, 1.5, 0.2), mat);
      body.position.y = bh / 2 + 6.0; tg.add(body);
      const step = Math.max(9.5, bh / 7);
      for (let sy = 14; sy < bh + 4; sy += step) {
        const ledge = new THREE.Mesh(makeRoundedBlockGeo(bw + 1.35, 0.55, bd + 1.35, 1.6, 0.08), citySlabMat);
        ledge.position.y = sy; tg.add(ledge);
      }
      const roof = new THREE.Mesh(makeRoundedBlockGeo(bw * 0.65, 5.5, bd * 0.58, 0.7, 0.12), cityFinMat);
      roof.position.y = bh + 8.6; tg.add(roof);
      const crownRim = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.85, 0.22, bd * 0.85), warmGlowMat);
      crownRim.position.y = bh + 6.1; tg.add(crownRim);
    } else {
      // Type 3: Twin-Shaft Commercial Tower flanking a recessed dark sky-atrium notch
      const sW = bw * 0.42;
      for (const side of [-1, 1]) {
        const hSide = side < 0 ? bh : bh * 0.88;
        const shaft = new THREE.Mesh(makeRoundedBlockGeo(sW, hSide, bd, 0.8, 0.15), mat);
        shaft.position.set(side * (bw * 0.28), hSide / 2 + 6.0, 0); tg.add(shaft);
        const cap = new THREE.Mesh(makeRoundedBlockGeo(sW + 0.6, 0.9, bd + 0.6, 0.8, 0.08), cityFinMat);
        cap.position.set(side * (bw * 0.28), hSide + 6.2, 0); tg.add(cap);
      }
      const core = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.3, bh * 0.84, bd * 0.66), cityFinMat);
      core.position.y = (bh * 0.84) / 2 + 6.0; tg.add(core);
      const bcn = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 8), redBeaconMat);
      bcn.position.set(-bw * 0.28, bh + 7.2, 0); tg.add(bcn);
    }
    // Warm architectural podium canopy glow band & top parapet LED accent matching Skyline Homes
    const podGlow = new THREE.Mesh(makeRoundedBlockGeo(bw + 3.4, 0.24, bd + 3.4, 0.9, 0.03), warmGlowMat);
    podGlow.position.y = 6.0; tg.add(podGlow);
    if (styleIdx % 2 === 0) {
      const crownLed = new THREE.Mesh(makeRoundedBlockGeo(bw * 0.92, 0.2, bd * 0.92, 0.9, 0.02), warmGlowMat);
      crownLed.position.y = bh + 5.8; tg.add(crownLed);
    }
    scene.add(tg);
  };

  // =========================================================================
  // REAL-LIFE INSPIRED MUMBAI MASTER PLAN: WORLI -> PRABHADEVI -> LOWER PAREL -> MAHIM BAY -> BANDRA
  // Every road, park, block, and building is strictly parcel-aligned (zero overlaps, 100% clear sea view!)
  // =========================================================================
  const parkMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0.0, envMapIntensity: 0.28 }),
    'leafy_grass', 10, 10, { color: '#8f9c74', normalScale: 0.55 }
  );
  const parkPathMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.0, envMapIntensity: 0.38 }),
    'cobblestone_floor_08', 8, 8, { color: '#bab2a5', normalScale: 0.4 }
  );
  const flowerMats = [
    new THREE.MeshStandardMaterial({ color: '#a8524c', roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: '#b88f46', roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: '#9e6882', roughness: 0.86 }),
  ];
  const compoundWallMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.0, envMapIntensity: 0.32 }),
    'concrete_wall_008', 6, 1, { color: '#c4bcb0', normalScale: 0.36 }
  );

  // Additional North-South Mumbai arterial roads (Dr. Annie Besant, Ganpatrao Kadam, Senapati Bapat, Tulsi Pipe)
  const nsRoads = [58, 132, 206, 280];
  for (const rx of nsRoads.slice(1)) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 580), roadMat);
    r.rotation.x = -Math.PI / 2; r.position.set(rx, 0.056, -55); r.receiveShadow = true; scene.add(r);
  }
  // Additional East-West connector roads (Dadar West, Worli South)
  for (const [cz, w] of [[-274, 10.5], [168, 10.5]]) {
    const ave = new THREE.Mesh(new THREE.PlaneGeometry(390, w), crossRoadMat);
    ave.rotation.x = -Math.PI / 2; ave.position.set(172.5, 0.056, cz); ave.receiveShadow = true; scene.add(ave);
  }

  // Mahim Causeway shoreline arc + warm golden streetlamp ribbon connecting Worli/Dadar smoothly to Bandra Reclamation!
  const causewayRoad = new THREE.Mesh(new THREE.PlaneGeometry(190, 12.0), roadMat);
  causewayRoad.rotation.x = -Math.PI / 2; causewayRoad.position.set(-106, 0.29, -278); causewayRoad.receiveShadow = true; scene.add(causewayRoad);
  addBox(scene, 100, 1.8, 18.0, concreteMat, -72, -0.78, -278);
  addBox(scene, 104, 2.2, 2.4, travertineMat, -72, 0.28, -269.5);
  const promLampInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.58, 6, 6), streetLampGlow, 52);
  const plTmp = new THREE.Object3D();
  let pli = 0;
  for (let lx = -188; lx <= -24 && pli < 20; lx += 9.5) {
    plTmp.position.set(lx, 4.2, -272); plTmp.updateMatrix(); promLampInst.setMatrixAt(pli++, plTmp.matrix);
  }
  for (let lx = -690; lx <= -190 && pli < 40; lx += 26) {
    plTmp.position.set(lx, 4.4, -210); plTmp.updateMatrix(); promLampInst.setMatrixAt(pli++, plTmp.matrix);
  }
  for (let lz = -660; lz <= -220 && pli < 52; lz += 38) {
    plTmp.position.set(-182, 4.4, lz); plTmp.updateMatrix(); promLampInst.setMatrixAt(pli++, plTmp.matrix);
  }
  scene.add(promLampInst);

  // Expanded Bandra West connected avenue grid stretching cleanly across the entire peninsula!
  for (const bx of [-270, -350, -430, -510, -610]) {
    const br = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 520), roadMat);
    br.rotation.x = -Math.PI / 2; br.position.set(bx, 0.28, -470); br.receiveShadow = true; scene.add(br);
  }
  for (const bz of [-255, -330, -410, -490, -575, -660]) {
    const ba = new THREE.Mesh(new THREE.PlaneGeometry(540, 10.0), crossRoadMat);
    ba.rotation.x = -Math.PI / 2; ba.position.set(-450, 0.28, bz); ba.receiveShadow = true; scene.add(ba);
  }

  // Helper to build lush manicured parks (grass PBR, stone walkways, wooden benches, soil beds, bollards, ornamental trees & wind-swaying grass tufts!)
  const grassTuftGeo = new THREE.ConeGeometry(0.18, 0.44, 4);
  const grassTuftMat = new THREE.MeshStandardMaterial({ color: '#4b5a2e', roughness: 0.92 });
  // Subtle vertex-shader wind sway on ALL grass tufts so the ground visibly breathes!
  grassTuftMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = _windTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nif (position.y > 0.0) { transformed.x += sin(uWindTime * 2.1 + position.z * 2.5) * 0.09; }`);
  };
  const addPark = (x1, x2, z1, z2, withTrack = false) => {
    const w = x2 - x1; const d = z2 - z1;
    const cx = (x1 + x2) / 2; const cz = (z1 + z2) / 2;
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(w, d), parkMat);
    lawn.rotation.x = -Math.PI / 2; lawn.position.set(cx, 0.08, cz); lawn.receiveShadow = true; scene.add(lawn);
    // Low stone compound curb edging + cross stone walking pathways
    addBox(scene, w + 1.2, 0.24, 1.0, parkPathMat, cx, 0.1, z1);
    addBox(scene, w + 1.2, 0.24, 1.0, parkPathMat, cx, 0.1, z2);
    const pathEW = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, 3.0), parkPathMat);
    pathEW.rotation.x = -Math.PI / 2; pathEW.position.set(cx, 0.092, cz); pathEW.receiveShadow = true; scene.add(pathEW);
    const pathNS = new THREE.Mesh(new THREE.PlaneGeometry(3.0, d - 2), parkPathMat);
    pathNS.rotation.x = -Math.PI / 2; pathNS.position.set(cx, 0.092, cz); pathNS.receiveShadow = true; scene.add(pathNS);
    if (withTrack) {
      const track = new THREE.Mesh(new THREE.RingGeometry(Math.min(w, d) * 0.34, Math.min(w, d) * 0.38, 36), parkPathMat);
      track.rotation.x = -Math.PI / 2; track.position.set(cx, 0.098, cz); scene.add(track);
    }
    // Wooden park benches & warm bollard path lights along walkways
    for (const bx of [cx - 8, cx + 8]) {
      const bench = createParkBench(benchWoodMat, darkMetalMat);
      bench.position.set(bx, 0.09, cz - 2.3); scene.add(bench);
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.85, 10), darkMetalMat); bol.position.set(bx + 2.2, 0.46, cz - 1.9); scene.add(bol);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 10), warmGlowMat); lens.position.set(bx + 2.2, 0.82, cz - 1.9); scene.add(lens);
    }
    // Trimmed boxwood hedges & colorful flowerbeds on dark organic soil/mulch beds
    for (let hx = x1 + 5; hx <= x2 - 5; hx += 9) {
      const bed = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 2.0), soilMat);
      bed.rotation.x = -Math.PI / 2; bed.position.set(hx, 0.095, z2 - 2.2); scene.add(bed);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 1.4), flowerMats[Math.floor(Math.abs(hx)) % flowerMats.length]);
      fl.position.set(hx, 0.22, z2 - 2.2); scene.add(fl);
      const h = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 1.1), hedgeMat);
      h.position.set(hx, 0.38, z1 + 2.2); scene.add(h);
    }
    // Multi-layered ornamental park trees with dark soil mulch rings + metal tree grates!
    for (let tx = x1 + 7; tx <= x2 - 7; tx += 18) {
      for (const tz of [z1 + 5.5, z2 - 5.5]) {
        const ring = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), soilMat);
        ring.rotation.x = -Math.PI / 2; ring.position.set(tx, 0.096, tz); scene.add(ring);
        const grate = new THREE.Mesh(new THREE.RingGeometry(0.45, 1.35, 12), darkMetalMat);
        grate.rotation.x = -Math.PI / 2; grate.position.set(tx, 0.105, tz); scene.add(grate);
        const tree = createOrnamentalTree(0.92 + ((tx + tz) % 3) * 0.16);
        tree.position.set(tx, 0.08, tz); scene.add(tree);
      }
    }
    // Instanced wind-swaying grass tufts scattered across lawns
    const tuftCount = 48;
    const tuftInst = new THREE.InstancedMesh(grassTuftGeo, grassTuftMat, tuftCount);
    const td = new THREE.Object3D();
    for (let i = 0; i < tuftCount; i++) {
      td.position.set(x1 + 3 + srand() * (w - 6), 0.22, z1 + 3 + srand() * (d - 6));
      td.scale.setScalar(0.75 + srand() * 0.9);
      td.rotation.y = srand() * Math.PI;
      td.updateMatrix(); tuftInst.setMatrixAt(i, td.matrix);
    }
    scene.add(tuftInst);
  };

  // Dedicated real Mumbai parks
  addPark(22, 50, -110, -48, false);        // 1. CENTRAL PARK (adjacent to tower!)
  addPark(66, 124, -266, -204, true);       // Shivaji Park Maidan (oval track)
  addPark(66, 198, 104, 160, true);         // Mahalaxmi Racecourse Green

  // Central Park signature upgrades: winding lawn mound, modern wood-and-steel pavilion/gazebo w/ warm recessed ceiling lights & illuminated pond!
  const cpMound = new THREE.Mesh(new THREE.SphereGeometry(9.5, 20, 12), parkMat);
  cpMound.scale.set(1.0, 0.18, 1.3); cpMound.position.set(36, 0.05, -62); scene.add(cpMound);
  const cpPav = new THREE.Group(); cpPav.position.set(36, 0.08, -94);
  addBox(cpPav, 8.6, 0.26, 6.2, parkPathMat, 0, 0.13, 0);
  for (const px of [-3.7, 3.7]) for (const pz of [-2.6, 2.6]) addBox(cpPav, 0.28, 3.6, 0.28, darkMetalMat, px, 1.9, pz);
  addBox(cpPav, 9.4, 0.34, 7.0, benchWoodMat, 0, 3.75, 0, { round: 0.25, bevel: 0.04 });
  addBox(cpPav, 7.2, 0.08, 4.8, warmGlowMat, 0, 3.55, 0);
  const cpLight = new THREE.PointLight('#ffdca2', 3.4, 22); cpLight.position.set(36, 3.4, -94); scene.add(cpLight); refs.exteriorLights.push({ light: cpLight, baseIntensity: 3.2 });
  scene.add(cpPav);
  // Small illuminated reflection pond/fountain inside Central Park
  const pondRim = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.35, 28), travertineMat); pondRim.position.set(36, 0.18, -74); scene.add(pondRim);
  const pondWat = new THREE.Mesh(new THREE.CircleGeometry(3.9, 28), new THREE.MeshPhysicalMaterial({ color: '#1b6d85', emissive: '#10495d', emissiveIntensity: 0.45, roughness: 0.08, clearcoat: 1.0 }));
  pondWat.rotation.x = -Math.PI / 2; pondWat.position.set(36, 0.37, -74); scene.add(pondWat);
  const pondJet = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 1.8, 12), new THREE.MeshBasicMaterial({ color: '#d8f3ff', transparent: true, opacity: 0.72 }));
  pondJet.position.set(36, 1.25, -74); scene.add(pondJet);

  // Organized block-by-block Mumbai parcel builder (zero overlapping buildings, zero road collisions!)
  const cityLedMat = new THREE.MeshStandardMaterial({ color: '#fff0cf', emissive: '#ffdfa8', emissiveIntensity: 1.45, toneMapped: false });
  refs.lampEmissiveMats.push({ mat: cityLedMat, base: 1.35 });

  // Hero iconic Worli / Lower Parel landmark towers neatly seated inside their parcels east of Dr. Annie Besant Rd
  addCityTower(82, -68, 22, 22, 124, 1);    // Worli Naka Art-Deco Landmark
  addCityTower(110, -90, 20, 20, 138, 2);   // Prabhadevi Skyscraper
  addCityTower(88, -152, 20, 20, 114, 3);   // Siddhivinayak Commercial Twin
  addCityTower(164, -84, 24, 22, 146, 2);   // Lower Parel Hero Tower

  // Parcel grid across Worli, Prabhadevi, Lower Parel, Dadar West & Mahalaxmi
  const xBands = [[66, 124], [140, 198], [214, 272], [288, 348]];
  const zBands = [[-266, -204], [-188, -126], [-110, -50], [-34, 34], [50, 88], [104, 160]];
  let pIdx = 0;
  for (let xi = 0; xi < xBands.length; xi++) {
    const [x1, x2] = xBands[xi];
    for (let zi = 0; zi < zBands.length; zi++) {
      const [z1, z2] = zBands[zi];
      if (xi === 0 && zi === 0) continue; // Shivaji Park
      if ((xi === 0 || xi === 1) && zi === 5) continue; // Racecourse
      if (xi === 0 && (zi === 1 || zi === 2)) continue; // Hero landmark parcels
      if (xi === 1 && zi === 2) continue; // Lower Parel Hero parcel
      if (xi === 0 && zi === 4) continue; // Dedicated Police Station parcel!
      if (xi === 1 && zi === 3) continue; // Dedicated City Hospital parcel!

      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      // Richly populated Worli / Prabhadevi / Lower Parel blocks: 2-3 varied towers per parcel with realistic setbacks!
      const density = (xi + zi) % 3;
      if (density === 0) {
        addCityTower(cx - 13, cz - 12, 16, 16, 48 + srand() * 88, pIdx++);
        addCityTower(cx + 13, cz - 10, 15, 15, 62 + srand() * 94, pIdx++);
        addCityTower(cx, cz + 14, 18, 15, 34 + srand() * 58, pIdx++);
      } else if (density === 1) {
        addCityTower(cx - 14, cz - 11, 17, 17, 56 + srand() * 82, pIdx++);
        addCityTower(cx + 13, cz + 11, 18, 17, 44 + srand() * 92, pIdx++);
      } else {
        addCityTower(cx - 12, cz + 10, 15, 15, 40 + srand() * 64, pIdx++);
        addCityTower(cx + 12, cz - 10, 19, 19, 72 + srand() * 88, pIdx++);
      }
    }
  }

  // Worli Sea Face north & south mid-rise coastal residences (keeps Central Park, Skyline Homes plaza & sea view 100% open!)
  for (const [cx, cz, bh] of [
    [36, -142, 46], [36, -174, 58], [36, -224, 52], [36, -254, 42],
    [34, 122, 48], [34, 152, 62], [36, 196, 54], [36, 234, 44],
  ]) {
    addCityTower(cx, cz, 15, 15, bh, pIdx++);
  }

  // Dadar West / North Corridor (right south of Airport apron z=-360, keeping runway approach completely clear!)
  for (let dx = 72; dx <= 340; dx += 44) {
    addCityTower(dx, -318, 17 + srand() * 5, 16 + srand() * 5, 44 + srand() * 76, pIdx++);
  }

  // Deep East & South Mumbai Skyline Expansion (Lower Parel East -> Byculla -> Mahalaxmi South -> Worli South!)
  for (let ex = 382; ex <= 558; ex += 44) {
    for (let ez = -280; ez <= 220; ez += 52) {
      addCityTower(ex + (srand() - 0.5) * 10, ez + (srand() - 0.5) * 10, 18 + srand() * 6, 18 + srand() * 6, 48 + srand() * 108, pIdx++);
    }
  }
  for (let sx = 72; sx <= 344; sx += 45) {
    for (let sz = 198; sz <= 318; sz += 54) {
      addCityTower(sx + (srand() - 0.5) * 8, sz + (srand() - 0.5) * 8, 17 + srand() * 6, 17 + srand() * 6, 42 + srand() * 94, pIdx++);
    }
  }

  // Bandra West / Reclamation & BKC Dense Skyline hugging the entire peninsula right to the waterfront!
  const bXBands = [[-262, -206], [-342, -278], [-422, -358], [-500, -438], [-598, -522], [-700, -622]];
  const bZBands = [[-322, -268], [-402, -338], [-482, -418], [-566, -498], [-652, -584], [-726, -670]];
  for (const [x1, x2] of bXBands) {
    for (const [z1, z2] of bZBands) {
      if (x2 > -215 && z2 > -288) continue; // Keep Sea Link landing road clear
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const isEdge = z2 > -300 || x1 < -610;
      addCityTower(cx - 12, cz - 9, 16 + srand() * 5, 16 + srand() * 5, (isEdge ? 24 : 38) + srand() * 82, pIdx++);
      addCityTower(cx + 12, cz + 9, 15 + srand() * 5, 15 + srand() * 5, (isEdge ? 20 : 32) + srand() * 68, pIdx++);
    }
  }
  // Waterfront Bandra Bandstand mid-rise row along south reclamation seawall (frames the Sea Link touchdown!)
  for (let wx = -675; wx <= -230; wx += 42) {
    addCityTower(wx, -230, 18, 16, 20 + srand() * 34, pIdx++);
  }

  // Subtle distant coastal hill ridge + silhouette skyscraper ring framing the far horizon (zero abrupt edge!)
  // =========================================================================
  // 5 KEY ILLUMINATED NEIGHBORHOOD LANDMARKS + ANIMATED METRO TRAIN & AIRPLANE
  // =========================================================================
  // 2. CITY HOSPITAL (Parcel x=140..198, z=-34..34 -> centered at 168, 0, 0)
  const hospGroup = new THREE.Group(); hospGroup.position.set(168, 0, 0);
  const hospWhiteMat = new THREE.MeshStandardMaterial({ map: civicStonePBR.map, normalMap: civicStonePBR.normalMap, color: '#f2f5f8', roughness: 0.42 });
  const hospGlassMat = refs.interiorMappingMats[2];
  addBox(hospGroup, 42, 4.5, 28, hospWhiteMat, 0, 2.25, 0, { round: 0.6, bevel: 0.1 });
  addBox(hospGroup, 36, 22, 20, hospGlassMat, 0, 15.5, -2);
  addBox(hospGroup, 38, 1.4, 22, hospWhiteMat, 0, 26.8, -2, { round: 0.5, bevel: 0.08 });
  // Emergency covered drop-off canopy
  addBox(hospGroup, 16, 0.7, 9.5, hospWhiteMat, 0, 4.4, 15.2, { round: 0.4, bevel: 0.08 });
  for (const cx of [-6.8, 6.8]) addBox(hospGroup, 0.6, 4.4, 0.6, darkMetalMat, cx, 2.2, 18.8);
  const hospSignTex = createHospitalCrossSign('CITY HOSPITAL');
  const hospSignMat = new THREE.MeshStandardMaterial({ map: hospSignTex, emissive: '#6cc8ff', emissiveMap: hospSignTex, emissiveIntensity: 1.28, toneMapped: false });
  const hospSign = new THREE.Mesh(new THREE.BoxGeometry(15.5, 3.6, 0.4), [darkMetalMat, darkMetalMat, darkMetalMat, darkMetalMat, hospSignMat, darkMetalMat]);
  hospSign.position.set(0, 29.2, 8.8); hospGroup.add(hospSign);
  const hospCrossRed = new THREE.MeshStandardMaterial({ color: '#ff4242', emissive: '#ff1f1f', emissiveIntensity: 1.95, toneMapped: false });
  addBox(hospGroup, 1.1, 3.4, 0.3, hospCrossRed, 0, 6.2, 19.6);
  addBox(hospGroup, 3.4, 1.1, 0.3, hospCrossRed, 0, 6.2, 19.6);
  // Parked Ambulance with pulsing roof beacon
  const amb = createCar('#f8fafc'); amb.position.set(-2.5, 0.04, 17.5); amb.rotation.y = Math.PI / 2;
  const ambStripe = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 4.65), hospCrossRed); ambStripe.position.y = 0.72; amb.add(ambStripe);
  const ambBeaconMat = new THREE.MeshStandardMaterial({ color: '#ff3636', emissive: '#ff1818', emissiveIntensity: 2.2, toneMapped: false });
  const ambBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.28), ambBeaconMat); ambBeacon.position.set(0, 1.56, 0.2); amb.add(ambBeacon);
  hospGroup.add(amb);
  const hospLight = new THREE.PointLight('#d8eeff', 4.0, 32); hospLight.position.set(168, 5.5, 16); scene.add(hospLight); refs.exteriorLights.push({ light: hospLight, baseIntensity: 3.6 });
  scene.add(hospGroup);

  // 3. POLICE STATION (Parcel x=66..124, z=50..88 -> centered at 95, 0, 69)
  const polGroup = new THREE.Group(); polGroup.position.set(95, 0, 69);
  addBox(polGroup, 34, 12.5, 20, civicStoneMat, 0, 6.25, 0, { round: 0.5, bevel: 0.1 });
  addBox(polGroup, 30, 6.2, 0.3, refs.interiorMappingMats[0], 0, 6.4, 10.1);
  addBox(polGroup, 14, 0.65, 6.0, darkMetalMat, 0, 4.6, 12.4);
  const polSignTex = createLandmarkSign('POLICE STATION', 'WORLI · MUMBAI', '#0b2248', '#4fa3ff', '#f8fafc');
  const polSignMat = new THREE.MeshStandardMaterial({ map: polSignTex, emissive: '#78b8ff', emissiveMap: polSignTex, emissiveIntensity: 1.25, toneMapped: false });
  const polSign = new THREE.Mesh(new THREE.BoxGeometry(13.5, 3.0, 0.35), [darkMetalMat, darkMetalMat, darkMetalMat, darkMetalMat, polSignMat, darkMetalMat]);
  polSign.position.set(0, 14.0, 9.8); polGroup.add(polSign);
  const polRedMat = new THREE.MeshStandardMaterial({ color: '#ff3636', emissive: '#ff1f1f', emissiveIntensity: 2.0, toneMapped: false });
  const polBlueMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#2563eb', emissiveIntensity: 2.0, toneMapped: false });
  addBox(polGroup, 0.45, 0.45, 0.45, polRedMat, -6.6, 5.2, 15.2);
  addBox(polGroup, 0.45, 0.45, 0.45, polBlueMat, 6.6, 5.2, 15.2);
  // Parked Patrol Car outside Police Station
  const patrolCar = createCar('#1e3a5f'); patrolCar.position.set(-4.5, 0.04, 14.8); patrolCar.rotation.y = Math.PI * 0.42;
  const pBarR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), polRedMat); pBarR.position.set(-0.24, 1.5, -0.2); patrolCar.add(pBarR);
  const pBarB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), polBlueMat); pBarB.position.set(0.24, 1.5, -0.2); patrolCar.add(pBarB);
  polGroup.add(patrolCar);
  scene.add(polGroup);

  // 4. ELEVATED METRO STATION & ANIMATED MULTI-CAR TRAIN (along Dr. Annie Besant Rd x=58, Station at z=12!)
  const metroGroup = new THREE.Group();
  const viaductLen = 500;
  addBox(metroGroup, 6.8, 1.45, viaductLen, concreteMat, 58, 8.85, -40);
  for (const sx of [54.8, 61.2]) addBox(metroGroup, 0.45, 0.9, viaductLen, concreteMat, sx, 9.9, -40);
  const pierCount = 18;
  const metroPierInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.92, 8.4, 12), concreteMat, pierCount);
  const mpTmp = new THREE.Object3D();
  for (let i = 0; i < pierCount; i++) {
    mpTmp.position.set(58, 4.2, -265 + i * 27);
    mpTmp.updateMatrix(); metroPierInst.setMatrixAt(i, mpTmp.matrix);
  }
  metroGroup.add(metroPierInst);
  // Modern Curved Glass & Steel Metro Station Canopy + Glowing "METRO" Pylon + Glass Stairwell Entrance
  const stZ = 12;
  addBox(metroGroup, 14.5, 0.85, 42, concreteMat, 58, 9.3, stZ);
  addBox(metroGroup, 15.2, 0.55, 42.6, brassMat, 58, 16.4, stZ, { round: 1.4, bevel: 0.08 });
  addBox(metroGroup, 12.2, 0.14, 38, warmGlowMat, 58, 16.05, stZ);
  const stGlass = new THREE.Mesh(new THREE.BoxGeometry(14.0, 6.4, 39.5), glassMat); stGlass.position.set(58, 12.9, stZ); metroGroup.add(stGlass);
  // Ground-to-platform glass escalator stairwell on tower side (west side x=50.5)
  addBox(metroGroup, 4.2, 9.6, 12.0, glassMat, 50.2, 4.8, stZ);
  addBox(metroGroup, 4.5, 0.5, 12.4, darkMetalMat, 50.2, 9.7, stZ);
  const metroSignTex = createLandmarkSign('METRO', 'WORLI LINE 3', '#0e3654', '#4ee0cf', '#ffffff');
  const metroSignMat = new THREE.MeshStandardMaterial({ map: metroSignTex, emissive: '#5ce8d8', emissiveMap: metroSignTex, emissiveIntensity: 1.32, toneMapped: false });
  const metroSign = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.8, 0.38), [darkMetalMat, darkMetalMat, darkMetalMat, darkMetalMat, metroSignMat, darkMetalMat]);
  metroSign.position.set(50.0, 18.2, stZ); metroSign.rotation.y = -Math.PI / 2; metroGroup.add(metroSign);
  const metroLight = new THREE.PointLight('#d8f8ff', 4.5, 36); metroLight.position.set(58, 14.5, stZ); scene.add(metroLight); refs.exteriorLights.push({ light: metroLight, baseIntensity: 4.2 });
  scene.add(metroGroup);

  // =========================================================================
  // HIGH-TECH METRO TRANSIT FORECOURT & VIBRANT FRONT URBAN PLAZA
  // Fills the entire front plaza between Worli Blvd, Skyline Homes & Metro Station!
  // =========================================================================
  const techTealGlow = new THREE.MeshStandardMaterial({ color: '#8af0e4', emissive: '#3ad4c5', emissiveIntensity: 1.05, roughness: 0.25 });
  refs.lampEmissiveMats.push({ mat: techTealGlow, base: 0.9 });

  // 1) Illuminated glass-and-steel Metro pedestrian sky-canopy walkway (x=27..48, z=12)
  const metroWalk = new THREE.Group();
  addBox(metroWalk, 22, 0.28, 5.2, darkMetalMat, 37.5, 3.85, stZ, { round: 0.14, bevel: 0.04 });
  addBox(metroWalk, 21.4, 0.08, 4.4, glassMat, 37.5, 3.92, stZ);
  for (let kx = 29; kx <= 46; kx += 4.25) {
    addBox(metroWalk, 0.18, 3.8, 0.18, darkMetalMat, kx, 1.9, stZ - 2.3);
    addBox(metroWalk, 0.18, 3.8, 0.18, darkMetalMat, kx, 1.9, stZ + 2.3);
    addBox(metroWalk, 0.12, 0.08, 4.2, warmGlowMat, kx, 3.72, stZ);
  }
  const walkPath = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.6), parkPathMat);
  walkPath.rotation.x = -Math.PI / 2; walkPath.position.set(37.5, 0.06, stZ); metroWalk.add(walkPath);
  const tacWalk = new THREE.Mesh(new THREE.PlaneGeometry(22, 0.6), tactileMat);
  tacWalk.rotation.x = -Math.PI / 2; tacWalk.position.set(37.5, 0.072, stZ); metroWalk.add(tacWalk);
  scene.add(metroWalk);

  // 2) Solar EV Charging & Micro-Mobility Hub (x=40, z=-14)
  const evHub = new THREE.Group(); evHub.position.set(40, 0, -14);
  addBox(evHub, 13.5, 0.22, 7.6, darkMetalMat, 0, 3.4, 0, { round: 0.2, bevel: 0.04 });
  addBox(evHub, 13.1, 0.06, 7.2, new THREE.MeshStandardMaterial({ color: '#1b2e44', roughness: 0.22, metalness: 0.72 }), 0, 3.53, 0);
  addBox(evHub, 12.6, 0.05, 0.16, techTealGlow, 0, 3.28, 3.55);
  for (const sx of [-5.6, 5.6]) {
    addBox(evHub, 0.24, 3.4, 0.24, darkMetalMat, sx, 1.7, -2.8);
    addBox(evHub, 0.24, 3.4, 0.24, darkMetalMat, sx, 1.7, 2.8);
  }
  for (const cx of [-3.4, 0.0, 3.4]) {
    addBox(evHub, 0.42, 1.45, 0.3, darkMetalMat, cx, 0.72, -2.8);
    addBox(evHub, 0.24, 0.52, 0.05, techTealGlow, cx, 1.05, -2.62);
  }
  const ev1 = createCar('#f0f4f8'); ev1.position.set(-3.4, 0.04, 0.4); evHub.add(ev1);
  const ev2 = createCar('#1d3147'); ev2.position.set(3.4, 0.04, 0.4); evHub.add(ev2);
  scene.add(evHub);

  // 3) Smart Digital Wayfinding Kiosks / Transit Totems
  const kioskTex = createLandmarkSign('WORLI HUB', 'METRO · PARK · SEA', '#0c1f33', '#4ee0cf', '#f7f9fc');
  const kioskMat = new THREE.MeshStandardMaterial({ map: kioskTex, emissive: '#4ee0cf', emissiveMap: kioskTex, emissiveIntensity: 0.85, roughness: 0.22 });
  for (const [kx, kz, ry] of [[28.5, 48.0, 0], [45.0, 26.0, -0.4], [-9.2, 52.0, Math.PI * 0.45]]) {
    const kg = new THREE.Group(); kg.position.set(kx, 0, kz); kg.rotation.y = ry;
    addBox(kg, 0.95, 2.7, 0.26, darkMetalMat, 0, 1.35, 0, { round: 0.06, bevel: 0.02 });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.45), kioskMat); scr.position.set(0, 1.65, 0.14); kg.add(scr);
    const scrB = scr.clone(); scrB.rotation.y = Math.PI; scrB.position.z = -0.14; kg.add(scrB);
    addBox(kg, 0.98, 0.06, 0.3, techTealGlow, 0, 2.72, 0);
    scene.add(kg);
  }

  // 4) Front Urban Plaza: Warmly Lit Glass Café Pavilion + Wood Deck + Barista Glow (x=18, z=66)
  const cafe = new THREE.Group(); cafe.position.set(18, 0, 66);
  addBox(cafe, 13.8, 0.28, 9.6, deckMat, 0, 0.14, 0); // warm textured teak deck floor!
  addBox(cafe, 9.2, 3.6, 5.8, glassMat, -0.6, 2.0, -0.4);
  addBox(cafe, 8.6, 3.4, 0.24, flutedMat, -0.6, 1.9, -3.15); // warm wood-slat accent back wall!
  addBox(cafe, 11.4, 0.38, 7.6, darkMetalMat, 0, 3.92, -0.2, { round: 0.25, bevel: 0.05 });
  addBox(cafe, 11.6, 0.12, 7.8, brassMat, 0, 3.74, -0.2, { round: 0.25, bevel: 0.03 });
  addBox(cafe, 8.6, 0.08, 4.8, warmGlowMat, -0.6, 3.68, -0.4);
  addBox(cafe, 4.4, 1.0, 1.25, flutedMat, -0.6, 0.72, -0.9);
  addBox(cafe, 4.4, 0.06, 0.12, warmGlowMat, -0.6, 1.24, -0.3); // glowing bar strip
  const cafeLight = new THREE.PointLight('#ffd496', 5.2, 28); cafeLight.position.set(18, 3.2, 66); scene.add(cafeLight); refs.exteriorLights.push({ light: cafeLight, baseIntensity: 4.8 });
  for (const [ux, uz] of [[-4.8, 3.6], [0.2, 3.6], [4.6, 3.6]]) {
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.5, 0.06, 16), travertineMat); tbl.position.set(ux, 0.92, uz); cafe.add(tbl);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.78, 8), darkMetalMat); leg.position.set(ux, 0.5, uz); cafe.add(leg);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6), darkMetalMat); pole.position.set(ux, 1.45, uz); cafe.add(pole);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.52, 8), new THREE.MeshStandardMaterial({ color: '#ece5d8', roughness: 0.85 })); umb.position.set(ux, 2.75, uz); cafe.add(umb);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), warmGlowMat); lamp.position.set(ux, 1.04, uz); cafe.add(lamp);
  }
  const cafeSignTex = createSignTexture('ATELIER CAFÉ', 'COFFEE · BISTRO', '#161b22', '#f2d9a0');
  const cafeSignMat = new THREE.MeshStandardMaterial({ map: cafeSignTex, emissive: '#e6c07b', emissiveMap: cafeSignTex, emissiveIntensity: 1.05 });
  const cafeSign = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 0.14), [brassMat, brassMat, brassMat, brassMat, cafeSignMat, darkMetalMat]);
  cafeSign.position.set(-0.6, 4.35, 3.45); cafe.add(cafeSign);
  scene.add(cafe);

  // 5) Illuminated Shimmering Reflecting Pool (animated scrolling-ripple GLSL water + warm underwater LEDs!)
  const rPool = new THREE.Group(); rPool.position.set(-1, 0, 68);
  addBox(rPool, 13.6, 0.44, 10.6, travertineMat, 0, 0.22, 0, { round: 0.35, bevel: 0.06 });
  const rpWat = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 9.2), fWaterMat); // reuses animated shimmering water shader!
  rpWat.rotation.x = -Math.PI / 2; rpWat.position.set(0, 0.46, 0); rPool.add(rpWat);
  addBox(rPool, 12.2, 0.05, 0.1, techTealGlow, 0, 0.45, 4.55);
  addBox(rPool, 12.2, 0.05, 0.1, techTealGlow, 0, 0.45, -4.55);
  for (let sx = -3.6; sx <= 3.6; sx += 2.4) addBox(rPool, 1.38, 0.14, 1.38, travertineMat, sx, 0.48, 0);
  const rpLight = new THREE.PointLight('#6ce6e8', 3.4, 18); rpLight.position.set(-1, 1.8, 68); scene.add(rpLight); refs.exteriorLights.push({ light: rpLight, baseIntensity: 3.0 });
  scene.add(rPool);

  // 6) Iconic High-Tech Plaza Ring Sculpture w/ Warm Brass & Teal Uplights (x=39, z=66)
  const sculp = new THREE.Group(); sculp.position.set(39, 0, 66);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.65, 28), travertineMat); plinth.position.y = 0.32; sculp.add(plinth);
  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.28, 16, 48), brassMat); ringOuter.position.y = 4.2; ringOuter.rotation.y = 0.45; sculp.add(ringOuter);
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.14, 12, 36), techTealGlow); ringInner.position.y = 4.2; ringInner.rotation.set(0.55, -0.45, 0.2); sculp.add(ringInner);
  const scLight = new THREE.PointLight('#ffcf86', 3.8, 22); scLight.position.set(39, 2.2, 69); scene.add(scLight); refs.exteriorLights.push({ light: scLight, baseIntensity: 3.5 });
  const scTeal = new THREE.PointLight('#5ceee0', 3.0, 18); scTeal.position.set(39, 3.6, 65); scene.add(scTeal); refs.exteriorLights.push({ light: scTeal, baseIntensity: 2.6 });
  scene.add(sculp);

  // 7) Smart Glass Bus Shelter w/ Backlit Transit Route Display & Warm Overhead Light (x=-12.8, z=62)
  const busStop = new THREE.Group(); busStop.position.set(-12.8, 0.1, 62);
  addBox(busStop, 2.4, 0.18, 7.6, darkMetalMat, 0, 2.95, 0);
  addBox(busStop, 0.12, 2.9, 7.2, glassMat, 1.08, 1.45, 0);
  addBox(busStop, 0.12, 2.9, 0.12, darkMetalMat, -1.0, 1.45, -3.5);
  addBox(busStop, 0.12, 2.9, 0.12, darkMetalMat, -1.0, 1.45, 3.5);
  addBox(busStop, 0.72, 0.46, 4.4, benchWoodMat, 0.45, 0.48, 0);
  addBox(busStop, 0.14, 0.08, 6.2, warmGlowMat, 0, 2.84, 0);
  const busAdTex = createLandmarkSign('WORLI SEA FACE', 'LINE 3 · NEXT 3 MIN', '#0b2238', '#4ee0cf', '#f7f9fc');
  const busAdMat = new THREE.MeshStandardMaterial({ map: busAdTex, emissive: '#4ee0cf', emissiveMap: busAdTex, emissiveIntensity: 0.78 });
  const busAd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 1.45), [busAdMat, busAdMat, darkMetalMat, darkMetalMat, darkMetalMat, darkMetalMat]);
  busAd.position.set(1.08, 1.48, -2.5); busStop.add(busAd);
  const busLight = new THREE.PointLight('#ffdca2', 3.0, 14); busLight.position.set(-12.8, 2.8, 62); scene.add(busLight); refs.exteriorLights.push({ light: busLight, baseIntensity: 2.6 });
  scene.add(busStop);

  // 8) Lush Textured Raised Lawn Islands, Organic Floral Shrub Clusters (no flat pink boxes!), Uplighted Trees & Paver Wash Lights!
  const shrubPinkPBR = createLeafyFoliagePBR(true, '#e47ea8');
  const shrubGoldPBR = createLeafyFoliagePBR(true, '#e8b63a');
  const shrubCoralPBR = createLeafyFoliagePBR(true, '#e06b54');
  const floralShrubMats = [
    new THREE.MeshStandardMaterial({ map: shrubPinkPBR.map, normalMap: shrubPinkPBR.normalMap, roughness: 0.85, normalScale: new THREE.Vector2(0.6, 0.6) }),
    new THREE.MeshStandardMaterial({ map: shrubGoldPBR.map, normalMap: shrubGoldPBR.normalMap, roughness: 0.85, normalScale: new THREE.Vector2(0.6, 0.6) }),
    new THREE.MeshStandardMaterial({ map: shrubCoralPBR.map, normalMap: shrubCoralPBR.normalMap, roughness: 0.85, normalScale: new THREE.Vector2(0.6, 0.6) }),
  ];
  const planterBeds = [
    [16, 48, 18, 7], [38, 48, 14, 7], [-2, 52, 12, 6],
    [36, 28, 10, 6], [36, -2, 10, 6], [42, 82, 14, 7], [14, 82, 16, 7],
  ];
  for (let pi = 0; pi < planterBeds.length; pi++) {
    const [bx, bz, bw, bd] = planterBeds[pi];
    addBox(scene, bw + 0.6, 0.42, bd + 0.6, travertineMat, bx, 0.21, bz, { round: 0.35, bevel: 0.06 });
    const lwn = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), parkMat);
    lwn.rotation.x = -Math.PI / 2; lwn.position.set(bx, 0.435, bz); scene.add(lwn);
    // Dark organic soil bed strip + clustered textured flowering shrubs (replaces flat pink/orange boxes!)
    const sBed = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.78, 1.85), soilMat);
    sBed.rotation.x = -Math.PI / 2; sBed.position.set(bx, 0.445, bz + bd * 0.24); scene.add(sBed);
    const fMat = floralShrubMats[pi % floralShrubMats.length];
    const shrubCount = Math.max(4, Math.floor(bw / 2.2));
    for (let si = 0; si < shrubCount; si++) {
      const sx = bx - bw * 0.34 + si * ((bw * 0.68) / (shrubCount - 1));
      const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62 + (si % 2) * 0.12, 1), fMat);
      sh.scale.set(1.15, 0.62, 0.92); sh.position.set(sx, 0.64, bz + bd * 0.24 + (si % 2 ? 0.18 : -0.14)); scene.add(sh);
    }
    const tr = createOrnamentalTree(0.95 + (Math.abs(bx + bz) % 3) * 0.14);
    tr.position.set(bx - bw * 0.22, 0.42, bz - bd * 0.1); scene.add(tr);
    const pm = createPalmTree(8.2 + (Math.abs(bz) % 3) * 0.9, (bx % 2 === 0 ? 1 : -1) * 0.9);
    pm.position.set(bx + bw * 0.24, 0.42, bz - bd * 0.1); scene.add(pm);
    // Warm architectural uplight illuminating trees & surrounding stone pavers at night!
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 10), darkMetalMat); bol.position.set(bx + bw * 0.48, 0.4, bz + bd * 0.48); scene.add(bol);
    const bln = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.15, 10), warmGlowMat); bln.position.set(bx + bw * 0.48, 0.76, bz + bd * 0.48); scene.add(bln);
    if (pi < 5) {
      const bedLight = new THREE.PointLight('#ffd296', 2.8, 16); bedLight.position.set(bx, 1.8, bz + 1.2); scene.add(bedLight); refs.exteriorLights.push({ light: bedLight, baseIntensity: 2.6 });
    }
  }
  // Plaza benches & bustling pedestrians strolling between Café, Reflecting Pool & Metro!
  for (const [bx, bz, ry] of [[8, 60, 0], [28, 60, Math.PI], [34, 72, Math.PI * 0.5], [10, 74, 0]]) {
    const bn = createParkBench(benchWoodMat, darkMetalMat); bn.position.set(bx, 0.06, bz); bn.rotation.y = ry; scene.add(bn);
  }
  for (const [px, pz, m, ry] of [
    [32, 12, pedMat1, Math.PI * 0.5], [36, 11.4, pedMat2, -Math.PI * 0.5], [44, 13.2, pedMat1, Math.PI * 0.4],
    [16, 62, pedMat2, 0.8], [22, 70, pedMat1, -0.4], [6, 66, pedMat2, 1.5], [36, 62, pedMat1, -1.2],
    [28, 53, pedMat2, 0.2], [4, 58, pedMat1, -0.9], [46, 70, pedMat2, 2.2], [-8, 62, pedMat1, 0.1],
  ]) addPedestrian(px, pz, m, ry);

  // Sync taillight streak visibility smoothly to night mode (no bright red streaks at 7:42 AM!)
  refs.tailTrailUniform = _tailTrailUniform;

  // Animated 3D 3-car Metro Train gliding along track (x=58, y=10.65), pausing briefly at station (z=12)!
  const metroTrain = new THREE.Group();
  const trainBodyMat = new THREE.MeshPhysicalMaterial({ color: '#e6ecf2', roughness: 0.2, metalness: 0.65, clearcoat: 0.9 });
  const trainBandMat = new THREE.MeshStandardMaterial({ color: '#1b7a78', roughness: 0.35 });
  const trainWinMat = new THREE.MeshStandardMaterial({ color: '#fff3d4', emissive: '#ffd58c', emissiveIntensity: 1.6, toneMapped: false });
  for (let c = -1; c <= 1; c++) {
    const cz = c * 11.4;
    addBox(metroTrain, 2.8, 3.0, 10.6, trainBodyMat, 0, 1.5, cz, { round: 0.45, bevel: 0.08 });
    addBox(metroTrain, 2.86, 0.45, 10.5, trainBandMat, 0, 0.72, cz);
    addBox(metroTrain, 2.88, 1.05, 8.6, trainWinMat, 0, 1.85, cz);
  }
  const trainHead = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 0.14), new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff0bd', emissiveIntensity: 2.3, toneMapped: false }));
  trainHead.position.set(0, 1.15, 16.75); metroTrain.add(trainHead);
  metroTrain.position.set(58, 9.75, -160);
  scene.add(metroTrain);

  // 5. INTERNATIONAL AIRPORT (Distant north horizon x=185, z=-490 -> Terminal, ATC Tower w/ Rotating Beam, Instanced Runway Lights & Animated Commercial Airplane!)
  const airGroup = new THREE.Group(); airGroup.position.set(185, 0, -490);
  const termMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.45 });
  addBox(airGroup, 132, 16, 42, termMat, 0, 8, -28, { round: 2.4, bevel: 0.4 });
  addBox(airGroup, 118, 8.5, 43, refs.interiorMappingMats[3], 0, 7.5, -28);
  // Airport tarmac dark apron & properly scaled dark asphalt runway strip with crisp glowing centerline/edge lights!
  const airportApronMat = new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.9, metalness: 0.04 });
  const airportApron = new THREE.Mesh(new THREE.PlaneGeometry(520, 260), airportApronMat);
  airportApron.rotation.x = -Math.PI / 2; airportApron.position.set(0, 0.14, 0); airGroup.add(airportApron);
  const runwayTex = createAsphaltRoadTexture(1, 18, 2);
  runwayTex.map.rotation = Math.PI / 2;
  const runwayMat = new THREE.MeshStandardMaterial({ map: runwayTex.map, roughness: 0.82, color: '#242933' });
  const runway = new THREE.Mesh(new THREE.PlaneGeometry(380, 28), runwayMat);
  runway.rotation.x = -Math.PI / 2; runway.position.set(0, 0.26, 22); airGroup.add(runway);
  for (let cx = -160; cx <= 160; cx += 24) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(11, 0.9), new THREE.MeshBasicMaterial({ color: '#f2f0e6' }));
    dash.rotation.x = -Math.PI / 2; dash.position.set(cx, 0.29, 22); airGroup.add(dash);
  }
  const rLightMat = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd166', emissiveIntensity: 2.0, toneMapped: false });
  const rLightInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 8, 8), rLightMat, 48);
  const rlTmp = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    rlTmp.position.set(-165 + (i % 24) * 14.4, 0.72, i < 24 ? 10 : 34);
    rlTmp.updateMatrix(); rLightInst.setMatrixAt(i, rlTmp.matrix);
  }
  airGroup.add(rLightInst);
  // Tall ATC Control Tower with rotating volumetric beacon beam & red aviation strobe
  const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 6.2, 54, 16), hospWhiteMat);
  atcShaft.position.set(-88, 27, -26); airGroup.add(atcShaft);
  const atcCab = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 5.2, 8.5, 16), glassMat);
  atcCab.position.set(-88, 56.5, -26); airGroup.add(atcCab);
  const atcCap = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 8.4, 2.2, 16), darkMetalMat);
  atcCap.position.set(-88, 61.5, -26); airGroup.add(atcCap);
  const atcRed = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 10), redBeaconMat);
  atcRed.position.set(-88, 64.2, -26); airGroup.add(atcRed);
  const atcPivot = new THREE.Group(); atcPivot.position.set(-88, 58, -26);
  const atcBeam = createVolumetricCone(140, 22, '#e8f4ff', 0.16, refs);
  atcBeam.rotation.z = Math.PI / 2; atcBeam.position.set(70, 0, 0);
  atcPivot.add(atcBeam); airGroup.add(atcPivot);
  scene.add(airGroup);

  // Animated 3D Commercial Airplane ascending/cruising across the sky with blinking wingtip strobes & landing light!
  const planeGroup = new THREE.Group();
  const planeMat = new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 0.25, metalness: 0.55 });
  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 16, 10, 16), planeMat);
  fuselage.rotation.x = Math.PI / 2; planeGroup.add(fuselage);
  const wings = new THREE.Mesh(new THREE.BoxGeometry(22, 0.35, 3.6), planeMat); wings.position.set(0, -0.2, 0.6); planeGroup.add(wings);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 3.2), new THREE.MeshStandardMaterial({ color: '#1b3a66', roughness: 0.4 }));
  tailFin.position.set(0, 2.1, -7.2); planeGroup.add(tailFin);
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.28, 2.0), planeMat); tailWing.position.set(0, 0.6, -7.4); planeGroup.add(tailWing);
  const strobeL = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshStandardMaterial({ color: '#ff2424', emissive: '#ff1818', emissiveIntensity: 2.6, toneMapped: false }));
  strobeL.position.set(-11, 0, 0.6); planeGroup.add(strobeL);
  const strobeR = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshStandardMaterial({ color: '#24ff6b', emissive: '#18e654', emissiveIntensity: 2.6, toneMapped: false }));
  strobeR.position.set(11, 0, 0.6); planeGroup.add(strobeR);
  const planeLand = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), new THREE.MeshStandardMaterial({ color: '#fff8de', emissive: '#ffefc2', emissiveIntensity: 2.8, toneMapped: false }));
  planeLand.position.set(0, -0.8, 9.2); planeGroup.add(planeLand);
  planeGroup.position.set(-220, 118, -460);
  scene.add(planeGroup);

  // INTERACTIVE CONNECTIVITY LANDMARKS + HIDDEN GOLDEN PATH LINES FROM SKYLINE HOMES
  const landmarkDefs = [
    { id: 'park', name: 'Central Park', time: '1 min walk', pinPos: [36, 15, -79], camPos: [-4, 18, -32], lookAt: [36, 4, -79], path: [[0,1.2,24],[-10,1.2,-20],[22,1.2,-42],[36,1.2,-70]] },
    { id: 'metro', name: 'Metro Station', time: '2 min walk', pinPos: [58, 23, 12], camPos: [14, 17, 54], lookAt: [58, 10, 12], path: [[0,1.2,24],[24,1.2,32],[46,1.2,26],[58,9.8,12]] },
    { id: 'police', name: 'Police Station', time: '3 min drive', pinPos: [95, 19, 69], camPos: [58, 14, 108], lookAt: [95, 6, 69], path: [[0,1.2,42],[44,1.2,42],[58,1.2,69],[82,1.2,69]] },
    { id: 'hospital', name: 'City Hospital', time: '4 min drive', pinPos: [168, 35, 0], camPos: [116, 24, 52], lookAt: [168, 14, 0], path: [[0,1.2,42],[58,1.2,42],[132,1.2,42],[168,1.2,22]] },
    { id: 'airport', name: 'Intl. Airport', time: '20 min drive', pinPos: [185, 76, -490], camPos: [58, 62, -305], lookAt: [185, 18, -490], path: [[0,1.2,24],[-22,1.2,-24],[-22,1.2,-274],[118,1.2,-274],[185,1.2,-440]] },
  ];
  const goldPathMat = new THREE.MeshStandardMaterial({ color: '#ffd978', emissive: '#ffbe42', emissiveIntensity: 2.0, transparent: true, opacity: 0.9, toneMapped: false });
  const landmarks = landmarkDefs.map((def) => {
    const curve = new THREE.CatmullRomCurve3(def.path.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.52, 6, false), goldPathMat);
    tube.visible = false;
    scene.add(tube);
    return { ...def, pathMesh: tube };
  });
  function highlightLandmark(id) {
    for (const lm of landmarks) lm.pathMesh.visible = lm.id === id;
  }

  // Subtle distant coastal hill ridge + silhouette skyscraper ring framing the far horizon (zero abrupt edge!)
  const silMat = new THREE.MeshStandardMaterial({ color: '#141d2e', roughness: 0.92, metalness: 0.15 });
  for (let i = 0; i < 18; i++) {
    const sh = 38 + srand() * 92;
    const sw = 18 + srand() * 22;
    const sil = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 18 + srand() * 16), silMat);
    sil.position.set(420 + (i % 3) * 65, sh / 2, -460 + i * 52);
    scene.add(sil);
  }
  const hillMat = new THREE.MeshStandardMaterial({ color: '#1b2636', roughness: 0.98 });
  for (let i = 0; i < 8; i++) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(160 + srand() * 90, 68 + srand() * 55, 7), hillMat);
    hill.position.set(-420 + i * 160, 18, -880 - srand() * 80);
    hill.scale.set(1.6, 1, 0.7);
    scene.add(hill);
  }

  // Low landscaped stone compound walls along Skyline Homes podium sides (polished real-estate boundary!)
  addBox(scene, 0.65, 1.35, 34, compoundWallMat, 26.5, 0.68, 22);
  addBox(scene, 14, 1.35, 0.65, compoundWallMat, 19.5, 0.68, 45.2);
  addBox(scene, 10, 1.35, 0.65, compoundWallMat, -13.5, 0.68, 45.2);

  // 2. Main Building ("Skyline Homes") — Sleek Dark-Tinted Architectural Glass + Luxury GLSL Interior-Mapping Shader!
  // Replaces the tight brownish-gold grid texture & fixes blown-out top floors!
  const interiorUniforms = interiorMapUniforms;
  refs.interiorShaderUniforms = interiorUniforms;
  const towerGlassMat = createInteriorMappingMaterial(77, interiorMapUniforms.uNight);
  towerGlassMat.uniforms.uTint.value.set('#0e1724'); // deeper obsidian-blue luxury tinted glass!
  refs.interiorMappingMats.push(towerGlassMat);
  // Subtle physical sheen overlay for crisp sky/cloud reflections over the dark glass
  const glassSheenMat = new THREE.MeshPhysicalMaterial({
    color: '#0e1928', roughness: 0.08, metalness: 0.35, clearcoat: 1.0, clearcoatRoughness: 0.05,
    transparent: true, opacity: 0.24, envMapIntensity: 1.65, depthWrite: false,
  });
  refs.towerGlassMat = glassSheenMat;
  // Restrained warm recessed LED strips (toneMapped: true & low base so top floors stay razor-sharp, never solid white!)
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: '#ffe9be', emissive: '#ffcf87', emissiveIntensity: 0.45, toneMapped: true,
  });
  refs.lampEmissiveMats.push({ mat: ledStripMat, base: 0.36 });
  const crownLedMat = new THREE.MeshStandardMaterial({
    color: '#ffe8bd', emissive: '#ffc978', emissiveIntensity: 0.42, toneMapped: true,
  });
  refs.lampEmissiveMats.push({ mat: crownLedMat, base: 0.34 });
  const bronzeSlabMat = new THREE.MeshStandardMaterial({ color: '#4c433a', roughness: 0.34, roughnessMap: brushedRough, metalness: 0.72, envMapIntensity: 1.15 });
  const towerGroup = new THREE.Group();
  addBox(towerGroup, 9.4, 11.4, 2.4, travertineMat, -9.6, 5.7, 13.5, { round: 0.35, bevel: 0.08, castShadow: true, collide: collidersGround });
  addBox(towerGroup, 9.4, 11.4, 2.4, travertineMat, 9.6, 5.7, 13.5, { round: 0.35, bevel: 0.08, castShadow: true, collide: collidersGround });
  addBox(towerGroup, 12.6, 5.4, 2.6, travertineMat, 0, 8.7, 13.5, { round: 0.3, bevel: 0.08, castShadow: true });
  // Luxury architectural bronze pilasters, horizontal stone reveal grooves & warm podium facade uplights
  for (const px of [-12.8, -9.6, -6.4, 6.4, 9.6, 12.8]) {
    addBox(towerGroup, 0.22, 11.2, 0.26, bronzeSlabMat, px, 5.7, 14.74);
  }
  addBox(towerGroup, 28.8, 0.24, 0.3, bronzeSlabMat, 0, 11.28, 14.76);
  addBox(towerGroup, 28.8, 0.16, 0.28, ledStripMat, 0, 11.12, 14.76);
  for (const ux of [-11.2, -8.0, 8.0, 11.2]) {
    const uCone = createVolumetricCone(6.8, 2.2, '#ffd28e', 0.18, refs);
    uCone.rotation.x = Math.PI; uCone.position.set(ux, 3.6, 15.0); towerGroup.add(uCone);
    const uLamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.22), warmGlowMat);
    uLamp.position.set(ux, 0.14, 14.95); towerGroup.add(uLamp);
  }
  const podiumGlowL = new THREE.PointLight('#ffd08a', 4.2, 18); podiumGlowL.position.set(-9.6, 3.8, 16.0); scene.add(podiumGlowL); refs.exteriorLights.push({ light: podiumGlowL, baseIntensity: 4.2 });
  const podiumGlowR = new THREE.PointLight('#ffd08a', 4.2, 18); podiumGlowR.position.set(9.6, 3.8, 16.0); scene.add(podiumGlowR); refs.exteriorLights.push({ light: podiumGlowR, baseIntensity: 4.2 });
  addBox(towerGroup, 22.8, 0.78, 9.6, darkMetalMat, 0, 5.55, 18.2, { round: 0.9, bevel: 0.08, castShadow: true });
  addBox(towerGroup, 23.1, 0.22, 9.85, brassMat, 0, 5.18, 18.2, { round: 0.92, bevel: 0.04 });
  for (let dx = -8; dx <= 8; dx += 4) { addDownlight(towerGroup, dx, 5.15, 16.5, warmGlowMat, darkMetalMat); addDownlight(towerGroup, dx, 5.15, 20.0, warmGlowMat, darkMetalMat); }
  for (const sx of [-9.4, 9.4]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 5.55, 24), travertineMat); col.position.set(sx, 2.78, 21.8); col.castShadow = true; towerGroup.add(col);
    collidersGround.push({ minX: sx - 0.6, maxX: sx + 0.6, minZ: 21.2, maxZ: 22.4, minY: 0, maxY: 6 });
  }
  const signTex = createSignTexture('SKYLINE HOMES', 'Worli · Mumbai', '#161412', '#f7dfb2');
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: '#f2cc84', emissiveMap: signTex, emissiveIntensity: 0.85, roughness: 0.2 });
  refs.lampEmissiveMats.push({ mat: signMat, base: 0.85 });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(10.2, 2.5, 0.32), [brassMat, brassMat, brassMat, brassMat, signMat, darkMetalMat]);
  signBoard.position.set(0, 7.12, 22.9); towerGroup.add(signBoard);
  // Bright warm golden lobby spill onto arrival plaza
  const canopyLight = new THREE.PointLight('#ffd699', 5.2, 36); canopyLight.position.set(0, 4.7, 19.2); scene.add(canopyLight); refs.exteriorLights.push({ light: canopyLight, baseIntensity: 4.8 });
  const lobbySpill = new THREE.PointLight('#ffcf87', 4.6, 26); lobbySpill.position.set(0, 3.6, 12.2); scene.add(lobbySpill); refs.exteriorLights.push({ light: lobbySpill, baseIntensity: 4.4 });

  const upperTowerGroup = new THREE.Group(); towerGroup.add(upperTowerGroup);
  const midCore = new THREE.Mesh(makeRoundedBlockGeo(24.5, 64.2, 24.5, 2.9, 0.35), towerGlassMat); midCore.position.set(0, 43.3, 0.8); midCore.castShadow = true; upperTowerGroup.add(midCore);
  const midSheen = new THREE.Mesh(makeRoundedBlockGeo(24.62, 64.2, 24.62, 2.9, 0.35), glassSheenMat); midSheen.position.set(0, 43.3, 0.8); upperTowerGroup.add(midSheen);
  const upperCore = new THREE.Mesh(makeRoundedBlockGeo(22.0, 56.0, 22.0, 2.6, 0.35), towerGlassMat); upperCore.position.set(0.5, 109.8, 0.8); upperCore.castShadow = true; upperTowerGroup.add(upperCore);
  const upperSheen = new THREE.Mesh(makeRoundedBlockGeo(22.12, 56.0, 22.12, 2.6, 0.35), glassSheenMat); upperSheen.position.set(0.5, 109.8, 0.8); upperTowerGroup.add(upperSheen);

  // Dynamic clipped exterior facade shells shown ONLY when standing inside the 2 BHK Flat or Balcony
  // Leaves the exact active floor slice [targetY, targetY + 4.4] 100% open while keeping floors below & above visible!
  const shellGeo = makeRoundedBlockGeo(24.5, 1.0, 24.5, 2.9, 0.1);
  const belowShell = new THREE.Mesh(shellGeo, towerGlassMat); belowShell.visible = false; belowShell.position.set(0, 0, 0.8);
  const aboveShell = new THREE.Mesh(shellGeo, towerGlassMat); aboveShell.visible = false; aboveShell.position.set(0, 0, 0.8);
  upperTowerGroup.add(belowShell, aboveShell);
  let insideFloorMode = false;
  function updateClippedShells(targetY) {
    if (!insideFloorMode) {
      midCore.visible = true; midSheen.visible = true; upperCore.visible = true; upperSheen.visible = true;
      belowShell.visible = false; aboveShell.visible = false;
      return;
    }
    midCore.visible = false; midSheen.visible = false; upperCore.visible = false; upperSheen.visible = false;
    const hBelow = Math.max(0.2, targetY - PODIUM_HEIGHT - 0.15);
    belowShell.visible = hBelow > 0.3;
    belowShell.scale.set(1, hBelow, 1);
    belowShell.position.y = PODIUM_HEIGHT + hBelow / 2;
    const aboveStart = targetY + 4.45;
    const hAbove = Math.max(0.2, 137.8 - aboveStart);
    aboveShell.visible = hAbove > 0.4;
    aboveShell.scale.set(1, hAbove, 1);
    aboveShell.position.y = aboveStart + hAbove / 2;
  }

  // Interactive 3D Floor Selector Hit Bands + Golden Hover Outline!
  const floorPickMeshes = [];
  const floorHighlightMat = new THREE.MeshBasicMaterial({ color: '#ffd978', transparent: true, opacity: 0.18, depthWrite: false });
  const floorHighlightEdgeMat = new THREE.LineBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.95 });
  const floorHighlightFrame = new THREE.Group();
  const fhFill = new THREE.Mesh(makeRoundedBlockGeo(26.2, 4.9, 26.2, 3.1, 0.08), floorHighlightMat);
  const fhEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(26.3, 4.9, 26.3)), floorHighlightEdgeMat);
  floorHighlightFrame.add(fhFill, fhEdge);
  floorHighlightFrame.visible = false;
  upperTowerGroup.add(floorHighlightFrame);
  const pickMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false });

  // Realistic Mumbai Floor-Rise Pricing + Sea/Park Facing Wing Premium (Floors 2..20)
  function getFloorUnit(floorNum, wingKey = 'A') {
    const f = Math.min(MAX_FLOOR, Math.max(MIN_FLOOR, Math.round(floorNum)));
    const wing = UNIT_WINGS[wingKey] || UNIT_WINGS.A;
    const isPent = f >= 18;
    const isHigh = f >= 14;
    const type = isPent ? '2 BHK Penthouse · 1,085 sq.ft' : (isHigh ? '2 BHK Sky Luxe · 1,020 sq.ft' : '2 BHK Luxe · 980 sq.ft');
    const floorRiseCr = (f - MIN_FLOOR) * 0.12;
    const priceCr = +(4.6 + floorRiseCr + wing.premiumCr).toFixed(2);
    const status = f % 7 === 0 ? 'Sold' : (f % 3 === 0 ? 'Limited' : 'Available');
    return { floor: f, wing: wing.key, unitLabel: wing.label, type, facing: wing.facing, priceCr, priceLabel: `₹${priceCr.toFixed(2)} Cr`, status };
  }

  // External illuminated Panoramic Glass Lift shaft running visibly up the LEFT side of the tower!
  const extShaft = new THREE.Mesh(makeRoundedBlockGeo(3.8, 126, 4.0, 0.9, 0.1), glassMat);
  extShaft.position.set(-14.2, 74, 8.8); upperTowerGroup.add(extShaft);
  for (let sy = 14; sy <= 134; sy += 6.0) {
    const sRing = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.24, 4.2), bronzeSlabMat);
    sRing.position.set(-14.2, sy, 8.8); upperTowerGroup.add(sRing);
    const sGlow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.12), ledStripMat);
    sGlow.position.set(-14.2, sy + 2.8, 10.75); upperTowerGroup.add(sGlow);
  }

  const crown1 = new THREE.Mesh(makeRoundedBlockGeo(18.0, 6.2, 18.0, 2.0, 0.25), darkMetalMat); crown1.position.set(0.5, 140.5, 0.8);
  const crownGlow = new THREE.Mesh(makeRoundedBlockGeo(18.6, 0.48, 18.6, 2.1, 0.08), crownLedMat); crownGlow.position.set(0.5, 143.6, 0.8);
  const crown2 = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 7.6, 7.2, 24), darkMetalMat); crown2.position.set(0.5, 147.2, 0.8);
  const tSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.55, 14, 12), brassMat); tSpire.position.set(0.5, 157, 0.8);
  const tBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), redBeaconMat); tBeacon.position.set(0.5, 164.2, 0.8);
  upperTowerGroup.add(crown1, crownGlow, crown2, tSpire, tBeacon);

  // Rhythmic bronze vertical louver fins + mullion clusters flanking panoramic corner glazing!
  for (const fx of [-8.2, -7.7, -7.2, 0.0, 0.5, 7.2, 7.7, 8.2]) {
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 128, 0.55), bronzeSlabMat); f1.position.set(fx, 75, 13.08); upperTowerGroup.add(f1);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 128, 0.55), bronzeSlabMat); f2.position.set(fx, 75, -11.48); upperTowerGroup.add(f2);
  }
  // Rounded-corner bronze-champagne slab bands wrapping every floor + cantilevered left balconies + raycast hit bands (Floors 2..20)
  let floorIdx = MIN_FLOOR;
  for (let fy = PODIUM_HEIGHT + FLOOR_STEP; fy <= PODIUM_HEIGHT + MAX_FLOOR * FLOOR_STEP; fy += FLOOR_STEP) {
    const isUpper = fy > 76;
    const slabW = isUpper ? 23.4 : 25.9;
    const slabX = isUpper ? 0.5 : 0;
    const slab = new THREE.Mesh(makeRoundedBlockGeo(slabW, 0.62, slabW, 3.0, 0.12), bronzeSlabMat);
    slab.position.set(slabX, fy, 0.8); upperTowerGroup.add(slab);
    const edgeGlow = new THREE.Mesh(makeRoundedBlockGeo(slabW - 0.5, 0.07, slabW - 0.5, 2.9, 0.02), ledStripMat);
    edgeGlow.position.set(slabX, fy - 0.34, 0.8); upperTowerGroup.add(edgeGlow);
    if (floorIdx % 2 === 0) {
      const balc = new THREE.Mesh(makeRoundedBlockGeo(3.6, 0.38, 17.5, 1.4, 0.08), bronzeSlabMat); balc.position.set(isUpper ? -12.6 : -13.8, fy, 0.8); upperTowerGroup.add(balc);
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 16.5), balustradeGlassMat); br.position.set(isUpper ? -14.15 : -15.35, fy + 0.72, 0.8); upperTowerGroup.add(br);
    }
    const fNum = Math.min(MAX_FLOOR, floorIdx++);
    const band = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.6, 4.9, slabW + 0.6), pickMat);
    band.position.set(slabX, fy + 2.4, 0.8);
    band.userData.floorNum = fNum;
    band.userData.floorY = fy;
    band.userData.slabX = slabX;
    band.userData.slabScale = isUpper ? 0.91 : 1.0;
    upperTowerGroup.add(band);
    floorPickMeshes.push(band);
  }
  function setHoveredFloor(hitMesh) {
    if (!hitMesh) { floorHighlightFrame.visible = false; return; }
    floorHighlightFrame.visible = true;
    floorHighlightFrame.position.set(hitMesh.userData.slabX, hitMesh.userData.floorY + 2.4, 0.8);
    floorHighlightFrame.scale.set(hitMesh.userData.slabScale, 1.0, hitMesh.userData.slabScale);
  }
  scene.add(towerGroup);

  const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(2.45, 4.4, 0.14), glassMat); doorLeft.position.set(-1.24, 2.2, 13.5);
  const doorLeftFrame = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.18, 0.2), darkMetalMat); doorLeftFrame.position.set(-1.24, 4.35, 13.5);
  const doorRight = new THREE.Mesh(new THREE.BoxGeometry(2.45, 4.4, 0.14), glassMat); doorRight.position.set(1.24, 2.2, 13.5);
  const doorRightFrame = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.18, 0.2), darkMetalMat); doorRightFrame.position.set(1.24, 4.35, 13.5);
  doorLeft.userData.action = 'enter'; doorRight.userData.action = 'enter'; interactiveObjects.push(doorLeft, doorRight);
  scene.add(doorLeft, doorLeftFrame, doorRight, doorRightFrame);

  // 3. Grand Marble Lobby
  const lobbyFloor = new THREE.Mesh(new THREE.PlaneGeometry(26.4, 24.4), marbleMat); lobbyFloor.rotation.x = -Math.PI / 2; lobbyFloor.position.set(0, 0.04, 1.5); lobbyFloor.receiveShadow = true; scene.add(lobbyFloor);
  const lobbyCeiling = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.6, 24.6), plasterMat); lobbyCeiling.position.set(0, 10.6, 1.5); scene.add(lobbyCeiling);
  const lobbyLightsGroup = new THREE.Group();
  for (let lx = -9; lx <= 9; lx += 6) for (let lz = -6; lz <= 10; lz += 5.5) addDownlight(lobbyLightsGroup, lx, 10.28, lz, warmGlowMat, darkMetalMat);
  scene.add(lobbyLightsGroup);

  const emeraldMat = new THREE.MeshStandardMaterial({ map: createEmeraldMarbleTexture(2, 1), roughness: 0.22, metalness: 0.08, envMapIntensity: 0.9 });
  addBox(scene, 0.6, 10.6, 24.2, emeraldMat, 13.0, 5.3, 1.5, { collide: collidersGround });
  const lobbyArt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.0, 5.6), [brassMat, new THREE.MeshStandardMaterial({ map: createArtworkTexture(0), roughness: 0.4 }), brassMat, brassMat, brassMat, brassMat]);
  lobbyArt.position.set(12.6, 4.6, 2.2); scene.add(lobbyArt);
  const lobbyWestGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 10.4, 24.0), glassMat); lobbyWestGlass.position.set(-13.0, 5.2, 1.5); scene.add(lobbyWestGlass);
  collidersGround.push({ minX: -13.4, maxX: -12.6, minZ: -10.8, maxZ: 13.8, minY: 0, maxY: 10.6 });
  for (let mz = -8; mz <= 12; mz += 4) addBox(scene, 0.28, 10.5, 0.28, darkMetalMat, -13.0, 5.25, mz);
  addBox(scene, 10.2, 10.6, 0.8, emeraldMat, -8.1, 5.3, -10.4, { collide: collidersGround });
  addBox(scene, 10.2, 10.6, 0.8, emeraldMat, 8.1, 5.3, -10.4, { collide: collidersGround });
  addBox(scene, 6.2, 5.8, 0.8, emeraldMat, 0, 7.7, -10.4);

  const chandelier = new THREE.Group(); chandelier.position.set(0, 6.45, 3.0);
  const ceilPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.08, 32), brassMat); ceilPlate.position.y = 3.68; chandelier.add(ceilPlate);
  for (let r = 0; r < 3; r++) {
    const rad = 2.6 - r * 0.72; const ry = r * 0.62;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.072, 16, 60), brassMat); ring.rotation.x = Math.PI / 2 + (r === 1 ? 0.12 : (r === 2 ? -0.1 : 0)); ring.position.y = ry; chandelier.add(ring);
    const glowR = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.02, 0.03, 10, 60), warmGlowMat); glowR.rotation.x = ring.rotation.x; glowR.position.y = ry - 0.055; chandelier.add(glowR);
    for (let g = 0; g < 10 - r * 2; g++) { const a = (g / (10 - r * 2)) * Math.PI * 2; const gl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), frostedGlobeMat); gl.position.set(Math.cos(a) * rad, ry - 0.14, Math.sin(a) * rad); chandelier.add(gl); }
    for (let c = 0; c < 4; c++) { const a = (c / 4) * Math.PI * 2 + r * 0.4; const len = 3.7 - ry; const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), brassMat); rod.position.set(Math.cos(a) * rad * 0.96, ry + len / 2, Math.sin(a) * rad * 0.96); chandelier.add(rod); }
  }
  scene.add(chandelier);

  const lobbyMainLight = new THREE.PointLight('#ffe6be', 3.4, 34); lobbyMainLight.position.set(0, 7.6, 3.5); scene.add(lobbyMainLight); refs.interiorLights.push({ light: lobbyMainLight, baseIntensity: 3.4 });
  const lobbyDeskLight = new THREE.PointLight('#ffe1b5', 2.4, 18); lobbyDeskLight.position.set(0, 5.0, 1.1); scene.add(lobbyDeskLight); refs.interiorLights.push({ light: lobbyDeskLight, baseIntensity: 2.4 });

  for (const cx of [-8.8, 8.8]) for (const cz of [-4.2, 7.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 10.5, 28), travertineMat); col.position.set(cx, 5.25, cz); scene.add(col);
    for (const cy of [0.16, 10.22]) { const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.24, 28), brassMat); ring.position.set(cx, cy, cz); scene.add(ring); }
    collidersGround.push({ minX: cx - 0.78, maxX: cx + 0.78, minZ: cz - 0.78, maxZ: cz + 0.78, minY: 0, maxY: 10.5 });
  }

  const desk = new THREE.Group();
  addBox(desk, 6.6, 1.06, 1.4, marbleMat, 0, 0.53, 1.0, { round: 0.55, bevel: 0.05, castShadow: true, collide: collidersGround });
  for (let rx = -2.8; rx <= 2.81; rx += 0.34) { const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.94, 10), brassMat); rib.position.set(rx, 0.53, 1.72); desk.add(rib); }
  addBox(desk, 7.0, 0.12, 1.66, travertineMat, 0, 1.12, 1.0, { round: 0.62, bevel: 0.04, castShadow: true });
  addBox(desk, 5.9, 0.06, 0.08, warmGlowMat, 0, 0.09, 1.72);
  const deskVase = createSculptedVase(new THREE.MeshStandardMaterial({ color: '#ece6dc', roughness: 0.28 }), 0.72, true); deskVase.position.set(2.5, 1.17, 0.98); desk.add(deskVase);
  const deskSignTex = createSignTexture('SKYLINE', 'TARA · CONCIERGE', '#0b382a', '#f2d38a');
  addBox(desk, 5.8, 5.8, 0.3, emeraldMat, 0, 2.9, -2.55, { round: 0.14, bevel: 0.04, collide: collidersGround });
  // Art Deco gold sunburst arch directly behind Tara!
  const sunburst = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.6), new THREE.MeshStandardMaterial({ map: createSunburstArchTexture(), emissive: '#a6823c', emissiveIntensity: 0.18, roughness: 0.35 }));
  sunburst.position.set(0, 2.6, -2.38); desk.add(sunburst);
  const deskPlaque = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.95), new THREE.MeshStandardMaterial({ map: deskSignTex, roughness: 0.3 })); deskPlaque.position.set(0, 5.05, -2.36); desk.add(deskPlaque);
  scene.add(desk);

  const robot = createReceptionistRobot(brushedRough);
  robot.root.traverse((obj) => { obj.userData.action = 'talk'; if (obj.isMesh) interactiveObjects.push(obj); });
  scene.add(robot.root);

  const lobbyFabricPBR = createFabricPBR(4, 4);
  const lobbyBoucleMat = new THREE.MeshStandardMaterial({ map: lobbyFabricPBR.map, bumpMap: lobbyFabricPBR.bumpMap, bumpScale: 0.02, color: '#d4cabd', roughness: 0.88 });
  const lobbyPillowMat = new THREE.MeshStandardMaterial({ color: '#9c7856', roughness: 0.88 });
  for (const sx of [-9.2, 9.2]) {
    const ch1 = createLoungeArmchair(darkWalnutMat, lobbyBoucleMat, lobbyPillowMat); ch1.position.set(sx, 0, 1.8); ch1.rotation.y = sx < 0 ? Math.PI * 0.48 : -Math.PI * 0.48; scene.add(ch1);
    const ch2 = createLoungeArmchair(darkWalnutMat, lobbyBoucleMat, lobbyPillowMat); ch2.position.set(sx, 0, 4.2); ch2.rotation.y = sx < 0 ? Math.PI * 0.56 : -Math.PI * 0.56; scene.add(ch2);
    collidersGround.push({ minX: sx - 0.75, maxX: sx + 0.75, minZ: 1.0, maxZ: 5.0, minY: 0, maxY: 1.2 });
    const tx = sx + (sx < 0 ? 1.55 : -1.55);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 0.42, 28), marbleMat); drum.position.set(tx, 0.21, 3.0); scene.add(drum);
    const p1 = createIndoorPlant(1.15); p1.position.set(sx, 0, -6.2); scene.add(p1);
    const p2 = createIndoorPlant(1.1); p2.position.set(sx * 0.9, 0, 9.2); scene.add(p2);
  }

  addBox(scene, 0.35, 4.9, 0.6, brassMat, -2.9, 2.45, -10.1);
  addBox(scene, 0.35, 4.9, 0.6, brassMat, 2.9, 2.45, -10.1);
  addBox(scene, 6.1, 0.35, 0.6, brassMat, 0, 4.85, -10.1);
  const liftButton = new THREE.Mesh(makeRoundedBlockGeo(0.32, 0.62, 0.12, 0.06, 0.02), brassMat); liftButton.position.set(3.4, 1.35, -9.95); liftButton.userData.action = 'lift'; interactiveObjects.push(liftButton); scene.add(liftButton);

  // 4. Panoramic Glass Lift Cab
  const liftCab = new THREE.Group(); liftCab.position.set(0, 0, -11.95);
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 3.4), marbleMat); cabFloor.position.set(0, 0.11, 0); liftCab.add(cabFloor);
  const cabCeil = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.2, 3.4), darkMetalMat); cabCeil.position.set(0, 3.55, 0); liftCab.add(cabCeil);
  const cabGlow = new THREE.Mesh(makeRoundedBlockGeo(3.6, 0.06, 2.2, 0.4, 0.02), warmGlowMat); cabGlow.position.set(0, 3.43, 0); liftCab.add(cabGlow);
  const cabLight = new THREE.PointLight('#ffebd1', 1.8, 10); cabLight.position.set(0, 2.9, 0); liftCab.add(cabLight);
  const cabBackGlass = new THREE.Mesh(new THREE.BoxGeometry(4.7, 3.3, 0.08), glassMat); cabBackGlass.position.set(0, 1.85, -1.66);
  const cabLeftGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.3, 3.3), glassMat); cabLeftGlass.position.set(-2.36, 1.85, 0);
  const cabRightGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.3, 3.3), glassMat); cabRightGlass.position.set(2.36, 1.85, 0);
  liftCab.add(cabBackGlass, cabLeftGlass, cabRightGlass);
  const liftDoorL = new THREE.Mesh(new THREE.BoxGeometry(1.18, 3.25, 0.08), glassMat); liftDoorL.position.set(-0.62, 1.82, 1.66);
  const liftDoorR = new THREE.Mesh(new THREE.BoxGeometry(1.18, 3.25, 0.08), glassMat); liftDoorR.position.set(0.62, 1.82, 1.66);
  liftCab.add(liftDoorL, liftDoorR); scene.add(liftCab);
  const liftGuideGroup = new THREE.Group();
  const MAX_ELEV = getFloorElevation(MAX_FLOOR) + 4.5;
  for (const sx of [-2.55, 2.55]) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.24, MAX_ELEV, 0.24), brassMat); g.position.set(sx, MAX_ELEV / 2, -13.75); liftGuideGroup.add(g); }
  scene.add(liftGuideGroup);

  // 5. Dynamic Movable & Rotatable 2 BHK Residence (single activeApartmentGroup inside tower-centered pivot!)
  const apartmentPivot = new THREE.Group();
  apartmentPivot.position.set(0, FLOOR_HEIGHT, 0.8);
  scene.add(apartmentPivot);
  const flat = new THREE.Group();
  flat.position.set(0, 0, -0.8); // Keeps apartment aligned flush with outer tower facade!
  apartmentPivot.add(flat);
  const flatLights = [];
  // Uniform world-space UV wall helper (ZERO stretched blotches or seams across narrow jambs/headers!)
  function addUniformWall(parent, w, h, d, mat, x, y, z, opts = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    const norm = geo.attributes.normal;
    const tile = 2.4;
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const u = uv.getX(i);
      const v = uv.getY(i);
      if (nx > 0.5) uv.setXY(i, (u * d) / tile, (v * h) / tile);
      else if (ny > 0.5) uv.setXY(i, (u * w) / tile, (v * d) / tile);
      else uv.setXY(i, (u * w) / tile, (v * h) / tile);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.castShadow ?? false;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (opts.collide) {
      opts.collide.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y - h / 2, maxY: y + h / 2 });
    }
    return mesh;
  }

  // Real photographed CC0 interior surfaces (zero stretched blotches, zero dark plastic glare!)
  const plasterScan = loadScanPBR('painted_plaster_wall', 2, 2);
  const venetianWallMat = new THREE.MeshStandardMaterial({ map: plasterScan.map, normalMap: plasterScan.normalMap, roughnessMap: plasterScan.roughnessMap, color: '#ebe4da', roughness: 0.9, metalness: 0.0, normalScale: new THREE.Vector2(0.24, 0.24), envMapIntensity: 0.22 });
  // Warm handcrafted Teak / Chestnut PBR for ALL luxury paneled doors (vertical & horizontal grain!)
  const teakVPBR = createTeakWoodPBR(1, 2, true);
  const teakVertMat = new THREE.MeshStandardMaterial({ map: teakVPBR.map, normalMap: teakVPBR.normalMap, roughnessMap: teakVPBR.roughnessMap, roughness: 0.44, metalness: 0.0, normalScale: new THREE.Vector2(0.28, 0.28), envMapIntensity: 0.45 });
  const teakHPBR = createTeakWoodPBR(2, 1, false);
  const teakHorizMat = new THREE.MeshStandardMaterial({ map: teakHPBR.map, normalMap: teakHPBR.normalMap, roughnessMap: teakHPBR.roughnessMap, roughness: 0.44, metalness: 0.0, normalScale: new THREE.Vector2(0.28, 0.28), envMapIntensity: 0.45 });
  const oilBronzeMat = new THREE.MeshStandardMaterial({ color: '#1b1816', roughness: 0.34, metalness: 0.82, envMapIntensity: 1.0 });
  const doormatPBR = createDoormatPBR();
  const doormatMat = new THREE.MeshStandardMaterial({ map: doormatPBR.map, normalMap: doormatPBR.normalMap, roughness: 0.96, normalScale: new THREE.Vector2(0.45, 0.45) });
  const doors = [];
  const doorHitMeshes = [];
  const statuarioMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.0, envMapIntensity: 0.46 }),
    'marble_01', 5, 4, { color: '#eae3d9', normalScale: 0.18 }
  );
  const herringMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.64, metalness: 0.0, envMapIntensity: 0.32 }),
    'wood_floor_worn', 5, 4, { color: '#d6bea0', normalScale: 0.38 }
  );
  const blackoutPBR = createBlackoutCurtainPBR();
  const blackoutMat = new THREE.MeshStandardMaterial({ map: blackoutPBR.map, normalMap: blackoutPBR.normalMap, roughness: 0.94, side: THREE.DoubleSide });

  // Warm-ivory Italian Statuario marble in Living/Dining/Kitchen, matte European oak in Bedrooms 1 & 2!
  addBox(flat, 18.2, 0.4, 11.2, statuarioMat, -0.5, -0.2, -4.7, { receiveShadow: true });
  addBox(flat, 18.2, 0.4, 6.9, herringMat, -0.5, -0.2, 4.35, { receiveShadow: true });
  addBox(flat, 18.2, 0.35, 18.0, venetianWallMat, -0.5, 4.15, -1.3);
  // Subtle recessed linear AC diffuser vents in the ceiling + architectural perimeter shadow-gap
  addBox(flat, 6.4, 0.04, 0.16, darkMetalMat, -4.6, 3.96, -6.2);
  addBox(flat, 4.8, 0.04, 0.16, darkMetalMat, 2.2, 3.96, -6.2);
  // Lightweight non-shadow warm bounce fills replacing heavy RectAreaLight LTC shaders (60 FPS crisp!)
  const coveBounceN = new THREE.PointLight('#ffd296', 1.8, 16, 1.5); coveBounceN.position.set(-1.5, 3.45, -7.2); flat.add(coveBounceN); flatLights.push(coveBounceN);
  const tvBounce = new THREE.PointLight('#ffd296', 1.4, 9, 1.5); tvBounce.position.set(-6.6, 1.6, -3.1); flat.add(tvBounce); flatLights.push(tvBounce);
  // Cool nocturnal moonlight/city-glow streaming from outside West balcony window for warm-vs-cool contrast!
  const moonWindow = new THREE.PointLight('#2b528a', 2.2, 14, 1.5); moonWindow.position.set(-10.6, 2.6, -2.0); flat.add(moonWindow); flatLights.push(moonWindow);
  // Non-blocking GLB interior asset pipeline (/public/models/interior/manifest.json)
  loadInteriorGLBs(flat, interactiveObjects);
  // Warm recessed ceiling cove LED perimeter lighting (#ffd296 mood!)
  const coveMat = new THREE.MeshStandardMaterial({ color: '#ffe8c2', emissive: '#ffd296', emissiveIntensity: 1.45, toneMapped: false });
  refs.lampEmissiveMats.push({ mat: coveMat, base: 1.25 });
  // Reusable soft baked furniture contact shadow helper (grounds every piece cleanly!)
  const addFlatShadow = (x, z, w, d, op = 0.56) => {
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, opacity: op, depthWrite: false }));
    sm.rotation.x = -Math.PI / 2; sm.position.set(x, 0.012, z); flat.add(sm);
  };
  // Architectural walnut/dark floor baseboards (skirting) & ceiling curtain pelmets across indoor rooms
  const skirtingMat = darkWalnutMat;
  addBox(flat, 0.08, 0.14, 18.0, skirtingMat, 8.28, 0.07, -1.3);
  addBox(flat, 7.2, 0.14, 0.08, skirtingMat, -6.1, 0.07, -9.98);
  addBox(flat, 6.6, 0.14, 0.08, skirtingMat, 5.4, 0.07, -9.98);
  addBox(flat, 5.3, 0.14, 0.34, skirtingMat, -6.85, 0.07, 0.9);
  addBox(flat, 4.0, 0.14, 0.34, skirtingMat, -0.2, 0.07, 0.9);
  addBox(flat, 4.7, 0.14, 0.34, skirtingMat, 6.15, 0.07, 0.9);
  // Ceiling curtain pelmets along West & North panoramic glazing
  addBox(flat, 0.55, 0.24, 17.6, plasterMat, -9.15, 3.88, -1.3);
  addBox(flat, 17.8, 0.24, 0.55, plasterMat, -0.5, 3.88, 7.3);
  addBox(flat, 15.8, 0.14, 0.2, darkMetalMat, -0.5, 3.92, -8.8);
  addBox(flat, 15.6, 0.045, 0.06, coveMat, -0.5, 3.94, -8.68);
  addBox(flat, 15.8, 0.14, 0.2, darkMetalMat, -0.5, 3.92, 0.3);
  addBox(flat, 15.6, 0.045, 0.06, coveMat, -0.5, 3.94, 0.18);
  for (const [dx, dz] of [[-6.5, -5], [-3, -5], [-6.5, -1.5], [-3, -1.5], [1.6, -5.5], [1.6, -1.5], [5.8, -5.5], [4.5, 4.2], [-4.5, 4.2]]) addDownlight(flat, dx, 3.96, dz, warmGlowMat, darkMetalMat);
  addUniformWall(flat, 0.4, 4.0, 18.0, venetianWallMat, 8.5, 2.0, -1.3, { collide: collidersFlat });
  addUniformWall(flat, 7.2, 4.0, 0.4, venetianWallMat, -6.1, 2.0, -10.2, { collide: collidersFlat });
  addUniformWall(flat, 6.6, 4.0, 0.4, venetianWallMat, 5.4, 2.0, -10.2, { collide: collidersFlat });
  // Seal around the Main Flat Entrance Door + Sidelights + Transom (width ~2.5m, height ~2.85m centered at x=0, z=-10.2!)
  addUniformWall(flat, 1.4, 4.0, 0.4, venetianWallMat, -1.9, 2.0, -10.2, { collide: collidersFlat });
  addUniformWall(flat, 1.25, 4.0, 0.4, venetianWallMat, 1.82, 2.0, -10.2, { collide: collidersFlat });
  addUniformWall(flat, 2.6, 1.18, 0.4, venetianWallMat, 0, 3.41, -10.2);

  const flatNorthGlass = new THREE.Mesh(new THREE.BoxGeometry(17.8, 3.9, 0.1), glassMat); flatNorthGlass.position.set(-0.5, 2.0, 7.6); flat.add(flatNorthGlass);
  collidersFlat.push({ minX: -9.6, maxX: 8.6, minZ: 7.3, maxZ: 7.9, minY: 0, maxY: 4 });
  for (let mx = -8; mx <= 8; mx += 4) addBox(flat, 0.14, 4.0, 0.18, darkMetalMat, mx, 2.0, 7.6);
  addBox(flat, 0.18, 4.0, 3.5, glassMat, -9.5, 2.0, -8.55); collidersFlat.push({ minX: -9.8, maxX: -9.2, minZ: -10.3, maxZ: -6.9, minY: 0, maxY: 4 });
  addBox(flat, 0.18, 4.0, 3.4, glassMat, -9.5, 2.0, 6.05); collidersFlat.push({ minX: -9.8, maxX: -9.2, minZ: 4.5, maxZ: 7.8, minY: 0, maxY: 4 });
  for (const mz of [-10.2, -6.9, 4.5, 7.6]) addBox(flat, 0.24, 4.0, 0.24, darkMetalMat, -9.5, 2.0, mz);
  // Blackout pleated drapes + translucent sheer linen curtains framing panoramic balcony glazing
  const sheerMat = new THREE.MeshStandardMaterial({ map: createCurtainTexture(), roughness: 0.92, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
  for (const cz of [-6.45, 4.05]) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.85, 1.15), sheerMat); sh.position.set(-9.18, 1.93, cz); flat.add(sh);
    const bo = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.85, 0.62), blackoutMat); bo.position.set(-9.02, 1.93, cz + (cz < 0 ? -0.42 : 0.42)); flat.add(bo);
  }
  // Architectural sliding glass door frame embedded flush inside balcony opening (x=-9.5, z=-6.9..4.5)!
  addBox(flat, 0.16, 0.04, 11.4, darkMetalMat, -9.48, 0.02, -1.2); // bottom track
  addBox(flat, 0.16, 0.08, 11.4, darkMetalMat, -9.48, 3.92, -1.2); // top header track
  addBox(flat, 0.1, 3.88, 0.09, darkMetalMat, -9.48, 1.94, -1.2);  // center mullion stile
  const balcDoorPane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.86, 5.5), balustradeGlassMat);
  balcDoorPane.position.set(-9.48, 1.94, -4.05); flat.add(balcDoorPane);
  const swLiving = createWallSwitchboard(darkMetalMat, brassMat); swLiving.position.set(-9.35, 1.25, -6.9); swLiving.rotation.y = Math.PI / 2; flat.add(swLiving);
  // SLEEK DOUBLE-PANEL SLIDING GLASS LIFT DOOR (replaces wooden door at the lift landing x=0, z=-10.2!)
  const mainEntryDoor = createSlidingGlassLiftDoor({
    id: 'mainEntry', label: 'Glass Lift Door', width: 2.42, height: 2.84, wallThickness: 0.4,
    frameMat: darkMetalMat, brassMat, glassMat, glowMat: warmGlowMat, openDefault: false,
  });
  mainEntryDoor.group.position.set(0, 0, -10.2);
  mainEntryDoor.collider = { minX: -1.18, maxX: 1.18, minZ: -10.45, maxZ: -9.95, minY: 0, maxY: 2.6 };
  flat.add(mainEntryDoor.group);
  doors.push(mainEntryDoor); doorHitMeshes.push(...mainEntryDoor.hitMeshes); interactiveObjects.push(...mainEntryDoor.hitMeshes);

  // Real solid wall-cutout surrounds sealing Bedroom 1 (x=1.8..3.8) & Bedroom 2 (x=-4.2..-2.2) with uniform UVs!
  // Bedroom 2 cutout: exact opening 1.0m x 2.15m centered at x=-3.2
  addUniformWall(flat, 0.52, 4.0, 0.28, venetianWallMat, -3.96, 2.0, 0.9, { collide: collidersFlat });
  addUniformWall(flat, 0.52, 4.0, 0.28, venetianWallMat, -2.44, 2.0, 0.9, { collide: collidersFlat });
  addUniformWall(flat, 1.08, 1.85, 0.28, venetianWallMat, -3.2, 3.075, 0.9);
  addBox(flat, 0.52, 0.14, 0.34, skirtingMat, -3.96, 0.07, 0.9);
  addBox(flat, 0.52, 0.14, 0.34, skirtingMat, -2.44, 0.07, 0.9);
  const doorB2 = createHingedLuxuryDoor({
    id: 'bed2', label: 'Bedroom 2', width: 1.02, height: 2.15, wallThickness: 0.28,
    teakVertMat, teakHorizMat, darkTrimMat: darkWalnutMat, bronzeMat: oilBronzeMat,
    hingeSide: -1, swingSign: 1, isEntrance: false, openDefault: true,
  });
  doorB2.group.position.set(-3.2, 0, 0.9);
  doorB2.collider = { minX: -3.72, maxX: -2.68, minZ: 0.65, maxZ: 1.15, minY: 0, maxY: 2.3 };
  flat.add(doorB2.group);
  doors.push(doorB2); doorHitMeshes.push(...doorB2.hitMeshes); interactiveObjects.push(...doorB2.hitMeshes);

  // Bedroom 1 cutout: exact opening 1.0m x 2.15m centered at x=2.8
  addUniformWall(flat, 0.52, 4.0, 0.28, venetianWallMat, 2.06, 2.0, 0.9, { collide: collidersFlat });
  addUniformWall(flat, 0.52, 4.0, 0.28, venetianWallMat, 3.54, 2.0, 0.9, { collide: collidersFlat });
  addUniformWall(flat, 1.08, 1.85, 0.28, venetianWallMat, 2.8, 3.075, 0.9);
  addBox(flat, 0.52, 0.14, 0.34, skirtingMat, 2.06, 0.07, 0.9);
  addBox(flat, 0.52, 0.14, 0.34, skirtingMat, 3.54, 0.07, 0.9);
  const doorB1 = createHingedLuxuryDoor({
    id: 'bed1', label: 'Master Bedroom', width: 1.02, height: 2.15, wallThickness: 0.28,
    teakVertMat, teakHorizMat, darkTrimMat: darkWalnutMat, bronzeMat: oilBronzeMat,
    hingeSide: 1, swingSign: 1, isEntrance: false, openDefault: true,
  });
  doorB1.group.position.set(2.8, 0, 0.9);
  doorB1.collider = { minX: 2.28, maxX: 3.32, minZ: 0.65, maxZ: 1.15, minY: 0, maxY: 2.3 };
  flat.add(doorB1.group);
  doors.push(doorB1); doorHitMeshes.push(...doorB1.hitMeshes); interactiveObjects.push(...doorB1.hitMeshes);

  // Private Balcony: anti-skid teak wood deck tiles, frameless glass railing w/ brushed steel handrail, rattan lounge chairs, wall sconces, plants & string lights!
  addBox(flat, 4.4, 0.34, 14.4, deckMat, -11.6, -0.17, -0.6, { receiveShadow: true });
  const stringCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-13.4, 3.35, -6.6),
    new THREE.Vector3(-11.4, 2.95, -2.2),
    new THREE.Vector3(-13.4, 3.35, 1.4),
    new THREE.Vector3(-11.4, 2.95, 5.4),
  ]);
  flat.add(new THREE.Mesh(new THREE.TubeGeometry(stringCurve, 28, 0.015, 5, false), darkMetalMat));
  const stringBulbMat = new THREE.MeshStandardMaterial({ color: '#fff3d4', emissive: '#ffcf7a', emissiveIntensity: 1.9, toneMapped: false });
  refs.lampEmissiveMats.push({ mat: stringBulbMat, base: 1.7 });
  for (let i = 0; i <= 14; i++) {
    const bp = stringCurve.getPoint(i / 14);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), stringBulbMat);
    bulb.position.copy(bp).add(new THREE.Vector3(0, -0.07, 0));
    flat.add(bulb);
  }
  const balcW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 14.3), balustradeGlassMat); balcW.position.set(-13.72, 0.58, -0.6);
  const balcS = new THREE.Mesh(new THREE.BoxGeometry(4.3, 1.15, 0.08), balustradeGlassMat); balcS.position.set(-11.6, 0.58, -7.72);
  const balcN = new THREE.Mesh(new THREE.BoxGeometry(4.3, 1.15, 0.08), balustradeGlassMat); balcN.position.set(-11.6, 0.58, 6.52);
  flat.add(balcW, balcS, balcN);
  // Brushed stainless-steel top handrails wrapping all 3 frameless glass sides
  addBox(flat, 0.11, 0.05, 14.4, chromeMat, -13.72, 1.16, -0.6);
  addBox(flat, 4.35, 0.05, 0.11, chromeMat, -11.6, 1.16, -7.72);
  addBox(flat, 4.35, 0.05, 0.11, chromeMat, -11.6, 1.16, 6.52);
  collidersFlat.push({ minX: -14.1, maxX: -13.5, minZ: -8.0, maxZ: 6.8, minY: 0, maxY: 2 });
  // Woven rattan lounge chairs + small glass side table + candle lantern + wall sconces + potted plants
  const outdoorCushionMat = new THREE.MeshStandardMaterial({ color: '#f0e9de', roughness: 0.9 });
  for (const bz of [-2.4, 0.9]) { const ch = createLoungeArmchair(rattanMat, outdoorCushionMat, new THREE.MeshStandardMaterial({ color: '#5c7e78', roughness: 0.88 })); ch.position.set(-11.7, 0, bz); ch.rotation.y = bz < 0 ? -Math.PI * 0.68 : -Math.PI * 0.32; flat.add(ch); }
  const bTblBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.42, 18), rattanMat); bTblBase.position.set(-11.65, 0.21, -0.75); flat.add(bTblBase);
  const bTblGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.03, 24), glassMat); bTblGlass.position.set(-11.65, 0.44, -0.75); flat.add(bTblGlass);
  const lGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16), glassMat); lGlass.position.set(-11.65, 0.59, -0.75);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12), warmGlowMat); candle.position.set(-11.65, 0.53, -0.75);
  const cLight = new THREE.PointLight('#ffca70', 1.6, 5.2); cLight.position.set(-11.65, 0.62, -0.75);
  flat.add(lGlass, candle, cLight); refs.interiorLights.push({ light: cLight, baseIntensity: 1.6 }); flatLights.push(cLight);
  for (const sz of [-5.2, 2.8]) {
    const bp = createIndoorPlant(0.95); bp.position.set(-13.0, 0, sz); flat.add(bp);
    const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.16), darkMetalMat); sconce.position.set(-9.55, 2.1, sz); flat.add(sconce);
    const sg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.12), warmGlowMat); sg.position.set(-9.62, 2.1, sz); flat.add(sg);
  }

  // Curved multi-color arch rug + slowly spinning ceiling fan (matching the Reel!)
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.6), new THREE.MeshStandardMaterial({ map: createArchRugTexture(), roughness: 0.94 })); rug.rotation.x = -Math.PI / 2; rug.position.set(-4.7, 0.015, -3.3); flat.add(rug);
  const ceilingFan = new THREE.Group(); ceilingFan.position.set(-4.8, 3.72, -3.2);
  ceilingFan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 10), brassMat));
  const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.12, 16), brassMat); fanHub.position.y = -0.22; ceilingFan.add(fanHub);
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#5c3f28', roughness: 0.48 });
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 1.05), bladeMat);
    const a = (b / 4) * Math.PI * 2;
    blade.position.set(Math.sin(a) * 0.62, -0.22, Math.cos(a) * 0.62);
    blade.rotation.y = a; ceilingFan.add(blade);
  }
  flat.add(ceilingFan);
  const linenScan = loadScanPBR('rough_linen', 6, 6);
  const sofaMat = new THREE.MeshPhysicalMaterial({ map: linenScan.map, normalMap: linenScan.normalMap, roughnessMap: linenScan.roughnessMap, normalScale: new THREE.Vector2(0.45, 0.45), color: new THREE.Color(SOFA_SWATCHES[0].hex), roughness: 0.94, sheen: 0.45, sheenRoughness: 0.65, sheenColor: new THREE.Color('#fff5e8') });
  const sofaAccentMat = new THREE.MeshStandardMaterial({ color: '#c5a265', roughness: 0.85 });
  const sofaGroup = new THREE.Group();
  const markSofa = (m) => { m.userData.action = 'sofa'; m.castShadow = true; interactiveObjects.push(m); return m; };
  markSofa(addBox(sofaGroup, 1.04, 0.14, 3.65, darkWalnutMat, -3.1, 0.21, -3.4, { round: 0.08, bevel: 0.02 }));
  for (let i = 0; i < 3; i++) {
    const cz = -4.52 + i * 1.12;
    const seat = markSofa(new THREE.Mesh(makeRoundedBlockGeo(1.06, 0.26, 1.08, 0.12, 0.06), sofaMat)); seat.position.set(-3.1, 0.4, cz); sofaGroup.add(seat);
    const back = markSofa(new THREE.Mesh(makeRoundedBlockGeo(0.28, 0.52, 1.06, 0.1, 0.06), sofaMat)); back.position.set(-2.68, 0.72, cz); back.rotation.z = -0.14; sofaGroup.add(back);
  }
  const chSeat = markSofa(new THREE.Mesh(makeRoundedBlockGeo(1.88, 0.26, 1.08, 0.12, 0.06), sofaMat)); chSeat.position.set(-4.46, 0.4, -4.68); sofaGroup.add(chSeat);
  const chBack = markSofa(new THREE.Mesh(makeRoundedBlockGeo(1.88, 0.5, 0.26, 0.1, 0.055), sofaMat)); chBack.position.set(-4.46, 0.7, -5.1); sofaGroup.add(chBack);
  // Relaxed indented throw pillows tucked naturally into backrest corners (removed stiff upright orange block & flat floating slab!)
  const pA = markSofa(createIndentedPillow(0.24, 0.38, 0.44, sofaAccentMat)); pA.position.set(-2.96, 0.68, -2.35); pA.rotation.set(0.08, -0.18, -0.22); sofaGroup.add(pA);
  const pB = markSofa(createIndentedPillow(0.24, 0.36, 0.42, new THREE.MeshStandardMaterial({ color: '#dfd6c8', roughness: 0.92 }))); pB.position.set(-2.98, 0.67, -4.45); pB.rotation.set(-0.08, 0.22, -0.24); sofaGroup.add(pB);
  const pC = markSofa(createIndentedPillow(0.42, 0.34, 0.22, new THREE.MeshStandardMaterial({ color: '#5c6a74', roughness: 0.92 }))); pC.position.set(-4.88, 0.66, -4.82); pC.rotation.set(0.24, 0.12, 0.06); sofaGroup.add(pC);
  flat.add(sofaGroup);
  addFlatShadow(-3.2, -3.4, 2.2, 4.4, 0.52);
  addFlatShadow(-4.46, -4.68, 2.4, 1.5, 0.5);
  collidersFlat.push({ minX: -3.7, maxX: -2.45, minZ: -5.3, maxZ: -1.5, minY: 0, maxY: 1.2 });

  const coffeeMarbleMat = applyScanToMaterial(
    new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.0, envMapIntensity: 0.55 }),
    'marble_01', 1, 1, { color: '#efe9df', normalScale: 0.12 }
  );
  const tblTop = new THREE.Mesh(makeOvalGeo(0.62, 1.05, 0.07, 0.025), coffeeMarbleMat); tblTop.position.set(-4.85, 0.36, -2.95); flat.add(tblTop);
  const tblBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.32, 24), travertineMat); tblBase.position.set(-4.85, 0.16, -2.95); flat.add(tblBase);
  addFlatShadow(-4.85, -2.95, 1.65, 2.45, 0.55);
  const cVase = createSculptedVase(new THREE.MeshStandardMaterial({ color: '#ddd3c4', roughness: 0.42 }), 0.58, true); cVase.position.set(-4.85, 0.39, -3.55); flat.add(cVase);
  // Lived-in coffee table props (hardcover books + brass-rimmed tray + espresso mugs!)
  const tableProps = createCoffeeTableProps(brassMat); tableProps.position.set(-4.85, 0.395, -2.75); flat.add(tableProps);
  // Sculpted Monstera indoor plant (individual bent curved leaves, zero spheres!)
  const livMonstera = createSculptedMonsteraPlant(1.18); livMonstera.position.set(-7.15, 0, -6.2); flat.add(livMonstera);
  addFlatShadow(-7.15, -6.2, 1.0, 1.0, 0.48);
  // Minimalist framed artwork on Living Room back wall with glossy glass overlay
  const livArt1 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.2, 0.08), [brassMat, brassMat, brassMat, brassMat, new THREE.MeshPhysicalMaterial({ map: createArtworkTexture(0), roughness: 0.12, clearcoat: 0.9 }), brassMat]);
  livArt1.position.set(-5.8, 2.2, -9.96); flat.add(livArt1);
  // Designer accent lounge chair completing the Living Room seating circle
  const livAccentChair = createLoungeArmchair(darkWalnutMat, new THREE.MeshPhysicalMaterial({ color: '#cfc4b2', roughness: 0.92, sheen: 0.4 }), sofaAccentMat);
  livAccentChair.position.set(-4.85, 0, -1.15); livAccentChair.rotation.y = Math.PI * 0.95; flat.add(livAccentChair);
  addFlatShadow(-4.85, -1.15, 1.2, 1.2, 0.48);
  // Slatted wood TV accent wall + backlit vertical LED cove + sleek dark-glass 4K TV screen
  addBox(flat, 0.16, 3.6, 3.2, flutedMat, -7.52, 1.85, -3.1);
  addBox(flat, 0.05, 3.4, 0.05, coveMat, -7.42, 1.85, -1.52);
  addBox(flat, 0.05, 3.4, 0.05, coveMat, -7.42, 1.85, -4.68);
  addBox(flat, 0.56, 0.44, 2.9, flutedMat, -7.25, 0.24, -3.1, { round: 0.12, bevel: 0.03, collide: collidersFlat });
  addFlatShadow(-7.25, -3.1, 1.0, 3.3, 0.52);
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 1.08), new THREE.MeshStandardMaterial({ map: createTVScreenTexture(), emissive: '#e6b888', emissiveMap: createTVScreenTexture(), emissiveIntensity: 0.42 }));
  tvScreen.rotation.y = Math.PI / 2; tvScreen.position.set(-7.38, 1.24, -3.1); flat.add(tvScreen);
  const livingMainLight = new THREE.PointLight('#ffd296', 3.4, 20); livingMainLight.position.set(-4.8, 3.35, -3.2); flat.add(livingMainLight); refs.interiorLights.push({ light: livingMainLight, baseIntensity: 3.4 }); flatLights.push(livingMainLight);

  const dTop = new THREE.Mesh(makeOvalGeo(1.25, 0.62, 0.07, 0.025), marbleMat); dTop.position.set(1.65, 0.78, -2.9); flat.add(dTop);
  const dLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.76, 20), flutedMat); dLeg.position.set(1.65, 0.38, -2.9); flat.add(dLeg);
  addFlatShadow(1.65, -2.9, 3.1, 2.0, 0.55);
  const dPendant = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 10, 32), brassMat); dPendant.rotation.x = Math.PI / 2; dPendant.position.set(1.65, 2.25, -2.9); flat.add(dPendant);
  const dPendantGlow = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 32), coveMat); dPendantGlow.rotation.x = Math.PI / 2; dPendantGlow.position.set(1.65, 2.22, -2.9); flat.add(dPendantGlow);
  const dChairMat = new THREE.MeshStandardMaterial({ color: '#786c5e', roughness: 0.86 });
  for (const cx of [0.92, 1.65, 2.38]) for (const [cz, rot] of [[-2.05, Math.PI], [-3.75, 0]]) { const c = createDiningChair(dChairMat, darkWalnutMat, brassMat); c.position.set(cx, 0, cz); c.rotation.y = rot; flat.add(c); addFlatShadow(cx, cz, 0.78, 0.78, 0.42); }
  const diningLight = new THREE.PointLight('#ffd296', 2.6, 13); diningLight.position.set(1.65, 2.35, -2.9); flat.add(diningLight); refs.interiorLights.push({ light: diningLight, baseIntensity: 2.6 }); flatLights.push(diningLight);

  // =========================================================================
  // PHOTOREALISTIC MODULAR KITCHEN (Fluted wood base, charcoal uppers, brushed-gold handles, Nero granite, subway backsplash, under-cabinet LEDs, hob/chimney, steel sink, fridge, bar stools & props!)
  // =========================================================================
  const charcoalCabMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.56, metalness: 0.08 });
  const beigeCabMat = new THREE.MeshStandardMaterial({ color: '#d9d0c2', roughness: 0.52 });
  // Base cabinetry + dark Nero granite countertop
  addBox(flat, 0.96, 0.9, 7.6, flutedMat, 7.82, 0.45, -5.6, { collide: collidersFlat });
  addBox(flat, 1.04, 0.09, 7.68, graniteMat, 7.8, 0.92, -5.6);
  // Subway glazed tile backsplash wall + under-cabinet LED strip lighting
  addBox(flat, 0.08, 1.05, 7.6, backsplashMat, 8.27, 1.48, -5.6);
  addBox(flat, 0.08, 0.04, 6.2, coveMat, 7.68, 1.98, -5.4);
  // Charcoal/beige upper wall cabinets with brushed-gold handles
  addBox(flat, 0.58, 1.15, 6.2, charcoalCabMat, 8.0, 2.58, -5.4);
  for (let hz = -7.8; hz <= -2.6; hz += 1.05) {
    addBox(flat, 0.04, 0.03, 0.24, brassMat, 7.69, 2.12, hz); // upper gold handle
    addBox(flat, 0.04, 0.03, 0.28, brassMat, 7.31, 0.78, hz); // lower gold handle
  }
  // Breakfast island counter + Nero granite slab + 3 upholstered bar stools + contact shadows
  addBox(flat, 1.1, 0.9, 3.85, beigeCabMat, 5.2, 0.45, -5.5, { round: 0.14, bevel: 0.03, collide: collidersFlat });
  addFlatShadow(5.2, -5.5, 1.75, 4.4, 0.56);
  addBox(flat, 1.38, 0.09, 4.08, graniteMat, 5.2, 0.94, -5.5, { round: 0.16, bevel: 0.03 });
  for (const sz of [-6.7, -5.5, -4.3]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.62, 12), darkMetalMat); leg.position.set(4.15, 0.31, sz); flat.add(leg);
    const foot = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 8, 20), brassMat); foot.rotation.x = Math.PI / 2; foot.position.set(4.15, 0.22, sz); flat.add(foot);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.09, 20), dChairMat); seat.position.set(4.15, 0.66, sz); flat.add(seat);
    addFlatShadow(4.15, sz, 0.62, 0.62, 0.45);
  }
  // Stainless-steel sink basin & gooseneck faucet + built-in induction hob & stainless chimney hood
  addBox(flat, 0.54, 0.03, 0.74, chromeMat, 7.82, 0.96, -3.55);
  const faucet = new THREE.CatmullRomCurve3([new THREE.Vector3(8.02, 0.96, -3.55), new THREE.Vector3(8.02, 1.34, -3.55), new THREE.Vector3(7.84, 1.38, -3.55), new THREE.Vector3(7.76, 1.24, -3.55)]);
  flat.add(new THREE.Mesh(new THREE.TubeGeometry(faucet, 16, 0.022, 8, false), chromeMat));
  addBox(flat, 0.58, 0.03, 0.88, darkMetalMat, 7.82, 0.97, -6.1); // induction hob
  for (const [hx, hz] of [[7.68, -6.3], [7.96, -6.3], [7.68, -5.9], [7.96, -5.9]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.09, 18), brassMat); ring.rotation.x = -Math.PI / 2; ring.position.set(hx, 0.99, hz); flat.add(ring);
  }
  addBox(flat, 0.62, 0.14, 0.96, chromeMat, 7.88, 2.02, -6.1); // chimney hood
  addBox(flat, 0.28, 1.45, 0.34, chromeMat, 8.06, 2.82, -6.1); // chimney flue
  // Espresso machine, cutting board, walnut knife block & spice jars on kitchen counter!
  const esp = createEspressoMachine(chromeMat, darkMetalMat); esp.position.set(7.72, 0.96, -7.65); esp.rotation.y = -Math.PI / 2; flat.add(esp);
  const kClutter = createKitchenClutter(oakMat, darkWalnutMat, chromeMat); kClutter.position.set(5.2, 0.985, -6.55); flat.add(kClutter);
  // Kettle & ceramic fruit bowl on island counter
  const kettle = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0,0),new THREE.Vector2(0.09,0),new THREE.Vector2(0.11,0.08),new THREE.Vector2(0.065,0.22),new THREE.Vector2(0.04,0.26)], 18), chromeMat);
  kettle.position.set(5.2, 0.98, -4.4); flat.add(kettle);
  const fruitBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.12, 0.12, 20), travertineMat); fruitBowl.position.set(5.2, 1.04, -5.8); flat.add(fruitBowl);
  for (const [fx, fz, fc] of [[5.14, -5.78, '#d9534f'], [5.25, -5.82, '#e6a62c'], [5.2, -5.72, '#5a9646']]) {
    const fr = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), new THREE.MeshStandardMaterial({ color: fc, roughness: 0.45 })); fr.position.set(fx, 1.12, fz); flat.add(fr);
  }
  // French-door stainless-steel refrigerator
  addBox(flat, 0.92, 2.22, 0.96, chromeMat, 7.78, 1.11, -9.2, { round: 0.06, bevel: 0.02, collide: collidersFlat });
  addBox(flat, 0.03, 1.4, 0.03, darkMetalMat, 7.31, 1.25, -9.2); // French door split seam
  const kitchenLight = new THREE.PointLight('#fff0d6', 2.6, 13); kitchenLight.position.set(6.2, 3.2, -5.6); flat.add(kitchenLight); refs.interiorLights.push({ light: kitchenLight, baseIntensity: 2.6 }); flatLights.push(kitchenLight);

  addUniformWall(flat, 5.3, 4.0, 0.28, venetianWallMat, -6.85, 2.0, 0.9, { collide: collidersFlat });
  addUniformWall(flat, 4.0, 4.0, 0.28, venetianWallMat, -0.2, 2.0, 0.9, { collide: collidersFlat });
  addUniformWall(flat, 4.7, 4.0, 0.28, venetianWallMat, 6.15, 2.0, 0.9, { collide: collidersFlat });
  addUniformWall(flat, 0.28, 4.0, 6.6, venetianWallMat, 0.0, 2.0, 4.2, { collide: collidersFlat });

  const linenMat = new THREE.MeshPhysicalMaterial({ color: '#ece6dc', roughness: 0.92, sheen: 0.4, sheenRoughness: 0.72, sheenColor: new THREE.Color('#fff5e6') });
  const headboardMat = new THREE.MeshStandardMaterial({ color: '#c8b9a3', roughness: 0.86 });
  const accentPillowNavy = new THREE.MeshPhysicalMaterial({ color: '#29425c', roughness: 0.9, sheen: 0.4 });
  const accentPillowGold = new THREE.MeshPhysicalMaterial({ color: '#c9a25e', roughness: 0.88, sheen: 0.4 });
  const accentPillowSage = new THREE.MeshPhysicalMaterial({ color: '#6b887f', roughness: 0.9, sheen: 0.4 });

  // Master Bedroom King Bed + Headboard + Sculpted Wrinkled Duvet + Indented Plush Pillows!
  addBox(flat, 2.38, 0.3, 2.18, flutedMat, 6.8, 0.16, 4.2, { round: 0.12, bevel: 0.03, collide: collidersFlat });
  const mM = createSculptedDuvet(2.26, 2.06, linenMat);
  mM.position.set(6.75, 0.48, 4.2); flat.add(mM);
  addBox(flat, 0.92, 0.34, 2.1, accentPillowNavy, 6.1, 0.48, 4.2, { round: 0.1, bevel: 0.05 });
  for (let s = -4; s <= 4; s++) {
    const slat = new THREE.Mesh(makeRoundedBlockGeo(0.18, 1.32, 0.25, 0.08, 0.045), headboardMat);
    slat.position.set(7.92, 0.72, 4.2 + s * 0.26); flat.add(slat);
  }
  for (const pz of [3.62, 4.78]) {
    const pBig = createIndentedPillow(0.46, 0.22, 0.78, linenMat);
    pBig.position.set(7.48, 0.72, pz); pBig.rotation.z = 0.28; flat.add(pBig);
    const pFront = createIndentedPillow(0.32, 0.18, 0.54, pz < 4.2 ? accentPillowNavy : accentPillowGold);
    pFront.position.set(7.16, 0.69, pz); pFront.rotation.z = 0.4; flat.add(pFront);
  }
  // Floating nightstands + bedside globe pendants + alarm clock/books + floor-to-ceiling LED wardrobe w/ hung clothes!
  for (const nz of [2.72, 5.68]) {
    addBox(flat, 0.48, 0.36, 0.52, flutedMat, 7.62, 0.4, nz, { round: 0.04, bevel: 0.02 });
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.9, 6), brassMat); cord.position.set(7.52, 3.0, nz); flat.add(cord);
    const shade = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), frostedGlobeMat); shade.position.set(7.52, 2.02, nz); flat.add(shade);
  }
  const mProps = createBedsideProps(darkMetalMat); mProps.position.set(7.62, 0.58, 5.68); mProps.rotation.y = -Math.PI / 2; flat.add(mProps);
  const tintedMirrorMat = new THREE.MeshPhysicalMaterial({ color: '#1b2632', roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.46, clearcoat: 1.0, envMapIntensity: 1.6 });
  // Move Master Wardrobe cleanly onto the solid east side wall segment (x=4.2..6.7) — completely clear of Bedroom 1 doorway (x=2.28..3.32)!
  const mWardrobe = createLEDWardrobe(2.5, 3.25, 0.64, darkWalnutMat, tintedMirrorMat, brassMat, coveMat);
  mWardrobe.position.set(5.45, 0, 1.36); flat.add(mWardrobe);
  collidersFlat.push({ minX: 4.18, maxX: 6.72, minZ: 1.02, maxZ: 1.72, minY: 0, maxY: 3.3 });
  // Bedroom 1 (Master) soft neutral woven area rug + sheer curtains framing North glazing + contact shadows!
  const neutralRugMat = new THREE.MeshStandardMaterial({ map: createRugTexture(), roughness: 0.94 });
  const mRug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.8), neutralRugMat); mRug.rotation.x = -Math.PI / 2; mRug.position.set(6.4, 0.014, 4.2); flat.add(mRug);
  addFlatShadow(6.8, 4.2, 2.8, 2.6, 0.56);
  for (const cx of [1.2, 7.6]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.85, 0.18), sheerMat); sh.position.set(cx, 1.93, 7.35); flat.add(sh); }
  const bed1Art = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 1.55), [brassMat, new THREE.MeshStandardMaterial({ map: createArtworkTexture(1), roughness: 0.4 }), brassMat, brassMat, brassMat, brassMat]);
  bed1Art.position.set(8.22, 2.35, 4.2); flat.add(bed1Art);
  const mLight = new THREE.PointLight('#ffd296', 2.4, 13); mLight.position.set(4.5, 3.2, 4.2); flat.add(mLight); refs.interiorLights.push({ light: mLight, baseIntensity: 2.4 }); flatLights.push(mLight);

  // Bedroom 2 — Fully Furnished Matching Master Suite!
  // Woven area rug + Queen Bed + contact shadow + fluted nightstands w/ warm bedside globe lamps + wardrobe + art + compact study desk & chair + sheer curtains!
  const b2Rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.4), neutralRugMat); b2Rug.rotation.x = -Math.PI / 2; b2Rug.position.set(-1.95, 0.014, 4.2); flat.add(b2Rug);
  addFlatShadow(-1.65, 4.2, 2.6, 2.2, 0.56);
  addBox(flat, 2.22, 0.3, 1.78, flutedMat, -1.65, 0.16, 4.2, { round: 0.12, bevel: 0.03, collide: collidersFlat });
  const gM = createSculptedDuvet(2.12, 1.68, linenMat); gM.position.set(-1.7, 0.46, 4.2); flat.add(gM);
  addBox(flat, 0.84, 0.32, 1.72, accentPillowSage, -2.3, 0.47, 4.2, { round: 0.09, bevel: 0.045 });
  for (let s = -3; s <= 3; s++) {
    const slat = new THREE.Mesh(makeRoundedBlockGeo(0.16, 1.22, 0.24, 0.07, 0.04), headboardMat);
    slat.position.set(-0.62, 0.66, 4.2 + s * 0.25); flat.add(slat);
  }
  for (const pz of [3.74, 4.66]) {
    const pBig = createIndentedPillow(0.42, 0.2, 0.68, linenMat);
    pBig.position.set(-0.98, 0.7, pz); pBig.rotation.z = 0.26; flat.add(pBig);
    const pAccent = createIndentedPillow(0.28, 0.16, 0.48, accentPillowSage);
    pAccent.position.set(-1.26, 0.67, pz); pAccent.rotation.z = 0.38; flat.add(pAccent);
  }
  // Bedside clock + books in Bedroom 2
  const b2Props = createBedsideProps(darkMetalMat); b2Props.position.set(-0.78, 0.42, 5.55); b2Props.rotation.y = -Math.PI / 2; flat.add(b2Props);
  // Matching fluted wood nightstands + warm bedside globe lamps + contact shadows
  for (const nz of [2.85, 5.55]) {
    addBox(flat, 0.46, 0.42, 0.5, flutedMat, -0.78, 0.21, nz, { round: 0.04, bevel: 0.02 });
    addFlatShadow(-0.78, nz, 0.68, 0.72, 0.45);
    const lStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.26, 10), brassMat); lStem.position.set(-0.78, 0.55, nz); flat.add(lStem);
    const lShade = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), frostedGlobeMat); lShade.position.set(-0.78, 0.72, nz); flat.add(lShade);
  }
  // Framed coastal wall art above Bedroom 2 headboard
  const bed2Art = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 1.45), [brassMat, new THREE.MeshStandardMaterial({ map: createArtworkTexture(0), roughness: 0.4 }), brassMat, brassMat, brassMat, brassMat]);
  bed2Art.position.set(-0.22, 2.25, 4.2); flat.add(bed2Art);
  // Compact study desk & chair facing the North panoramic window
  addBox(flat, 1.45, 0.06, 0.66, oakMat, -5.0, 0.74, 6.75, { round: 0.04, bevel: 0.02 });
  for (const lx of [-5.62, -4.38]) addBox(flat, 0.05, 0.72, 0.56, darkMetalMat, lx, 0.36, 6.75);
  addFlatShadow(-5.0, 6.75, 1.65, 0.85, 0.46);
  const deskChair = createDiningChair(dChairMat, darkWalnutMat, brassMat); deskChair.position.set(-5.0, 0, 6.08); deskChair.rotation.y = Math.PI; flat.add(deskChair);
  addFlatShadow(-5.0, 6.08, 0.72, 0.72, 0.42);
  // Sheer curtains framing Bedroom 2 North window
  for (const cx of [-8.4, -1.6]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.85, 0.18), sheerMat); sh.position.set(cx, 1.93, 7.35); flat.add(sh); }
  // Full-height sliding tinted-glass LED wardrobe with hung clothes inside!
  const b2Wardrobe = createLEDWardrobe(2.4, 3.15, 0.62, flutedMat, tintedMirrorMat, brassMat, coveMat);
  b2Wardrobe.position.set(-6.8, 0, 1.3); flat.add(b2Wardrobe);
  collidersFlat.push({ minX: -8.0, maxX: -5.6, minZ: 1.0, maxZ: 1.65, minY: 0, maxY: 3.2 });
  const b2Light = new THREE.PointLight('#ffd296', 2.4, 13); b2Light.position.set(-4.6, 3.2, 4.2); flat.add(b2Light); refs.interiorLights.push({ light: b2Light, baseIntensity: 2.4 }); flatLights.push(b2Light);

  let sofaIdx = 0;
  function cycleSofaColor() {
    sofaIdx = (sofaIdx + 1) % SOFA_SWATCHES.length;
    const sw = SOFA_SWATCHES[sofaIdx]; sofaMat.color.set(sw.hex); return sw;
  }

  // Reusable pre-allocated math scratch vectors (ZERO GC allocations inside 60 FPS update loop!)
  const _uRight = new THREE.Vector3();
  const _uLook = new THREE.Vector3();
  const _uUpOff = new THREE.Vector3(0, 0.06, 0);

  let entranceOpen = 0; let liftDoorOpen = 1;
  function update(dt, elapsed, camPos, targetEntranceOpen, targetLiftDoorOpen, targetLiftY, isIndoors = false) {
    seaUniforms.uTime.value = elapsed;
    fWaterUniforms.uTime.value = elapsed;
    _windTimeUniform.value = elapsed;

    // Skip expensive street-level particle/traffic simulation while inside 2 BHK Flat or Lobby for rock-solid 60 FPS!
    if (!isIndoors) {
      const gAcc = 9.81;
      for (let i = 0; i < JET_COUNT; i++) {
        jetLife[i] += dt;
        if (jetLife[i] >= jetMaxLife[i] || jetPos[i * 3 + 1] < 0.66) {
          resetJetParticle(i, false);
        } else {
          const v = jetVel[i];
          v.vy -= gAcc * dt;
          jetPos[i * 3] += v.vx * dt;
          jetPos[i * 3 + 1] += v.vy * dt;
          jetPos[i * 3 + 2] += v.vz * dt;
        }
      }
      jetGeo.attributes.position.needsUpdate = true;

      for (const r of ripples) { const t = (elapsed * 0.65 + r.phase) % 1; r.mesh.scale.setScalar(1 + t * 5.2); r.mat.opacity = (1 - t) * 0.45; }

      for (const b of boats) {
        b.mesh.position.z += b.dir * b.speed * dt;
        if (b.dir > 0 && b.mesh.position.z > b.maxZ) b.mesh.position.z = b.minZ;
        if (b.dir < 0 && b.mesh.position.z < b.minZ) b.mesh.position.z = b.maxZ;
        b.mesh.position.y = b.baseY + Math.sin(elapsed * 1.15 + b.phase) * 0.2;
        b.mesh.rotation.z = Math.sin(elapsed * 0.88 + b.phase) * 0.04;
      }

      for (const c of roadCars) {
        c.z += c.dir * c.speed * dt;
        if (c.dir > 0 && c.z > 205) c.z = -285;
        if (c.dir < 0 && c.z < -285) c.z = 205;
        c.mesh.position.z = c.z;
        if (c.mesh.userData.wheels) {
          for (const w of c.mesh.userData.wheels) w.rotation.x += (c.speed * dt) / 0.36;
        }
      }

      for (const c of bridgeCars) {
        c.u = (c.u + c.dir * c.speed * dt + 1) % 1;
        const p = deckCurve.getPoint(c.u);
        const t = deckCurve.getTangent(c.u).normalize();
        _uRight.set(-t.z, 0, t.x).normalize();
        const laneOffset = c.dir > 0 ? 2.55 : -2.55;
        c.mesh.position.copy(p).addScaledVector(_uRight, laneOffset).add(_uUpOff);
        _uLook.copy(c.mesh.position).addScaledVector(t, c.dir);
        c.mesh.lookAt(_uLook);
        if (c.mesh.userData.wheels) {
          for (const w of c.mesh.userData.wheels) w.rotation.x += (c.speed * 180 * dt) / 0.36;
        }
      }
    }

    redBeaconMat.emissiveIntensity = Math.sin(elapsed * 3.1) > 0.2 ? 2.8 : 0.25;
    // Pulsing hospital ambulance beacon & police entrance red/blue accents
    const pulse = Math.sin(elapsed * 7.2) > 0;
    ambBeaconMat.emissiveIntensity = pulse ? 2.8 : 0.25;
    polRedMat.emissiveIntensity = pulse ? 2.6 : 0.2;
    polBlueMat.emissiveIntensity = pulse ? 0.2 : 2.6;
    // ATC tower rotating beam
    atcPivot.rotation.y += dt * 1.15;
    // Animated Commercial Airplane soaring smoothly along distant northern horizon loop
    const pLoop = ((elapsed * 0.042) % 1);
    const px = -260 + pLoop * 860;
    const py = 82 + Math.sin(pLoop * Math.PI) * 58;
    const pz = -465 - Math.cos(pLoop * Math.PI) * 35;
    planeGroup.position.set(px, py, pz);
    planeGroup.rotation.y = Math.PI / 2;
    planeGroup.rotation.x = -Math.cos(pLoop * Math.PI) * 0.08;
    const strobe = Math.sin(elapsed * 8.5) > 0.65;
    strobeL.visible = strobe; strobeR.visible = strobe;
    // Animated Metro Train: smoothly glides N<->S along x=58, pausing cleanly at station (z=12)!
    const cycle = (elapsed % 34);
    let mz = -220;
    if (cycle < 13) { mz = -220 + (cycle / 13) * 232; metroTrain.rotation.y = 0; }
    else if (cycle < 18) { mz = 12; metroTrain.rotation.y = 0; }
    else if (cycle < 28) { mz = 12 + ((cycle - 18) / 10) * 180; metroTrain.rotation.y = 0; }
    else { mz = 192 - ((cycle - 28) / 6) * 412; metroTrain.rotation.y = Math.PI; }
    metroTrain.position.z = mz;
    entranceOpen = THREE.MathUtils.lerp(entranceOpen, targetEntranceOpen, Math.min(1, dt * 4.5));
    doorLeft.position.x = -1.24 - entranceOpen * 2.15; doorLeftFrame.position.x = doorLeft.position.x;
    doorRight.position.x = 1.24 + entranceOpen * 2.15; doorRightFrame.position.x = doorRight.position.x;
    liftCab.position.y = targetLiftY;
    liftDoorOpen = THREE.MathUtils.lerp(liftDoorOpen, targetLiftDoorOpen, Math.min(1, dt * 5.0));
    liftDoorL.position.x = -0.62 - liftDoorOpen * 1.12; liftDoorR.position.x = 0.62 + liftDoorOpen * 1.12;
    chandelier.rotation.y = Math.sin(elapsed * 0.22) * 0.03;
    ceilingFan.rotation.y += dt * 1.45;
    for (const d of doors) d.update(dt);
    robot.update(dt, elapsed, camPos);
  }

  function setCeilingVisible(visible) {
    lobbyCeiling.visible = visible; lobbyLightsGroup.visible = visible; chandelier.visible = visible;
    upperTowerGroup.visible = visible; flat.visible = visible; liftGuideGroup.visible = visible;
  }

  // Distance-based GPU culling: hide high-detail 2 BHK interior meshes & point lights when far below on the ground
  function setFlatDetailVisible(visible) {
    apartmentPivot.visible = visible;
    for (const l of flatLights) l.visible = visible;
  }

  function setApartmentState(targetY, wingYaw = 0) {
    apartmentPivot.position.y = targetY;
    apartmentPivot.rotation.y = wingYaw;
    apartmentPivot.updateMatrixWorld(true);
    updateClippedShells(targetY);
  }

  function setInsideFloorMode(enabled, targetY) {
    insideFloorMode = Boolean(enabled);
    updateClippedShells(targetY ?? apartmentPivot.position.y);
  }

  function localFlatToWorld(localVec, outVec = new THREE.Vector3()) {
    apartmentPivot.updateMatrixWorld(true);
    outVec.set(localVec.x, localVec.y, localVec.z - 0.8);
    return apartmentPivot.localToWorld(outVec);
  }

  function getApartmentYaw() { return apartmentPivot.rotation.y; }

  function isDoorBlocking(nx, nz, r = 0.48) {
    for (const d of doors) {
      if (d.isOpen() || !d.collider) continue;
      const b = d.collider;
      if (nx + r > b.minX && nx - r < b.maxX && nz + r > b.minZ && nz - r < b.maxZ) return true;
    }
    return false;
  }

  return {
    refs, robot, liftCab, landmarks, highlightLandmark,
    floorPickMeshes, getFloorUnit, setHoveredFloor,
    setApartmentState, setInsideFloorMode, localFlatToWorld, getApartmentYaw,
    doors, doorHitMeshes, isDoorBlocking,
    collidersGround, collidersFlat, interactiveObjects, cycleSofaColor,
    setCeilingVisible, setFlatDetailVisible, update,
  };
}
