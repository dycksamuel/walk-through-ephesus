// People's bodies: built from smooth, properly proportioned parts, with joints so they can walk.
//
// Each person is made of six parts: body (tunic or dress, with neck and short sleeves), head
// (face, ears, hair, beard or veil), two arms and two legs. Arms swing from the shoulder and legs
// from the hip, so a walk is just those four parts rocking back and forth in time.
//
// Sizes are in metres for a person about 1.7 m tall. The figure faces north (-z).
import * as THREE from '../vendor/three.module.min.js';

export const HIP_Y = 0.88, SHOULDER_Y = 1.36, SHOULDER_X = 0.2, HIP_X = 0.085, NECK_Y = 1.47;
export const SKIN = [0xd9b48f, 0xc99a72, 0xb9855f, 0xe0bf9c, 0xa8774f];
const DARK = 0x2e2620, EYE_WHITE = 0xe8e2d8, LIP = 0x9a5a4a, BROW = 0x3a2e26;

const tmpColor = new THREE.Color();
const smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- small geometry helpers ----------
function paint(geo, color) {          // give every vertex one colour (and smooth normals), then unshare vertices
  geo.computeVertexNormals();
  const g = geo.index ? geo.toNonIndexed() : geo;
  tmpColor.set(color);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = tmpColor.r; c[i * 3 + 1] = tmpColor.g; c[i * 3 + 2] = tmpColor.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function merge(list) {                 // join several painted pieces into one
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const p = new Float32Array(n * 3), no = new Float32Array(n * 3), c = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    p.set(g.attributes.position.array, o * 3); no.set(g.attributes.normal.array, o * 3); c.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(p, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(no, 3));
  out.setAttribute('color', new THREE.BufferAttribute(c, 3));
  out.setAttribute('layer', new THREE.BufferAttribute(new Float32Array(n).fill(-1), 1));   // no photo textures on people
  out.computeBoundingSphere();
  return out;
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
function place(geo, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  Q.setFromEuler(E.set(rx, ry, rz)); M.compose(V.set(x, y, z), Q, S.set(sx, sy, sz));
  return geo.applyMatrix4(M);
}
const ball = (r, seg) => new THREE.SphereGeometry(r, seg, Math.max(4, Math.round(seg * 0.7)));
// A limb segment: a rounded tube from (0,0,0) down to (0,-len,0), thicker at the top.
function limb(len, r0, r1, seg) {
  const g = new THREE.CylinderGeometry(r0, r1, len, seg, 1, true);
  g.translate(0, -len / 2, 0);
  return g;
}

// ---------- the head ----------
// Shape of a head, from a unit sphere: taller than wide, narrower jaw, forward chin, rounded back.
function headShape(x, y, z) {
  y *= 1.17;
  const low = smoothstep(0.05, -1.1, y);                  // 0 at mid-face, 1 at the chin
  x *= 0.84 * (1 - 0.3 * low * low);                      // jaw narrows toward the chin
  if (z < 0) z *= 1 - 0.1 * low;
  if (z > 0) { z *= 1.08; y += 0.04 * z; }                // fuller back of the skull
  if (z < -0.55 && y > 0.12 && y < 0.42) z -= 0.05 * smoothstep(0.42, 0.25, Math.abs(y - 0.27) + 0.25);   // brow
  if (z < -0.6 && y < -0.75) z -= 0.06;                   // chin
  return [x, y, z];
}
// A shell around the head (hair, beard, veil). keep(x,y,z) says which parts of the shell are there;
// the rest is tucked just inside the head, where it can't be seen.
function shell(scale, seg, keep, drape) {
  const g = ball(1, seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const ux = p.getX(i), uy = p.getY(i), uz = p.getZ(i);
    let [x, y, z] = headShape(ux, uy, uz);
    const k = keep(ux, uy, uz), s = k ? scale : 0.94;
    x *= s; y *= s; z *= s;
    if (k && drape) [x, y, z] = drape(x, y, z, ux, uy, uz);
    p.setXYZ(i, x, y, z);
  }
  return g;
}

export function headGeometry(look, skinColor, hi) {
  const seg = hi ? 22 : 9, R = 0.104, parts = [];
  const skull = ball(1, seg), p = skull.attributes.position;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = headShape(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, x, y, z); }
  parts.push(paint(skull, skinColor));
  const hair = look.hair || DARK;
  // hair: everything above a hairline that is high at the forehead and low at the nape
  // (the line sits high on the forehead and drops to the nape of the neck at the back)
  const hairline = (y, z) => y > 0.42 - 1.05 * smoothstep(-0.65, 0.55, z);
  if (look.woman && look.cloak) {
    // a veil over the head, falling to the shoulders
    parts.push(paint(shell(1.13, seg, (x, y, z) => z > -0.45 || y > 0.5, (x, y, z, ux, uy, uz) => {
      if (uy < -0.1) { const t = (-0.1 - uy); y -= t * 1.6; x *= 1 + t * 0.9; z += t * 0.35; }
      return [x, y, z];
    }), look.cloak));
  } else if (look.woman) {
    parts.push(paint(shell(1.07, seg, (x, y, z) => hairline(y, z) || (z > 0.2 && y > -0.75)), hair));
    parts.push(paint(place(ball(0.42, seg), 0, 0.05, 0.98, 1, 0.9, 0.8), hair));                 // hair gathered in a knot
  } else if (look.bald) {
    parts.push(paint(shell(1.05, seg, (x, y, z) => y < 0.15 && y > -0.55 && z > -0.25), hair));   // fringe round the back
  } else {
    parts.push(paint(shell(1.06, seg, (x, y, z) => hairline(y, z)), hair));
  }
  if (look.beard) parts.push(paint(shell(1.07, seg, (x, y, z) => y < -0.15 && z < 0.35 && !(Math.abs(x) < 0.28 && y > -0.42 && z < -0.6)), hair));
  if (hi) {
    // face: nose, eyes, brows, mouth, ears
    const nose = new THREE.ConeGeometry(0.15, 0.42, 4); nose.rotateX(-Math.PI / 2 - 0.25); nose.rotateZ(Math.PI / 4);
    parts.push(paint(place(nose, 0, -0.05, -1.0, 1, 1, 1), skinColor));
    for (const sx of [-1, 1]) {
      parts.push(paint(place(ball(0.14, 8), sx * 0.34, 0.15, -0.83, 1.25, 0.75, 0.5), EYE_WHITE));
      parts.push(paint(place(ball(0.075, 6), sx * 0.34, 0.15, -0.9, 1, 1, 0.6), DARK));
      parts.push(paint(place(new THREE.BoxGeometry(0.3, 0.06, 0.08), sx * 0.34, 0.32, -0.88, 1, 1, 1, 0, 0, sx * -0.12), look.beard || !look.woman ? hair : BROW));
      parts.push(paint(place(ball(0.24, 8), sx * 0.86, 0.05, 0.05, 0.35, 1, 0.65), skinColor));
    }
    if (!look.beard) parts.push(paint(place(ball(0.2, 8), 0, -0.4, -0.88, 1.1, 0.28, 0.45), LIP));
  } else {
    parts.push(paint(place(new THREE.ConeGeometry(0.15, 0.4, 4).rotateX(-Math.PI / 2 - 0.25), 0, -0.05, -0.98), skinColor));
  }
  const head = merge(parts);
  head.scale(R, R, R);
  head.translate(0, NECK_Y + 0.115, 0.005);
  return head;
}

// ---------- the body: tunic or long dress, with neck, short sleeves and belt ----------
// Profile (radius, height) turned around the body's centre line, then squashed front-to-back.
const TUNIC = [[0.001, 0.47], [0.2, 0.47], [0.205, 0.55], [0.19, 0.75], [0.17, 0.9], [0.18, 1.0], [0.205, 1.14], [0.215, 1.28], [0.19, 1.38], [0.12, 1.43], [0.06, 1.46], [0.001, 1.46]];
const DRESS = [[0.001, 0.04], [0.25, 0.04], [0.235, 0.2], [0.2, 0.55], [0.18, 0.78], [0.155, 0.92], [0.17, 1.02], [0.2, 1.15], [0.205, 1.28], [0.18, 1.38], [0.11, 1.43], [0.055, 1.46], [0.001, 1.46]];
export function bodyGeometry(look, skinColor, hi) {
  const seg = hi ? 24 : 10, cloth = look.tunic || 0xffffff;
  const prof = (look.woman ? DRESS : TUNIC).map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.LatheGeometry(prof, seg), p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x), skirt = smoothstep(0.95, 0.5, y);
    const fold = 1 + 0.045 * skirt * Math.sin(a * 9 + y * 3);        // folds in the cloth below the belt
    x *= fold; z *= fold * 0.72;                                     // bodies are deeper side to side than front to back
    if (y > 1.1 && y < 1.4) z -= 0.012;                              // a little chest
    p.setXYZ(i, x, y, z);
  }
  const parts = [paint(body, cloth)];
  // belt (or the girdle of a dress)
  const belt = new THREE.TorusGeometry(1, 0.13, hi ? 6 : 3, seg); belt.rotateX(Math.PI / 2);
  parts.push(paint(place(belt, 0, look.woman ? 0.95 : 0.9, 0, 0.18, 0.2, 0.135), look.soldier ? DARK : (look.apron || 0x6b523a)));
  // short sleeves at the shoulders
  for (const sx of [-1, 1]) parts.push(paint(place(limb(0.17, 0.062, 0.058, seg >> 1), sx * SHOULDER_X, SHOULDER_Y + 0.02, 0, 1, 1, 0.95, 0, 0, sx * 0.1), cloth));
  for (const sx of [-1, 1]) parts.push(paint(place(ball(0.062, seg >> 1), sx * (SHOULDER_X - 0.012), SHOULDER_Y + 0.015, 0, 1, 0.8, 0.95), cloth));
  parts.push(paint(place(limb(0.09, 0.05, 0.055, seg >> 1), 0, NECK_Y + 0.04, 0.005), skinColor));     // neck
  if (look.apron) parts.push(paint(place(new THREE.CylinderGeometry(0.2, 0.215, 0.45, seg, 1, true, Math.PI * 0.6, Math.PI * 0.8), 0, 0.68, -0.012, 1, 1, 0.78), look.apron));
  if (look.cloak && !look.woman) {
    // a mantle over the back and one shoulder
    const mantle = new THREE.LatheGeometry(TUNIC.slice(1, 9).map(([r, y]) => new THREE.Vector2(r * 1.12, y + 0.02)), seg, -Math.PI * 0.62, Math.PI * 1.12);   // across the back and over the left shoulder
    parts.push(paint(place(mantle, 0, 0, 0, 1, 1, 0.8), look.cloak));
  }
  if (look.woman && look.cloak) {
    const shawl = new THREE.LatheGeometry(DRESS.slice(5, 10).map(([r, y]) => new THREE.Vector2(r * 1.1, y + 0.02)), seg, -Math.PI * 0.45, Math.PI * 0.9);    // round the back of the shoulders
    parts.push(paint(place(shawl, 0, 0, 0, 1, 1, 0.8), look.cloak));
  }
  if (look.soldier) {
    parts.push(paint(place(new THREE.BoxGeometry(0.05, 0.5, 0.08), -0.24, 0.62, 0.03, 1, 1, 1, 0.12, 0, 0.05), 0x4a3524));   // sword in its scabbard
    parts.push(paint(place(new THREE.BoxGeometry(0.06, 0.1, 0.06), -0.25, 0.92, 0.0), 0x8a6a3a));
    parts.push(paint(place(new THREE.BoxGeometry(0.04, 0.22, 0.05), 0.2, 0.78, -0.07), 0x4a3524));                         // dagger
  }
  return merge(parts);
}

// ---------- arm and leg (hanging from their joint at the origin) ----------
export function armGeometry(skinColor, hi) {
  const seg = hi ? 10 : 5;
  const upper = limb(0.27, 0.05, 0.043, seg), fore = limb(0.25, 0.043, 0.033, seg);
  place(fore, 0, -0.27, 0, 1, 1, 1, 0.22, 0, 0);                                        // elbows bend a little
  const hand = place(ball(0.04, seg), 0, -0.53, -0.06, 0.8, 1.3, 0.55, 0.22, 0, 0);
  const elbow = place(ball(0.044, seg), 0, -0.27, 0);
  return merge([paint(upper, skinColor), paint(elbow, skinColor), paint(fore, skinColor), paint(hand, skinColor)]);
}
export function legGeometry(look, skinColor, hi) {
  const seg = hi ? 10 : 5, leg = look.soldier ? 0x5a4636 : skinColor;
  const thigh = limb(0.42, 0.075, 0.055, seg), shin = limb(0.4, 0.055, 0.038, seg);
  place(shin, 0, -0.42, 0);
  const knee = place(ball(0.056, seg), 0, -0.42, 0);
  const foot = place(ball(0.06, seg), 0, -0.84, -0.055, 0.75, 0.42, 1.75);
  const sole = place(new THREE.BoxGeometry(0.1, 0.02, 0.24), 0, -0.875, -0.05);
  return merge([paint(thigh, leg), paint(knee, leg), paint(shin, leg), paint(foot, look.soldier ? DARK : 0x6b4a32), paint(sole, DARK)]);
}

// ---------- poses ----------
// legSwing/armSwing: radians, forward positive. raise: lifts both arms (0 = down, 2.6 = overhead).
// bob: body lift in metres. Returns the joint rotations for the four limbs.
export function walkPose(phase, amount = 1) {
  const s = Math.sin(phase);
  return { legL: s * 0.42 * amount, legR: -s * 0.42 * amount, armL: -s * 0.32 * amount, armR: s * 0.32 * amount, bob: Math.abs(Math.cos(phase)) * 0.035 * amount };
}

// A complete figure for one of the named characters: a group with joints you can pose.
export function makeFigure(look, i, material) {
  const skin = look.skin || SKIN[i % SKIN.length];
  const g = new THREE.Group(), body = new THREE.Group();
  const mesh = (geo) => { const m = new THREE.Mesh(geo, material); m.castShadow = true; return m; };
  body.add(mesh(bodyGeometry(look, skin, true)), mesh(headGeometry(look, skin, true)));
  const joint = (x, y, geo) => { const j = new THREE.Group(); j.position.set(x, y, 0); j.add(mesh(geo)); body.add(j); return j; };
  const arm = armGeometry(skin, true), leg = legGeometry(look, skin, true);
  const armL = joint(-SHOULDER_X - 0.01, SHOULDER_Y, arm), armR = joint(SHOULDER_X + 0.01, SHOULDER_Y, arm);
  const legL = joint(-HIP_X, HIP_Y, leg), legR = joint(HIP_X, HIP_Y, leg);
  armL.rotation.z = -0.06; armR.rotation.z = 0.06;                                    // arms rest slightly away from the body
  g.add(body);
  return {
    group: g,
    pose({ legL: a = 0, legR: b = 0, armL: c = 0, armR: d = 0, bob = 0, raiseL = 0, raiseR = 0 }) {
      legL.rotation.x = a; legR.rotation.x = b; armL.rotation.x = c + raiseL; armR.rotation.x = d + raiseR;
      body.position.y = bob;
    },
  };
}
