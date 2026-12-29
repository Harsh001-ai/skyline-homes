import * as THREE from 'three';

// Sculpted organic Monstera / Fiddle-Leaf Fig indoor plant (curved stems + bent leaf blades, NO spheres!)
export function createSculptedMonsteraPlant(scale = 1.0) {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: '#d8d0c4', roughness: 0.58 });
  const soilMat = new THREE.MeshStandardMaterial({ color: '#2b1e14', roughness: 0.96 });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#2f4f28', roughness: 0.78 });
  const leafMat = new THREE.MeshPhysicalMaterial({ color: '#1f4d28', roughness: 0.36, clearcoat: 0.25, side: THREE.DoubleSide });

  const potPts = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.18, 0), new THREE.Vector2(0.24, 0.26),
    new THREE.Vector2(0.23, 0.48), new THREE.Vector2(0.2, 0.5),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 24), potMat);
  pot.castShadow = true; pot.receiveShadow = true; g.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.2, 18), soilMat);
  soil.rotation.x = -Math.PI / 2; soil.position.y = 0.46; g.add(soil);

  // Curved heart-shaped leaf blade geometry
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(-0.18, 0.08, -0.22, 0.32, 0, 0.48);
  leafShape.bezierCurveTo(0.22, 0.32, 0.18, 0.08, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 10);
  const pos = leafGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, -Math.pow(y, 1.8) * 0.38 - Math.abs(x) * 0.22); // graceful organic droop & fold
  }
  leafGeo.computeVertexNormals();

  const count = 9;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 2) * 0.25;
    const h = 0.78 + (i % 3) * 0.24;
    const r = 0.26 + (i % 2) * 0.16;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.44, 0),
      new THREE.Vector3(Math.cos(a) * r * 0.35, 0.44 + h * 0.6, Math.sin(a) * r * 0.35),
      new THREE.Vector3(Math.cos(a) * r, 0.44 + h, Math.sin(a) * r),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.012, 6, false), stemMat);
    stem.castShadow = true; g.add(stem);
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const tip = curve.getPoint(1);
    leaf.position.copy(tip);
    leaf.rotation.set(0.32 + (i % 3) * 0.14, -a + Math.PI / 2, 0);
    leaf.scale.setScalar(0.72 + (i % 3) * 0.18);
    leaf.castShadow = true; leaf.receiveShadow = true; g.add(leaf);
  }
  g.scale.setScalar(scale);
  return g;
}

// Sculpted puffy wrinkled bed duvet (organic surface ripples + draped side skirt, zero rigid box look!)
export function createSculptedDuvet(w, d, mat) {
  const geo = new THREE.BoxGeometry(w, 0.26, d, 18, 2, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); const y = pos.getY(i); const z = pos.getZ(i);
    if (y > 0.05) {
      const ripple = Math.sin(x * 4.5 + z * 2.8) * 0.022 + Math.cos(z * 5.2 - x * 2.1) * 0.018;
      const edgeDrop = Math.pow(Math.abs(x) / (w * 0.5), 4.0) * 0.06 + Math.pow(Math.abs(z) / (d * 0.5), 4.0) * 0.06;
      pos.setY(i, y + ripple - edgeDrop);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// Softly pinched & indented plush sleeping/throw pillow
export function createIndentedPillow(w, h, d, mat) {
  const geo = new THREE.SphereGeometry(0.5, 18, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i); let y = pos.getY(i); let z = pos.getZ(i);
    const pinch = 1 - Math.abs(x) * 0.14;
    const indent = (Math.abs(x) < 0.22 && Math.abs(z) < 0.22) ? 0.92 : 1.0;
    pos.setXYZ(i, x * w, y * h * pinch * indent, z * d);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// Staggered coffee table hardcover books + ceramic tray + 2 espresso mugs
export function createCoffeeTableProps(brassMat) {
  const g = new THREE.Group();
  const trayMat = new THREE.MeshStandardMaterial({ color: '#d8d0c4', roughness: 0.45 });
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.032, 24), trayMat);
  tray.position.set(0.06, 0.016, 0.26); tray.castShadow = true; g.add(tray);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.012, 8, 24), brassMat);
  rim.rotation.x = Math.PI / 2; rim.position.set(0.06, 0.032, 0.26); g.add(rim);

  const mugMat = new THREE.MeshPhysicalMaterial({ color: '#f2ece2', roughness: 0.22, clearcoat: 0.6 });
  for (const [mx, mz] of [[-0.02, 0.22], [0.14, 0.3]]) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.072, 14), mugMat);
    mug.position.set(mx, 0.066, mz); mug.castShadow = true; g.add(mug);
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.033, 12), new THREE.MeshStandardMaterial({ color: '#2b1a10', roughness: 0.15 }));
    coffee.rotation.x = -Math.PI / 2; coffee.position.set(mx, 0.1, mz); g.add(coffee);
  }

  const bookCols = ['#1e2f42', '#7a523c', '#cfc6b8'];
  for (let i = 0; i < 3; i++) {
    const bw = 0.28 - i * 0.03; const bd = 0.38 - i * 0.04;
    const book = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.032, bd), new THREE.MeshStandardMaterial({ color: bookCols[i], roughness: 0.72 }));
    book.position.set(-0.18, 0.016 + i * 0.034, -0.22);
    book.rotation.y = (i - 1) * 0.18;
    book.castShadow = true; g.add(book);
  }
  return g;
}

// Sculpted brushed stainless-steel espresso machine for the luxury kitchen
export function createEspressoMachine(chromeMat, darkMat) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.34), chromeMat);
  body.position.y = 0.19; body.castShadow = true; g.add(body);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.44), darkMat);
  base.position.set(0, 0.02, 0.05); g.add(base);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 16), chromeMat);
  head.position.set(0, 0.24, 0.19); g.add(head);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 8), darkMat);
  handle.rotation.x = Math.PI / 2; handle.position.set(0, 0.21, 0.31); g.add(handle);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshStandardMaterial({ color: '#f2ece0', roughness: 0.3 }));
  dial.position.set(0, 0.31, 0.172); g.add(dial);
  return g;
}

// Oak cutting board + angled walnut knife block + 3 spice jars
export function createKitchenClutter(oakMat, darkWalnutMat, chromeMat) {
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.028, 0.3), oakMat);
  board.position.set(0, 0.014, 0); board.castShadow = true; g.add(board);
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.22), darkWalnutMat);
  block.position.set(0.38, 0.11, -0.04); block.rotation.z = 0.22; block.castShadow = true; g.add(block);
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.035), chromeMat);
    h.position.set(0.35, 0.25, -0.1 + i * 0.06); h.rotation.z = 0.22; g.add(h);
  }
  const spiceCols = ['#b55d3c', '#c89b38', '#4f6f42'];
  for (let i = 0; i < 3; i++) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.11, 12), new THREE.MeshStandardMaterial({ color: spiceCols[i], roughness: 0.45 }));
    jar.position.set(-0.32 + i * 0.09, 0.055, -0.12); jar.castShadow = true; g.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 12), chromeMat);
    lid.position.set(-0.32 + i * 0.09, 0.116, -0.12); g.add(lid);
  }
  return g;
}

// Floor-to-ceiling tinted-glass sliding wardrobe with warm vertical interior LEDs & hung clothes inside!
export function createLEDWardrobe(w, h, d, woodMat, tintedGlassMat, brassMat, ledMat) {
  const g = new THREE.Group();
  // Dark interior carcass
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), woodMat); back.position.set(0, h / 2, -d / 2 + 0.04); g.add(back);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, d), woodMat); side.position.set(s * (w / 2 - 0.04), h / 2, 0); g.add(side);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), woodMat); top.position.set(0, h - 0.04, 0); g.add(top);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), woodMat); bot.position.set(0, 0.04, 0); g.add(bot);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.05, d - 0.12), woodMat); shelf.position.set(0, h * 0.72, -0.02); g.add(shelf);
  // Warm vertical interior LED strips illuminating neatly hung clothes!
  for (const lx of [-w / 2 + 0.11, w / 2 - 0.11]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, h - 0.24, 0.03), ledMat);
    strip.position.set(lx, h / 2, d / 2 - 0.12); g.add(strip);
  }
  // Brass clothes rail + neatly hung garments (varied muted luxury linen/suit tones)
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, w - 0.2, 8), brassMat);
  rail.rotation.z = Math.PI / 2; rail.position.set(0, h * 0.67, 0); g.add(rail);
  const garmentCols = ['#ece6db', '#2c3c4f', '#6b5c4d', '#d2c8b8', '#3c4854', '#a89680', '#24292e', '#d9cfc2'];
  for (let i = 0; i < garmentCols.length; i++) {
    const gx = -w / 2 + 0.34 + i * ((w - 0.68) / (garmentCols.length - 1));
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05 + (i % 3) * 0.12, 0.36), new THREE.MeshStandardMaterial({ color: garmentCols[i], roughness: 0.9 }));
    cloth.position.set(gx, h * 0.67 - 0.62, 0); g.add(cloth);
  }
  // Folded sweaters/boxes on upper shelf
  for (let i = 0; i < 3; i++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.38), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#cfc6b8' : '#3a414a', roughness: 0.85 }));
    box.position.set(-w * 0.28 + i * w * 0.28, h * 0.72 + 0.17, -0.02); g.add(box);
  }
  // Dual slim brass-framed tinted sliding glass doors
  const doorW = w * 0.49;
  for (const s of [-1, 1]) {
    const dz = d / 2 - (s > 0 ? 0.03 : 0.07);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(doorW, h - 0.06, 0.03), brassMat);
    frame.position.set(s * (doorW / 2 - 0.02), h / 2, dz - 0.01);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.07, h - 0.14, 0.025), tintedGlassMat);
    pane.position.set(s * (doorW / 2 - 0.02), h / 2, dz + 0.01);
    g.add(pane);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, h - 0.08, 0.045), brassMat);
    bar.position.set(s * 0.03, h / 2, dz + 0.02); g.add(bar);
  }
  return g;
}

// Physically accurate Hinged Luxury Teak Paneled Door matching the reference image!
// Zero center-pivot clipping: doorHingePivot sits strictly at the inner edge of the jamb with 3mm clearance.
export function createHingedLuxuryDoor({
  id = 'door',
  label = 'Door',
  width = 1.0,
  height = 2.15,
  wallThickness = 0.28,
  teakVertMat,
  teakHorizMat,
  darkTrimMat,
  bronzeMat,
  glassMat = null,
  glowMat = null,
  doormatMat = null,
  hingeSide = -1, // -1 = left hinge, +1 = right hinge
  swingSign = 1,  // +1 or -1 depending on which side the room sits on
  isEntrance = false,
  openDefault = false,
}) {
  const group = new THREE.Group();
  const hitMeshes = [];
  const gap = 0.004; // clean ~3-4mm clearance gap inside jamb
  const jambThick = 0.045;
  const casingW = isEntrance ? 0.14 : 0.095;
  const casingDepth = wallThickness + 0.04;

  // 1. STATIC 3-SIDED RECESSED WOOD JAMB + OUTER CASING TRIM (anchored firmly at y = 0, flush both wall faces!)
  const addStatic = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };
  for (const s of [-1, 1]) {
    addStatic(jambThick, height, wallThickness + 0.01, teakVertMat, s * (width / 2 - jambThick / 2), height / 2, 0);
    // Wide outer casing trim (architrave) flush on both wall faces
    addStatic(casingW, height + casingW * 0.9, casingDepth, teakVertMat, s * (width / 2 + casingW * 0.35), (height + casingW * 0.9) / 2, 0);
  }
  // Top jamb header & top architrave molding
  addStatic(width, jambThick, wallThickness + 0.01, teakHorizMat, 0, height - jambThick / 2, 0);
  addStatic(width + casingW * 1.9, casingW, casingDepth + 0.012, teakHorizMat, 0, height + casingW * 0.42, 0);
  // Subtle metallic threshold plate anchored at floor y = 0
  addStatic(width, 0.016, wallThickness + 0.03, bronzeMat, 0, 0.008, 0);

  // 2. TRUE SIDE-HINGE PIVOT (positioned strictly at the inner edge of the jamb!)
  const innerW = width - jambThick * 2 - gap * 2;
  const innerH = height - jambThick - gap * 2 - 0.016;
  const leafThick = 0.052;
  const pivotX = hingeSide * (width / 2 - jambThick - gap);
  const pivotZ = swingSign > 0 ? (wallThickness / 2 - leafThick / 2) : (-wallThickness / 2 + leafThick / 2);

  const pivot = new THREE.Group();
  pivot.position.set(pivotX, 0.016 + gap, pivotZ);
  group.add(pivot);

  // Door leaf sits offset by -(hingeSide * innerW / 2) so its hinged edge lies EXACTLY on the pivot axis!
  const leafCenterX = -hingeSide * (innerW / 2);
  const leafGroup = new THREE.Group();
  leafGroup.position.set(leafCenterX, innerH / 2, 0);
  pivot.add(leafGroup);

  const addLeafPart = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    m.userData.doorId = id;
    m.userData.action = 'door';
    leafGroup.add(m); hitMeshes.push(m);
    return m;
  };

  // Core recessed slab
  addLeafPart(innerW, innerH, leafThick * 0.62, teakVertMat, 0, 0, 0);

  // Sculpted outer stiles (vertical grain) & rails (horizontal grain)
  const stileW = innerW * 0.14;
  addLeafPart(stileW, innerH, leafThick, teakVertMat, -innerW / 2 + stileW / 2, 0, 0);
  addLeafPart(stileW, innerH, leafThick, teakVertMat, innerW / 2 - stileW / 2, 0, 0);
  addLeafPart(innerW, 0.17, leafThick, teakHorizMat, 0, -innerH / 2 + 0.085, 0); // bottom kick rail
  addLeafPart(innerW, 0.14, leafThick, teakHorizMat, 0, innerH / 2 - 0.07, 0);   // top rail
  addLeafPart(innerW, 0.12, leafThick, teakHorizMat, 0, -innerH * 0.04, 0);     // lock mid rail

  // 3 Vertical Recessed Panels with beveled trim moldings (top row + bottom row matching reference image!)
  const panelAreaW = innerW - stileW * 2 - 0.04;
  const colW = panelAreaW / 3;
  const colHTop = innerH * 0.42;
  const colHBot = innerH * 0.34;
  for (let c = 0; c < 3; c++) {
    const px = -panelAreaW / 2 + colW * (c + 0.5);
    // Vertical divider stile between panels
    if (c > 0) {
      addLeafPart(0.042, innerH - 0.3, leafThick * 0.96, teakVertMat, -panelAreaW / 2 + colW * c, 0, 0);
    }
    // Top row raised bevel panel + subtle crown cap trim
    const topY = innerH * 0.21;
    addLeafPart(colW - 0.06, colHTop - 0.04, leafThick * 0.84, teakVertMat, px, topY, 0);
    addLeafPart(colW - 0.045, 0.025, leafThick * 0.92, darkTrimMat, px, topY + colHTop / 2 - 0.02, 0);
    // Bottom row rectangular raised bevel panel
    const botY = -innerH * 0.26;
    addLeafPart(colW - 0.06, colHBot - 0.04, leafThick * 0.84, teakVertMat, px, botY, 0);
    addLeafPart(colW - 0.045, 0.025, leafThick * 0.92, darkTrimMat, px, botY + colHBot / 2 - 0.02, 0);
  }

  // Visible Oil-Rubbed Bronze Barrel Hinges along the hinged edge (both sides!)
  const hingeEdgeX = hingeSide * (innerW / 2 - 0.008);
  for (const hy of [-innerH * 0.36, 0, innerH * 0.36]) {
    addLeafPart(0.022, 0.09, 0.026, bronzeMat, hingeEdgeX, hy, leafThick * 0.5);
    addLeafPart(0.022, 0.09, 0.026, bronzeMat, hingeEdgeX, hy, -leafThick * 0.5);
  }

  // Door Hardware on handle edge
  const handleX = -hingeSide * (innerW / 2 - stileW * 0.52);
  if (isEntrance) {
    // Reference Entrance Hardware: Vertical Pull Handle w/ Thumb Latch + Circular Deadbolt above it!
    for (const sideZ of [-1, 1]) {
      const bz = sideZ * (leafThick * 0.5 + 0.024);
      addLeafPart(0.055, 0.28, 0.018, bronzeMat, handleX, -0.1, bz);
      addLeafPart(0.032, 0.16, 0.042, bronzeMat, handleX, -0.11, bz + sideZ * 0.022);
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.024, 16), bronzeMat);
      bolt.rotation.x = Math.PI / 2; bolt.position.set(handleX, 0.12, bz);
      bolt.userData.doorId = id; bolt.userData.action = 'door';
      leafGroup.add(bolt); hitMeshes.push(bolt);
    }
  } else {
    // Sleek matching Interior Lever Handle on both faces
    for (const sideZ of [-1, 1]) {
      const bz = sideZ * (leafThick * 0.5 + 0.014);
      addLeafPart(0.055, 0.055, 0.016, bronzeMat, handleX, -0.1, bz);
      addLeafPart(0.13, 0.022, 0.022, bronzeMat, handleX + hingeSide * 0.05, -0.1, bz + sideZ * 0.028);
    }
  }

  // 3. OPTIONAL MAIN ENTRANCE SIDELIGHTS, 5-PANE TRANSOM, TWIN LANTERN SCONCES & WOVEN DOORMAT
  if (isEntrance && glassMat && glowMat) {
    const sideW = 0.48;
    const totalW = width + casingW * 1.4 + sideW * 2;
    const transH = 0.42;
    for (const s of [-1, 1]) {
      const sx = s * (width / 2 + casingW * 0.65 + sideW / 2);
      // Lower solid recessed panel + upper 4-pane divided-light glass sidelight
      addStatic(sideW, height * 0.4, wallThickness * 0.45, teakVertMat, sx, height * 0.2, 0);
      addStatic(sideW - 0.12, height * 0.3, wallThickness * 0.52, teakVertMat, sx, height * 0.2, 0);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(sideW - 0.1, height * 0.55, 0.03), glassMat);
      gl.position.set(sx, height * 0.7, 0); group.add(gl);
      // Divided-light horizontal muntin bars
      for (let m = 0; m < 3; m++) addStatic(sideW - 0.06, 0.032, 0.06, teakHorizMat, sx, height * 0.52 + m * 0.29, 0);
      // Outer sidelight frame post
      addStatic(casingW, height + transH + casingW, casingDepth, teakVertMat, s * (totalW / 2), (height + transH + casingW) / 2, 0);
      // Twin glowing warm lantern wall sconces flanking entrance
      const sconceX = s * (totalW / 2 + 0.34);
      addStatic(0.14, 0.22, 0.1, darkTrimMat, sconceX, 1.98, wallThickness / 2 + 0.05);
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.22, 12), glowMat);
      bulb.position.set(sconceX, 1.88, wallThickness / 2 + 0.12); group.add(bulb);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.12, 8), darkTrimMat);
      cap.position.set(sconceX, 2.04, wallThickness / 2 + 0.12); group.add(cap);
    }
    // 5-pane divided-light transom window row across top of door + sidelights
    const transY = height + casingW * 0.5 + transH / 2;
    const tGl = new THREE.Mesh(new THREE.BoxGeometry(totalW - casingW, transH - 0.06, 0.03), glassMat);
    tGl.position.set(0, transY, 0); group.add(tGl);
    for (let k = -2; k <= 2; k++) {
      if (Math.abs(k) < 2) addStatic(0.035, transH, 0.08, teakVertMat, k * ((totalW - casingW) / 5) + ((totalW - casingW) / 10), transY, 0);
    }
    addStatic(totalW + casingW, 0.16, casingDepth + 0.04, teakHorizMat, 0, transY + transH / 2 + 0.08, 0);
    // Textured dark woven diamond doormat centered directly in front of main door
    if (doormatMat) {
      const matMesh = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.02, 0.92), doormatMat);
      matMesh.position.set(0, 0.01, wallThickness / 2 + 0.58); matMesh.receiveShadow = true; group.add(matMesh);
    }
  }

  // Smooth interactive open/close state (0 = closed, 88° = open)
  let openState = openDefault;
  const openAngle = swingSign * hingeSide * -1.535; // ~88° inward cleanly without clipping jamb!
  let currentAngle = openState ? openAngle : 0;
  let targetAngle = currentAngle;
  pivot.rotation.y = currentAngle;

  function setOpen(next) {
    openState = Boolean(next);
    targetAngle = openState ? openAngle : 0;
  }
  function toggle() {
    setOpen(!openState);
    return openState;
  }
  function update(dt) {
    if (Math.abs(currentAngle - targetAngle) > 0.002) {
      currentAngle = THREE.MathUtils.lerp(currentAngle, targetAngle, Math.min(1, dt * 6.5));
      pivot.rotation.y = currentAngle;
    }
  }

  return {
    id, label, group, pivot, hitMeshes,
    isOpen: () => openState, setOpen, toggle, update,
    isEntrance,
    collider: null, // populated in world.js with local flat bounds
  };
}

// Sleek Double-Panel Sliding Glass Lift Door framed in brushed brass & matte-black aluminum
export function createSlidingGlassLiftDoor({
  id = 'liftDoor',
  label = 'Glass Lift Door',
  width = 2.4,
  height = 2.82,
  wallThickness = 0.4,
  frameMat,
  brassMat,
  glassMat,
  glowMat,
  openDefault = false,
}) {
  const group = new THREE.Group();
  const hitMeshes = [];
  const doorH = 2.45;
  const sideFrameW = 0.14;
  const openSpan = width - sideFrameW * 2;
  const panelW = openSpan / 2;

  const addStatic = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };

  // Brushed-brass outer portal surround sealing flush on both sides of the wall
  for (const s of [-1, 1]) {
    addStatic(sideFrameW, height, wallThickness + 0.04, brassMat, s * (width / 2 - sideFrameW / 2), height / 2, 0);
  }
  addStatic(width, 0.12, wallThickness + 0.04, brassMat, 0, doorH + 0.06, 0);
  // Top transom header backing above sliding tracks + glowing LED lift status strip
  addStatic(width, height - doorH - 0.12, wallThickness + 0.02, frameMat, 0, doorH + 0.12 + (height - doorH - 0.12) / 2, 0);
  addStatic(openSpan * 0.85, 0.035, wallThickness + 0.06, glowMat, 0, doorH + 0.18, 0);
  // Bottom metallic stainless track sill
  addStatic(width, 0.022, wallThickness + 0.05, frameMat, 0, 0.011, 0);
  // Side call-button plate with glowing warm button
  const btnPlate = addStatic(0.16, 0.34, 0.03, brassMat, width / 2 + 0.18, 1.24, wallThickness / 2 + 0.015);
  btnPlate.userData.doorId = id; btnPlate.userData.action = 'door'; hitMeshes.push(btnPlate);
  const btnDot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16), glowMat);
  btnDot.rotation.x = Math.PI / 2; btnDot.position.set(width / 2 + 0.18, 1.24, wallThickness / 2 + 0.032);
  btnDot.userData.doorId = id; btnDot.userData.action = 'door'; group.add(btnDot); hitMeshes.push(btnDot);

  // Dual Sliding Glass Door Panels (slim matte-black vertical/top/bottom rails + clear architectural glass!)
  const makeSlidePanel = (side) => {
    const pg = new THREE.Group();
    const closedX = side * (panelW / 2);
    pg.position.set(closedX, doorH / 2 + 0.012, 0);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(panelW - 0.06, doorH - 0.08, 0.04), glassMat);
    pane.userData.doorId = id; pane.userData.action = 'door'; pg.add(pane); hitMeshes.push(pane);
    const addRim = (w, h, d, x, y) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      r.position.set(x, y, 0); r.userData.doorId = id; r.userData.action = 'door'; pg.add(r); hitMeshes.push(r);
    };
    addRim(0.045, doorH - 0.04, 0.06, -panelW / 2 + 0.022, 0);
    addRim(0.045, doorH - 0.04, 0.06, panelW / 2 - 0.022, 0);
    addRim(panelW, 0.055, 0.06, 0, doorH / 2 - 0.03);
    addRim(panelW, 0.075, 0.06, 0, -doorH / 2 + 0.04);
    // Brushed vertical pull edge bar
    addRim(0.028, 0.36, 0.09, -side * (panelW / 2 - 0.08), -0.1);
    group.add(pg);
    return { pg, closedX, openX: side * (panelW * 1.42) };
  };

  const leftPanel = makeSlidePanel(-1);
  const rightPanel = makeSlidePanel(1);

  let openState = openDefault;
  let slideT = openState ? 1 : 0;
  let targetT = slideT;
  const applySlide = () => {
    leftPanel.pg.position.x = THREE.MathUtils.lerp(leftPanel.closedX, leftPanel.openX, slideT);
    rightPanel.pg.position.x = THREE.MathUtils.lerp(rightPanel.closedX, rightPanel.openX, slideT);
  };
  applySlide();

  function setOpen(next) { openState = Boolean(next); targetT = openState ? 1 : 0; }
  function toggle() { setOpen(!openState); return openState; }
  function update(dt) {
    if (Math.abs(slideT - targetT) > 0.002) {
      slideT = THREE.MathUtils.lerp(slideT, targetT, Math.min(1, dt * 6.0));
      applySlide();
    }
  }

  return {
    id, label, group, hitMeshes,
    isOpen: () => openState, setOpen, toggle, update,
    collider: null,
  };
}

// Modular wall switchboard/socket plate
export function createWallSwitchboard(darkMat, brassMat) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.016), brassMat));
  for (let i = -1; i <= 1; i++) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.052, 0.02), darkMat);
    sw.position.set(i * 0.048, 0, 0.008); g.add(sw);
  }
  return g;
}

// Bedside OLED alarm clock + stacked books
export function createBedsideProps(darkMat) {
  const g = new THREE.Group();
  const clk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.055), darkMat);
  clk.position.set(0.08, 0.035, 0); g.add(clk);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.042), new THREE.MeshStandardMaterial({ color: '#ffd99a', emissive: '#ffcf80', emissiveIntensity: 0.9 }));
  face.position.set(0.08, 0.036, 0.029); g.add(face);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.22), new THREE.MeshStandardMaterial({ color: '#2b3a4a', roughness: 0.7 }));
  b1.position.set(-0.08, 0.014, 0.02); b1.rotation.y = 0.2; g.add(b1);
  return g;
}
