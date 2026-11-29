// The people of Ephesus: simple low-poly figures who turn to face you when you come close.
import * as THREE from '../vendor/three.module.min.js';
import { Builder } from './world/build.js';
import { PEOPLE, terrainAt } from './world/layout.js';

const SKIN = [0xd9b48f, 0xc99a72, 0xb9855f, 0xe0bf9c];

// Build one figure, standing at the origin and facing north (-z), from rounded parts.
// limb(x, yTop, yBottom, radius): a rounded arm or leg hanging straight down.
function figure(look, i) {
  const b = new Builder(), skin = SKIN[i % SKIN.length], dark = 0x3a2e26;
  const limb = (x, z, y0, y1, r, color) => b.add('capsule', x, y0, z, r * 2, (y1 - y0) / 2, r * 2, 0, color, -1);
  const ball = (x, y, z, rx, ry, rz, color) => b.add('blob', x, y - ry, z, rx, ry, rz, 0, color, -1);
  if (look.woman) {
    b.add('col', 0, 0.03, 0, 0.27, 1.25, 0.21, 0, look.tunic, -1);                 // long dress, flaring to the ground
  } else {
    for (const sx of [-1, 1]) {
      limb(sx * 0.085, 0, 0.06, 0.62, 0.052, look.soldier ? 0x5a4636 : skin);     // legs
      ball(sx * 0.085, 0.07, -0.04, 0.06, 0.04, 0.11, dark);                    // sandals
    }
    b.add('col', 0, 0.46, 0, 0.24, 0.8, 0.18, 0, look.tunic, -1);                 // knee-length tunic
  }
  ball(0, 1.32, 0, 0.23, 0.23, 0.15, look.tunic);                                 // chest and shoulders
  for (const sx of [-1, 1]) {
    limb(sx * 0.255, 0, 1.0, 1.32, 0.062, look.tunic);                             // sleeve
    limb(sx * 0.265, -0.01, 0.66, 1.06, 0.044, skin);                              // forearm
    ball(sx * 0.265, 0.68, -0.015, 0.045, 0.05, 0.04, skin);                      // hand
  }
  b.add('torus', 0, 0.9, 0, 0.215, 0.12, 0.16, 0, look.soldier ? dark : (look.apron || look.tunic), -1);   // belt
  if (look.apron) b.add('col', 0, 0.42, -0.06, 0.2, 0.5, 0.12, 0, look.apron, -1);                           // leather apron
  if (look.soldier) {
    b.box(-0.27, 0.55, 0.02, 0.05, 0.5, 0.09, 0, 0x4a3524, -1);                    // sword in its scabbard
    b.box(-0.27, 1.04, 0.02, 0.06, 0.12, 0.06, 0, 0x8a6a3a, -1);
    b.box(0.24, 0.8, -0.06, 0.04, 0.24, 0.05, 0, 0x4a3524, -1);                    // dagger
  }
  if (look.cloak) {
    b.add('col', 0, 0.42, 0.09, 0.25, 0.96, 0.1, 0, look.cloak, -1);                // cloak falling down the back
    b.add('col', -0.15, 0.78, -0.01, 0.12, 0.56, 0.17, 0, look.cloak, -1);          // and over one shoulder
  }
  limb(0, 0, 1.36, 1.46, 0.05, skin);                                               // neck
  ball(0, 1.68, 0, 0.105, 0.125, 0.115, skin);                                      // head
  ball(0, 1.6, -0.115, 0.022, 0.03, 0.02, skin);                                    // nose
  if (look.woman) {
    if (look.cloak) { ball(0, 1.72, 0.03, 0.135, 0.15, 0.14, look.cloak); b.add('col', 0, 1.06, 0.06, 0.2, 0.52, 0.12, 0, look.cloak, -1); }   // veil
    else { ball(0, 1.72, 0.02, 0.118, 0.13, 0.12, look.hair); ball(0, 1.64, 0.13, 0.065, 0.065, 0.06, look.hair); }                   // hair tied back
  } else if (look.bald) {
    ball(0, 1.64, 0.04, 0.112, 0.09, 0.105, look.hair);                              // a fringe of hair round the back
  } else {
    ball(0, 1.725, 0.02, 0.112, 0.105, 0.118, look.hair);
  }
  if (look.beard) ball(0, 1.6, -0.06, 0.09, 0.075, 0.07, look.hair);
  for (const sx of [-1, 1]) ball(sx * 0.04, 1.705, -0.1, 0.016, 0.016, 0.012, dark);  // eyes
  return b;
}

export function createPeople(scene, colliders) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const people = PEOPLE.map((p, i) => {
    const mesh = figure(p.look, i).mesh(mat);
    const y = terrainAt(p.x, p.z) + (p.id === 'paul' ? 0.25 : 0);          // Paul stands on the speaker's platform
    mesh.position.set(p.x, y, p.z); mesh.castShadow = true;
    const s = p.look.small || 1; mesh.scale.set(s, s, s);
    mesh.rotation.y = -p.face * Math.PI / 180;
    scene.add(mesh);
    colliders.push({ x: p.x, z: p.z, hw: 0.3, hd: 0.3, rot: 0 });
    return { ...p, y, mesh, turn: p.face, height: 1.7 * s };
  });

  // a small pointer floating over each head shows who you can talk to
  const tips = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.26, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), people.length);
  tips.frustumCulled = false; scene.add(tips);
  const m = new THREE.Matrix4(), flip = new THREE.Matrix4().makeRotationX(Math.PI), NEW = new THREE.Color(0xffffff), DONE = new THREE.Color(0x8fb7c9);
  const setTalked = (set) => { people.forEach((p, i) => tips.setColorAt(i, set.has(p.talk) ? DONE : NEW)); tips.instanceColor.needsUpdate = true; };

  function update(player, t, dt) {
    people.forEach((p, i) => {
      const dx = player.x - p.x, dz = player.z - p.z, near = Math.hypot(dx, dz) < 9;
      const want = near ? Math.atan2(dx, -dz) * 180 / Math.PI : p.face;       // turn to face a visitor
      let diff = ((want - p.turn + 540) % 360) - 180;
      p.turn += diff * Math.min(1, dt * 4);
      p.mesh.rotation.y = -p.turn * Math.PI / 180;
      m.copy(flip).setPosition(p.x, p.y + p.height + 0.35 + Math.sin(t * 2.4 + i) * 0.05, p.z);
      tips.setMatrixAt(i, m);
    });
    tips.instanceMatrix.needsUpdate = true;
  }
  return { people, update, setTalked, showTips(on) { tips.visible = on; } };
}
