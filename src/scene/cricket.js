import * as THREE from 'three';
import { EKANA } from '../../shared/layouts.js';
import { glowingLambert, instanced, person, points, ringStrip, simplePerson, stadiumSeat } from './parts.js';

// The whole playing surface is one texture, so nothing flickers at a distance.
function fieldTexture() {
  const size = 2048;
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const x = c.getContext('2d');
  const m = size / 172; // pixels per metre
  x.fillStyle = '#24502c';
  x.fillRect(0, 0, size, size);
  x.translate(size / 2, size / 2);
  x.scale(m, m);
  x.save();
  x.beginPath();
  x.ellipse(0, 0, EKANA.field.a, EKANA.field.b, 0, 0, Math.PI * 2);
  x.clip();
  for (let i = -10; i < 10; i++) {
    x.fillStyle = i % 2 ? '#3d7a44' : '#346c3b';
    x.fillRect(i * 8.4, -90, 8.4, 180);
  }
  x.restore();
  x.strokeStyle = '#f6f2e6';
  x.lineWidth = 0.6;
  x.beginPath();
  x.ellipse(0, 0, EKANA.field.a - 3, EKANA.field.b - 3, 0, 0, Math.PI * 2);
  x.stroke();
  // 30-yard circle: two half circles joined by straight lines.
  x.lineWidth = 0.22;
  x.setLineDash([1.2, 1.2]);
  x.beginPath();
  x.arc(0, -10.06, 27.43, Math.PI, 0);
  x.arc(0, 10.06, 27.43, 0, Math.PI);
  x.closePath();
  x.stroke();
  x.setLineDash([]);
  // The square, then the match pitch.
  x.fillStyle = '#5b8450';
  x.fillRect(-14, -12, 28, 24);
  x.fillStyle = '#bfa577';
  x.fillRect(-1.52, -11.3, 3.05, 22.6);
  x.strokeStyle = '#fff';
  x.lineWidth = 0.12;
  for (const s of [-1, 1]) {
    x.beginPath();
    x.moveTo(-1.32, s * 10.06);
    x.lineTo(1.32, s * 10.06);
    x.moveTo(-1.83, s * 8.84);
    x.lineTo(1.83, s * 8.84);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

export function buildCricket({ seats, art }) {
  const root = new THREE.Group();
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  };
  const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const two = (color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  const lit = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });

  root.add(new THREE.HemisphereLight('#f3f4ff', '#33402f', 1.5));
  for (const [x, z] of [[90, 90], [-90, -90]]) {
    const d = new THREE.DirectionalLight('#fff6e6', 1.15);
    d.position.set(x, 130, z);
    root.add(d);
  }

  add(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), lit('#0f0e16'), 0, -1.2);
  add(new THREE.CircleGeometry(86, 96).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: fieldTexture() }));
  const city = [];
  for (let i = 0; i < 3400; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 175 + Math.random() ** 1.7 * 460;
    const x = Math.cos(a) * d;
    city.push(Math.random() < 0.6 ? Math.round(x / 22) * 22 : x, Math.random() * 3, Math.sin(a) * d);
  }
  root.add(points(city, 1.7, '#ffb27a', 0.7));

  // Stands.
  const concrete = two('#77727a');
  const stand = (ring, from, to, front) => {
    const steps = [[ring.a - 1.2, ring.b - 1.2, front], [ring.a - 1.2, ring.b - 1.2, ring.y + 0.8], [ring.a - 1, ring.b - 1, ring.y + 0.8], [ring.a - 1, ring.b - 1, ring.y]];
    for (let r = 0; r < ring.rows; r++) {
      const o = r * ring.depth;
      const y = ring.y + r * ring.rise;
      steps.push([ring.a + o - 0.4, ring.b + o - 0.4, y], [ring.a + o + 0.42, ring.b + o + 0.42, y]);
    }
    root.add(new THREE.Mesh(ringStrip(steps, from, to, Math.round((to - from) * 0.8)), concrete));
  };
  const { lower, upper, gallery, boxes } = EKANA;
  for (const [from, to] of [[-55, 55], [125, 235]]) {
    stand(lower, from, to, 0);
    stand(upper, from, to, upper.y - 2.6);
    root.add(new THREE.Mesh(ringStrip([[upper.a - 1.3, upper.b - 1.3, upper.y - 1.6], [upper.a - 1.3, upper.b - 1.3, upper.y - 0.4]], from, to), lit('#ff6a4a')));
  }
  for (const [from, to, levels] of [[55, 125, 2], [235, 305, 1]]) {
    stand(gallery, from, to, 0);
    for (let k = 0; k < 2; k++) {
      const y = boxes.y + k * 4.6;
      root.add(new THREE.Mesh(ringStrip([[boxes.a - 0.8, boxes.b - 0.8, y - 1], [boxes.a - 0.8, boxes.b - 0.8, y], [boxes.a + 5, boxes.b + 5, y], [boxes.a + 5, boxes.b + 5, y + 3.6]], from, to, 48), two('#8b8078')));
      root.add(new THREE.Mesh(ringStrip([[boxes.a + 2.4, boxes.b + 2.4, y + 0.2], [boxes.a + 2.4, boxes.b + 2.4, y + 3.2]], from, to, 48), lit(k < levels ? '#c99a62' : '#6d6a78')));
    }
  }

  // Outer wall, and a roof that is lifted off in the overview so every seat can be reached.
  root.add(new THREE.Mesh(ringStrip([[134, 136, -1.2], [134, 136, 30]]), two('#2c2630')));
  const roof = new THREE.Group();
  for (const [from, to] of [[55, 125], [235, 305]]) {
    roof.add(new THREE.Mesh(ringStrip([[boxes.a - 0.8, boxes.b - 0.8, 22], [boxes.a - 0.8, boxes.b - 0.8, 23.2], [boxes.a + 20, boxes.b + 20, 24]], from, to, 48), two('#a49a92')));
  }
  roof.add(new THREE.Mesh(ringStrip([[113, 115, 36.5], [135, 137, 33]]), two('#b9b4bd')));
  roof.add(new THREE.Mesh(ringStrip([[113, 115, 35.9], [113, 115, 36.9]]), two('#e8e2dc')));
  const lamps = [];
  for (let i = 0; i < 132; i++) {
    if (i % 11 > 6) continue;
    const a = (i / 132) * Math.PI * 2;
    lamps.push(112.6 * Math.cos(a), 36, 114.6 * Math.sin(a));
  }
  roof.add(points(lamps, 3.4, '#ffffff'));
  root.add(roof);

  // Boundary boards, sight screens, replay screens.
  const boards = ['#ff5b3a', '#fbf3e6', '#1c6f7c', '#ffd08a'];
  for (let i = 0; i < 40; i++) {
    if (i % 20 === 10 || i % 20 === 9) continue; // gap for the sight screens
    root.add(new THREE.Mesh(ringStrip([[80.5, 82.5, 0], [80.5, 82.5, 1]], i * 9 + 0.3, i * 9 + 8.7, 6), lit(boards[i % 4])));
  }
  for (const s of [-1, 1]) add(cube(10, 4.4, 0.4), lit('#dedbd2'), 0, 2.2, s * 82.6);
  const texture = new THREE.CanvasTexture(art);
  texture.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.MeshBasicMaterial({ map: texture });
  for (const deg of [52, 232]) {
    const a = THREE.MathUtils.degToRad(deg);
    const p = new THREE.Vector3(110 * Math.cos(a), 27, 112 * Math.sin(a));
    const back = add(cube(20, 9.8, 0.6), two('#17131a'), p.x * 1.004, p.y, p.z * 1.004);
    const face = add(new THREE.PlaneGeometry(19, 8.87), screen, p.x, p.y, p.z);
    back.lookAt(0, 18, 0);
    face.lookAt(0, 18, 0);
    face.position.addScaledVector(p.clone().setY(0).normalize(), -0.5);
  }

  // Players, umpires and stumps.
  const figure = (x, z, shirt, pose = 0) => {
    const g = new THREE.Group();
    const part = (geometry, color, px, py, pz) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
      mesh.position.set(px, py, pz);
      g.add(mesh);
      return mesh;
    };
    part(new THREE.CapsuleGeometry(0.1, 0.7, 3, 8), shirt, -0.13, 0.45, 0);
    part(new THREE.CapsuleGeometry(0.1, 0.7, 3, 8), shirt, 0.13, 0.45, 0);
    part(new THREE.CapsuleGeometry(0.22, 0.42, 4, 10), shirt, 0, 1.2, 0);
    part(new THREE.SphereGeometry(0.14, 12, 10), '#8a5a3c', 0, 1.72, 0);
    part(new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, 1.5), shirt, 0, 1.75, 0);
    for (const s of [-1, 1]) part(new THREE.CapsuleGeometry(0.065, 0.52, 3, 6), shirt, s * 0.3, 1.2, 0).rotation.z = s * 0.35;
    if (pose === 1) part(cube(0.11, 0.85, 0.05), '#e8cf9a', 0.42, 0.5, 0.1).rotation.z = 0.25;
    g.position.set(x, 0, z);
    g.lookAt(0, 0, 0);
    root.add(g);
  };
  const field = '#2f7fd0';
  const bat = '#ff7a3c';
  [[0, 12.5], [-1.6, 18], [3.4, 13.5], [24, 8], [-25, 3], [18, -21], [-17, -23], [52, 38], [-58, 22], [30, -60], [-46, -50]].forEach(([x, z]) => figure(x, z, field));
  figure(0.6, 9.3, bat, 1);
  figure(-1.4, -9, bat, 1);
  figure(0.9, -12.4, '#ece7da');
  figure(-21, 9.5, '#ece7da');
  for (const s of [-1, 1]) for (const x of [-0.11, 0, 0.11]) add(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), lit('#ffe08a'), x, 0.36, s * 10.06);

  // Seats and crowd: simple figures far away, detailed ones around the viewer.
  const glow = { value: 0.4 };
  const seatMesh = instanced(stadiumSeat().scale(0.84, 1, 0.9), glowingLambert(glow), seats);
  const shades = ['#33638f', '#b5583a', '#cfc8bb', '#2a3350', '#a98a43', '#39706a', '#833a36', '#4a4d56', '#8f8a86', '#23252e'].map((c) => new THREE.Color(c));
  const shade = (i) => shades[(i * 7 + (i >> 3) * 5) % shades.length];
  const cloth = () => new THREE.MeshLambertMaterial({ color: '#fff', vertexColors: true });
  const crowd = instanced(simplePerson(), cloth(), seats);
  seats.forEach((s, i) => crowd.setColorAt(i, shade(i)));
  const nearCrowd = instanced(person(), cloth(), seats.slice(0, 700));
  nearCrowd.count = 0;
  root.add(seatMesh, crowd, nearCrowd);

  return {
    root, seatMesh, crowd, nearCrowd, shade, texture, peopleOnlyFromSeat: true, far: 1500,
    background: '#0f0e16', fog: [420, 900], bloom: [0.2, 0.5, 0.92],
    look: new THREE.Vector3(0, 0.6, 0), eye: 1.3,
    overview: { pos: new THREE.Vector3(70, 215, 225), target: new THREE.Vector3(0, 0, 8), min: 60, max: 420, polar: 1.3 },
    update(t, mode, dt) {
      const goal = { overview: 0.4, section: 0.2, seat: 0.03 }[mode];
      glow.value += (goal - glow.value) * (1 - Math.exp(-dt * 3));
      roof.visible = mode === 'seat';
    },
  };
}
