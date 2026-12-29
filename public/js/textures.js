import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, colorSpace = THREE.SRGBColorSpace) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRng(seed = 42) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Sobel height-to-tangent-space normal map converter (runs once at boot, zero runtime cost!)
function heightToNormalCanvas(heightCanvas, strength = 2.0) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const dstImg = out.ctx.createImageData(w, h);
  const dst = dstImg.data;
  const sample = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const len = Math.hypot(-dx, -dy, 1.0) || 1.0;
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  out.ctx.putImageData(dstImg, 0, 0);
  return out.c;
}

// Micro-crevice AO map derived from height map (darkens seams, grout, and wood flutes!)
function heightToAOCanvas(heightCanvas, contrast = 0.65) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const dstImg = out.ctx.createImageData(w, h);
  const dst = dstImg.data;
  for (let i = 0; i < src.length; i += 4) {
    const v = src[i] / 255;
    const ao = Math.round(Math.min(1, Math.max(0.28, 1 - (1 - v) * contrast)) * 255);
    dst[i] = ao; dst[i + 1] = ao; dst[i + 2] = ao; dst[i + 3] = 255;
  }
  out.ctx.putImageData(dstImg, 0, 0);
  return out.c;
}

export function createMarblePBR(repeatX = 4, repeatY = 4) {
  const diff = makeCanvas(512, 512);
  const rough = makeCanvas(512, 512);
  const rng = makeRng(17);

  diff.ctx.fillStyle = '#f2ede5';
  diff.ctx.fillRect(0, 0, 512, 512);
  rough.ctx.fillStyle = '#242424';
  rough.ctx.fillRect(0, 0, 512, 512);

  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const shade = 232 + ((tx + ty) % 2) * 8;
      diff.ctx.fillStyle = `rgb(${shade + 6}, ${shade + 1}, ${shade - 7})`;
      diff.ctx.fillRect(tx * 256, ty * 256, 256, 256);
    }
  }
  for (let i = 0; i < 34; i++) {
    diff.ctx.beginPath();
    rough.ctx.beginPath();
    let x = rng() * 512;
    let y = rng() * 512;
    diff.ctx.moveTo(x, y);
    rough.ctx.moveTo(x, y);
    const isGold = i % 5 === 0;
    diff.ctx.strokeStyle = isGold ? 'rgba(186, 152, 98, 0.24)' : `rgba(116, 112, 108, ${0.1 + rng() * 0.18})`;
    rough.ctx.strokeStyle = 'rgba(120, 120, 120, 0.35)';
    const lw = isGold ? 1.1 : (0.8 + rng() * 3.0);
    diff.ctx.lineWidth = lw;
    rough.ctx.lineWidth = lw;
    for (let s = 0; s < 14; s++) {
      x += (rng() - 0.32) * 72;
      y += (rng() - 0.42) * 44;
      diff.ctx.quadraticCurveTo(x + (rng() - 0.5) * 28, y + (rng() - 0.5) * 18, x, y);
      rough.ctx.quadraticCurveTo(x + (rng() - 0.5) * 28, y + (rng() - 0.5) * 18, x, y);
    }
    diff.ctx.stroke();
    rough.ctx.stroke();
  }
  diff.ctx.strokeStyle = 'rgba(155, 146, 134, 0.5)';
  diff.ctx.lineWidth = 2.2;
  diff.ctx.strokeRect(0, 0, 512, 512);
  diff.ctx.beginPath(); diff.ctx.moveTo(256, 0); diff.ctx.lineTo(256, 512); diff.ctx.moveTo(0, 256); diff.ctx.lineTo(512, 256); diff.ctx.stroke();

  rough.ctx.strokeStyle = '#d4d4d4';
  rough.ctx.lineWidth = 3;
  rough.ctx.strokeRect(0, 0, 512, 512);
  rough.ctx.beginPath(); rough.ctx.moveTo(256, 0); rough.ctx.lineTo(256, 512); rough.ctx.moveTo(0, 256); rough.ctx.lineTo(512, 256); rough.ctx.stroke();

  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
    bumpMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
    normalMap: finalizeTexture(heightToNormalCanvas(rough.c, 1.4), repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(rough.c, 0.35), repeatX, repeatY, THREE.NoColorSpace),
  };
}

export function createTravertinePBR(repeatX = 2, repeatY = 2) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rng = makeRng(29);
  diff.ctx.fillStyle = '#ddd3c2';
  diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#999999';
  bump.ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const a = 0.04 + rng() * 0.08;
    const warm = rng() > 0.45;
    diff.ctx.fillStyle = warm ? `rgba(176, 158, 130, ${a})` : `rgba(248, 242, 232, ${a})`;
    diff.ctx.fillRect(0, y, 512, 1 + rng() * 3);
    bump.ctx.fillStyle = warm ? `rgba(110,110,110,${a * 2})` : `rgba(205,205,205,${a * 2})`;
    bump.ctx.fillRect(0, y, 512, 1 + rng() * 2);
  }
  for (let i = 0; i < 650; i++) {
    const px = rng() * 512;
    const py = rng() * 512;
    const pw = 4 + rng() * 18;
    diff.ctx.fillStyle = `rgba(128, 112, 92, ${0.06 + rng() * 0.09})`;
    diff.ctx.fillRect(px, py, pw, 1.5);
    bump.ctx.fillStyle = 'rgba(40,40,40,0.5)';
    bump.ctx.fillRect(px, py, pw, 1.6);
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    bumpMap: finalizeTexture(bump.c, repeatX, repeatY, THREE.NoColorSpace),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.2), repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.45), repeatX, repeatY, THREE.NoColorSpace),
  };
}

export function createFlutedWoodPBR(repeatX = 2, repeatY = 1) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const slats = 18;
  const sw = 512 / slats;
  const rng = makeRng(44);
  for (let i = 0; i < slats; i++) {
    const x = i * sw;
    const g = diff.ctx.createLinearGradient(x, 0, x + sw, 0);
    g.addColorStop(0, '#22140b'); g.addColorStop(0.18, '#66432b'); g.addColorStop(0.46, '#8f6241'); g.addColorStop(0.75, '#5c3c25'); g.addColorStop(1, '#1d1109');
    diff.ctx.fillStyle = g; diff.ctx.fillRect(x, 0, sw, 512);
    for (let s = 0; s < 6; s++) { diff.ctx.fillStyle = `rgba(34,18,8,${0.08 + rng() * 0.1})`; diff.ctx.fillRect(x + rng() * sw, 0, 1.2, 512); }
    const bg = bump.ctx.createLinearGradient(x, 0, x + sw, 0);
    bg.addColorStop(0, '#101010'); bg.addColorStop(0.5, '#f2f2f2'); bg.addColorStop(1, '#101010');
    bump.ctx.fillStyle = bg; bump.ctx.fillRect(x, 0, sw, 512);
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    bumpMap: finalizeTexture(bump.c, repeatX, repeatY, THREE.NoColorSpace),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 4.2), repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.68), repeatX, repeatY, THREE.NoColorSpace),
  };
}

export function createWoodFloorPBR(repeatX = 4, repeatY = 4) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rng = makeRng(73);
  diff.ctx.fillStyle = '#b98f63'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#c8c8c8'; bump.ctx.fillRect(0, 0, 512, 512);
  const rows = 8; const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 128 + (r % 3 === 0 ? 64 : 0);
    for (let col = -1; col < 3; col++) {
      const px = col * 256 + offset; const py = r * rh;
      const tone = (rng() - 0.5) * 32;
      diff.ctx.fillStyle = `rgb(${Math.min(255, Math.max(0, 184 + tone)) | 0},${Math.min(255, Math.max(0, 144 + tone * 0.8)) | 0},${Math.min(255, Math.max(0, 99 + tone * 0.6)) | 0})`;
      diff.ctx.fillRect(px, py, 256, rh);
      for (let s = 0; s < 22; s++) { diff.ctx.fillStyle = `rgba(82,52,26,${0.04 + rng() * 0.1})`; diff.ctx.fillRect(px, py + rng() * rh, 256, 1 + rng() * 1.4); }
      diff.ctx.strokeStyle = 'rgba(64,42,22,0.42)'; diff.ctx.lineWidth = 1.6; diff.ctx.strokeRect(px, py, 256, rh);
      bump.ctx.strokeStyle = '#1f1f1f'; bump.ctx.lineWidth = 2.6; bump.ctx.strokeRect(px, py, 256, rh);
    }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    bumpMap: finalizeTexture(bump.c, repeatX, repeatY, THREE.NoColorSpace),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.4), repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.5), repeatX, repeatY, THREE.NoColorSpace),
  };
}

export function createBrushedMetalRoughness(repeatX = 2, repeatY = 2) {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#505050'; ctx.fillRect(0, 0, 256, 256);
  const rng = makeRng(88);
  for (let y = 0; y < 256; y++) { const v = 55 + Math.floor(rng() * 52); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(0, y, 256, 1); }
  return finalizeTexture(c, repeatX, repeatY, THREE.NoColorSpace);
}

export function createDeckPBR(repeatX = 2, repeatY = 5) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rng = makeRng(61);
  const planks = 12; const pw = 512 / planks;
  diff.ctx.fillStyle = '#735034'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#d0d0d0'; bump.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < planks; i++) {
    const shade = (rng() - 0.5) * 24;
    diff.ctx.fillStyle = `rgb(${(132 + shade) | 0},${(92 + shade * 0.8) | 0},${(60 + shade * 0.5) | 0})`;
    diff.ctx.fillRect(i * pw + 2, 0, pw - 4, 512);
    diff.ctx.fillStyle = '#24180f'; diff.ctx.fillRect(i * pw, 0, 3.2, 512);
    bump.ctx.fillStyle = '#141414'; bump.ctx.fillRect(i * pw, 0, 4, 512);
    for (let s = 0; s < 16; s++) { diff.ctx.fillStyle = 'rgba(40,24,14,0.16)'; diff.ctx.fillRect(i * pw + 3 + rng() * (pw - 6), rng() * 512, 1.3, 45); }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    bumpMap: finalizeTexture(bump.c, repeatX, repeatY, THREE.NoColorSpace),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 3.0), repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.62), repeatX, repeatY, THREE.NoColorSpace),
  };
}

export function createFabricPBR(repeatX = 6, repeatY = 6) {
  const diff = makeCanvas(256, 256);
  const bump = makeCanvas(256, 256);
  const rng = makeRng(99);
  diff.ctx.fillStyle = '#f2f2f2'; diff.ctx.fillRect(0, 0, 256, 256);
  bump.ctx.fillStyle = '#808080'; bump.ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      const weave = ((x + y) % 6 === 0) ? 238 : 212;
      const v = Math.min(255, Math.max(175, weave + Math.floor(rng() * 20 - 10)));
      diff.ctx.fillStyle = `rgb(${v},${v},${v})`; diff.ctx.fillRect(x, y, 2.5, 2.5);
      bump.ctx.fillStyle = `rgb(${v},${v},${v})`; bump.ctx.fillRect(x, y, 2.5, 2.5);
    }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    bumpMap: finalizeTexture(bump.c, repeatX, repeatY, THREE.NoColorSpace),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.6), repeatX, repeatY, THREE.NoColorSpace),
  };
}

export function createRugTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  const rng = makeRng(12);
  ctx.fillStyle = '#eae3d6'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) { ctx.fillStyle = `rgba(116,102,86,${0.03 + rng() * 0.06})`; ctx.fillRect(rng() * 512, rng() * 512, 2, 2); }
  ctx.strokeStyle = '#9c8668'; ctx.lineWidth = 10; ctx.strokeRect(26, 26, 460, 460);
  ctx.strokeStyle = '#c4b397'; ctx.lineWidth = 3; ctx.strokeRect(50, 50, 412, 412);
  ctx.strokeStyle = 'rgba(130,114,90,0.34)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(256, 92); ctx.lineTo(420, 256); ctx.lineTo(256, 420); ctx.lineTo(92, 256); ctx.closePath(); ctx.stroke();
  return finalizeTexture(c, 1, 1);
}

export function createPlazaPBR(repeatX = 12, repeatY = 12) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rng = makeRng(51);
  diff.ctx.fillStyle = '#bbb4aa'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#dcdcdc'; bump.ctx.fillRect(0, 0, 512, 512);
  const grid = 4; const s = 512 / grid;
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const base = 176 + Math.floor(rng() * 22 - 11);
      diff.ctx.fillStyle = `rgb(${base + 5},${base},${base - 6})`; diff.ctx.fillRect(gx * s + 2, gy * s + 2, s - 4, s - 4);
      diff.ctx.strokeStyle = 'rgba(84,80,74,0.42)'; diff.ctx.lineWidth = 2.5; diff.ctx.strokeRect(gx * s, gy * s, s, s);
      bump.ctx.strokeStyle = '#333333'; bump.ctx.lineWidth = 4; bump.ctx.strokeRect(gx * s, gy * s, s, s);
    }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    bumpMap: finalizeTexture(bump.c, repeatX, repeatY, THREE.NoColorSpace),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.4), repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.52), repeatX, repeatY, THREE.NoColorSpace),
  };
}

export function createSkylineWindowTextures(seed = 1, litProb = 0.42) {
  const w = 256; const h = 512;
  const diff = makeCanvas(w, h); const emis = makeCanvas(w, h);
  const rng = makeRng(seed * 1337);
  diff.ctx.fillStyle = '#2b3d4e'; diff.ctx.fillRect(0, 0, w, h);
  emis.ctx.fillStyle = '#000000'; emis.ctx.fillRect(0, 0, w, h);
  const cols = 8; const rows = 26; const cw = w / cols; const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    if (r === 12 || r === 24) { diff.ctx.fillStyle = '#1b242d'; diff.ctx.fillRect(0, r * rh, w, rh); continue; }
    for (let c = 0; c < cols; c++) {
      diff.ctx.fillStyle = rng() > 0.5 ? '#4c6880' : '#385167';
      diff.ctx.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 6);
      if (rng() < litProb) {
        const b = 0.48 + rng() * 0.52;
        const warm = rng() < 0.78;
        emis.ctx.fillStyle = warm ? `rgb(${Math.floor(255 * b)},${Math.floor(198 * b)},${Math.floor(118 * b)})` : `rgb(${Math.floor(188 * b)},${Math.floor(218 * b)},${Math.floor(255 * b)})`;
        emis.ctx.fillRect(c * cw + 4, r * rh + 4, cw - 8, rh - 8);
      }
    }
    diff.ctx.fillStyle = '#1b2530'; diff.ctx.fillRect(0, r * rh, w, 2.5);
  }
  return { map: finalizeTexture(diff.c, 1, 1), emissiveMap: finalizeTexture(emis.c, 1, 1) };
}

// Ultra-detailed luxury night apartment curtain-wall texture (warm 2700K rooms, curtains, ceilings, sofa silhouettes!)
export function createTowerCurtainTextures() {
  const w = 1024; const h = 1024;
  const diff = makeCanvas(w, h);
  const emis = makeCanvas(w, h);
  const rng = makeRng(2026);

  diff.ctx.fillStyle = '#181e27';
  diff.ctx.fillRect(0, 0, w, h);
  emis.ctx.fillStyle = '#000000';
  emis.ctx.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 10;
  const cw = w / cols;
  const rh = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * rh;
      const litChance = rng();
      const isLit = litChance < 0.78;
      const warmHue = rng() < 0.85;
      const bright = isLit ? (0.48 + rng() * 0.52) : 0.08;

      // Dark bronze mullion glass backing
      diff.ctx.fillStyle = '#1f2834';
      diff.ctx.fillRect(x + 4, y + 6, cw - 8, rh - 12);

      if (isLit) {
        // Rich architectural interior gradient (warm ceiling cove wash fading to cozy floor)
        const g = emis.ctx.createLinearGradient(x, y + 8, x, y + rh - 8);
        if (warmHue) {
          g.addColorStop(0.0, `rgba(255, 224, 162, ${bright})`);
          g.addColorStop(0.25, `rgba(248, 198, 122, ${bright * 0.92})`);
          g.addColorStop(0.75, `rgba(182, 130, 74, ${bright * 0.65})`);
          g.addColorStop(1.0, `rgba(74, 52, 32, ${bright * 0.45})`);
        } else {
          g.addColorStop(0.0, `rgba(195, 220, 255, ${bright * 0.7})`);
          g.addColorStop(1.0, `rgba(60, 82, 118, ${bright * 0.4})`);
        }
        emis.ctx.fillStyle = g;
        emis.ctx.fillRect(x + 7, y + 10, cw - 14, rh - 18);

        // Diff albedo also picks up warm room tint so daytime/dusk looks rich
        diff.ctx.fillStyle = g;
        diff.ctx.fillRect(x + 7, y + 10, cw - 14, rh - 18);

        // Interior drapery edges
        emis.ctx.fillStyle = `rgba(38, 28, 20, ${0.42 + rng() * 0.25})`;
        const drW = 14 + rng() * 14;
        emis.ctx.fillRect(x + 7, y + 10, drW, rh - 18);
        emis.ctx.fillRect(x + cw - 7 - drW, y + 10, drW, rh - 18);

        // Subtle living room sofa / table / ceiling downlight silhouette
        emis.ctx.fillStyle = 'rgba(28, 20, 14, 0.52)';
        const sofX = x + 28 + rng() * 24;
        emis.ctx.fillRect(sofX, y + rh - 34, 62 + rng() * 26, 18);
        // Subtle recessed pendant/downlights along ceiling
        emis.ctx.fillStyle = `rgba(255, 246, 214, ${Math.min(1, bright + 0.2)})`;
        for (let d = 0; d < 3; d++) {
          emis.ctx.beginPath();
          emis.ctx.arc(x + 34 + d * (cw - 68) / 2, y + 18, 4.5, 0, Math.PI * 2);
          emis.ctx.fill();
        }
      } else {
        // Reflective cool night glass reflection
        const rg = diff.ctx.createLinearGradient(x, y, x + cw, y + rh);
        rg.addColorStop(0, '#2a394c');
        rg.addColorStop(1, '#121922');
        diff.ctx.fillStyle = rg;
        diff.ctx.fillRect(x + 7, y + 10, cw - 14, rh - 18);
      }

      // Crisp dark bronze vertical mullions subdividing each panoramic bay
      diff.ctx.fillStyle = '#181c22';
      emis.ctx.fillStyle = '#000000';
      for (let m = 1; m <= 3; m++) {
        const mx = x + (m / 4) * cw;
        diff.ctx.fillRect(mx - 2, y + 6, 4, rh - 12);
        emis.ctx.fillRect(mx - 2, y + 6, 4, rh - 12);
      }
      // Subtle horizontal transom
      diff.ctx.fillRect(x + 4, y + rh * 0.26, cw - 8, 2.5);
    }
    // Thick architectural bronze-champagne spandrel floor slab band
    diff.ctx.fillStyle = '#4e4235';
    diff.ctx.fillRect(0, r * rh, w, 9);
    emis.ctx.fillStyle = '#000000';
    emis.ctx.fillRect(0, r * rh, w, 10);
  }

  return { map: finalizeTexture(diff.c, 1, 1), emissiveMap: finalizeTexture(emis.c, 1, 1) };
}

export function createSignTexture(title = 'SKYLINE HOMES', subtitle = 'WORLI  •  MUMBAI', bg = '#151b22', fg = '#eedab4') {
  const { c, ctx } = makeCanvas(1024, 256);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = 'rgba(205,168,102,0.65)'; ctx.lineWidth = 4; ctx.strokeRect(18, 18, 988, 220);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '600 84px Georgia, "Times New Roman", serif'; ctx.fillText(title, 512, 108);
  ctx.fillStyle = '#c9a667'; ctx.font = '500 28px "Segoe UI", system-ui, sans-serif'; ctx.fillText(subtitle, 512, 184);
  return finalizeTexture(c, 1, 1);
}

export function createArtworkTexture(variant = 0) {
  const { c, ctx } = makeCanvas(512, 384);
  if (variant === 0) {
    const sky = ctx.createLinearGradient(0, 0, 0, 384);
    sky.addColorStop(0, '#142f44'); sky.addColorStop(0.46, '#d99866'); sky.addColorStop(0.62, '#f6d49e'); sky.addColorStop(0.64, '#164561'); sky.addColorStop(1, '#092030');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 384);
    ctx.beginPath(); ctx.arc(256, 176, 52, 0, Math.PI * 2); ctx.fillStyle = '#fce7bd'; ctx.fill();
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = `rgba(248,214,152,${0.14 + (22 - i) * 0.022})`;
      const w = 140 - i * 4.5 + Math.sin(i * 1.4) * 22;
      ctx.fillRect(256 - w / 2, 246 + i * 6, w, 2.8);
    }
  } else {
    ctx.fillStyle = '#f2ede4'; ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#1e3549'; ctx.beginPath(); ctx.arc(170, 224, 118, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c5a265'; ctx.fillRect(248, 70, 162, 236);
    ctx.fillStyle = '#e7decb'; ctx.beginPath(); ctx.arc(328, 188, 58, 0, Math.PI * 2); ctx.fill();
  }
  return finalizeTexture(c, 1, 1);
}

export function createQuartzTexture() {
  const { c, ctx } = makeCanvas(512, 256);
  const rng = makeRng(77);
  ctx.fillStyle = '#f5f2ec'; ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 16; i++) {
    ctx.beginPath(); ctx.strokeStyle = i % 3 === 0 ? 'rgba(182,156,112,0.2)' : 'rgba(136,132,124,0.16)'; ctx.lineWidth = 1.6;
    let x = rng() * 512; let y = rng() * 256; ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) { x += 45 + rng() * 25; y += (rng() - 0.5) * 40; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  return finalizeTexture(c, 2, 1);
}

export function createTVScreenTexture() {
  const { c, ctx } = makeCanvas(512, 288);
  const g = ctx.createLinearGradient(0, 0, 0, 288);
  g.addColorStop(0, '#0f273b'); g.addColorStop(0.55, '#d6976c'); g.addColorStop(0.7, '#183e56'); g.addColorStop(1, '#091826');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 288);
  ctx.fillStyle = '#fce5b8'; ctx.beginPath(); ctx.arc(256, 148, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.font = '500 18px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('SKYLINE  HOMES  •  WORLI', 256, 250);
  return finalizeTexture(c, 1, 1);
}

export function createCurtainTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const folds = 8; const fw = 256 / folds;
  for (let i = 0; i < folds; i++) {
    const x = i * fw;
    const g = ctx.createLinearGradient(x, 0, x + fw, 0);
    g.addColorStop(0, '#cfc7ba'); g.addColorStop(0.45, '#f2ede3'); g.addColorStop(0.85, '#ddd5c7'); g.addColorStop(1, '#bfb6a8');
    ctx.fillStyle = g; ctx.fillRect(x, 0, fw, 256);
  }
  return finalizeTexture(c, 1, 1);
}

// Realistic multi-lane asphalt road texture (tarmac grain, wear tracks, dashed white lane dividers, shoulder lines)
export function createAsphaltRoadTexture(repeatX = 1, repeatY = 12, lanes = 4) {
  const w = 512; const h = 512;
  const diff = makeCanvas(w, h);
  const bump = makeCanvas(w, h);
  const rng = makeRng(314);

  diff.ctx.fillStyle = '#2d3136';
  diff.ctx.fillRect(0, 0, w, h);
  bump.ctx.fillStyle = '#7a7a7a';
  bump.ctx.fillRect(0, 0, w, h);

  // Fine asphalt mineral aggregate sparkle
  for (let i = 0; i < 18000; i++) {
    const x = rng() * w; const y = rng() * h;
    const v = 30 + Math.floor(rng() * 38);
    diff.ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    diff.ctx.fillRect(x, y, 2, 2);
    const bv = 80 + Math.floor(rng() * 95);
    bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bump.ctx.fillRect(x, y, 2, 2);
  }

  // Subtle dark tire wear tracks along each lane
  for (let l = 0; l < lanes; l++) {
    const lx = ((l + 0.5) / lanes) * w;
    for (const off of [-22, 22]) {
      diff.ctx.fillStyle = 'rgba(18, 20, 22, 0.24)';
      diff.ctx.fillRect(lx + off - 9, 0, 18, h);
    }
  }

  // Crisp outer edge shoulder lines
  diff.ctx.fillStyle = 'rgba(235, 232, 224, 0.85)';
  diff.ctx.fillRect(14, 0, 8, h);
  diff.ctx.fillRect(w - 22, 0, 8, h);

  // Double amber center median line
  diff.ctx.fillStyle = 'rgba(232, 178, 66, 0.88)';
  diff.ctx.fillRect(w / 2 - 9, 0, 6, h);
  diff.ctx.fillRect(w / 2 + 3, 0, 6, h);

  // Dashed white lane dividers
  diff.ctx.fillStyle = 'rgba(235, 232, 224, 0.82)';
  if (lanes >= 4) {
    for (const dx of [w * 0.25, w * 0.75]) {
      for (let y = 20; y < h; y += 128) {
        diff.ctx.fillRect(dx - 3, y, 6, 62);
      }
    }
  }

  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    bumpMap: finalizeTexture(bump.c, repeatX, repeatY, THREE.NoColorSpace),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.2), repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Crisp concrete sidewalk paving texture
export function createSidewalkTexture(repeatX = 1, repeatY = 22) {
  const { c, ctx } = makeCanvas(256, 256);
  const rng = makeRng(411);
  ctx.fillStyle = '#aba69e';
  ctx.fillRect(0, 0, 256, 256);
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 2; gx++) {
      const base = 158 + Math.floor(rng() * 22);
      ctx.fillStyle = `rgb(${base + 3},${base},${base - 5})`;
      ctx.fillRect(gx * 128 + 2, gy * 64 + 2, 124, 60);
      ctx.strokeStyle = 'rgba(72, 68, 62, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx * 128, gy * 64, 128, 64);
    }
  }
  return finalizeTexture(c, repeatX, repeatY);
}

// High-resolution irregular Mumbai high-rise window texture (mostly dark glass + realistic scattered clusters!)
export function createMumbaiHighriseTextures(seed = 1) {
  const w = 512; const h = 1024;
  const diff = makeCanvas(w, h);
  const emis = makeCanvas(w, h);
  const rough = makeCanvas(w, h);
  const rng = makeRng(seed * 2741);

  diff.ctx.fillStyle = '#121822'; diff.ctx.fillRect(0, 0, w, h);
  emis.ctx.fillStyle = '#000000'; emis.ctx.fillRect(0, 0, w, h);
  rough.ctx.fillStyle = '#1f1f1f'; rough.ctx.fillRect(0, 0, w, h); // Glossy dark glass

  const cols = 10; const rows = 30;
  const cw = w / cols; const rh = h / rows;

  for (let r = 0; r < rows; r++) {
    // Occasional dark mechanical floor
    if (r === 14 || r === 28) {
      diff.ctx.fillStyle = '#0e131b'; diff.ctx.fillRect(0, r * rh, w, rh);
      rough.ctx.fillStyle = '#b8b8b8'; rough.ctx.fillRect(0, r * rh, w, rh);
      continue;
    }
    // Natural floor occupancy variation (some floors busier, many quiet!)
    const floorActivity = rng() < 0.28 ? 0.45 : (rng() < 0.6 ? 0.2 : 0.07);
    for (let c = 0; c < cols; c++) {
      const x = c * cw; const y = r * rh;
      // Glass tint variation
      const baseB = 22 + Math.floor(rng() * 18);
      diff.ctx.fillStyle = `rgb(${baseB},${baseB + 6},${baseB + 14})`;
      diff.ctx.fillRect(x + 3, y + 4, cw - 6, rh - 8);

      if (rng() < floorActivity) {
        const type = rng();
        const b = 0.4 + rng() * 0.52;
        if (type < 0.55) {
          emis.ctx.fillStyle = `rgba(255, 207, 135, ${b})`; // Warm amber apartment
        } else if (type < 0.85) {
          emis.ctx.fillStyle = `rgba(255, 232, 194, ${b * 0.9})`; // Warm cream room
        } else {
          emis.ctx.fillStyle = `rgba(186, 214, 255, ${b * 0.72})`; // Occasional cool office
        }
        emis.ctx.fillRect(x + 4, y + 5, cw - 8, rh - 10);
        // Subtle curtain / interior partition line
        emis.ctx.fillStyle = 'rgba(12, 10, 8, 0.42)';
        emis.ctx.fillRect(x + cw * (0.28 + rng() * 0.35), y + 5, 3, rh - 10);
      }
      // Subtle balcony horizontal rail shadow
      diff.ctx.fillStyle = '#0c1016';
      diff.ctx.fillRect(x, y + rh - 5, cw, 4);
    }
    // Concrete/aluminum floor spandrel
    diff.ctx.fillStyle = '#1b2029'; diff.ctx.fillRect(0, r * rh, w, 4);
    rough.ctx.fillStyle = '#a0a0a0'; rough.ctx.fillRect(0, r * rh, w, 4);
  }
  return {
    map: finalizeTexture(diff.c, 1, 1),
    emissiveMap: finalizeTexture(emis.c, 1, 1),
    roughnessMap: finalizeTexture(rough.c, 1, 1, THREE.NoColorSpace),
  };
}

// Alpha-mapped realistic feathered palm frond texture (no flat spiky polygons!)
export function createPalmFrondTexture() {
  const w = 256; const h = 512;
  const diff = makeCanvas(w, h);
  diff.ctx.clearRect(0, 0, w, h);

  // Central tapered rachis stem
  diff.ctx.strokeStyle = '#3b572d';
  diff.ctx.lineWidth = 7;
  diff.ctx.beginPath();
  diff.ctx.moveTo(w / 2, h);
  diff.ctx.lineTo(w / 2, 12);
  diff.ctx.stroke();

  // Dense arching feathered leaflets on both sides
  const pairs = 28;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = h - 22 - t * (h - 46);
    const span = Math.sin(t * Math.PI * 0.92 + 0.12) * 116 + 10;
    for (const side of [-1, 1]) {
      const g = diff.ctx.createLinearGradient(w / 2, y, w / 2 + side * span, y - 28);
      g.addColorStop(0, '#1f4423');
      g.addColorStop(0.55, '#2d5c30');
      g.addColorStop(1, '#44783c');
      diff.ctx.fillStyle = g;
      diff.ctx.beginPath();
      diff.ctx.moveTo(w / 2, y + 3);
      diff.ctx.quadraticCurveTo(w / 2 + side * span * 0.55, y - 18, w / 2 + side * span, y - 34 + t * 18);
      diff.ctx.quadraticCurveTo(w / 2 + side * span * 0.55, y - 2, w / 2, y - 6);
      diff.ctx.closePath();
      diff.ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(diff.c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Subtle damp asphalt/paver roughness map (soft natural sheen, never a glossy mirror!)
export function createWetRoughnessTexture(repeatX = 2, repeatY = 8) {
  const size = 512;
  const { c, ctx } = makeCanvas(size, size);
  const rng = makeRng(821);
  ctx.fillStyle = '#cfcfcf'; // realistic matte tarmac base (~0.81 roughness)
  ctx.fillRect(0, 0, size, size);
  // Soft lightly-damp variation patches (~0.48-0.65 roughness, diffused light sheen only!)
  for (let i = 0; i < 36; i++) {
    const gx = rng() * size; const gy = rng() * size; const rad = 32 + rng() * 88;
    const g = ctx.createRadialGradient(gx, gy, 5, gx, gy, rad);
    g.addColorStop(0, 'rgba(122, 122, 122, 0.72)');
    g.addColorStop(0.6, 'rgba(155, 155, 155, 0.4)');
    g.addColorStop(1, 'rgba(207, 207, 207, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return finalizeTexture(c, repeatX, repeatY, THREE.NoColorSpace);
}

// Painted black-and-yellow Mumbai-style curb texture
export function createMumbaiCurbTexture(repeatX = 18) {
  const { c, ctx } = makeCanvas(256, 64);
  ctx.fillStyle = '#1d2024'; ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#d4a62a'; ctx.fillRect(128, 0, 128, 64);
  return finalizeTexture(c, repeatX, 1);
}

// Soft radial ground contact shadow texture for parked & moving cars
export function createContactShadowTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 22, 128, 128, 120);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// High-res zebra crosswalk canvas
export function createCrosswalkTexture() {
  const { c, ctx } = makeCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(236, 232, 224, 0.86)';
  for (let x = 22; x < 490; x += 56) {
    ctx.fillRect(x, 8, 32, 112);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Art Deco dark emerald-green marble with subtle gold & white veins (for the Reel's signature lobby walls!)
export function createEmeraldMarbleTexture(repeatX = 2, repeatY = 1) {
  const { c, ctx } = makeCanvas(512, 512);
  const rng = makeRng(612);
  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#0a3326');
  bg.addColorStop(0.5, '#0f4735');
  bg.addColorStop(1, '#08291e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 36; i++) {
    ctx.beginPath();
    let x = rng() * 512; let y = rng() * 512; ctx.moveTo(x, y);
    const gold = i % 3 === 0;
    ctx.strokeStyle = gold ? `rgba(214, 174, 96, ${0.14 + rng() * 0.22})` : `rgba(182, 224, 206, ${0.08 + rng() * 0.14})`;
    ctx.lineWidth = gold ? (1 + rng() * 1.8) : (0.8 + rng() * 2.4);
    for (let s = 0; s < 12; s++) {
      x += (rng() - 0.35) * 80; y += (rng() - 0.45) * 52;
      ctx.quadraticCurveTo(x + (rng() - 0.5) * 28, y + (rng() - 0.5) * 22, x, y);
    }
    ctx.stroke();
  }
  return finalizeTexture(c, repeatX, repeatY);
}

// Art Deco gold sunburst arch plaque behind Tara's reception desk
export function createSunburstArchTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#0b382a'; ctx.fillRect(0, 0, 512, 512);
  const cx = 256; const cy = 440;
  for (let i = 0; i < 20; i++) {
    const a = Math.PI + (i / 19) * Math.PI;
    ctx.strokeStyle = i % 2 === 0 ? '#dfc07b' : '#b89046';
    ctx.lineWidth = i % 2 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 430, cy + Math.sin(a) * 430);
    ctx.stroke();
  }
  for (const r of [90, 165, 240, 315]) {
    ctx.strokeStyle = '#d4af64'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#0b382a';
  ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e5c682'; ctx.lineWidth = 4; ctx.stroke();
  return finalizeTexture(c, 1, 1);
}

// Curved multi-color coastal arch area rug (exact motif from the Reel's living room!)
export function createArchRugTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#ede6d9'; ctx.fillRect(0, 0, 512, 512);
  const rings = [
    { r: 240, col: '#c79b52' },
    { r: 196, col: '#1f6f6d' },
    { r: 152, col: '#df8c2c' },
    { r: 108, col: '#ede6d9' },
    { r: 68, col: '#2d4b5a' },
  ];
  for (const ring of rings) {
    ctx.fillStyle = ring.col;
    ctx.beginPath();
    ctx.arc(256, 460, ring.r, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, 1, 1);
}

// Patterned coastal Moroccan/Mumbai balcony floor tiles
export function createBalconyTileTexture(repeatX = 3, repeatY = 8) {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#ece6da'; ctx.fillRect(0, 0, 256, 256);
  const drawTile = (ox, oy) => {
    ctx.strokeStyle = '#c4bab0'; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, 128, 128);
    ctx.fillStyle = '#2c5f6e';
    ctx.beginPath();
    ctx.moveTo(ox + 64, oy + 14); ctx.lineTo(ox + 114, oy + 64); ctx.lineTo(ox + 64, oy + 114); ctx.lineTo(ox + 14, oy + 64);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d4a353';
    ctx.beginPath(); ctx.arc(ox + 64, oy + 64, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ece6da';
    ctx.beginPath(); ctx.arc(ox + 64, oy + 64, 8, 0, Math.PI * 2); ctx.fill();
  };
  drawTile(0, 0); drawTile(128, 0); drawTile(0, 128); drawTile(128, 128);
  return finalizeTexture(c, repeatX, repeatY);
}

// Crisp concrete cladding PBR for building bases & viaducts
export function createConcreteCladdingPBR(repeatX = 4, repeatY = 2) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rng = makeRng(521);
  diff.ctx.fillStyle = '#a8a59e';
  diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#888888';
  bump.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const v = 135 + Math.floor(rng() * 55);
    const x = rng() * 512; const y = rng() * 512;
    diff.ctx.fillStyle = `rgba(${v},${v - 2},${v - 5},0.22)`;
    diff.ctx.fillRect(x, y, 2, 2);
    bump.ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
    bump.ctx.fillRect(x, y, 2, 2);
  }
  diff.ctx.strokeStyle = 'rgba(72,70,66,0.34)';
  bump.ctx.strokeStyle = '#303030';
  diff.ctx.lineWidth = 2; bump.ctx.lineWidth = 3;
  for (const pos of [0, 256]) {
    diff.ctx.beginPath(); diff.ctx.moveTo(0, pos); diff.ctx.lineTo(512, pos); diff.ctx.moveTo(pos, 0); diff.ctx.lineTo(pos, 512); diff.ctx.stroke();
    bump.ctx.beginPath(); bump.ctx.moveTo(0, pos); bump.ctx.lineTo(512, pos); bump.ctx.moveTo(pos, 0); bump.ctx.lineTo(pos, 512); bump.ctx.stroke();
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    bumpMap: finalizeTexture(bump.c, repeatX, repeatY, THREE.NoColorSpace),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.5), repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.45), repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Lush manicured park grass PBR (varied turf blades, natural patches, normal & roughness!)
export function createGrassPBR(repeatX = 12, repeatY = 12) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rough = makeCanvas(512, 512);
  const rng = makeRng(905);
  diff.ctx.fillStyle = '#2d5a32'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#707070'; bump.ctx.fillRect(0, 0, 512, 512);
  rough.ctx.fillStyle = '#e0e0e0'; rough.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 42; i++) {
    const gx = rng() * 512; const gy = rng() * 512; const rad = 28 + rng() * 64;
    const g = diff.ctx.createRadialGradient(gx, gy, 4, gx, gy, rad);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(62, 108, 48, 0.35)' : 'rgba(28, 66, 32, 0.35)');
    g.addColorStop(1, 'rgba(45, 90, 50, 0)');
    diff.ctx.fillStyle = g; diff.ctx.fillRect(0, 0, 512, 512);
  }
  for (let i = 0; i < 9500; i++) {
    const x = rng() * 512; const y = rng() * 512;
    const gCol = 74 + Math.floor(rng() * 56);
    diff.ctx.fillStyle = `rgb(${Math.floor(gCol * 0.48)},${gCol},${Math.floor(gCol * 0.42)})`;
    diff.ctx.fillRect(x, y, 2, 3 + rng() * 3);
    const bv = 90 + Math.floor(rng() * 145);
    bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bump.ctx.fillRect(x, y, 2, 3);
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.8), repeatX, repeatY, THREE.NoColorSpace),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
    bumpMap: finalizeTexture(bump.c, repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Luxury dark Nero Galaxy/Marquina granite PBR for modular kitchen countertops
export function createGranitePBR(repeatX = 2, repeatY = 2) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rough = makeCanvas(512, 512);
  const rng = makeRng(712);
  diff.ctx.fillStyle = '#181a1e'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#909090'; bump.ctx.fillRect(0, 0, 512, 512);
  rough.ctx.fillStyle = '#383838'; rough.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = rng() * 512; const y = rng() * 512;
    const fleck = rng();
    if (fleck < 0.08) {
      diff.ctx.fillStyle = 'rgba(218, 192, 146, 0.55)';
      rough.ctx.fillStyle = '#121212';
    } else if (fleck < 0.35) {
      const v = 55 + Math.floor(rng() * 48);
      diff.ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
      rough.ctx.fillStyle = '#4a4a4a';
    } else {
      const v = 16 + Math.floor(rng() * 24);
      diff.ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      rough.ctx.fillStyle = '#343434';
    }
    diff.ctx.fillRect(x, y, 2 + rng() * 2, 2 + rng() * 2);
    rough.ctx.fillRect(x, y, 2, 2);
    const bv = 128 + Math.floor((rng() - 0.5) * 40);
    bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`; bump.ctx.fillRect(x, y, 2, 2);
  }
  for (let i = 0; i < 8; i++) {
    diff.ctx.beginPath(); let x = rng() * 512; let y = rng() * 512; diff.ctx.moveTo(x, y);
    diff.ctx.strokeStyle = i % 2 === 0 ? 'rgba(235, 228, 214, 0.24)' : 'rgba(195, 172, 128, 0.2)';
    diff.ctx.lineWidth = 1.1;
    for (let s = 0; s < 10; s++) { x += (rng() - 0.2) * 58; y += (rng() - 0.5) * 34; diff.ctx.lineTo(x, y); }
    diff.ctx.stroke();
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 1.4), repeatX, repeatY, THREE.NoColorSpace),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Glazed ceramic subway tile backsplash PBR for the modular kitchen
export function createBacksplashTilePBR(repeatX = 4, repeatY = 2) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rough = makeCanvas(512, 512);
  const rng = makeRng(444);
  diff.ctx.fillStyle = '#c8c1b6'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#202020'; bump.ctx.fillRect(0, 0, 512, 512);
  rough.ctx.fillStyle = '#dadada'; rough.ctx.fillRect(0, 0, 512, 512);
  const rows = 8; const cols = 4; const rh = 512 / rows; const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols; c++) {
      const tx = c * cw + off + 3; const ty = r * rh + 3;
      const v = 236 + Math.floor((rng() - 0.5) * 14);
      const g = diff.ctx.createLinearGradient(tx, ty, tx, ty + rh - 6);
      g.addColorStop(0, `rgb(${v},${v - 2},${v - 7})`);
      g.addColorStop(1, `rgb(${v - 10},${v - 12},${v - 16})`);
      diff.ctx.fillStyle = g;
      diff.ctx.fillRect(tx, ty, cw - 6, rh - 6);
      bump.ctx.fillStyle = '#ededed'; bump.ctx.fillRect(tx, ty, cw - 6, rh - 6);
      rough.ctx.fillStyle = '#222222'; rough.ctx.fillRect(tx, ty, cw - 6, rh - 6);
    }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 3.0), repeatX, repeatY, THREE.NoColorSpace),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.58), repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Woven rattan/cane PBR for luxury balcony lounge chairs
export function createRattanPBR(repeatX = 3, repeatY = 3) {
  const diff = makeCanvas(256, 256);
  const bump = makeCanvas(256, 256);
  diff.ctx.fillStyle = '#5c3f26'; diff.ctx.fillRect(0, 0, 256, 256);
  bump.ctx.fillStyle = '#2a2a2a'; bump.ctx.fillRect(0, 0, 256, 256);
  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const horiz = ((x + y) / step) % 2 === 0;
      const g = horiz ? diff.ctx.createLinearGradient(x, y, x, y + step) : diff.ctx.createLinearGradient(x, y, x + step, y);
      g.addColorStop(0, '#4e331e'); g.addColorStop(0.5, '#a87d50'); g.addColorStop(1, '#422a17');
      diff.ctx.fillStyle = g;
      diff.ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      const bg = horiz ? bump.ctx.createLinearGradient(x, y, x, y + step) : bump.ctx.createLinearGradient(x, y, x + step, y);
      bg.addColorStop(0, '#444444'); bg.addColorStop(0.5, '#f0f0f0'); bg.addColorStop(1, '#444444');
      bump.ctx.fillStyle = bg;
      bump.ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 3.6), repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.55), repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Weathered outdoor teak slats for park benches
export function createParkBenchWoodPBR() {
  const diff = makeCanvas(256, 256);
  const bump = makeCanvas(256, 256);
  const rng = makeRng(331);
  diff.ctx.fillStyle = '#7e593b'; diff.ctx.fillRect(0, 0, 256, 256);
  bump.ctx.fillStyle = '#c0c0c0'; bump.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const shade = (rng() - 0.5) * 28;
    diff.ctx.fillStyle = `rgb(${124 + shade | 0},${88 + shade * 0.7 | 0},${58 + shade * 0.5 | 0})`;
    diff.ctx.fillRect(0, rng() * 256, 256, 1 + rng() * 2);
    const bv = 100 + Math.floor(rng() * 110);
    bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`; bump.ctx.fillRect(0, rng() * 256, 256, 1.5);
  }
  return {
    map: finalizeTexture(diff.c, 2, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 1.8), 2, 1, THREE.NoColorSpace),
  };
}

// Interlocking granite sidewalk/courtyard pavers PBR (map, normalMap, roughnessMap with subtle damp sheen!)
export function createInterlockingPaverPBR(repeatX = 16, repeatY = 16) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rough = makeCanvas(512, 512);
  const rng = makeRng(1103);
  diff.ctx.fillStyle = '#5c5852'; diff.ctx.fillRect(0, 0, 512, 512); // recessed sand joint
  bump.ctx.fillStyle = '#222222'; bump.ctx.fillRect(0, 0, 512, 512);
  rough.ctx.fillStyle = '#dcdcdc'; rough.ctx.fillRect(0, 0, 512, 512);
  const rows = 8; const cols = 4; const rh = 512 / rows; const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const px = c * cw + off + 3; const py = r * rh + 3;
      const base = 132 + Math.floor((rng() - 0.5) * 34);
      const warm = rng() > 0.5 ? 6 : -3;
      diff.ctx.fillStyle = `rgb(${base + warm},${base},${base - warm})`;
      diff.ctx.fillRect(px, py, cw - 6, rh - 6);
      bump.ctx.fillStyle = `rgb(${195 + Math.floor(rng() * 45)},${195 + Math.floor(rng() * 45)},${195 + Math.floor(rng() * 45)})`;
      bump.ctx.fillRect(px, py, cw - 6, rh - 6);
      const rv = 115 + Math.floor(rng() * 75);
      rough.ctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rough.ctx.fillRect(px, py, cw - 6, rh - 6);
    }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.8), repeatX, repeatY, THREE.NoColorSpace),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Rich organic soil/mulch garden bed PBR for trees & planted borders
export function createSoilMulchPBR(repeatX = 3, repeatY = 3) {
  const diff = makeCanvas(256, 256);
  const bump = makeCanvas(256, 256);
  const rough = makeCanvas(256, 256);
  const rng = makeRng(1217);
  diff.ctx.fillStyle = '#332418'; diff.ctx.fillRect(0, 0, 256, 256);
  bump.ctx.fillStyle = '#5a5a5a'; bump.ctx.fillRect(0, 0, 256, 256);
  rough.ctx.fillStyle = '#ececec'; rough.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = rng() * 256; const y = rng() * 256;
    const tone = Math.floor(rng() * 38);
    diff.ctx.fillStyle = `rgb(${54 + tone},${36 + Math.floor(tone * 0.7)},${22 + Math.floor(tone * 0.5)})`;
    diff.ctx.fillRect(x, y, 2 + rng() * 5, 1.5 + rng() * 3);
    const bv = 70 + Math.floor(rng() * 145);
    bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`; bump.ctx.fillRect(x, y, 3, 2);
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 3.0), repeatX, repeatY, THREE.NoColorSpace),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Yellow tactile dot-strip paving for crosswalk edges & civic entrances
export function createTactilePavingTexture(repeatX = 4, repeatY = 1) {
  const { c, ctx } = makeCanvas(256, 128);
  ctx.fillStyle = '#d4a62c'; ctx.fillRect(0, 0, 256, 128);
  for (let y = 16; y < 128; y += 28) {
    for (let x = 16; x < 256; x += 28) {
      ctx.fillStyle = '#b58a1c'; ctx.beginPath(); ctx.arc(x + 2, y + 2, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ecc550'; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  return finalizeTexture(c, repeatX, repeatY);
}

// Clean civic ashlar stone PBR for Police Station & Hospital podium walls
export function createCivicStonePBR(repeatX = 3, repeatY = 2) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rng = makeRng(1409);
  diff.ctx.fillStyle = '#d8d2c6'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#d8d8d8'; bump.ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    const off = ((y / 64) % 2) * 64;
    for (let x = -64; x < 512; x += 128) {
      const sh = Math.floor((rng() - 0.5) * 16);
      diff.ctx.fillStyle = `rgb(${214 + sh},${208 + sh},${196 + sh})`;
      diff.ctx.fillRect(x + off + 2, y + 2, 124, 60);
      diff.ctx.strokeStyle = 'rgba(110,104,96,0.45)'; diff.ctx.lineWidth = 2; diff.ctx.strokeRect(x + off, y, 128, 64);
      bump.ctx.strokeStyle = '#383838'; bump.ctx.lineWidth = 3; bump.ctx.strokeRect(x + off, y, 128, 64);
    }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.2), repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Crisp backlit Hospital + glowing red/blue medical cross sign
export function createHospitalCrossSign(title = 'CITY HOSPITAL') {
  const { c, ctx } = makeCanvas(1024, 256);
  ctx.fillStyle = '#0e2236'; ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#3ca4e6'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 1004, 236);
  // Crisp medical cross
  ctx.fillStyle = '#e53935';
  ctx.fillRect(88, 64, 46, 128);
  ctx.fillRect(47, 105, 128, 46);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '700 84px "Segoe UI", system-ui, sans-serif'; ctx.fillText(title, 210, 128);
  return finalizeTexture(c, 1, 1);
}

// Crisp backlit civic/transit signage (POLICE STATION, METRO)
export function createLandmarkSign(title, subtitle = '', bg = '#0f2342', border = '#6aa8f8', fg = '#f7f9fc') {
  const { c, ctx } = makeCanvas(1024, 256);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = border; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 1004, 236);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 86px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(title, 512, subtitle ? 104 : 132);
  if (subtitle) {
    ctx.fillStyle = border; ctx.font = '600 32px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(subtitle, 512, 184);
  }
  return finalizeTexture(c, 1, 1);
}

// Matte Venetian Plaster / Eggshell Wall Paint PBR (roughness: 0.85, subtle trowel micro-texture — NEVER flat #ffffff!)
export function createVenetianPlasterPBR(repeatX = 3, repeatY = 2) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rough = makeCanvas(512, 512);
  const rng = makeRng(2111);
  diff.ctx.fillStyle = '#ddd6ca'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#808080'; bump.ctx.fillRect(0, 0, 512, 512);
  rough.ctx.fillStyle = '#dadada'; rough.ctx.fillRect(0, 0, 512, 512); // ~0.85 matte plaster
  for (let i = 0; i < 65; i++) {
    const x = rng() * 512; const y = rng() * 512; const r = 24 + rng() * 76;
    const g = diff.ctx.createRadialGradient(x, y, 4, x, y, r);
    const v = rng() > 0.5 ? 'rgba(236, 230, 220, 0.28)' : 'rgba(198, 188, 174, 0.28)';
    g.addColorStop(0, v); g.addColorStop(1, 'rgba(221,214,202,0)');
    diff.ctx.fillStyle = g; diff.ctx.fillRect(0, 0, 512, 512);
    const bv = rng() > 0.5 ? 168 : 96;
    bump.ctx.fillStyle = `rgba(${bv},${bv},${bv},0.16)`;
    bump.ctx.beginPath(); bump.ctx.arc(x, y, r * 0.65, 0, Math.PI * 2); bump.ctx.fill();
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 1.35), repeatX, repeatY, THREE.NoColorSpace),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Dramatic Italian Statuario Marble PBR (roughnessMap varying cleanly 0.12-0.28 for realistic glare!)
export function createStatuarioMarblePBR(repeatX = 4, repeatY = 3) {
  const diff = makeCanvas(1024, 1024);
  const rough = makeCanvas(1024, 1024);
  const bump = makeCanvas(1024, 1024);
  const rng = makeRng(2237);
  diff.ctx.fillStyle = '#ece8e1'; diff.ctx.fillRect(0, 0, 1024, 1024);
  rough.ctx.fillStyle = '#282828'; rough.ctx.fillRect(0, 0, 1024, 1024); // ~0.16 polished base
  bump.ctx.fillStyle = '#e0e0e0'; bump.ctx.fillRect(0, 0, 1024, 1024);
  // Subtle large slab seams
  diff.ctx.strokeStyle = 'rgba(130, 126, 120, 0.35)'; diff.ctx.lineWidth = 3;
  rough.ctx.strokeStyle = '#707070'; rough.ctx.lineWidth = 4;
  bump.ctx.strokeStyle = '#383838'; bump.ctx.lineWidth = 4;
  for (const p of [0, 512]) {
    diff.ctx.beginPath(); diff.ctx.moveTo(p, 0); diff.ctx.lineTo(p, 1024); diff.ctx.moveTo(0, p); diff.ctx.lineTo(1024, p); diff.ctx.stroke();
    rough.ctx.beginPath(); rough.ctx.moveTo(p, 0); rough.ctx.lineTo(p, 1024); rough.ctx.moveTo(0, p); rough.ctx.lineTo(1024, p); rough.ctx.stroke();
    bump.ctx.beginPath(); bump.ctx.moveTo(p, 0); bump.ctx.lineTo(p, 1024); bump.ctx.moveTo(0, p); bump.ctx.lineTo(1024, p); bump.ctx.stroke();
  }
  // Dramatic sweeping Statuario charcoal & whisper-gold veins
  for (let i = 0; i < 42; i++) {
    const isGold = i % 6 === 0;
    let x = rng() * 1024; let y = rng() * 1024;
    diff.ctx.beginPath(); rough.ctx.beginPath();
    diff.ctx.moveTo(x, y); rough.ctx.moveTo(x, y);
    diff.ctx.strokeStyle = isGold ? 'rgba(182, 152, 98, 0.22)' : `rgba(88, 92, 98, ${0.12 + rng() * 0.22})`;
    rough.ctx.strokeStyle = `rgba(74, 74, 74, 0.65)`; // slightly rougher inside vein (~0.28)
    const lw = isGold ? 1.8 : (1.2 + rng() * 4.2);
    diff.ctx.lineWidth = lw; rough.ctx.lineWidth = lw * 1.2;
    for (let s = 0; s < 16; s++) {
      x += (rng() - 0.28) * 110; y += (rng() - 0.42) * 76;
      diff.ctx.quadraticCurveTo(x + (rng() - 0.5) * 40, y + (rng() - 0.5) * 24, x, y);
      rough.ctx.quadraticCurveTo(x + (rng() - 0.5) * 40, y + (rng() - 0.5) * 24, x, y);
    }
    diff.ctx.stroke(); rough.ctx.stroke();
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.0), repeatX, repeatY, THREE.NoColorSpace),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.4), repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Warm European Herringbone Oak Parquet PBR for Bedrooms 1 & 2 (crisp V-bevel normal + satin roughness!)
export function createHerringboneOakPBR(repeatX = 4, repeatY = 3) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rough = makeCanvas(512, 512);
  const rng = makeRng(2393);
  diff.ctx.fillStyle = '#5a3d24'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#202020'; bump.ctx.fillRect(0, 0, 512, 512);
  rough.ctx.fillStyle = '#686868'; rough.ctx.fillRect(0, 0, 512, 512);
  const pw = 64; const ph = 24;
  for (let row = -2; row < 28; row++) {
    for (let col = -2; col < 14; col++) {
      const x = col * 64 + (row % 2) * 32;
      const y = row * 24;
      const ang = (row + col) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
      const tone = (rng() - 0.5) * 32;
      diff.ctx.save(); bump.ctx.save(); rough.ctx.save();
      diff.ctx.translate(x, y); diff.ctx.rotate(ang);
      bump.ctx.translate(x, y); bump.ctx.rotate(ang);
      rough.ctx.translate(x, y); rough.ctx.rotate(ang);
      diff.ctx.fillStyle = `rgb(${(152 + tone) | 0},${(112 + tone * 0.78) | 0},${(74 + tone * 0.58) | 0})`;
      diff.ctx.fillRect(-pw / 2 + 1.5, -ph / 2 + 1.5, pw - 3, ph - 3);
      for (let g = 0; g < 6; g++) {
        diff.ctx.fillStyle = `rgba(62,38,18,${0.08 + rng() * 0.1})`;
        diff.ctx.fillRect(-pw / 2 + 2, -ph / 2 + 2 + rng() * (ph - 4), pw - 4, 1.2);
      }
      bump.ctx.fillStyle = '#dcdcdc'; bump.ctx.fillRect(-pw / 2 + 2, -ph / 2 + 2, pw - 4, ph - 4);
      const rv = 88 + Math.floor(rng() * 38);
      rough.ctx.fillStyle = `rgb(${rv},${rv},${rv})`; rough.ctx.fillRect(-pw / 2 + 2, -ph / 2 + 2, pw - 4, ph - 4);
      diff.ctx.restore(); bump.ctx.restore(); rough.ctx.restore();
    }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.8), repeatX, repeatY, THREE.NoColorSpace),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
    aoMap: finalizeTexture(heightToAOCanvas(bump.c, 0.55), repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Matte woven pleated blackout drapery texture (pairs beside sheer linen drapes!)
export function createBlackoutCurtainPBR() {
  const diff = makeCanvas(256, 256);
  const bump = makeCanvas(256, 256);
  const folds = 6; const fw = 256 / folds;
  for (let i = 0; i < folds; i++) {
    const x = i * fw;
    const g = diff.ctx.createLinearGradient(x, 0, x + fw, 0);
    g.addColorStop(0, '#1e2024'); g.addColorStop(0.45, '#42403c'); g.addColorStop(0.85, '#2b2a28'); g.addColorStop(1, '#1a1b1e');
    diff.ctx.fillStyle = g; diff.ctx.fillRect(x, 0, fw, 256);
    const bg = bump.ctx.createLinearGradient(x, 0, x + fw, 0);
    bg.addColorStop(0, '#181818'); bg.addColorStop(0.5, '#ededed'); bg.addColorStop(1, '#181818');
    bump.ctx.fillStyle = bg; bump.ctx.fillRect(x, 0, fw, 256);
  }
  return {
    map: finalizeTexture(diff.c, 1, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 3.0), 1, 1, THREE.NoColorSpace),
  };
}

// Rich handcrafted warm Teak / Chestnut Wood PBR for luxury paneled doors (crisp directional grain!)
export function createTeakWoodPBR(repeatX = 1, repeatY = 1, vertical = true) {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rough = makeCanvas(512, 512);
  const rng = makeRng(3109);
  diff.ctx.fillStyle = '#8b542b'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#808080'; bump.ctx.fillRect(0, 0, 512, 512);
  rough.ctx.fillStyle = '#6c6c6c'; rough.ctx.fillRect(0, 0, 512, 512); // ~0.42 satin sheen

  const count = 420;
  for (let i = 0; i < count; i++) {
    const pos = rng() * 512;
    const thick = 0.8 + rng() * 2.8;
    const dark = rng() > 0.36;
    const alpha = 0.08 + rng() * 0.16;
    diff.ctx.fillStyle = dark ? `rgba(68, 34, 14, ${alpha})` : `rgba(176, 114, 62, ${alpha * 0.85})`;
    bump.ctx.fillStyle = dark ? `rgba(45,45,45,${alpha * 2})` : `rgba(200,200,200,${alpha * 1.4})`;
    const rv = dark ? 132 : 84;
    rough.ctx.fillStyle = `rgba(${rv},${rv},${rv},${alpha * 1.6})`;
    if (vertical) {
      diff.ctx.fillRect(pos, 0, thick, 512);
      bump.ctx.fillRect(pos, 0, thick, 512);
      rough.ctx.fillRect(pos, 0, thick, 512);
    } else {
      diff.ctx.fillRect(0, pos, 512, thick);
      bump.ctx.fillRect(0, pos, 512, thick);
      rough.ctx.fillRect(0, pos, 512, thick);
    }
  }
  return {
    map: finalizeTexture(diff.c, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 1.5), repeatX, repeatY, THREE.NoColorSpace),
    roughnessMap: finalizeTexture(rough.c, repeatX, repeatY, THREE.NoColorSpace),
  };
}

// Seamless ultra-crisp Warm Matte Venetian Plaster / Soft Eggshell Paint (#ece6dd — ZERO blotchy stripes!)
export function createSeamlessPlasterPBR() {
  const diff = makeCanvas(512, 512);
  const bump = makeCanvas(512, 512);
  const rng = makeRng(3251);
  diff.ctx.fillStyle = '#ece6dd'; diff.ctx.fillRect(0, 0, 512, 512);
  bump.ctx.fillStyle = '#808080'; bump.ctx.fillRect(0, 0, 512, 512);
  // Subtle micro-grain only (zero large blotches so seams never show between adjoining wall segments!)
  for (let i = 0; i < 6500; i++) {
    const x = rng() * 512; const y = rng() * 512;
    const d = Math.floor((rng() - 0.5) * 10);
    diff.ctx.fillStyle = `rgb(${236 + d},${230 + d},${221 + d})`;
    diff.ctx.fillRect(x, y, 3, 3);
    const b = 128 + Math.floor((rng() - 0.5) * 32);
    bump.ctx.fillStyle = `rgb(${b},${b},${b})`;
    bump.ctx.fillRect(x, y, 2, 2);
  }
  return {
    map: finalizeTexture(diff.c, 1, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 0.9), 1, 1, THREE.NoColorSpace),
  };
}

// Textured dark woven diamond doormat matching the reference entryway
export function createDoormatPBR() {
  const diff = makeCanvas(256, 256);
  const bump = makeCanvas(256, 256);
  diff.ctx.fillStyle = '#3b332c'; diff.ctx.fillRect(0, 0, 256, 256);
  bump.ctx.fillStyle = '#505050'; bump.ctx.fillRect(0, 0, 256, 256);
  diff.ctx.strokeStyle = '#5e5246'; diff.ctx.lineWidth = 4;
  bump.ctx.strokeStyle = '#dcdcdc'; bump.ctx.lineWidth = 5;
  for (let i = -256; i <= 512; i += 32) {
    diff.ctx.beginPath(); diff.ctx.moveTo(i, 0); diff.ctx.lineTo(i + 256, 256); diff.ctx.stroke();
    diff.ctx.beginPath(); diff.ctx.moveTo(i, 256); diff.ctx.lineTo(i + 256, 0); diff.ctx.stroke();
    bump.ctx.beginPath(); bump.ctx.moveTo(i, 0); bump.ctx.lineTo(i + 256, 256); bump.ctx.stroke();
    bump.ctx.beginPath(); bump.ctx.moveTo(i, 256); bump.ctx.lineTo(i + 256, 0); bump.ctx.stroke();
  }
  diff.ctx.strokeStyle = '#25201b'; diff.ctx.lineWidth = 14; diff.ctx.strokeRect(7, 7, 242, 242);
  return {
    map: finalizeTexture(diff.c, 1, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.2), 1, 1, THREE.NoColorSpace),
  };
}

// Organic textured broadleaf foliage PBR for ornamental trees & floral shrub beds (NO flat green spheres!)
export function createLeafyFoliagePBR(withBlossoms = false, blossomHex = '#e693b8') {
  const diff = makeCanvas(256, 256);
  const bump = makeCanvas(256, 256);
  const rng = makeRng(withBlossoms ? 4127 : 4001);
  diff.ctx.fillStyle = '#1f4424'; diff.ctx.fillRect(0, 0, 256, 256);
  bump.ctx.fillStyle = '#555555'; bump.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = rng() * 256; const y = rng() * 256;
    const r = 4 + rng() * 7;
    const g = 62 + Math.floor(rng() * 58);
    diff.ctx.fillStyle = `rgb(${Math.floor(g * 0.44)},${g},${Math.floor(g * 0.36)})`;
    diff.ctx.beginPath(); diff.ctx.ellipse(x, y, r, r * 0.58, rng() * Math.PI, 0, Math.PI * 2); diff.ctx.fill();
    const bv = 100 + Math.floor(rng() * 140);
    bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bump.ctx.beginPath(); bump.ctx.arc(x, y, r * 0.7, 0, Math.PI * 2); bump.ctx.fill();
  }
  if (withBlossoms) {
    for (let i = 0; i < 120; i++) {
      const x = rng() * 256; const y = rng() * 256;
      diff.ctx.fillStyle = blossomHex;
      diff.ctx.beginPath(); diff.ctx.arc(x, y, 2.5 + rng() * 3.5, 0, Math.PI * 2); diff.ctx.fill();
    }
  }
  return {
    map: finalizeTexture(diff.c, 2, 2),
    normalMap: finalizeTexture(heightToNormalCanvas(bump.c, 2.6), 2, 2, THREE.NoColorSpace),
  };
}
