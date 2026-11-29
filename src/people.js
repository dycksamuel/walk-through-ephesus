// The people of Ephesus: simple low-poly figures who turn to face you when you come close.
import * as THREE from '../vendor/three.module.min.js';
import { makeFigure } from './figures.js';
import { PEOPLE, terrainAt } from './world/layout.js';

export function createPeople(scene, colliders) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const people = PEOPLE.map((p, i) => {
    const fig = makeFigure(p.look, i, mat), mesh = fig.group;
    const y = terrainAt(p.x, p.z) + (p.id === 'paul' ? 0.25 : 0);          // Paul stands on the speaker's platform
    mesh.position.set(p.x, y, p.z);
    const s = p.look.small || 1; mesh.scale.set(s, s, s);
    mesh.rotation.y = -p.face * Math.PI / 180;
    scene.add(mesh);
    colliders.push({ x: p.x, z: p.z, hw: 0.3, hd: 0.3, rot: 0 });
    return { ...p, y, mesh, fig, turn: p.face, height: 1.75 * s, seed: i * 1.7 };
  });

  // a small pointer floating over each head shows who you can talk to
  const tips = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.26, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), people.length);
  tips.frustumCulled = false; scene.add(tips);
  const m = new THREE.Matrix4(), flip = new THREE.Matrix4().makeRotationX(Math.PI), NEW = new THREE.Color(0xffffff), DONE = new THREE.Color(0x8fb7c9);
  const setTalked = (set) => { people.forEach((p, i) => tips.setColorAt(i, set.has(p.talk) ? DONE : NEW)); tips.instanceColor.needsUpdate = true; };

  function update(player, t, dt) {
    people.forEach((p, i) => {
      const dx = player.x - p.x, dz = player.z - p.z, dist = Math.hypot(dx, dz), near = dist < 9;
      const want = near ? Math.atan2(dx, -dz) * 180 / Math.PI : p.face;       // turn to face a visitor
      let diff = ((want - p.turn + 540) % 360) - 180;
      p.turn += diff * Math.min(1, dt * 4);
      p.mesh.rotation.y = -p.turn * Math.PI / 180;
      // standing still is never quite still: breathing, a shift of weight, hands that move while talking
      if (dist < 40) {
        const k = t + p.seed, chat = dist < 4.5 ? 1 : 0;
        p.fig.pose({
          bob: Math.sin(k * 1.6) * 0.006,
          legL: Math.sin(k * 0.35) * 0.04, legR: -Math.sin(k * 0.35) * 0.04,
          armL: Math.sin(k * 0.9) * 0.05 + chat * (0.35 + Math.sin(k * 2.3) * 0.18),
          armR: Math.sin(k * 0.8 + 1) * 0.05 + chat * (0.15 + Math.max(0, Math.sin(k * 1.7 + 2)) * 0.45),
        });
      }
      m.copy(flip).setPosition(p.x, p.y + p.height + 0.35 + Math.sin(t * 2.4 + i) * 0.05, p.z);
      tips.setMatrixAt(i, m);
    });
    tips.instanceMatrix.needsUpdate = true;
  }
  return { people, update, setTalked, showTips(on) { tips.visible = on; } };
}
