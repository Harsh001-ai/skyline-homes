import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Clean, non-blocking GLB interior asset loader (supports Draco + Meshopt compression)
// Reads /models/interior/manifest.json first so missing optional assets never spam 404 console errors.
export async function loadInteriorGLBs(targetGroup, interactiveObjects = [], onLoaded = () => {}) {
  let manifest = { models: [] };
  try {
    const res = await fetch('/models/interior/manifest.json', { cache: 'no-store' });
    if (res.ok) manifest = await res.json();
  } catch {
    return [];
  }
  const entries = Array.isArray(manifest?.models) ? manifest.models : [];
  if (!entries.length) return [];

  const draco = new DRACOLoader();
  draco.setDecoderPath('/vendor/three/examples/jsm/libs/draco/gltf/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);

  const loaded = [];
  for (const item of entries) {
    if (!item?.file) continue;
    try {
      const gltf = await loader.loadAsync(`/models/interior/${item.file}`);
      const root = gltf.scene;
      if (Array.isArray(item.position)) root.position.set(item.position[0], item.position[1], item.position[2]);
      if (typeof item.rotationY === 'number') root.rotation.y = item.rotationY;
      if (typeof item.scale === 'number') root.scale.setScalar(item.scale);
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material && 'envMapIntensity' in obj.material) obj.material.envMapIntensity = 1.15;
          if (item.action) { obj.userData.action = item.action; interactiveObjects.push(obj); }
        }
      });
      targetGroup.add(root);
      loaded.push({ id: item.id, root });
      onLoaded(item.id, root);
    } catch {
      // Keep clean procedural fallback silently if a specific GLB fails to load
    }
  }
  draco.dispose();
  return loaded;
}
