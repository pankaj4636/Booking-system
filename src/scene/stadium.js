import * as THREE from 'three';
import { BOWL, STAGE } from '../../shared/layouts.js';
import { beam, glowingLambert, instanced, person, stadiumSeat } from './parts.js';

const rad = THREE.MathUtils.degToRad;

// A strip of quads between rings of an ellipse: [semi-axis a, semi-axis b, height].
function ringStrip(rings, from = 0, to = 360, steps = 120) {
  const pos = [];
  const index = [];
  const cols = steps + 1;
  rings.forEach(([a, b, y]) => {
    for (let i = 0; i < cols; i++) {
      const t = rad(from + ((to - from) * i) / steps);
      pos.push(a * Math.cos(t), y, b * Math.sin(t));
    }
  });
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < steps; i++) {
      const p = r * cols + i;
      index.push(p, p + cols, p + 1, p + 1, p + cols, p + cols + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

const dot = (() => {
  const c = Object.assign(document.createElement('canvas'), { width: 32, height: 32 });
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0.25, '#fff');
  g.addColorStop(1, '#000');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  return c;
})();

function points(list, size, color, opacity = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({
    size, color, map: new THREE.CanvasTexture(dot), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}

export function buildStadium({ seats, art, taken }) {
  const root = new THREE.Group();
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  };
  const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const concrete = new THREE.MeshLambertMaterial({ color: '#54404a', side: THREE.DoubleSide });
  const steel = new THREE.MeshLambertMaterial({ color: '#17101a' });

  root.add(new THREE.HemisphereLight('#ffd9d0', '#3a2030', 1.5));
  const key = new THREE.DirectionalLight('#ffe3d0', 1.1);
  key.position.set(30, 80, 40);
  root.add(key);
  const wash = new THREE.PointLight('#ff8a66', 420, 60, 1.6);
  wash.position.set(0, 13, -25);
  root.add(wash);

  // Ground, pitch and the city beyond.
  add(new THREE.CircleGeometry(400, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0d070c' }), 0, -0.6);
  add(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2).scale(36, 1, 46), new THREE.MeshLambertMaterial({ color: '#33252c' }), 0, -0.02);
  const city = [];
  for (let i = 0; i < 2600; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 95 + Math.random() ** 1.6 * 260;
    const street = Math.random() < 0.6;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    city.push(street ? Math.round(x / 14) * 14 : x, Math.random() * 2, z);
  }
  root.add(points(city, 0.9, '#ffb27a', 0.75));

  // Stepped stands.
  for (const ring of [BOWL.lower, BOWL.upper]) {
    const steps = [[ring.a - 1.2, ring.b - 1.2, 0], [ring.a - 1.2, ring.b - 1.2, ring.y + 0.9], [ring.a - 1, ring.b - 1, ring.y + 0.9], [ring.a - 1, ring.b - 1, ring.y]];
    if (ring === BOWL.upper) steps[0] = [ring.a - 1.2, ring.b - 1.2, ring.y - 1.6];
    for (let r = 0; r < ring.rows; r++) {
      const o = r * ring.depth;
      const y = ring.y + r * ring.rise;
      steps.push([ring.a + o - 0.45, ring.b + o - 0.45, y], [ring.a + o + 0.5, ring.b + o + 0.5, y]);
    }
    root.add(new THREE.Mesh(ringStrip(steps, BOWL.from, BOWL.to), concrete));
  }
  const { boxes } = BOWL;
  root.add(new THREE.Mesh(ringStrip([
    [boxes.a - 1.2, boxes.b - 1.2, 8.4], [boxes.a - 1.2, boxes.b - 1.2, boxes.y], [boxes.a + 0.7, boxes.b + 0.7, boxes.y],
    [boxes.a + 0.7, boxes.b + 0.7, boxes.y + 0.35], [boxes.a + 3, boxes.b + 3, boxes.y + 0.35], [boxes.a + 3, boxes.b + 3, 14],
  ], BOWL.from, BOWL.to), new THREE.MeshLambertMaterial({ color: '#4a3030', side: THREE.DoubleSide })));

  // LED ribbons and the roof ring.
  const ribbon = new THREE.MeshBasicMaterial({ color: '#ff6a4a', side: THREE.DoubleSide });
  root.add(new THREE.Mesh(ringStrip([[54.75, 64.75, 13.6], [54.75, 64.75, 14.1]], BOWL.from, BOWL.to), ribbon));
  root.add(new THREE.Mesh(ringStrip([[34.75, 44.75, 2.1], [34.75, 44.75, 2.35]], BOWL.from, BOWL.to), ribbon));
  root.add(new THREE.Mesh(ringStrip([[71, 81, -0.6], [73, 83, 27], [71, 81, 30], [80, 90, 31], [80, 90, 29.5], [76, 86, -0.6]]),
    new THREE.MeshLambertMaterial({ color: '#2b1c26', side: THREE.DoubleSide })));
  root.add(new THREE.Mesh(ringStrip([[80.1, 90.1, 30.2], [80.1, 90.1, 30.9]]), new THREE.MeshBasicMaterial({ color: '#ffd9c0', side: THREE.DoubleSide })));
  const roof = [];
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    roof.push(71 * Math.cos(a), 30.2, 81 * Math.sin(a));
  }
  root.add(points(roof, 1.3, '#fff1dd'));

  // Stage, LED walls, truss and band.
  add(cube(34, 1.8, 13), steel, 0, 0.9, -34);
  add(cube(4, 1.6, 7), steel, 0, 0.8, -25);
  add(cube(34.2, 0.12, 0.12), ribbon, 0, 1.8, -27.5);
  add(cube(4.2, 0.1, 0.1), ribbon, 0, 1.6, -21.5);
  const texture = new THREE.CanvasTexture(art);
  texture.colorSpace = THREE.SRGBColorSpace;
  const led = new THREE.MeshBasicMaterial({ map: texture });
  add(new THREE.PlaneGeometry(27, 12.6), led, 0, 9.4, -39.4);
  for (const side of [-1, 1]) {
    const g = new THREE.PlaneGeometry(9, 12);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (side < 0 ? 0.08 : 0.58) + uv.getX(i) * 0.35);
    const wing = add(g, led, side * 21, 8.2, -36.5);
    wing.rotation.y = -side * 0.45;
    add(cube(1.1, 20, 1.1), steel, side * 15.6, 10, -29);
    add(cube(2.2, 7, 1.6), steel, side * 13.2, 12.5, -28.6);
  }
  add(cube(33, 1.1, 1.1), steel, 0, 19.6, -29);
  add(cube(33, 1.1, 1.1), steel, 0, 17.6, -39);
  const dark = new THREE.MeshLambertMaterial({ color: '#0c0609' });
  for (const [x, z] of [[-6, -31], [-2.2, -30], [2.4, -30.2], [6.4, -31.4]]) {
    add(new THREE.CapsuleGeometry(0.26, 1.05, 4, 8), dark, x, 2.6, z);
    add(new THREE.SphereGeometry(0.19, 10, 8), dark, x, 3.6, z);
  }
  add(cube(3, 1, 2), steel, 0, 2.3, -35);
  const lamps = [];
  const beams = ['#ff5a3c', '#ff9fbd', '#5fd6e8', '#ffd08a', '#ff5a3c', '#ffd08a', '#5fd6e8', '#ff9fbd', '#ff5a3c'].map((color, i) => {
    const b = beam(color, 62, 4.2, 0.34);
    b.position.set((i - 4) * 3.7, 19, -29);
    lamps.push(b.position.x, 19, -28.4);
    root.add(b);
    return b;
  });
  root.add(points(lamps, 1.6, '#fff4e4'));

  // Seats and the people already in them.
  const glow = { value: 0.55 };
  const seatMesh = instanced(stadiumSeat(), glowingLambert(glow), seats);
  root.add(seatMesh);
  const crowd = instanced(person(), new THREE.MeshLambertMaterial({ color: '#fff' }), seats);
  const shades = ['#4b2b33', '#5d3a3a', '#2e2530', '#6b4a44', '#3a2f45', '#7a3a34'].map((c) => new THREE.Color(c));
  seats.forEach((s, i) => crowd.setColorAt(i, shades[(i * 7 + s.num) % shades.length]));
  root.add(crowd);

  const phones = [];
  seats.forEach((s) => { if (taken.has(s.id) && Math.random() < 0.16) phones.push(s.x, s.y + 1.45, s.z); });
  const phoneLights = points(phones, 0.34, '#fff2e0', 0.9);
  root.add(phoneLights);

  return {
    root, seatMesh, crowd, texture,
    background: '#0d070c', fog: [150, 380], bloom: [0.42, 0.5, 0.82],
    look: new THREE.Vector3(STAGE.x, 6.5, STAGE.z), eye: 1.32,
    overview: { pos: new THREE.Vector3(30, 92, 92), target: new THREE.Vector3(0, 3, -5), min: 45, max: 190, polar: 1.25 },
    update(t, mode, dt) {
      const goal = { overview: 0.55, section: 0.22, seat: 0.03 }[mode];
      glow.value += (goal - glow.value) * (1 - Math.exp(-dt * 3));
      phoneLights.material.opacity = 0.6 + Math.sin(t * 3) * 0.25;
      beams.forEach((b, i) => {
        const s = t * 0.5 + i * 0.7;
        b.lookAt((i - 4) * 9 + Math.sin(s) * 16, 16 + Math.sin(s * 0.8 + i) * 13, 25);
      });
    },
  };
}
