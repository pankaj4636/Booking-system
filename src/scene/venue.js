import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { drawArt } from '../art.js';
import { buildCinema } from './cinema.js';
import { buildCricket } from './cricket.js';
import { buildStadium } from './stadium.js';

const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const COLORS = { taken: '#3b3036', selected: '#ffffff', hover: '#fff0c9' };

export class Venue {
  constructor(canvas, { kind, seats, tiers, eventId, taken, hall, flyover, people = taken, onSeat, onSection, onHover, onMode }) {
    Object.assign(this, { canvas, kind, seats, taken, people, onSeat, onSection, onHover, onMode });
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.index = new Map(seats.map((s, i) => [s.id, i]));
    this.tierColor = Object.fromEntries(tiers.map((t) => [t.id, new THREE.Color(t.color)]));
    this.selected = new Set();
    this.tier = null;
    this.hovered = -1;
    this.mode = 'overview';

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = kind === 'movie';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.art = Object.assign(document.createElement('canvas'), { width: 1024, height: kind !== 'movie' ? 478 : hall ? Math.round(1024 * hall.screen.height / hall.screen.width) : 432 });
    this.eventId = eventId;
    drawArt(this.art, eventId, 0);

    const build = { movie: buildCinema, cricket: buildCricket, concert: buildStadium }[kind];
    this.set = build({ seats, art: this.art, taken, hall, renderer: this.renderer });
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.set.background);
    this.scene.fog = new THREE.Fog(this.set.background, ...this.set.fog);
    this.scene.environment = this.set.environment ?? null;
    this.scene.add(this.set.root);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.12, this.set.far ?? 700);
    if (!flyover) this.controls = new OrbitControls(this.camera, canvas);
    if (this.controls) Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.08, rotateSpeed: 0.55 });

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), ...this.set.bloom);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.sectionInfo = this.measureSections();
    this.paint();
    this.placePeople();
    this.handlers = {};
    if (flyover) this.planFlyover(flyover);
    else this.bind();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement);
    this.resize();
    if (!flyover) this.overview(true);
    this.clock = new THREE.Timer();
    this.play(true);
  }

  play(on) { this.renderer.setAnimationLoop(on ? () => this.frame() : null); }

  // The landing page: no input, the camera follows this.progress (0 above the arena, 1 in the seat).
  planFlyover(id) {
    const s = this.seats[this.index.get(id)];
    this.seatId = id;
    this.placePeople();
    this.progress = this.eased = 0;
    this.path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(34, 74, 92), new THREE.Vector3(30, 38, 58), new THREE.Vector3(12, 13, 26),
      new THREE.Vector3(s.x, s.y + this.set.eye, s.z),
    ]);
    this.gaze = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6, 0, -12), new THREE.Vector3(0, 3, -20), new THREE.Vector3(0, 6, -30), this.set.look.clone(),
    ]);
  }

  followPath(t, dt) {
    this.eased += (this.progress - this.eased) * (1 - Math.exp(-dt * 5));
    const p = Math.min(1, Math.max(0, this.eased));
    const wide = this.camera.aspect < 1 ? 1.3 : 1;
    this.path.getPoint(p, this.camera.position);
    const sway = Math.sin(t * 0.12) * 0.12 * (1 - p);
    this.camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), sway).multiplyScalar(1 + (wide - 1) * (1 - p));
    this.camera.fov = THREE.MathUtils.lerp(44, this.camera.aspect < 1 ? 74 : 58, p);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.gaze.getPoint(p));
    this.mode = p > 0.72 ? 'seat' : 'overview';
  }

  measureSections() {
    const info = {};
    for (const s of this.seats) {
      const e = (info[s.section] ??= { box: new THREE.Box3(), seats: 0 });
      e.box.expandByPoint(new THREE.Vector3(s.x, s.y, s.z));
      e.seats++;
    }
    return info;
  }

  // ---- seat state -------------------------------------------------------
  colorOf(i, out) {
    const s = this.seats[i];
    const cinema = this.kind === 'movie';
    if (this.selected.has(s.id)) return out.set(cinema ? '#e0a070' : COLORS.selected);
    if (this.taken.has(s.id)) return out.set(cinema ? this.set.takenLeather : COLORS.taken);
    if (cinema) out.set(this.set.leather);
    else out.copy(this.tierColor[s.tier]).multiplyScalar(0.72);
    if (this.tier && this.tier !== s.tier) out.multiplyScalar(0.22);
    else if (this.tier && cinema) out.lerp(this.tierColor[s.tier], 0.35);
    const h = this.seats[this.hovered];
    if (h && (this.mode === 'overview' && !cinema ? h.section === s.section : h === s)) out.lerp(new THREE.Color(COLORS.hover), cinema ? 0.5 : 0.7);
    return out;
  }

  paint() {
    const c = new THREE.Color();
    for (let i = 0; i < this.seats.length; i++) this.set.seatMesh.setColorAt(i, this.colorOf(i, c));
    this.set.seatMesh.instanceColor.needsUpdate = true;
  }

  placePeople() {
    const m = new THREE.Matrix4();
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    const near = this.set.nearCrowd;
    const me = near && this.seatId ? this.seats[this.index.get(this.seatId)] : null;
    let close = 0;
    this.seats.forEach((s, i) => {
      let show = this.people.has(s.id) && s.id !== this.seatId && (this.seatId || !this.set.peopleOnlyFromSeat);
      if (show && me && close < near.instanceMatrix.count && Math.hypot(s.x - me.x, s.y - me.y, s.z - me.z) < 9) {
        near.setMatrixAt(close, m.makeRotationY(s.ry).setPosition(s.x, s.y, s.z));
        near.setColorAt(close++, this.set.shade(i));
        show = false;
      }
      this.set.crowd.setMatrixAt(i, show ? m.makeRotationY(s.ry).setPosition(s.x, s.y, s.z) : none);
    });
    this.set.crowd.instanceMatrix.needsUpdate = true;
    if (near) {
      near.count = close;
      near.instanceMatrix.needsUpdate = true;
      if (near.instanceColor) near.instanceColor.needsUpdate = true;
    }
  }

  refresh() { this.paint(); this.placePeople(); }
  setSelected(ids) { this.selected = new Set(ids); this.paint(); }
  setTier(tier) { this.tier = tier; this.paint(); }

  // ---- camera -----------------------------------------------------------
  setMode(mode, detail) {
    this.mode = mode;
    this.hovered = -1;
    this.onHover(null);
    this.onMode(mode, detail);
    this.paint();
  }

  fly(pos, target, fov, done, instant) {
    const from = { pos: this.camera.position.clone(), target: this.target?.clone() ?? target.clone(), fov: this.camera.fov };
    this.controls.enabled = false;
    this.flight = { from, pos, target, fov, done, k: instant || this.calm ? 1 : 0, time: Math.min(2.6, 1.1 + from.pos.distanceTo(pos) / 60) };
  }

  overview(instant) {
    this.seatId = null;
    this.placePeople();
    const { pos, target, min, max, polar } = this.set.overview;
    const tall = this.camera.aspect < 1;
    const cinema = this.kind === 'movie';
    const p = target.clone().add(pos.clone().sub(target).multiplyScalar(cinema ? 1 : Math.max(1, 1.25 / this.camera.aspect)));
    this.setMode('overview');
    this.fly(p, target, cinema ? (tall ? 82 : 56) : 46, () => this.orbit(target, min, max, polar), instant);
  }

  focusSection(name) {
    const { box } = this.sectionInfo[name];
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const inward = new THREE.Vector3(-c.x, 0, (this.kind === 'cricket' ? 0 : -12) - c.z).normalize();
    if (name[0] === 'F') inward.set(0, 0, 1);
    const reach = Math.max(7, size * 0.62) * (this.camera.aspect < 1 ? 1.35 : 1);
    const p = c.clone().addScaledVector(inward, reach).setY(c.y + reach * 0.85);
    this.seatId = null;
    this.placePeople();
    this.setMode('section', name);
    this.fly(p, c, 46, () => this.orbit(c, 4, reach * 2.2, 1.35));
  }

  orbit(target, min, max, polar) {
    Object.assign(this.controls, { enabled: true, minDistance: min, maxDistance: max, maxPolarAngle: polar });
    this.controls.target.copy(target);
    this.controls.update();
  }

  viewSeat(id) {
    const s = this.seats[this.index.get(id)];
    this.seatId = id;
    this.placePeople();
    const eye = new THREE.Vector3(s.x, s.y + this.set.eye, s.z).add(new THREE.Vector3(-Math.sin(s.ry), 0, -Math.cos(s.ry)).multiplyScalar(0.12));
    this.setMode('seat', id);
    this.fly(eye, this.set.look.clone(), this.camera.aspect < 1 ? 78 : 60, () => {
      const d = this.set.look.clone().sub(eye).normalize();
      this.head = { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y) };
      this.headGoal = { ...this.head };
    });
    this.head = null;
  }

  // ---- input ------------------------------------------------------------
  bind() {
    const el = this.canvas;
    const at = (e) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
    };
    this.handlers = {
      pointerdown: (e) => { this.down = { ...at(e), moved: 0, id: e.pointerId }; },
      pointermove: (e) => {
        const p = at(e);
        if (this.down && this.down.id === e.pointerId) {
          const dx = p.x - this.down.x;
          const dy = p.y - this.down.y;
          this.down.moved += Math.abs(dx) + Math.abs(dy);
          Object.assign(this.down, { x: p.x, y: p.y });
          if (this.mode === 'seat' && this.head) this.turn(dx * 0.003, dy * 0.003);
        }
        this.pointer = e.pointerType === 'touch' ? null : p;
      },
      pointerup: (e) => {
        const tap = this.down && this.down.moved < 9;
        this.down = null;
        if (!tap || this.flight || this.mode === 'seat') return;
        const i = this.pick(at(e));
        if (i < 0) return;
        const s = this.seats[i];
        if (this.mode === 'overview' && this.kind !== 'movie') this.onSection(s.section);
        else this.onSeat(s);
      },
      pointercancel: () => { this.down = null; },
      pointerleave: () => { this.pointer = null; this.down = null; this.hover(-1); },
      keydown: (e) => {
        const step = { ArrowLeft: [0.08, 0], ArrowRight: [-0.08, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] }[e.key];
        if (step && this.mode === 'seat' && this.head) { this.turn(...step); e.preventDefault(); }
      },
    };
    for (const [name, fn] of Object.entries(this.handlers)) el.addEventListener(name, fn);
  }

  turn(yaw, pitch) {
    this.headGoal.yaw += yaw;
    this.headGoal.pitch = THREE.MathUtils.clamp(this.headGoal.pitch + pitch, -0.9, 0.9);
  }

  // Recliners are tested against their real shape. The stadium uses the nearest seat
  // to the pointer ray: cheaper than raycasting 9,000 meshes, and kinder to fingers.
  pick(p) {
    const caster = new THREE.Raycaster();
    caster.setFromCamera(new THREE.Vector2((p.x / p.w) * 2 - 1, 1 - (p.y / p.h) * 2), this.camera);
    if (this.kind === 'movie') return caster.intersectObject(this.set.seatMesh)[0]?.instanceId ?? -1;
    const { origin: o, direction: d } = caster.ray;
    const radius = this.mode === 'overview' ? 1 : 0.45;
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < this.seats.length; i++) {
      const s = this.seats[i];
      const x = s.x - o.x;
      const y = s.y + 0.55 - o.y;
      const z = s.z - o.z;
      const along = x * d.x + y * d.y + z * d.z;
      if (along <= 0) continue;
      const off = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along));
      if (off < radius && along + off * 2 < bestScore) { best = i; bestScore = along + off * 2; }
    }
    return best;
  }

  hover(i) {
    if (i !== this.hovered) {
      const before = this.seats[this.hovered];
      this.hovered = i;
      const now = this.seats[i];
      if (!(this.mode === 'overview' && this.kind !== 'movie' && before?.section === now?.section)) this.paint();
      this.canvas.style.cursor = i < 0 ? '' : 'pointer';
    }
    this.onHover(i < 0 ? null : { seat: this.seats[i], ...this.pointer });
  }

  // ---- loop -------------------------------------------------------------
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 1.75);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  frame() {
    this.clock.update();
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.getElapsed();
    const f = this.flight;
    if (this.path) this.followPath(t, dt);
    else if (f) {
      f.k = Math.min(1, f.k + dt / f.time);
      const k = ease(f.k);
      this.camera.position.lerpVectors(f.from.pos, f.pos, k);
      this.target = f.from.target.clone().lerp(f.target, k);
      this.camera.fov = THREE.MathUtils.lerp(f.from.fov, f.fov, k);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.target);
      if (f.k === 1) { this.flight = null; f.done(); }
    } else if (this.mode === 'seat' && this.head) {
      this.head.yaw += (this.headGoal.yaw - this.head.yaw) * 0.18;
      this.head.pitch += (this.headGoal.pitch - this.head.pitch) * 0.18;
      this.camera.rotation.set(this.head.pitch, this.head.yaw, 0, 'YXZ');
      this.target = this.camera.position.clone().add(this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(10));
    } else {
      this.controls.update();
      const room = this.set.overview.inside;
      if (room) {
        const p = this.camera.position;
        p.set(THREE.MathUtils.clamp(p.x, -room[0], room[0]), THREE.MathUtils.clamp(p.y, 1.2, room[1]), THREE.MathUtils.clamp(p.z, room[2], room[3]));
      }
      this.target = this.controls.target.clone();
      if (this.pointer && !this.down) this.hover(this.pick(this.pointer));
    }
    if (this.set.environment) this.scene.environmentIntensity = this.set.environmentIntensity;
    if (!this.calm && t - (this.artAt ?? -1) > 1 / 24) {
      this.artAt = t;
      drawArt(this.art, this.eventId, t);
      this.set.texture.needsUpdate = true;
    }
    this.set.update(this.calm ? 1 : t, this.mode, this.calm ? 9 : dt);
    this.composer.render();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.controls?.dispose();
    for (const [name, fn] of Object.entries(this.handlers)) this.canvas.removeEventListener(name, fn);
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); }
    });
    this.set.environment?.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
