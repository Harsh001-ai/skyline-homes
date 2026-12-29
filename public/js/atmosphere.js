import * as THREE from 'three';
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

function buildEnvironmentTextures(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const makeEnv = (zenith, horizon, ground, warmSpot, extraCityLights = false) => {
    const s = new THREE.Scene();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(40, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { uZenith: { value: new THREE.Color(zenith) }, uHorizon: { value: new THREE.Color(horizon) }, uGround: { value: new THREE.Color(ground) } },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uZenith, uHorizon, uGround; varying vec3 vDir; void main(){ float y = vDir.y; vec3 c = y > 0.0 ? mix(uHorizon, uZenith, pow(y, 0.55)) : mix(uHorizon, uGround, pow(-y, 0.65)); gl_FragColor = vec4(c, 1.0); }`,
      })
    );
    s.add(dome);
    // HDR specular softboxes so glass, brass, marble, granite & damp tarmac reflect real light bands!
    const c1 = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ color: warmSpot }));
    c1.position.set(14, 11, 10); c1.lookAt(0, 0, 0);
    const c2 = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), new THREE.MeshBasicMaterial({ color: horizon }));
    c2.position.set(-14, 7, -10); c2.lookAt(0, 0, 0);
    const c3 = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: extraCityLights ? '#324870' : '#fff4de' }));
    c3.position.set(0, 18, 0); c3.lookAt(0, 0, 0);
    s.add(c1, c2, c3);
    if (extraCityLights) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2, 1.6 + (i % 3) * 0.8),
          new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? '#ffcf87' : '#ffe6bc' })
        );
        win.position.set(Math.cos(a) * 18, 1.5 + (i % 3) * 1.4, Math.sin(a) * 18);
        win.lookAt(0, 2, 0);
        s.add(win);
      }
    }
    const rt = pmrem.fromScene(s, 0.035);
    dome.geometry.dispose(); dome.material.dispose();
    return rt.texture;
  };
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const envs = {
    dayEnv: makeEnv('#4a86c8', '#dbe9f5', '#6e604f', '#fff4dc', false),
    sunsetEnv: makeEnv('#3a4a78', '#f2a165', '#4e3c36', '#ffd29a', true),
    nightEnv: makeEnv('#060b18', '#162035', '#0a0d12', '#ffcf87', true),
    roomEnv,
  };
  pmrem.dispose();
  return envs;
}

export function createAtmosphere(scene, refs, renderer) {
  const envs = renderer ? buildEnvironmentTextures(renderer) : null;
  if (envs) {
    scene.environment = envs.dayEnv;
    scene.environmentIntensity = 0.85;
  }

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
        float cloud = sin(d.x * 9.0 + d.z * 6.0) * cos(d.z * 11.0 - d.x * 5.0);
        float cloudBand = smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.18, 0.52, h));
        col += mix(vec3(0.95, 0.94, 0.92), vec3(0.14, 0.18, 0.26), nightFactor) * max(cloud, 0.0) * cloudBand * 0.16;
        float sDot = max(dot(d, normalize(sunDir)), 0.0);
        float sunGlow = pow(sDot, 18.0) * 0.48 * (1.0 - nightFactor * 0.85);
        float sunHalo = pow(sDot, 90.0) * 0.55 * (1.0 - nightFactor);
        float sunDisc = smoothstep(0.9982, 0.9993, sDot) * (1.0 - nightFactor * 0.92);
        col += sunColor * (sunGlow + sunHalo) + vec3(1.0, 0.97, 0.88) * sunDisc * 2.4;
        float mDot = max(dot(d, normalize(moonDir)), 0.0);
        float moonDisc = smoothstep(0.99945, 0.99972, mDot) * nightFactor;
        float moonGlow = pow(mDot, 160.0) * 0.22 * nightFactor;
        col += vec3(0.84, 0.9, 1.0) * (moonDisc * 1.15 + moonGlow);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2200, 48, 32), skyMat);
  scene.add(skyDome);

  const starCount = 1400;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.1 + Math.random() * 0.9);
    const r = 2000;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({ color: '#eef3ff', size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
  scene.add(new THREE.Points(starGeo, starMat));

  const sunLight = new THREE.DirectionalLight('#fff2da', 2.9);
  sunLight.position.set(-70, 95, 65);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 420;
  sunLight.shadow.camera.left = -120; sunLight.shadow.camera.right = 120;
  sunLight.shadow.camera.top = 150; sunLight.shadow.camera.bottom = -55;
  sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight); scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight('#a8ccf0', 0.72);
  rimLight.position.set(-110, 48, -95);
  scene.add(rimLight);

  const hemiLight = new THREE.HemisphereLight('#c8e0f8', '#8c7a64', 1.05);
  scene.add(hemiLight);

  const fog = new THREE.FogExp2('#080d1a', 0.00075);
  scene.fog = fog;

  const topStops = [[0, '#4f85ba'], [0.25, '#2563a6'], [0.52, '#3d5885'], [0.68, '#0f1830'], [0.82, '#050a16'], [1, '#03060f']];
  const midStops = [[0, '#b7d1e6'], [0.25, '#7cb2df'], [0.52, '#d48d65'], [0.68, '#232440'], [0.82, '#081022'], [1, '#050a18']];
  const horizonStops = [[0, '#f5d2b2'], [0.25, '#d5e6f4'], [0.52, '#f5a86b'], [0.68, '#422f3c'], [0.82, '#0e172c'], [1, '#081022']];
  const sunColStops = [[0, '#ffd8a8'], [0.28, '#fff7e8'], [0.52, '#ff9c54'], [0.68, '#d96b6b'], [0.82, '#7b99cf'], [1, '#6f8ec9']];
  const seaStops = [[0, '#27617f'], [0.28, '#125072'], [0.55, '#1b405c'], [0.72, '#09152b'], [1, '#040a16']];

  let currentT = 0.28; // Bright crisp coastal daylight matching the Reel's landing hero!
  let activeEnvName = 'day';
  let indoorMode = false;

  function applyEnvChoice() {
    if (!envs) return;
    const key = indoorMode ? 'room' : (currentT < 0.44 ? 'day' : (currentT < 0.72 ? 'sunset' : 'night'));
    if (key !== activeEnvName) {
      activeEnvName = key;
      scene.environment = key === 'room' ? envs.roomEnv : (key === 'day' ? envs.dayEnv : (key === 'sunset' ? envs.sunsetEnv : envs.nightEnv));
    }
  }

  function applyTimeOfDay(t) {
    currentT = THREE.MathUtils.clamp(t, 0, 1);
    const topCol = sampleStops(topStops, currentT);
    const midCol = sampleStops(midStops, currentT);
    const horCol = sampleStops(horizonStops, currentT);
    const sunCol = sampleStops(sunColStops, currentT);
    // Natural daylight turns OFF glowing window/streetlamp lights; they crossfade warmly ON at dusk & night!
    const nightFactor = sampleScalar([[0, 0], [0.52, 0.02], [0.7, 0.52], [0.84, 0.92], [1, 1]], currentT);
    const lampFactor = sampleScalar([[0, 0.04], [0.35, 0.0], [0.56, 0.42], [0.74, 1.15], [1, 1.6]], currentT);
    const cityGlow = sampleScalar([[0, 0.0], [0.42, 0.0], [0.58, 0.28], [0.76, 0.72], [1, 0.92]], currentT);

    if (envs) {
      applyEnvChoice();
      // Lower flat ambient/env fill indoors at night so warm RectAreaLight coves & lamps sculpt deep UE5 contrast!
      scene.environmentIntensity = indoorMode
        ? sampleScalar([[0, 0.5], [0.45, 0.34], [0.75, 0.14], [1, 0.12]], currentT)
        : sampleScalar([[0, 0.78], [0.3, 0.96], [0.56, 0.88], [0.78, 0.56], [1, 0.48]], currentT);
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
      sunLight.intensity = sampleScalar([[0, 2.35], [0.28, 3.1], [0.55, 2.45], [0.72, 0.7], [1, 0.35]], currentT) * (indoorMode ? 0.72 : 1.0);
    } else {
      sunLight.position.set(-90, 95, -55);
      sunLight.color.set('#3d6aa3'); // Cool moonlight/city glow (#1b2e4b mood) through panoramic windows!
      sunLight.intensity = indoorMode ? 0.24 : 0.62;
    }

    rimLight.color.copy(lerpColor('#c0daf4', '#1b2e4b', nightFactor));
    rimLight.intensity = sampleScalar([[0, 0.78], [0.3, 0.88], [0.58, 0.62], [1, 0.34]], currentT) * (indoorMode ? 0.28 : 1.0);
    hemiLight.color.copy(midCol).lerp(new THREE.Color('#d2e4f5'), 0.32);
    hemiLight.groundColor.copy(lerpColor('#9c8c78', '#151a24', nightFactor));
    hemiLight.intensity = indoorMode
      ? sampleScalar([[0, 0.68], [0.3, 0.72], [0.65, 0.18], [1, 0.08]], currentT)
      : sampleScalar([[0, 1.05], [0.28, 1.18], [0.55, 0.82], [0.75, 0.48], [1, 0.36]], currentT);
    fog.color.copy(horCol);
    // Low fog density for far crisp render distance across the entire bay & skyline!
    fog.density = sampleScalar([[0, 0.00062], [0.3, 0.00048], [0.6, 0.00068], [0.85, 0.0008], [1, 0.00088]], currentT);
    starMat.opacity = sampleScalar([[0, 0], [0.62, 0], [0.8, 0.78], [1, 0.96]], currentT);

    if (refs.seaUniforms) {
      refs.seaUniforms.uSunDir.value.set(sx, Math.max(6, sy), sz).normalize();
      refs.seaUniforms.uSunColor.value.copy(sunCol);
      refs.seaUniforms.uSkyColor.value.copy(horCol).lerp(midCol, 0.52);
      refs.seaUniforms.uDeepColor.value.copy(sampleStops(seaStops, currentT));
      refs.seaUniforms.uNight.value = nightFactor;
      if (refs.seaUniforms.uFogColor) refs.seaUniforms.uFogColor.value.copy(fog.color);
      if (refs.seaUniforms.uFogDensity) refs.seaUniforms.uFogDensity.value = fog.density;
    }
    if (refs.seaMat) {
      refs.seaMat.color.copy(sampleStops(seaStops, currentT));
      refs.seaMat.emissive.copy(horCol).multiplyScalar(0.08 + nightFactor * 0.04);
    }
    if (refs.cityMaterials) for (const m of refs.cityMaterials) m.emissiveIntensity = cityGlow;
    if (refs.bridgeLightMats) for (const m of refs.bridgeLightMats) m.emissiveIntensity = 0.25 + cityGlow * 0.42;
    if (refs.interiorLights) for (const item of refs.interiorLights) item.light.intensity = item.baseIntensity * lampFactor;
    if (refs.lampEmissiveMats) for (const item of refs.lampEmissiveMats) item.mat.emissiveIntensity = item.base * (0.4 + lampFactor * 1.0);
    if (refs.exteriorLights) for (const item of refs.exteriorLights) item.light.intensity = item.baseIntensity * (0.2 + lampFactor * 1.25);
    if (refs.streetLightMats) for (const m of refs.streetLightMats) m.emissiveIntensity = lampFactor * 1.15;
    if (refs.volumetricCones) for (const item of refs.volumetricCones) item.mat.uniforms.uOpacity.value = item.base * sampleScalar([[0, 0.0], [0.46, 0.0], [0.68, 0.55], [0.86, 0.92], [1, 1.0]], currentT);
    if (refs.tailTrailUniform) refs.tailTrailUniform.value = sampleScalar([[0, 0.0], [0.48, 0.0], [0.68, 0.55], [0.88, 0.95], [1, 1.0]], currentT);
    if (refs.towerGlassMat) refs.towerGlassMat.opacity = sampleScalar([[0, 0.36], [0.4, 0.32], [0.75, 0.22], [1, 0.16]], currentT);
    if (refs.cityMaterials) for (const m of refs.cityMaterials) {
      // Match warm inviting night lighting across surrounding towers while staying clean off in daylight!
      m.emissiveIntensity = cityGlow * 1.05;
      m.color.copy(lerpColor('#c0d0e0', '#8b99ab', nightFactor));
    }
    if (refs.interiorShaderUniforms) refs.interiorShaderUniforms.uNight.value = nightFactor;
    if (refs.interiorMappingMats) {
      for (const m of refs.interiorMappingMats) {
        m.uniforms.uFogColor.value.copy(fog.color);
        m.uniforms.uFogDensity.value = fog.density;
      }
    }
    if (renderer) renderer.toneMappingExposure = sampleScalar([[0, 1.0], [0.3, 0.98], [0.58, 1.05], [0.85, 1.08], [1, 1.12]], currentT);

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

  return { applyTimeOfDay, updateShadowTarget, setIndoorEnv, getTime: () => currentT, skyDome };
}
