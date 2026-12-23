import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const rad = THREE.MathUtils.degToRad;
const box = (w, h, d, x, y, z, rx = 0) =>
  new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z).toNonIndexed();
const soft = (w, h, d, x, y, z, rx = 0, r = 0.07) =>
  new RoundedBoxGeometry(w, h, d, 3, r).rotateX(rx).translate(x, y, z);

// Seats face -z.
export const stadiumSeat = () => mergeGeometries([
  box(0.5, 0.08, 0.46, 0, 0.42, 0),
  box(0.5, 0.5, 0.07, 0, 0.7, 0.24, 0.14),
]);

export const reclinerLeather = () => mergeGeometries([
  soft(0.62, 0.24, 0.74, 0, 0.46, -0.05),
  soft(0.62, 0.2, 0.26, 0, 0.3, -0.42),
  soft(0.64, 0.42, 0.24, 0, 0.72, 0.36, 0.2),
  soft(0.64, 0.4, 0.24, 0, 1.03, 0.43, 0.2),
  soft(0.5, 0.2, 0.2, 0, 1.24, 0.42, 0.2),
  soft(0.16, 0.13, 0.86, -0.4, 0.66, -0.02, 0, 0.05),
  soft(0.16, 0.13, 0.86, 0.4, 0.66, -0.02, 0, 0.05),
]);
export const reclinerBase = () => mergeGeometries([
  box(0.14, 0.6, 0.78, -0.4, 0.3, 0), box(0.14, 0.6, 0.78, 0.4, 0.3, 0),
  box(0.66, 0.2, 0.7, 0, 0.12, 0), box(0.66, 0.95, 0.06, 0, 0.62, 0.52, 0.12),
]);

// Shirts take the instance colour; heads are darkened by vertex colour where a material uses it.
const tint = (g, r, gr, b) => {
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [r, gr, b]).flat(), 3));
  return g;
};
const shirt = (g) => tint(g, 1, 1, 1);
const head = (g) => tint(g, 0.07, 0.05, 0.045);

export const person = () => mergeGeometries([
  shirt(new THREE.CapsuleGeometry(0.17, 0.3, 3, 9).scale(1.45, 1, 0.8).translate(0, 0.72, 0.1).toNonIndexed()),
  head(new THREE.SphereGeometry(0.12, 10, 8).scale(0.88, 1.12, 1).translate(0, 1.21, 0.07).toNonIndexed()),
]);

// For distant crowds of tens of thousands.
export const simplePerson = () => mergeGeometries([
  shirt(new THREE.ConeGeometry(0.27, 0.72, 5, 1, true).translate(0, 0.78, 0.06).toNonIndexed()),
  head(new THREE.OctahedronGeometry(0.14).translate(0, 1.2, 0.05)),
]);

export function instanced(geometry, material, items, cast = false) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const m = new THREE.Matrix4();
  items.forEach((s, i) => mesh.setMatrixAt(i, m.makeRotationY(s.ry ?? 0).setPosition(s.x, s.y, s.z)));
  mesh.castShadow = mesh.receiveShadow = cast;
  mesh.frustumCulled = false;
  return mesh;
}

// Seat colours stay readable in the dark: part of the colour is emitted.
export function glowingLambert(glow) {
  const material = new THREE.MeshLambertMaterial({ color: '#fff' });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = glow;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uGlow;');
  };
  return material;
}

// A light beam: an open cone that fades along its length and at its edges.
export function beam(color, length, radius, strength = 0.5) {
  const geometry = new THREE.CylinderGeometry(0.12, radius, length, 24, 1, true)
    .translate(0, -length / 2, 0).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV;
      void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; uniform vec3 uColor; uniform float uStrength;
      void main(){ float edge = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0., 1.), 2.); float along = pow(clamp(vUv.y, 0., 1.), 1.8);
      gl_FragColor = vec4(uColor * edge * along * uStrength, 1.); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(geometry, material); // points along +z
}

// A strip of quads between rings of an ellipse: [semi-axis a, semi-axis b, height].
export function ringStrip(rings, from = 0, to = 360, steps = 120) {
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

export function points(list, size, color, opacity = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({
    size, color, map: new THREE.CanvasTexture(dot), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}
