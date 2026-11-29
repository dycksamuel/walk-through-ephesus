// Background life: townspeople, animals and gulls. None of them talk; they make the city feel lived in.
// People are drawn as many copies of one simple figure, which is very cheap for a phone to draw.
import * as THREE from '../vendor/three.module.min.js';
import { Builder } from './world/build.js';
import { bodyGeometry, headGeometry, armGeometry, legGeometry, walkPose, SKIN, SHOULDER_X, SHOULDER_Y, HIP_X, HIP_Y } from './figures.js';
import { ROUTES, STANDERS, ANIMALS, terrainAt, heightAt } from './world/layout.js';

const TUNICS = [0xe4d3b0, 0xc9b089, 0xb89b6a, 0x8c6a4a, 0x9aa37a, 0x7f9aa8, 0xc98f6a, 0xd9c27a, 0xa87a6a, 0xdcd2c0, 0x8a8f6a, 0xb5a08a];
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// A crowd: many people drawn as copies of a few shared parts (men and women; body, head, arms, legs).
// Each person gets their own clothing colour, skin tone, position and walking pose.
export function makeCrowd(scene, count, seed = 1, shadows = true) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const kinds = [{ woman: false, hair: 0x3a2e26 }, { woman: true, hair: 0x2e2620 }, { woman: true, cloak: 0xffffff, hair: 0x2e2620 }];
  const r = rng(seed), c = new THREE.Color();
  const who = Array.from({ length: count }, () => { const v = r(); return v < 0.6 ? 0 : (v < 0.8 ? 1 : 2); });
  const meshes = [];
  const parts = kinds.map((look, k) => {
    // shared parts are drawn in white/neutral and tinted per person; skin is tinted by a skin tone
    const n = who.filter((w) => w === k).length || 1;
    const make = (geo) => { const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.castShadow = shadows; scene.add(im); meshes.push(im); return im; };
    return {
      body: make(bodyGeometry({ ...look, tunic: 0xffffff, cloak: look.cloak && 0xeeeeee }, 0xffffff, false)),
      head: make(headGeometry({ ...look, cloak: look.cloak && 0xe8e2d4 }, 0xffffff, false)),
      armL: make(armGeometry(0xffffff, false)), armR: make(armGeometry(0xffffff, false)),
      legL: make(legGeometry(look, 0xffffff, false)), legR: make(legGeometry(look, 0xffffff, false)),
      used: 0,
    };
  });
  // which instance of which kind each person is, and their colours
  const slot = who.map((k) => ({ k, j: parts[k].used++ }));
  slot.forEach(({ k, j }, i) => {
    const P = parts[k], skin = c.set(SKIN[i % SKIN.length]).clone();
    P.body.setColorAt(j, c.set(TUNICS[Math.floor(r() * TUNICS.length)]));
    for (const m of [P.head, P.armL, P.armR, P.legL, P.legR]) m.setColorAt(j, skin);
  });
  const root = new THREE.Matrix4(), part = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
  const rx = new THREE.Matrix4(), tr = new THREE.Matrix4();
  const joint = (im, j, x, y, angle, side) => {
    tr.makeTranslation(x, y, 0); rx.makeRotationX(angle);
    if (side) rx.multiply(part.makeRotationZ(side));
    im.setMatrixAt(j, part.multiplyMatrices(root, tr).multiply(rx));
  };
  const still = { legL: 0, legR: 0, armL: 0, armR: 0, bob: 0 };
  return {
    count,
    // pose: { legL, legR, armL, armR, bob, raise } — see walkPose in figures.js
    place(i, x, y, z, faceDeg, scale = 1, pose = still) {
      const { k, j } = slot[i], P = parts[k], bob = pose.bob || 0, raise = pose.raise || 0;
      q.setFromAxisAngle(up, -faceDeg * Math.PI / 180);
      root.compose(v.set(x, y, z), q, s.set(scale, scale, scale));
      part.copy(root); tr.makeTranslation(0, bob, 0); part.multiply(tr);
      P.body.setMatrixAt(j, part); P.head.setMatrixAt(j, part);
      joint(P.armL, j, -SHOULDER_X - 0.01, SHOULDER_Y + bob, (pose.armL || 0) + raise, -0.06);
      joint(P.armR, j, SHOULDER_X + 0.01, SHOULDER_Y + bob, (pose.armR || 0) + raise * 0.92, 0.06);
      joint(P.legL, j, -HIP_X, HIP_Y + bob, pose.legL || 0);
      joint(P.legR, j, HIP_X, HIP_Y + bob, pose.legR || 0);
    },
    commit() { for (const m of meshes) m.instanceMatrix.needsUpdate = true; },
    show(on) { for (const m of meshes) m.visible = on; },
  };
}

function animal(b, kind, x, z, faceDeg) {
  const y = terrainAt(x, z), rot = -faceDeg * Math.PI / 180 + Math.PI / 2, cs = Math.cos(rot), sn = Math.sin(rot);
  const at = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];     // local +x is the animal's nose
  const part = (lx, ly, lz, w, h, d, color) => { const [px, pz] = at(lx, lz); b.box(px, y + ly, pz, w, h, d, rot, color); };
  if (kind === 'donkey') {
    part(0, 0.6, 0, 1.1, 0.5, 0.4, 0x8a7a6a); part(0.65, 0.85, 0, 0.42, 0.34, 0.26, 0x8a7a6a); part(0.6, 1.15, 0.08, 0.08, 0.26, 0.06, 0x6f6156); part(0.6, 1.15, -0.08, 0.08, 0.26, 0.06, 0x6f6156);
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.13, 0.13]) part(lx, 0, lz, 0.1, 0.62, 0.1, 0x6f6156);
    part(0, 1.1, 0, 0.5, 0.3, 0.7, 0xb9906c);          // a pack on its back
  } else if (kind === 'goat') {
    part(0, 0.36, 0, 0.62, 0.3, 0.26, 0xd8cfc0); part(0.38, 0.56, 0, 0.24, 0.22, 0.18, 0xd8cfc0); part(0.4, 0.78, 0, 0.05, 0.14, 0.2, 0x5a5048);
    for (const lx of [-0.22, 0.22]) for (const lz of [-0.08, 0.08]) part(lx, 0, lz, 0.06, 0.38, 0.06, 0x8a7a6a);
  } else if (kind === 'dog') {
    part(0, 0.26, 0, 0.5, 0.2, 0.2, 0xa8875f); part(0.32, 0.36, 0, 0.2, 0.18, 0.16, 0xa8875f); part(-0.3, 0.4, 0, 0.16, 0.05, 0.05, 0xa8875f);
    for (const lx of [-0.18, 0.18]) for (const lz of [-0.07, 0.07]) part(lx, 0, lz, 0.05, 0.28, 0.05, 0x8a6f4c);
  } else {   // hen
    part(0, 0.1, 0, 0.24, 0.18, 0.16, 0xc9a070); part(0.13, 0.24, 0, 0.1, 0.12, 0.09, 0xc9a070); part(0.19, 0.3, 0, 0.05, 0.04, 0.03, 0xa63d2f); part(-0.14, 0.2, 0, 0.1, 0.12, 0.04, 0x8a6f4c);
  }
}

export function createAmbient(scene) {
  const r = rng(77);
  // ----- walkers: back and forth along the streets -----
  const walkers = [];
  ROUTES.forEach((pts, ri) => {
    const segs = []; let total = 0;
    for (let i = 0; i < pts.length - 1; i++) { const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push({ a: pts[i], b: pts[i + 1], len, at: total }); total += len; }
    const n = Math.max(2, Math.round(total / 38));
    for (let k = 0; k < n; k++) walkers.push({ segs, total, d: r() * total, dir: r() < 0.5 ? 1 : -1, speed: 1.1 + r() * 0.7, side: (r() - 0.5) * 3.4, phase: r() * 6, size: 0.92 + r() * 0.14 });
  });
  const crowd = makeCrowd(scene, walkers.length + STANDERS.length, 5);
  const standers = STANDERS.map(([x, z, face], i) => ({ x, z, face, y: terrainAt(x, z), size: 0.94 + (i % 4) * 0.03, k: r() * 6 }));

  // ----- animals (they stay put) -----
  const ab = new Builder();
  for (const [kind, x, z, face] of ANIMALS) animal(ab, kind, x, z, face);
  const beasts = ab.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })); beasts.castShadow = true; scene.add(beasts);

  // ----- gulls wheeling over the harbour -----
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, -1.1, 0.18, 0, 0, 0, -0.25, 0, 0, -0.25, 1.1, 0.18, 0, 0, 0, 0.25], 3));
  wing.computeVertexNormals();
  const gulls = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: 0xf4f4f0, side: THREE.DoubleSide }), 7);
  gulls.frustumCulled = false; scene.add(gulls);
  const gm = new THREE.Matrix4(), gq = new THREE.Quaternion(), ge = new THREE.Euler(), gv = new THREE.Vector3(), gs = new THREE.Vector3(1, 1, 1);

  function update(t, dt, playerNear) {
    walkers.forEach((w, i) => {
      w.d += w.dir * w.speed * dt;
      if (w.d > w.total) { w.d = w.total; w.dir = -1; } else if (w.d < 0) { w.d = 0; w.dir = 1; }
      let seg = w.segs[0]; for (const s of w.segs) if (w.d >= s.at) seg = s;
      const f = Math.min(1, (w.d - seg.at) / seg.len), ux = (seg.b[0] - seg.a[0]) / seg.len, uz = (seg.b[1] - seg.a[1]) / seg.len;
      const x = seg.a[0] + (seg.b[0] - seg.a[0]) * f - uz * w.side, z = seg.a[1] + (seg.b[1] - seg.a[1]) * f + ux * w.side;
      const face = Math.atan2(ux * w.dir, -uz * w.dir) * 180 / Math.PI;
      w.phase += w.speed * dt / 1.4 * Math.PI * 2;      // one full stride (two steps) every 1.4 m, so feet don't slide
      crowd.place(i, x, terrainAt(x, z), z, face, w.size, walkPose(w.phase));
    });
    standers.forEach((p, i) => {
      const k = t + p.k;
      crowd.place(walkers.length + i, p.x, p.y, p.z, p.face + Math.sin(k * 0.3) * 8, p.size,
        { bob: Math.sin(k * 1.6) * 0.006, armL: Math.sin(k * 0.9) * 0.06 + (i % 3 === 0 ? 0.3 + Math.sin(k * 2.1) * 0.2 : 0), armR: Math.sin(k * 0.8 + 1) * 0.06, legL: Math.sin(k * 0.3) * 0.04, legR: -Math.sin(k * 0.3) * 0.04 });
    });
    crowd.commit();
    for (let i = 0; i < 7; i++) {
      const a = t * (0.25 + i * 0.03) + i * 2.1, rad = 26 + i * 7;
      gv.set(-196 + Math.cos(a) * rad, 16 + i * 2.2 + Math.sin(t * 0.7 + i) * 2, (i % 2 ? 26 : -22) + Math.sin(a) * rad);
      ge.set(0, -a, Math.sin(t * 5 + i) * 0.25); gq.setFromEuler(ge);
      gm.compose(gv, gq, gs); gulls.setMatrixAt(i, gm);
    }
    gulls.instanceMatrix.needsUpdate = true;
  }
  return { update, show(on) { crowd.show(on); }, walkerCount: walkers.length };
}

// The crowd in the riot scene. It can be arranged three ways: gathered at the workshops,
// streaming up the street, or packed into the theatre.
export function createRiotCrowd(scene) {
  const N = 190, crowd = makeCrowd(scene, N, 19, false),   // (no shadows from this dense crowd: too costly for phones)
    r = rng(4242), spots = [];
  for (let i = 0; i < N; i++) {
    // theatre: packed in the orchestra and on the lowest rows of seats, facing the stage (west)
    let x, z;
    if (i < 110) { const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 11.8; x = -10 + Math.cos(a) * rad; z = Math.sin(a) * rad; if (x < -18) x = -18 + r() * 3; }
    else { const a = (r() - 0.5) * Math.PI * 0.9, rad = 13.4 + r() * 6.4; x = -10 + Math.cos(a) * rad; z = Math.sin(a) * rad; }
    const s = { tx: x, tz: z, ty: heightAt(x, z), phase: r() * 6.28, size: 0.9 + r() * 0.18, tface: 270 + (r() - 0.5) * 50, lane: (r() - 0.5) * 15, along: r() };
    if (i > 3 && i < 24) {   // workshop: a knot of craftsmen in front of Demetrius
      // to either side of Demetrius, leaving a gap so he can be seen
      const a = (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.75), rad = 2.2 + r() * 2.6;
      s.wx = -127.3 + Math.cos(a) * rad + 1.2; s.wz = 62.8 + Math.sin(a) * rad; s.wy = terrainAt(s.wx, s.wz);
    }
    spots.push(s);
  }
  // three friends holding Paul back outside the theatre (used only in that step)
  const friends = [[-42.3, -10.7, 250], [-42.4, -9.1, 290], [-44.7, -10.1, 80]];
  let layout = 'theatre', speaker = false;
  crowd.show(false);
  return {
    show(on) { crowd.show(on); },
    setLayout(name, withSpeaker) { layout = name; speaker = withSpeaker; },
    // energy 0 = standing quietly, 1 = shouting and jostling
    update(t, energy) {
      spots.forEach((s, i) => {
        const hop = Math.max(0, Math.sin(t * (4 + energy * 5) + s.phase)) * 0.12 * energy;
        const sway = Math.sin(t * 2.3 + s.phase) * 0.12 * energy, turn = Math.sin(t * 1.3 + s.phase) * 25 * energy;
        // arms go up and pump in time with the shouting when the crowd is worked up
        const lift = energy > 0.5 && (i % 3 !== 0) ? (energy - 0.3) * (2.1 + Math.sin(t * 6 + s.phase) * 0.5) : Math.sin(t * 1.1 + s.phase) * 0.05;
        const stand = { bob: hop, raise: lift, armL: 0, armR: 0, legL: 0, legR: 0 };
        if (layout === 'workshop') {
          if (s.wx === undefined) crowd.place(i, 0, -50, 0, 0, 0.001);
          else crowd.place(i, s.wx + sway * 0.5, s.wy, s.wz, 270 + turn, s.size, { ...stand, raise: energy > 0.6 ? lift : 0.1 * Math.sin(t + s.phase) });
        } else if (layout === 'rush') {            // hurrying east along Harbor Street toward the theatre
          const x = -100 + ((s.along * 72 + t * 4.5) % 72), z = s.lane * 0.55;
          crowd.place(i, x, terrainAt(x, z), z, 90 + turn * 0.3, s.size, walkPose(t * 14 + s.phase, 1.35));
        } else if (i === 0 && speaker) {           // the one man on the stage, trying to be heard
          crowd.place(i, -18.9, 2.3, 0, 90, 1.05, { raise: 1.3 + Math.sin(t * 2) * 0.3 });
        } else if (i >= 1 && i <= 3 && layout === 'theatre' && !speaker && energy < 0.7) {
          const f = friends[i - 1]; crowd.place(i, f[0], terrainAt(f[0], f[1]), f[1], f[2], 1, { armL: 0.5, armR: 0.5 });
        } else {
          crowd.place(i, s.tx + sway, s.ty, s.tz + Math.cos(t * 1.9 + s.phase) * 0.08 * energy, s.tface + turn, s.size, stand);
        }
      });
      crowd.commit();
    },
  };
}
