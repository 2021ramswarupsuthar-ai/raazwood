// Procedural furniture models (original geometry, no third-party assets). Used by the homepage 3D showcase and by
// scripts/render-assets.mjs which renders the still images from the very same models. Units are metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ModelKey } from '../showcase.ts';

type Mats = { wood: THREE.MeshPhysicalMaterial; woodDark: THREE.MeshPhysicalMaterial; fabric: THREE.MeshStandardMaterial; fabricAlt: THREE.MeshStandardMaterial; accent: THREE.MeshStandardMaterial; brass: THREE.MeshStandardMaterial };

// ---------- textures ----------
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

/** Sheesham-like grain: warm base, long flowing dark streaks and fine pores. */
function woodTexture(base: string, streak: string, seed: number): THREE.CanvasTexture {
  const r = rng(seed);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 150; i++) {
    const y = r() * 1024;
    const amp = 4 + r() * 26;
    const freq = 0.002 + r() * 0.006;
    const phase = r() * 6.28;
    g.strokeStyle = streak;
    g.globalAlpha = 0.05 + r() * 0.3;
    g.lineWidth = 0.6 + r() * (r() < 0.08 ? 14 : 3.5);
    g.beginPath();
    for (let x = 0; x <= 1024; x += 16) {
      const yy = y + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.1 + phase) * amp * 0.25;
      if (x === 0) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.stroke();
  }
  for (let i = 0; i < 5000; i++) {
    g.globalAlpha = 0.12 * r();
    g.fillStyle = r() < 0.8 ? streak : '#e9c9a0';
    g.fillRect(r() * 1024, r() * 1024, 1 + r() * 5, 1);
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Fine woven fabric. */
function fabricTexture(base: string, seed: number): THREE.CanvasTexture {
  const r = rng(seed);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      g.fillStyle = (x + y) % 4 === 0 ? `rgba(255,255,255,${0.12 * r()})` : `rgba(60,45,30,${0.14 * r()})`;
      g.fillRect(x, y, 2, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

function materials(): Mats {
  const wood = new THREE.MeshPhysicalMaterial({ map: woodTexture('#8f5a32', '#3a1f0f', 7), roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 });
  const woodDark = new THREE.MeshPhysicalMaterial({ map: woodTexture('#6f4224', '#2a1509', 11), roughness: 0.46, clearcoat: 0.4, clearcoatRoughness: 0.4 });
  const fabric = new THREE.MeshStandardMaterial({ map: fabricTexture('#e9e0d1', 3), roughness: 0.96 });
  const fabricAlt = new THREE.MeshStandardMaterial({ map: fabricTexture('#c9b79c', 5), roughness: 0.97 });
  const accent = new THREE.MeshStandardMaterial({ map: fabricTexture('#9a6b4b', 9), roughness: 0.95 });
  const brass = new THREE.MeshStandardMaterial({ color: '#c29a5b', metalness: 1, roughness: 0.28 });
  return { wood, woodDark, fabric, fabricAlt, accent, brass };
}

// ---------- geometry helpers ----------
type V3 = [number, number, number];

/** Box with softened edges. The wood grain is turned to run along the longest side, like real timber. */
function box(parent: THREE.Object3D, size: V3, pos: V3, mat: THREE.Material, radius = 0.008, segments = 3): THREE.Mesh {
  const [w, h, d] = size;
  const rr = Math.min(radius, Math.min(w, h, d) / 2.05);
  const geo = new RoundedBoxGeometry(w, h, d, segments, rr);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const p = geo.attributes.position as THREE.BufferAttribute;
  const n = geo.attributes.normal as THREE.BufferAttribute;
  const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  for (let i = 0; i < uv.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)];
    const nn = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const face = nn[0] > nn[1] && nn[0] > nn[2] ? 0 : nn[1] > nn[2] ? 1 : 2;
    const axes = [0, 1, 2].filter((a) => a !== face);
    const uAxis = axes.includes(long) ? long : axes[0];
    const vAxis = axes.find((a) => a !== uAxis)!;
    uv.setXY(i, v[uAxis] * 0.9 + pos[0] * 0.37, v[vAxis] * 1.6 + pos[1] * 0.53 + pos[2] * 0.29);
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Soft upholstered block (cushion, mattress, pillow). */
function cushion(parent: THREE.Object3D, size: V3, pos: V3, mat: THREE.Material, radius: number): THREE.Mesh {
  const [w, h, d] = size;
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 6, Math.min(radius, Math.min(w, h, d) / 2.01)), mat);
  m.position.set(...pos);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Turned / tapered round leg. */
function leg(parent: THREE.Object3D, top: number, bottom: number, height: number, pos: V3, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 28), mat);
  m.position.set(...pos);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const sym = (v: number) => [-v, v];

// ---------- models ----------
function bed(m: Mats): THREE.Group {
  const g = new THREE.Group();
  const W = 1.86, L = 2.1;
  for (const x of sym(W / 2)) box(g, [0.07, 0.24, L], [x, 0.3, 0], m.wood, 0.012);
  box(g, [W + 0.09, 0.3, 0.08], [0, 0.31, L / 2], m.wood, 0.014);
  box(g, [W - 0.2, 0.012, 0.012], [0, 0.31, L / 2 + 0.043], m.woodDark, 0.002);
  box(g, [W - 0.04, 0.05, L - 0.06], [0, 0.26, 0], m.woodDark);
  for (const x of sym(W / 2)) {
    box(g, [0.11, 0.5, 0.11], [x, 0.25, L / 2], m.woodDark, 0.014);
    box(g, [0.12, 1.16, 0.11], [x, 0.58, -L / 2], m.woodDark, 0.014);
  }
  // headboard: framed panel with vertical slats
  box(g, [W + 0.2, 0.09, 0.13], [0, 1.18, -L / 2], m.wood, 0.03);
  box(g, [W - 0.1, 0.07, 0.06], [0, 0.5, -L / 2], m.wood);
  const slats = 13;
  for (let i = 0; i < slats; i++) {
    const x = -((W - 0.26) / 2) + (i * (W - 0.26)) / (slats - 1);
    box(g, [0.085, 0.64, 0.032], [x, 0.84, -L / 2], m.wood, 0.01);
  }
  // mattress and bedding
  cushion(g, [W - 0.1, 0.2, L - 0.12], [0, 0.42, 0], m.fabric, 0.055);
  cushion(g, [W - 0.06, 0.09, L * 0.62], [0, 0.525, L * 0.16], m.fabricAlt, 0.04);
  cushion(g, [W - 0.045, 0.035, 0.46], [0, 0.575, L * 0.27], m.accent, 0.016);
  cushion(g, [W - 0.07, 0.06, 0.18], [0, 0.575, -L * 0.13], m.fabric, 0.03);
  for (const x of sym(0.42)) {
    const p = cushion(g, [0.68, 0.16, 0.38], [x, 0.63, -L / 2 + 0.3], m.fabric, 0.075);
    p.rotation.x = 0.42;
  }
  const c = cushion(g, [0.42, 0.24, 0.12], [0, 0.66, -L / 2 + 0.47], m.accent, 0.055);
  c.rotation.x = -0.2;
  return g;
}

function sofa(m: Mats): THREE.Group {
  const g = new THREE.Group();
  const W = 2.05, D = 0.86;
  for (const x of sym(W / 2)) for (const z of sym(D / 2 - 0.04)) leg(g, 0.036, 0.024, 0.16, [x, 0.08, z], m.woodDark);
  box(g, [W + 0.1, 0.11, D + 0.04], [0, 0.215, 0], m.wood, 0.02);
  // slatted arms with a broad arm rest
  for (const x of sym(W / 2)) {
    box(g, [0.16, 0.05, D + 0.07], [x, 0.66, 0.01], m.wood, 0.022);
    for (const z of sym(D / 2 - 0.03)) box(g, [0.07, 0.4, 0.07], [x, 0.455, z], m.woodDark, 0.012);
    for (let i = 0; i < 4; i++) box(g, [0.035, 0.38, 0.065], [x, 0.455, -0.24 + i * 0.16], m.wood, 0.008);
  }
  // back frame and slats
  box(g, [W - 0.02, 0.075, 0.07], [0, 0.86, -D / 2 + 0.02], m.wood, 0.025);
  for (let i = 0; i < 17; i++) box(g, [0.045, 0.58, 0.028], [-W / 2 + 0.1 + (i * (W - 0.2)) / 16, 0.55, -D / 2 + 0.02], m.wood, 0.007);
  const cw = (W - 0.18) / 3;
  for (let i = -1; i <= 1; i++) {
    cushion(g, [cw - 0.012, 0.17, D - 0.14], [i * cw, 0.365, 0.045], m.fabric, 0.065);
    const b = cushion(g, [cw - 0.02, 0.44, 0.17], [i * cw, 0.665, -D / 2 + 0.17], m.fabric, 0.08);
    b.rotation.x = -0.16;
  }
  const p1 = cushion(g, [0.38, 0.36, 0.11], [-W / 2 + 0.31, 0.64, -0.07], m.accent, 0.05);
  p1.rotation.set(-0.22, 0.28, 0.08);
  const p2 = cushion(g, [0.36, 0.34, 0.11], [W / 2 - 0.31, 0.63, -0.07], m.fabricAlt, 0.05);
  p2.rotation.set(-0.22, -0.28, -0.08);
  return g;
}

function chair(m: Mats): THREE.Group {
  const g = new THREE.Group();
  for (const x of sym(0.185)) {
    leg(g, 0.024, 0.018, 0.44, [x, 0.22, 0.17], m.woodDark);
    box(g, [0.042, 0.94, 0.042], [x, 0.47, -0.18], m.woodDark, 0.01);
    box(g, [0.024, 0.03, 0.34], [x, 0.16, 0], m.woodDark, 0.006);
  }
  box(g, [0.44, 0.045, 0.42], [0, 0.45, 0], m.wood, 0.016);
  cushion(g, [0.39, 0.045, 0.37], [0, 0.49, 0.01], m.fabricAlt, 0.022);
  box(g, [0.43, 0.095, 0.032], [0, 0.89, -0.185], m.wood, 0.015);
  box(g, [0.34, 0.04, 0.026], [0, 0.62, -0.18], m.wood, 0.01);
  for (const x of [-0.095, 0, 0.095]) box(g, [0.045, 0.23, 0.018], [x, 0.745, -0.182], m.wood, 0.006);
  return g;
}

function dining(m: Mats): THREE.Group {
  const g = new THREE.Group();
  const W = 1.75, D = 0.92;
  box(g, [W, 0.055, D], [0, 0.755, 0], m.wood, 0.018);
  box(g, [W - 0.2, 0.08, D - 0.2], [0, 0.69, 0], m.woodDark, 0.008);
  for (const x of sym(W / 2 - 0.13)) for (const z of sym(D / 2 - 0.13)) leg(g, 0.052, 0.032, 0.7, [x, 0.35, z], m.woodDark);
  const place = (x: number, z: number, ry: number) => {
    const c = chair(m);
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    g.add(c);
  };
  for (const x of [-0.43, 0.43]) {
    place(x, D / 2 + 0.12, Math.PI);
    place(x, -D / 2 - 0.12, 0);
  }
  place(W / 2 + 0.14, 0, -Math.PI / 2);
  place(-W / 2 - 0.14, 0, Math.PI / 2);
  // a simple bowl on the table
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m.brass);
  bowl.material.side = THREE.DoubleSide;
  bowl.position.set(0, 0.87, 0);
  bowl.scale.y = 0.6;
  bowl.castShadow = true;
  g.add(bowl);
  return g;
}

function wardrobe(m: Mats): THREE.Group {
  const g = new THREE.Group();
  const W = 1.62, H = 1.96, D = 0.56;
  for (const x of sym(W / 2 - 0.05)) for (const z of sym(D / 2 - 0.05)) leg(g, 0.042, 0.026, 0.12, [x, 0.06, z], m.woodDark);
  box(g, [W, H, D], [0, 0.12 + H / 2, 0], m.woodDark, 0.012);
  box(g, [W + 0.1, 0.075, D + 0.08], [0, 0.12 + H + 0.03, 0.01], m.wood, 0.028);
  box(g, [W + 0.05, 0.05, D + 0.04], [0, 0.145, 0.005], m.wood, 0.016);
  const dw = (W - 0.08) / 3;
  const front = D / 2 + 0.012;
  for (let i = -1; i <= 1; i++) {
    const x = i * dw;
    box(g, [dw - 0.016, 1.46, 0.028], [x, 1.27, front], m.wood, 0.006);
    // raised frame around an inset panel
    for (const sx of sym(dw / 2 - 0.065)) box(g, [0.045, 1.33, 0.016], [x + sx, 1.27, front + 0.018], m.wood, 0.006);
    for (const sy of [1.27 - 0.665, 1.27 + 0.665, 1.45]) box(g, [dw - 0.13, 0.045, 0.016], [x, sy, front + 0.018], m.wood, 0.006);
    const kx = x + (i === 1 ? -(dw / 2 - 0.05) : dw / 2 - 0.05);
    box(g, [0.016, 0.17, 0.022], [kx, 1.2, front + 0.035], m.brass, 0.007);
  }
  for (const x of sym((W - 0.08) / 4)) {
    box(g, [(W - 0.1) / 2, 0.27, 0.028], [x, 0.355, front], m.wood, 0.008);
    box(g, [0.2, 0.018, 0.022], [x, 0.38, front + 0.028], m.brass, 0.008);
  }
  return g;
}

function coffeeTable(m: Mats): THREE.Group {
  const g = new THREE.Group();
  const W = 1.12, D = 0.64;
  box(g, [W, 0.05, D], [0, 0.45, 0], m.wood, 0.022);
  box(g, [W - 0.14, 0.065, D - 0.14], [0, 0.393, 0], m.woodDark, 0.008);
  for (const x of sym(W / 2 - 0.09)) for (const z of sym(D / 2 - 0.09)) leg(g, 0.04, 0.025, 0.42, [x, 0.21, z], m.woodDark);
  for (let i = 0; i < 7; i++) box(g, [W - 0.16, 0.02, 0.055], [0, 0.17, -0.21 + i * 0.07], m.wood, 0.006);
  // two books and a brass vase for scale
  box(g, [0.26, 0.03, 0.18], [-0.24, 0.49, 0.02], m.accent, 0.006);
  box(g, [0.22, 0.026, 0.16], [-0.23, 0.519, 0.025], m.fabricAlt, 0.006);
  const pts = [[0.001, 0], [0.055, 0], [0.085, 0.06], [0.07, 0.13], [0.028, 0.17], [0.04, 0.215]].map(([x, y]) => new THREE.Vector2(x, y));
  const vase = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m.brass);
  vase.position.set(0.26, 0.475, -0.04);
  vase.castShadow = true;
  g.add(vase);
  return g;
}

function stool(m: Mats): THREE.Group {
  const g = new THREE.Group();
  const seat = leg(g, 0.2, 0.19, 0.055, [0, 0.47, 0], m.wood);
  seat.rotation.y = 0.3;
  cushion(g, [0.28, 0.05, 0.28], [0, 0.515, 0], m.accent, 0.025);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const l = leg(g, 0.027, 0.02, 0.47, [Math.cos(a) * 0.15, 0.225, Math.sin(a) * 0.15], m.woodDark);
    l.rotation.set(-Math.sin(a) * 0.1, 0, Math.cos(a) * 0.1);
    const s = box(g, [0.23, 0.026, 0.026], [Math.cos(a + Math.PI / 4) * 0.115, 0.16, Math.sin(a + Math.PI / 4) * 0.115], m.woodDark, 0.01);
    s.rotation.y = -(a + Math.PI / 4) + Math.PI / 2;
  }
  return g;
}

const BUILDERS: Record<ModelKey, (m: Mats) => THREE.Group> = { bed, sofa, dining, wardrobe, 'coffee-table': coffeeTable, stool };

/** Build a model centred on the origin with its feet on y = 0. */
export function buildFurniture(kind: ModelKey): THREE.Group {
  const mats = materials();
  const model = BUILDERS[kind](mats);
  const bounds = new THREE.Box3().setFromObject(model);
  const centre = bounds.getCenter(new THREE.Vector3());
  model.position.set(-centre.x, -bounds.min.y, -centre.z);
  const root = new THREE.Group();
  root.add(model);
  return root;
}

export function disposeObject(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const mat of [mesh.material].flat()) {
      (mat as THREE.MeshStandardMaterial).map?.dispose();
      mat.dispose();
    }
  });
}
