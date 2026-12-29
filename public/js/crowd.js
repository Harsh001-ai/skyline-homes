import * as THREE from 'three';

const STATUS_COLORS = {
  PENDING: '#b8b0a4',
  HOT: '#dc2626',
  WARM: '#ea580c',
  COLD: '#2563eb',
  ERROR: '#64748b',
};

function createFigureMesh(colorHex) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.42,
    metalness: 0.08,
    emissive: colorHex,
    emissiveIntensity: 0.14,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.35,
    metalness: 0.06,
    emissive: colorHex,
    emissiveIntensity: 0.18,
  });

  // Tapered stylized human figure (clean architectural maquette style)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.92, 12), bodyMat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  g.add(torso);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), bodyMat);
  shoulders.position.y = 0.98;
  shoulders.scale.set(1.15, 0.65, 0.8);
  g.add(shoulders);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), headMat);
  head.position.y = 1.28;
  head.castShadow = true;
  g.add(head);

  // Ground ring halo (lights up vividly for HOT!)
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);

  return { group: g, bodyMat, headMat, ringMat, ring };
}

// Compute organized waiting slot inside the grand lobby in front of the desk (supports 100+ guests cleanly!)
function slotPositionForIndex(idx) {
  const cols = 12;
  const row = Math.floor(idx / cols);
  const col = idx % cols;
  const spacingX = 1.15;
  const spacingZ = 0.95;
  const centeredCol = col - (cols - 1) / 2;
  // Stagger odd rows for clean visibility from above
  const stagger = (row % 2) * 0.42;
  const x = THREE.MathUtils.clamp(centeredCol * spacingX + stagger, -7.8, 7.8);
  const z = 3.1 + row * spacingZ;
  return new THREE.Vector3(x, 0.04, Math.min(z, 12.6));
}

export function createCrowdManager(scene, onSelectLead) {
  const group = new THREE.Group();
  scene.add(group);

  const agents = new Map(); // id -> agent state
  const orderedIds = [];
  const pickMeshes = [];

  function colorForLead(lead) {
    if (lead.status === 'pending') return STATUS_COLORS.PENDING;
    if (lead.score === 'HOT') return STATUS_COLORS.HOT;
    if (lead.score === 'WARM') return STATUS_COLORS.WARM;
    if (lead.score === 'COLD') return STATUS_COLORS.COLD;
    if (lead.status === 'error') return STATUS_COLORS.ERROR;
    return STATUS_COLORS.WARM;
  }

  function addOrUpdateLead(lead, instant = false) {
    if (!lead || !lead.id) return;

    let agent = agents.get(lead.id);
    if (!agent) {
      const idx = orderedIds.length;
      orderedIds.push(lead.id);
      const target = slotPositionForIndex(idx);
      const startColor = colorForLead(lead);
      const built = createFigureMesh(startColor);

      // Spawn just outside the front glass doors so each customer visibly walks in!
      const jitterX = ((idx % 7) - 3) * 0.55;
      const startPos = instant ? target.clone() : new THREE.Vector3(jitterX, 0.04, 16.5);
      built.group.position.copy(startPos);

      // Make clickable to inspect message/reply
      built.group.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData.crowdLeadId = lead.id;
          pickMeshes.push(obj);
        }
      });

      group.add(built.group);

      agent = {
        id: lead.id,
        lead: { ...lead },
        ...built,
        pos: startPos,
        target,
        phase: Math.random() * Math.PI * 2,
        arrived: instant,
        colorTarget: new THREE.Color(startColor),
        pulseBoost: 0,
      };
      agents.set(lead.id, agent);
    } else {
      const prevScore = agent.lead.score;
      const prevStatus = agent.lead.status;
      agent.lead = { ...agent.lead, ...lead };
      const nextHex = colorForLead(agent.lead);
      agent.colorTarget.set(nextHex);
      if (prevStatus !== agent.lead.status || prevScore !== agent.lead.score) {
        agent.pulseBoost = 1.0;
      }
    }
  }

  function getLeadById(id) {
    const a = agents.get(id);
    return a ? a.lead : null;
  }

  function getPickMeshes() {
    return pickMeshes;
  }

  function handleClick(id) {
    const lead = getLeadById(id);
    if (lead && onSelectLead) onSelectLead(lead);
  }

  function update(dt, elapsed) {
    for (const agent of agents.values()) {
      // Walk toward desk queue slot
      const dx = agent.target.x - agent.pos.x;
      const dz = agent.target.z - agent.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.08) {
        const speed = 3.2;
        const step = Math.min(dist, speed * dt);
        agent.pos.x += (dx / dist) * step;
        agent.pos.z += (dz / dist) * step;
        agent.group.position.x = agent.pos.x;
        agent.group.position.z = agent.pos.z;
        // Subtle walking bob
        agent.group.position.y = 0.04 + Math.abs(Math.sin(elapsed * 9.5 + agent.phase)) * 0.09;
        agent.group.rotation.y = Math.atan2(dx, dz);
      } else {
        agent.arrived = true;
        agent.group.position.y = 0.04 + Math.sin(elapsed * 2.2 + agent.phase) * 0.018;
        // Face reception desk (0, 0, 1)
        const fdx = 0 - agent.pos.x;
        const fdz = 1.0 - agent.pos.z;
        const faceYaw = Math.atan2(fdx, fdz);
        agent.group.rotation.y = THREE.MathUtils.lerp(agent.group.rotation.y, faceYaw, Math.min(1, dt * 4));
      }

      // Smooth color transition when answered (Red=HOT, Orange=WARM, Blue=COLD)
      agent.bodyMat.color.lerp(agent.colorTarget, Math.min(1, dt * 5));
      agent.bodyMat.emissive.lerp(agent.colorTarget, Math.min(1, dt * 5));
      agent.headMat.color.lerp(agent.colorTarget, Math.min(1, dt * 5));
      agent.headMat.emissive.lerp(agent.colorTarget, Math.min(1, dt * 5));
      agent.ringMat.color.lerp(agent.colorTarget, Math.min(1, dt * 5));

      // Gentle pop animation when scored + continuous subtle beacon on HOT leads
      if (agent.pulseBoost > 0) {
        agent.pulseBoost = Math.max(0, agent.pulseBoost - dt * 1.4);
      }
      const isHot = agent.lead.status === 'done' && agent.lead.score === 'HOT';
      const baseScale = 1 + agent.pulseBoost * 0.24;
      agent.group.scale.setScalar(baseScale);

      if (isHot) {
        const pulse = 1 + Math.sin(elapsed * 4.2 + agent.phase) * 0.28;
        agent.ring.scale.setScalar(pulse);
        agent.ringMat.opacity = 0.62 + Math.sin(elapsed * 4.2 + agent.phase) * 0.2;
        agent.bodyMat.emissiveIntensity = 0.34;
      } else {
        agent.ring.scale.setScalar(1 + agent.pulseBoost * 0.9);
        agent.ringMat.opacity = agent.lead.status === 'pending' ? 0.22 : 0.44;
        agent.bodyMat.emissiveIntensity = agent.lead.status === 'pending' ? 0.08 : 0.22;
      }
    }
  }

  function clear() {
    for (const a of agents.values()) {
      group.remove(a.group);
    }
    agents.clear();
    orderedIds.length = 0;
    pickMeshes.length = 0;
  }

  return {
    addOrUpdateLead,
    getPickMeshes,
    handleClick,
    update,
    clear,
    count: () => agents.size,
  };
}
