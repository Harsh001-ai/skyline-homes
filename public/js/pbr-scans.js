import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map();

function loadMap(url, isColor = false, repeatX = 1, repeatY = 1) {
  const key = `${url}|${isColor}|${repeatX}|${repeatY}`;
  if (cache.has(key)) return cache.get(key);
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

/**
 * Loads a real CC0 Poly Haven 1K PBR scan set (diff + nor_gl + arm) from /assets/pbr/.
 * Note: Poly Haven ARM maps pack R = AO, G = Roughness, B = Metalness.
 * Use directly with MeshStandardMaterial / MeshPhysicalMaterial.
 */
export function loadScanPBR(slug, repeatX = 1, repeatY = 1) {
  const base = `/assets/pbr/${slug}`;
  const map = loadMap(`${base}_diff.jpg`, true, repeatX, repeatY);
  const normalMap = loadMap(`${base}_nor_gl.jpg`, false, repeatX, repeatY);
  const armMap = loadMap(`${base}_arm.jpg`, false, repeatX, repeatY);
  return {
    map,
    normalMap,
    roughnessMap: armMap,
    aoMap: armMap,
    metalnessMap: armMap,
  };
}

/**
 * Applies a real Poly Haven PBR scan onto an existing material, keeping its tint & tuning.
 * Preserves wet/roughness scaling and removes flat plastic feel.
 */
export function applyScanToMaterial(mat, slug, repeatX = 1, repeatY = 1, opts = {}) {
  const scan = loadScanPBR(slug, repeatX, repeatY);
  mat.map = scan.map;
  mat.normalMap = scan.normalMap;
  mat.roughnessMap = scan.roughnessMap;
  if (opts.useAo) mat.aoMap = scan.aoMap;
  if (opts.color) mat.color.set(opts.color);
  if (opts.roughness !== undefined) mat.roughness = opts.roughness;
  if (opts.metalness !== undefined) mat.metalness = opts.metalness;
  if (opts.normalScale !== undefined) {
    mat.normalScale = new THREE.Vector2(opts.normalScale, opts.normalScale);
  }
  if (opts.envMapIntensity !== undefined) mat.envMapIntensity = opts.envMapIntensity;
  if (opts.clearcoat !== undefined && 'clearcoat' in mat) mat.clearcoat = opts.clearcoat;
  if (opts.clearcoatRoughness !== undefined && 'clearcoatRoughness' in mat) mat.clearcoatRoughness = opts.clearcoatRoughness;
  mat.needsUpdate = true;
  return mat;
}
