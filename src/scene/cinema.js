import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HALLS } from '../../shared/layouts.js';
import { beam, instanced, person, reclinerBase, reclinerLeather } from './parts.js';

function canvasTexture(w, h, draw, repeat) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

export function buildCinema({ seats, art, renderer, hall: HALL = HALLS.sample }) {
  const SCREEN = HALL.screen;
  const root = new THREE.Group();
  const halfW = HALL.width / 2;
  const backZ = HALL.front + HALL.rows * HALL.depth + 1.2;
  const wallZ = SCREEN.z - 0.6;
  const depth = backZ - wallZ;
  const midZ = (backZ + wallZ) / 2;
  const height = HALL.height;
  const bright = (height / 9.4) ** 1.7; // bigger rooms need stronger lamps

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const add = (geometry, material, x, y, z, ry = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const matte = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra });

  const carpetMap = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = '#4a4142';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = Math.random() < 0.5 ? 'rgba(20,14,16,.35)' : 'rgba(150,130,126,.22)';
      c.fillRect(Math.random() * w, Math.random() * h, 2, 1);
    }
  }, [8, 1]);
  const carpet = matte('#8d7d7a', { map: carpetMap });

  // Floor in front, then one platform per row with a lit step edge.
  const frontEdge = HALL.front - HALL.depth / 2;
  add(new THREE.BoxGeometry(HALL.width, 0.2, frontEdge - wallZ), carpet, 0, -0.1, (frontEdge + wallZ) / 2);
  const stepLight = new THREE.MeshBasicMaterial({ color: '#ffc58f' });
  const seatHalf = (HALL.perRow * HALL.pitch) / 2 + 0.35;
  for (let r = 0; r < HALL.rows; r++) {
    const top = r * HALL.rise;
    const z = HALL.front + r * HALL.depth;
    const d = r === HALL.rows - 1 ? HALL.depth + 1.3 : HALL.depth;
    add(new THREE.BoxGeometry(HALL.width, top + 0.2, d), carpet, 0, top / 2 - 0.1, z + (d - HALL.depth) / 2);
    if (!r) continue;
    for (const side of [-1, 1]) {
      const w = halfW - seatHalf - 0.3;
      const x = side * (seatHalf + w / 2);
      add(new THREE.BoxGeometry(w, 0.03, 0.03), stepLight, x, top - 0.02, z - HALL.depth / 2 - 0.02);
      add(new THREE.BoxGeometry(w, HALL.rise / 2, 0.6), carpet, x, top - HALL.rise * 0.75, z - HALL.depth / 2 - 0.3);
    }
  }

  // Shell.
  const black = matte('#171012');
  add(new THREE.PlaneGeometry(HALL.width, height), black, 0, height / 2, wallZ);
  add(new THREE.PlaneGeometry(HALL.width, height), matte('#2b1f20'), 0, height / 2, backZ, Math.PI);
  add(new THREE.PlaneGeometry(HALL.width, depth).rotateX(Math.PI / 2), black, 0, height, midZ);

  // Side walls: tall fabric panels with an up-and-down light on each.
  const washMap = canvasTexture(256, 512, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    const img = c.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dy = Math.abs(y - h / 2) / (h / 2);
        const dx = Math.abs(x - w / 2) / (w / 2);
        const spread = 0.1 + dy * 0.62;
        const v = Math.max(0, 1 - (dx / spread) ** 2) * (1 - dy) ** 1.5 * (dy < 0.06 ? dy / 0.06 : 1);
        const i = (y * w + x) * 4;
        img.data[i] = 255 * v;
        img.data[i + 1] = 214 * v;
        img.data[i + 2] = 168 * v;
      }
    }
    c.putImageData(img, 0, 0);
  });
  const washMaterial = new THREE.MeshBasicMaterial({ map: washMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const fabric = matte('#6d5f5c');
  const wood = matte('#2a1a17', { roughness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({ color: '#0d0a0a', roughness: 0.4, metalness: 0.7 });
  const panels = 7;
  const pw = (depth - 1.6) / panels;
  const lampSpots = [];
  for (const side of [-1, 1]) {
    add(new THREE.PlaneGeometry(depth, height), wood, side * halfW, height / 2, midZ, (-side * Math.PI) / 2);
    for (let i = 0; i < panels; i++) {
      const z = wallZ + 1.4 + pw * (i + 0.5);
      add(new THREE.BoxGeometry(0.16, height, pw - 0.32), fabric, side * (halfW - 0.08), height / 2, z);
      const y = Math.min(height - 3.4, height * 0.47 + Math.max(0, z - HALL.front) * (HALL.rise / HALL.depth) * 0.6);
      const wash = add(new THREE.PlaneGeometry(pw - 0.34, 6.6), washMaterial, side * (halfW - 0.18), y, z, (-side * Math.PI) / 2);
      wash.receiveShadow = false;
      add(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 14), metal, side * (halfW - 0.3), y, z);
      if (i % 3 === 1) lampSpots.push([side * (halfW - 1), y, z]);
    }
  }
  const lamps = lampSpots.map(([x, y, z]) => {
    const l = new THREE.PointLight('#ffcfa0', 16, 11, 1.6);
    l.position.set(x, y, z);
    root.add(l);
    return l;
  });

  // Screen, frame and projector beam.
  const texture = new THREE.CanvasTexture(art);
  texture.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.BoxGeometry(SCREEN.width + 0.5, SCREEN.height + 0.5, 0.2), metal, 0, SCREEN.y, SCREEN.z - 0.25);
  const screen = new THREE.MeshBasicMaterial({ map: texture });
  add(new THREE.PlaneGeometry(SCREEN.width, SCREEN.height), screen, 0, SCREEN.y, SCREEN.z);
  const screenLight = new THREE.PointLight('#ffd3b0', 40, 32, 1.4);
  screenLight.position.set(0, SCREEN.y, SCREEN.z + 2.5);
  root.add(screenLight);
  const projector = beam('#ffe9d2', backZ - SCREEN.z, 3.4, 0);
  projector.position.set(0, height - 1.1, backZ - 0.3);
  projector.lookAt(0, SCREEN.y, SCREEN.z);
  root.add(projector);

  // Ceiling spots and the one light that casts shadows.
  const spots = new THREE.MeshBasicMaterial({ color: '#ffe6c8' });
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 4; k++) {
      add(new THREE.CircleGeometry(0.09, 16).rotateX(Math.PI / 2), spots, (i - 1.5) * 4, height - 0.02, SCREEN.z + 3 + k * 6);
    }
  }
  const house = new THREE.SpotLight('#ffe2c4', 300 * bright, 70, 0.95, 0.8, 1.7);
  house.position.set(0, height - 0.2, 1);
  house.target.position.set(0, 1.5, HALL.front + HALL.rows * HALL.depth * 0.55);
  house.castShadow = true;
  house.shadow.mapSize.set(2048, 2048);
  house.shadow.bias = -0.0006;
  house.shadow.radius = 5;
  root.add(house, house.target);
  const fill = new THREE.HemisphereLight('#ffe0cc', '#2a1416', 0.7);
  root.add(fill);

  const leather = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.5, metalness: 0 });
  const size = [Math.min(1, HALL.pitch / 0.98), 1, Math.min(1, HALL.depth / 1.7)];
  const seatMesh = instanced(reclinerLeather().scale(...size), leather, seats, true);
  root.add(seatMesh, instanced(reclinerBase().scale(...size), matte('#1c1214', { roughness: 0.7 }), seats, true));
  const crowd = instanced(person(), matte('#fff'), seats, true);
  const shades = ['#2d2430', '#3b2a2a', '#23303a', '#40342c', '#4a4540'].map((c) => new THREE.Color(c));
  seats.forEach((s, i) => crowd.setColorAt(i, shades[(i * 7 + s.num) % shades.length]));
  root.add(crowd);

  const set = { root };
  let level = 1; // house lights: 1 is up, 0 is film running
  return Object.assign(set, {
    seatMesh, environmentIntensity: 0.23, crowd, texture, environment, peopleOnlyFromSeat: true,
    leather: '#7a141c', takenLeather: '#1d1214',
    background: '#0c0708', fog: [50, 110], bloom: [0.22, 0.5, 0.9],
    look: new THREE.Vector3(SCREEN.x, SCREEN.y - 0.5, SCREEN.z), eye: 1.3,
    overview: { pos: new THREE.Vector3(0, height - 0.8, SCREEN.z + 2.4), target: new THREE.Vector3(0, HALL.rows * HALL.rise * 0.18, HALL.front + HALL.rows * HALL.depth * 0.38), min: 6, max: 30, polar: 1.45, inside: [halfW - 0.7, height - 0.5, wallZ + 0.8, backZ - 0.8] },
    update(t, mode, dt) {
      level += ((mode === 'seat' ? 0.04 : 1) - level) * (1 - Math.exp(-dt * 1.4));
      house.intensity = 300 * bright * level;
      fill.intensity = 0.05 + 0.2 * level;
      lamps.forEach((l) => { l.intensity = 3 + 13 * level; });
      washMaterial.opacity = 0.16 + 0.84 * level;
      spots.color.set('#ffe6c8').multiplyScalar(0.15 + level * 0.85);
      set.environmentIntensity = 0.03 + 0.2 * level;
      screen.color.setScalar(1.15 - level * 0.75);
      screenLight.intensity = (1 - level) * (30 + Math.sin(t * 1.3) * 10 + Math.sin(t * 4.1) * 5);
      projector.material.uniforms.uStrength.value = (1 - level) * 0.09;
    },
  });
}
