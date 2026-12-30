import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function lerpColor(a, b, t) {
  return new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1));
}
function sampleStops(stops, t) {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i]; const [t1, c1] = stops[i + 1];
    if (clamped >= t0 && clamped <= t1) return lerpColor(c0, c1, (clamped - t0) / (t1 - t0));
  }
  return new THREE.Color(stops[stops.length - 1][1]);
}
function sampleScalar(stops, t) {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, v0] = stops[i]; const [t1, v1] = stops[i + 1];
    if (clamped >= t0 && clamped <= t1) return THREE.MathUtils.lerp(v0, v1, (clamped - t0) / (t1 - t0));
  }
  return stops[stops.length - 1][1];
}

function buildFallbackEnvTextures(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const makeEnv = (zenith, horizon, ground, warmSpot) => {
    const s = new THREE.Scene();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(40, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { uZenith: { value: new THREE.Color(zenith) }, uHorizon: { value: new THREE.Color(horizon) }, uGround: { value: new THREE.Color(ground) } },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uZenith, uHorizon, uGround; varying vec3 vDir; void main(){ float y = vDir.y; vec3 c = y > 0.0 ? mix(uHorizon, uZenith, pow(y, 0.55)) : mix(uHorizon, uGround, pow(-y, 0.65)); gl_FragColor = vec4(c, 1.0); }`,
      })
    );
    const c1 = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ color: warmSpot }));
    c1.position.set(14, 11, 10); c1.lookAt(0, 0, 0);
    s.add(dome, c1);
    const rt = pmrem.fromScene(s, 0.04);
    dome.geometry.dispose(); dome.material.dispose();
    return rt.texture;
  };
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const envs = {
    dayEnv: makeEnv('#4a86c8', '#dbe9f5', '#5a534a', '#fff4dc'),
    sunsetEnv: makeEnv('#3a4a78', '#e6985c', '#3d332c', '#ffd29a'),
    nightEnv: makeEnv('#060b18', '#152036', '#0a0d12', '#ffcf87'),
    roomEnv,
  };
  pmrem.dispose();
  return envs;
}

export function createAtmosphere(scene, refs, renderer) {
  const envs = renderer ? buildFallbackEnvTextures(renderer) : null;
  // Real photographed CC0 Poly Haven HDRIs (loaded asynchronously without blocking boot!)
  const hdriBgs = { day: null, sunset: null, night: null };
  const hdriEnvs = { day: null, sunset: null, night: null };
  let hdriReady = false;

  if (envs) {
    scene.environment = envs.dayEnv;
    scene.environmentIntensity = 0.85;
  }

  // Fallback procedural sky dome shown instantly while real HDRIs stream in
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#2864ab') },
      midColor: { value: new THREE.Color('#7cb0dc') },
      horizonColor: { value: new THREE.Color('#e8d9c8') },
      sunDir: { value: new THREE.Vector3(-0.6, 0.35, -0.5).normalize() },
      sunColor: { value: new THREE.Color('#fff2cc') },
      moonDir: { value: new THREE.Vector3(-0.62, 0.3, -0.68).normalize() },
      nightFactor: { value: 0.0 },
    },
    vertexShader: `varying vec3 vWorldDir; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorldDir = normalize(position); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform vec3 topColor, midColor, horizonColor, sunDir, sunColor, moonDir;
      uniform float nightFactor;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
        col = mix(col, topColor, smoothstep(0.22, 0.84, h));
        float sDot = max(dot(d, normalize(sunDir)), 0.0);
        float sunGlow = pow(sDot, 18.0) * 0.42 * (1.0 - nightFactor * 0.85);
        float sunDisc = smoothstep(0.9982, 0.9993, sDot) * (1.0 - nightFactor * 0.92);
        col += sunColor * sunGlow + vec3(1.0, 0.97, 0.88) * sunDisc * 2.2;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2200, 48, 32), skyMat);
  scene.add(skyDome);

  // One strong directional key light (real photographic contrast: bright side + dark side!)
  const sunLight = new THREE.DirectionalLight('#fff2da', 3.25);
  sunLight.position.set(-70, 95, 65);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.radius = 2.6;
  sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 420;
  sunLight.shadow.camera.left = -120; sunLight.shadow.camera.right = 120;
  sunLight.shadow.camera.top = 150; sunLight.shadow.camera.bottom = -55;
  sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight); scene.add(sunLight.target);

  // Weak cool fill rim + subtle hemi bounce (no washed-out flat grey shadows!)
  const rimLight = new THREE.DirectionalLight('#9abde0', 0.42);
  rimLight.position.set(-110, 48, -95);
  scene.add(rimLight);

  const hemiLight = new THREE.HemisphereLight('#c2d8ee', '#6e6456', 0.68);
  scene.add(hemiLight);

  const fog = new THREE.FogExp2('#c8d8e6', 0.00072);
  scene.fog = fog;

  const topStops = [[0, '#4f85ba'], [0.25, '#2c68a8'], [0.52, '#3d5885'], [0.68, '#0f1830'], [0.82, '#050a16'], [1, '#03060f']];
  const midStops = [[0, '#b7d1e6'], [0.25, '#7cb2df'], [0.52, '#c88762'], [0.68, '#232440'], [0.82, '#081022'], [1, '#050a18']];
  const horizonStops = [[0, '#e8cbb0'], [0.25, '#c8d8e6'], [0.52, '#e29860'], [0.68, '#382a38'], [0.82, '#0c1528'], [1, '#070e1c']];
  const sunColStops = [[0, '#ffd4a0'], [0.28, '#fff4df'], [0.52, '#ff9852'], [0.68, '#cf6a6a'], [0.82, '#7b99cf'], [1, '#6f8ec9']];
  const seaStops = [[0, '#163d4d'], [0.28, '#0b2a33'], [0.55, '#133140'], [0.72, '#071222'], [1, '#030914']];

  let currentT = 0.28;
  let activeEnvName = 'day';
  let indoorMode = false;

  function applyEnvChoice() {
    const skyKey = currentT < 0.44 ? 'day' : (currentT < 0.72 ? 'sunset' : 'night');
    const envKey = indoorMode ? 'room' : skyKey;
    activeEnvName = envKey;

    if (hdriEnvs[skyKey] && !indoorMode) {
      scene.environment = hdriEnvs[skyKey];
    } else if (envs) {
      scene.environment = envKey === 'room' ? envs.roomEnv : (envKey === 'day' ? envs.dayEnv : (envKey === 'sunset' ? envs.sunsetEnv : envs.nightEnv));
    }

    if (hdriBgs[skyKey]) {
      scene.background = hdriBgs[skyKey];
      skyDome.visible = false;
      hdriReady = true;
    } else {
      scene.background = null;
      skyDome.visible = true;
    }
    if ('backgroundIntensity' in scene) {
      scene.backgroundIntensity = sampleScalar([[0, 0.72], [0.28, 0.82], [0.55, 0.72], [0.76, 0.36], [1, 0.22]], currentT);
    }
    if ('backgroundRotation' in scene) {
      const rotY = skyKey === 'sunset' ? -1.4 : (skyKey === 'day' ? -0.65 : -0.4);
      scene.backgroundRotation.y = rotY;
      scene.environmentRotation.y = rotY;
    }
  }

  // Load real photographed HDRI skies in the background and swap seamlessly
  if (renderer) {
    const rgbe = new RGBELoader();
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const skyFiles = [
      ['day', '/assets/hdr/kloofendal_48d_partly_cloudy_puresky_1k.hdr'],
      ['sunset', '/assets/hdr/kloppenheim_06_puresky_1k.hdr'],
      ['night', '/assets/hdr/kloppenheim_02_puresky_1k.hdr'],
    ];
    for (const [key, url] of skyFiles) {
      rgbe.load(url, (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        hdriBgs[key] = tex;
        hdriEnvs[key] = pmrem.fromEquirectangular(tex).texture;
        applyEnvChoice();
        applyTimeOfDay(currentT);
      }, undefined, () => {
        // Fallback procedural dome remains active if HDRI fails to load
      });
    }
  }

  function applyTimeOfDay(t) {
    currentT = THREE.MathUtils.clamp(t, 0, 1);
    const topCol = sampleStops(topStops, currentT);
    const midCol = sampleStops(midStops, currentT);
    const horCol = sampleStops(horizonStops, currentT);
    const sunCol = sampleStops(sunColStops, currentT);
    const nightFactor = sampleScalar([[0, 0], [0.52, 0.02], [0.7, 0.56], [0.84, 0.92], [1, 1]], currentT);
    const lampFactor = sampleScalar([[0, 0.04], [0.35, 0.0], [0.56, 0.45], [0.74, 1.25], [1, 1.75]], currentT);
    const cityGlow = sampleScalar([[0, 0.0], [0.42, 0.0], [0.58, 0.34], [0.76, 0.85], [1, 1.05]], currentT);

    applyEnvChoice();
    if (envs || hdriReady) {
      // Lower flat env fill indoors at night so warm coves & bedside globes sculpt crisp shadow falloff!
      scene.environmentIntensity = indoorMode
        ? sampleScalar([[0, 0.48], [0.45, 0.34], [0.75, 0.14], [1, 0.12]], currentT)
        : sampleScalar([[0, 0.85], [0.3, 1.02], [0.56, 0.96], [0.78, 0.65], [1, 0.52]], currentT);
    }

    skyMat.uniforms.topColor.value.copy(topCol);
    skyMat.uniforms.midColor.value.copy(midCol);
    skyMat.uniforms.horizonColor.value.copy(horCol);
    skyMat.uniforms.sunColor.value.copy(sunCol);
    skyMat.uniforms.nightFactor.value = nightFactor;

    const angle = THREE.MathUtils.lerp(0.22, Math.PI - 0.12, Math.min(currentT / 0.72, 1.0));
    const sx = Math.cos(angle) * 145;
    const sy = Math.max(-18, Math.sin(angle) * 125);
    const sz = -18 + Math.sin(angle * 0.7) * 68;
    skyMat.uniforms.sunDir.value.set(sx, Math.max(4, sy), sz).normalize();

    if (nightFactor < 0.75) {
      sunLight.position.set(sx, Math.max(18, sy), sz);
      sunLight.color.copy(sunCol);
      sunLight.intensity = sampleScalar([[0, 2.55], [0.28, 3.35], [0.55, 2.65], [0.72, 0.68], [1, 0.32]], currentT) * (indoorMode ? 0.68 : 1.0);
    } else {
      sunLight.position.set(-90, 95, -55);
      sunLight.color.set('#386299');
      sunLight.intensity = indoorMode ? 0.2 : 0.58;
    }

    rimLight.color.copy(lerpColor('#b8d4ef', '#1b2e4b', nightFactor));
    rimLight.intensity = sampleScalar([[0, 0.42], [0.3, 0.48], [0.58, 0.38], [1, 0.22]], currentT) * (indoorMode ? 0.2 : 1.0);
    hemiLight.color.copy(midCol).lerp(new THREE.Color('#d2e4f5'), 0.25);
    hemiLight.groundColor.copy(lerpColor('#766c5d', '#11161f', nightFactor));
    hemiLight.intensity = indoorMode
      ? sampleScalar([[0, 0.52], [0.3, 0.56], [0.65, 0.16], [1, 0.08]], currentT)
      : sampleScalar([[0, 0.64], [0.28, 0.72], [0.55, 0.54], [0.75, 0.3], [1, 0.22]], currentT);

    fog.color.copy(horCol);
    // Atmospheric haze separating near, mid & far Mumbai skyline ridges cleanly (no hard horizon line!)
    fog.density = sampleScalar([[0, 0.00072], [0.3, 0.00058], [0.6, 0.00078], [0.85, 0.00088], [1, 0.00095]], currentT);

    if (refs.seaUniforms) {
      refs.seaUniforms.uSunDir.value.set(sx, Math.max(6, sy), sz).normalize();
      refs.seaUniforms.uSunColor.value.copy(sunCol);
      refs.seaUniforms.uSkyColor.value.copy(horCol).lerp(midCol, 0.48);
      refs.seaUniforms.uDeepColor.value.copy(sampleStops(seaStops, currentT));
      refs.seaUniforms.uNight.value = nightFactor;
      if (refs.seaUniforms.uFogColor) refs.seaUniforms.uFogColor.value.copy(fog.color);
      if (refs.seaUniforms.uFogDensity) refs.seaUniforms.uFogDensity.value = fog.density;
    }
    if (refs.seaMat) {
      refs.seaMat.color.copy(sampleStops(seaStops, currentT));
      refs.seaMat.emissive.copy(horCol).multiplyScalar(0.06 + nightFactor * 0.03);
    }
    if (refs.bridgeLightMats) for (const m of refs.bridgeLightMats) m.emissiveIntensity = 0.22 + cityGlow * 0.45;
    if (refs.interiorLights) for (const item of refs.interiorLights) item.light.intensity = item.baseIntensity * lampFactor;
    if (refs.lampEmissiveMats) for (const item of refs.lampEmissiveMats) item.mat.emissiveIntensity = item.base * (0.35 + lampFactor * 1.05);
    if (refs.exteriorLights) for (const item of refs.exteriorLights) item.light.intensity = item.baseIntensity * (0.18 + lampFactor * 1.35);
    if (refs.streetLightMats) for (const m of refs.streetLightMats) m.emissiveIntensity = lampFactor * 1.25;
    if (refs.volumetricCones) for (const item of refs.volumetricCones) item.mat.uniforms.uOpacity.value = item.base * sampleScalar([[0, 0.0], [0.46, 0.0], [0.68, 0.55], [0.86, 0.92], [1, 1.0]], currentT);
    if (refs.tailTrailUniform) refs.tailTrailUniform.value = sampleScalar([[0, 0.0], [0.48, 0.0], [0.68, 0.55], [0.88, 0.95], [1, 1.0]], currentT);
    if (refs.towerGlassMat) refs.towerGlassMat.opacity = sampleScalar([[0, 0.34], [0.4, 0.3], [0.75, 0.22], [1, 0.16]], currentT);
    if (refs.cityMaterials) for (const m of refs.cityMaterials) {
      m.emissiveIntensity = cityGlow * 1.1;
      m.color.copy(lerpColor('#b8c4d0', '#7e8b9c', nightFactor));
    }
    if (refs.interiorShaderUniforms) refs.interiorShaderUniforms.uNight.value = nightFactor;
    if (refs.interiorMappingMats) {
      for (const m of refs.interiorMappingMats) {
        m.uniforms.uFogColor.value.copy(fog.color);
        m.uniforms.uFogDensity.value = fog.density;
      }
    }
    // Balanced filmic exposure (crisp bright side, deep dark blacks, zero whiteout!)
    if (renderer) renderer.toneMappingExposure = sampleScalar([[0, 1.0], [0.3, 1.02], [0.58, 1.06], [0.85, 1.1], [1, 1.14]], currentT);

    const totalMinutes = Math.round(6.5 * 60 + currentT * 16.0 * 60);
    const hh24 = Math.floor(totalMinutes / 60) % 24;
    const mm = totalMinutes % 60;
    const period = hh24 >= 12 ? 'PM' : 'AM';
    const hh12 = ((hh24 + 11) % 12) + 1;
    const clock = `${hh12}:${String(mm).padStart(2, '0')} ${period}`;
    let phase = 'Morning';
    if (currentT >= 0.18 && currentT < 0.42) phase = 'Midday';
    else if (currentT >= 0.42 && currentT < 0.58) phase = 'Golden Hour';
    else if (currentT >= 0.58 && currentT < 0.72) phase = 'Sunset';
    else if (currentT >= 0.72 && currentT < 0.85) phase = 'Blue Hour';
    else if (currentT >= 0.85) phase = 'Night';
    return { clock, phase, nightFactor };
  }

  function updateShadowTarget(targetY = 0) {
    sunLight.target.position.set(0, targetY, 0);
    sunLight.position.y = Math.max(sunLight.position.y, targetY + 28);
    if (targetY > 40) {
      sunLight.shadow.camera.left = -28; sunLight.shadow.camera.right = 28;
      sunLight.shadow.camera.top = 26; sunLight.shadow.camera.bottom = -26;
    } else {
      sunLight.shadow.camera.left = -95; sunLight.shadow.camera.right = 95;
      sunLight.shadow.camera.top = 125; sunLight.shadow.camera.bottom = -45;
    }
    sunLight.shadow.camera.updateProjectionMatrix();
  }

  function setIndoorEnv(isIndoor) {
    const next = Boolean(isIndoor);
    if (next === indoorMode) return;
    indoorMode = next;
    applyEnvChoice();
    applyTimeOfDay(currentT);
  }

  function updateSkyDrift(elapsed) {
    if (!hdriReady || indoorMode || !('backgroundRotation' in scene)) return;
    const skyKey = currentT < 0.44 ? 'day' : (currentT < 0.72 ? 'sunset' : 'night');
    const baseRot = skyKey === 'sunset' ? -1.4 : (skyKey === 'day' ? -0.65 : -0.4);
    const drift = baseRot + elapsed * 0.002;
    scene.backgroundRotation.y = drift;
    scene.environmentRotation.y = drift;
  }

  return { applyTimeOfDay, updateShadowTarget, setIndoorEnv, updateSkyDrift, getTime: () => currentT, skyDome };
}
