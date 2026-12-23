// Original poster art, drawn in code. The same drawing is used for the listing,
// the LED walls in the stadium, the cinema screen and the printed ticket.

const TAU = Math.PI * 2;
const rnd = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

function sky(c, w, h, ...stops) {
  const g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}
function disc(c, x, y, r, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
function glow(c, x, y, r, rgb, alpha) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function hill(c, w, h, base, size, seed, fill, shift = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, h);
  for (let x = 0; x <= w; x += 6) {
    const u = (x + shift) / h;
    c.lineTo(x, base + size * (Math.sin(u * 2.1 + seed) * 0.6 + Math.sin(u * 5.3 + seed * 2) * 0.3));
  }
  c.lineTo(w, h);
  c.fill();
}

const scenes = {
  'neon-monsoon'(c, w, h, t) {
    sky(c, w, h, '#1b0f3d', '#7a1451', '#ff5a3c');
    glow(c, w * 0.5, h * 0.62, h * 0.8, '255,170,90', 0.7);
    // Lanterns drifting through rain.
    for (let i = 0; i < 22; i++) {
      const s = h * (0.03 + rnd(i) * 0.07);
      const x = (rnd(i + 40) * w + Math.sin(t * 0.5 + i) * s) % w;
      const y = h - ((rnd(i + 80) * h * 1.3 + t * h * 0.05 * (0.5 + rnd(i))) % (h * 1.3)) + s;
      glow(c, x, y, s * 3, '255,190,110', 0.4);
      c.fillStyle = i % 3 ? '#ffd08a' : '#ff8f6b';
      c.beginPath();
      c.roundRect(x - s * 0.6, y - s * 0.8, s * 1.2, s * 1.6, s * 0.35);
      c.fill();
      c.fillStyle = 'rgba(120,20,50,.5)';
      c.fillRect(x - s * 0.6, y - s * 0.25, s * 1.2, s * 0.08);
      c.fillRect(x - s * 0.6, y + s * 0.2, s * 1.2, s * 0.08);
    }
    c.lineWidth = Math.max(1, h / 320);
    for (let i = 0; i < 120; i++) {
      const x = rnd(i + 200) * w * 1.2;
      const y = (rnd(i + 300) * h + t * h * (0.9 + rnd(i) * 0.7)) % h;
      c.strokeStyle = i % 4 ? 'rgba(255,220,230,.28)' : 'rgba(120,235,255,.65)';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - h * 0.025, y + h * 0.11);
      c.stroke();
    }
  },
  'saaz-static'(c, w, h, t) {
    sky(c, w, h, '#06343b', '#0b5a5c');
    disc(c, w * 0.5, h * 0.52, h * 0.36, '#f3b73f');
    disc(c, w * 0.5, h * 0.52, h * 0.27, '#e8553a');
    // Strings: calm at the edges, breaking into static in the middle.
    for (let i = 0; i < 17; i++) {
      const y = h * (0.1 + i * 0.05);
      c.strokeStyle = i % 4 === 1 ? '#ffe9c4' : 'rgba(255,233,196,.6)';
      c.lineWidth = h * (i % 4 === 1 ? 0.008 : 0.004);
      c.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const mid = Math.exp(-(((x - w / 2) / (h * 0.42)) ** 2));
        const wave = Math.sin(x / h * 26 + t * 5 + i) * Math.sin(t * 1.7 + i * 0.7);
        const noise = (rnd(Math.floor(x / 5) + i * 77 + Math.floor(t * 9)) - 0.5) * 1.1;
        c.lineTo(x, y + mid * h * 0.045 * (wave + noise));
      }
      c.stroke();
    }
  },
  'last-ferry'(c, w, h, t) {
    sky(c, w, h, '#0c2633', '#2d6473', '#e9b98c', '#e9b98c');
    disc(c, w * 0.66, h * 0.42, h * 0.13, '#fff0d2');
    glow(c, w * 0.66, h * 0.42, h * 0.5, '255,226,180', 0.5);
    hill(c, w, h, h * 0.55, h * 0.05, 2, '#3e6a72', t * 3);
    const boatX = w * (0.38 + Math.sin(t * 0.12) * 0.03);
    const boatY = h * 0.62 + Math.sin(t * 0.9) * h * 0.008;
    const s = h * 0.3;
    c.save();
    c.translate(boatX, boatY);
    c.rotate(Math.sin(t * 0.7) * 0.025);
    c.fillStyle = '#f4ead8';
    c.fillRect(-s * 0.55, -s * 0.36, s * 1.1, s * 0.22);
    c.fillRect(-s * 0.32, -s * 0.55, s * 0.6, s * 0.2);
    c.fillStyle = '#d5432f';
    c.fillRect(-s * 0.02, -s * 0.8, s * 0.16, s * 0.27);
    c.beginPath();
    c.moveTo(-s, -s * 0.16);
    c.lineTo(s * 0.95, -s * 0.16);
    c.lineTo(s * 0.72, s * 0.16);
    c.lineTo(-s * 0.8, s * 0.16);
    c.fill();
    c.fillStyle = '#ffcf70';
    for (let i = 0; i < 8; i++) c.fillRect(-s * 0.48 + i * s * 0.125, -s * 0.3, s * 0.06, s * 0.08);
    c.restore();
    ['#1f5562', '#17434f', '#0f313c', '#092028'].forEach((fill, i) => {
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) {
        c.lineTo(x, h * (0.66 + i * 0.09) + Math.sin(x / h * (7 - i) + t * (0.8 + i * 0.25) + i * 2) * h * 0.016 * (i + 1));
      }
      c.lineTo(w, h);
      c.fill();
    });
  },
  cricket(c, w, h) {
    sky(c, w, h, '#0c3b2c', '#07251c');
    c.fillStyle = '#ff5b3a';
    c.fillRect(0, 0, w, h * 0.17);
    c.textBaseline = 'middle';
    const text = (label, x, y, size, fill, align = 'left') => {
      c.font = `800 ${h * size}px "Big Shoulders Variable", Impact, sans-serif`;
      c.textAlign = align;
      c.fillStyle = fill;
      c.fillText(label, x, y);
    };
    text('SAMPLE MATCH', w * 0.05, h * 0.09, 0.11, '#1f0b0f');
    text('HOME', w * 0.05, h * 0.36, 0.17, '#fbf3e6');
    text('164/4', w * 0.95, h * 0.36, 0.26, '#fbf3e6', 'right');
    text('AWAY', w * 0.05, h * 0.6, 0.12, '#a9d3c0');
    text('186/7', w * 0.95, h * 0.6, 0.15, '#a9d3c0', 'right');
    text('Need 23 from 16 balls', w * 0.05, h * 0.84, 0.13, '#ffd08a');
  },
  'orbit-nine'(c, w, h, t) {
    sky(c, w, h, '#03070d', '#0b1c26');
    for (let i = 0; i < 130; i++) {
      disc(c, (rnd(i) * w + t * (1 + rnd(i) * 4)) % w, rnd(i + 500) * h, h * 0.001 + rnd(i + 900) * h * 0.003, `rgba(255,245,230,${0.3 + rnd(i + 70) * 0.7})`);
    }
    const x = w * 0.62;
    const y = h * 0.6;
    const r = h * 0.4;
    glow(c, x, y, r * 1.7, '255,130,80', 0.4);
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.clip();
    sky(c, w, h, '#ffb37a', '#e0563b', '#6d1f2b');
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,220,180,.18)' : 'rgba(90,15,30,.22)';
      c.beginPath();
      c.ellipse(x + Math.sin(t * 0.1 + i) * r * 0.2, y - r + i * r * 0.24, r * 1.4, r * 0.06, -0.12, 0, TAU);
      c.fill();
    }
    const g = c.createLinearGradient(x - r, y - r, x + r, y + r * 0.6);
    g.addColorStop(0.35, 'rgba(3,7,13,0)');
    g.addColorStop(0.9, 'rgba(3,7,13,.92)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
    // A ring station crossing in front of the planet.
    c.save();
    c.translate(w * 0.34 + Math.sin(t * 0.15) * w * 0.05, h * 0.36);
    c.rotate(-0.35);
    c.strokeStyle = '#e8eef0';
    c.lineWidth = h * 0.02;
    c.beginPath();
    c.ellipse(0, 0, h * 0.17, h * 0.06, 0, 0, TAU);
    c.stroke();
    c.fillStyle = '#e8eef0';
    c.fillRect(-h * 0.012, -h * 0.13, h * 0.024, h * 0.26);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + t * 0.4;
      disc(c, Math.cos(a) * h * 0.17, Math.sin(a) * h * 0.06, h * 0.009, '#ff7a3c');
    }
    c.restore();
  },
  'tiger-hour'(c, w, h, t) {
    sky(c, w, h, '#4a1420', '#c8402b', '#ffa24a', '#ffd98a');
    disc(c, w * 0.42, h * (0.52 - Math.min(0.1, (t % 60) * 0.0017)), h * 0.17, '#fff1c4');
    hill(c, w, h, h * 0.62, h * 0.07, 1, '#a63a2c', t * 2);
    hill(c, w, h, h * 0.72, h * 0.07, 4, '#6a2028', t * 5);
    // The tiger, walking the ridge.
    const s = h * 0.2;
    c.save();
    c.translate(w * 0.62, h * 0.745 + Math.abs(Math.sin(t * 2.2)) * h * 0.004);
    c.fillStyle = c.strokeStyle = '#2a0b14';
    c.lineCap = 'round';
    c.beginPath();
    c.ellipse(0, -s * 0.55, s * 0.72, s * 0.24, 0.03, 0, TAU);
    c.ellipse(-s * 0.78, -s * 0.72, s * 0.22, s * 0.19, 0, 0, TAU);
    c.fill();
    disc(c, -s * 0.7, -s * 0.9, s * 0.07, '#2a0b14');
    disc(c, -s * 0.88, -s * 0.89, s * 0.06, '#2a0b14');
    c.lineWidth = s * 0.15;
    for (const [x, p] of [[-0.52, 0], [-0.38, 2.6], [0.42, 1.3], [0.56, 3.9]]) {
      const k = Math.sin(t * 2.2 + p) * 0.13;
      c.beginPath();
      c.moveTo(x * s, -s * 0.5);
      c.lineTo((x + k) * s, s * 0.06);
      c.stroke();
    }
    c.lineWidth = s * 0.07;
    c.beginPath();
    c.moveTo(s * 0.68, -s * 0.6);
    c.bezierCurveTo(s * 1.05, -s * 0.5, s * 1.05, -s * 0.95, s * 1.3, -s * (0.95 + Math.sin(t) * 0.08));
    c.stroke();
    c.strokeStyle = '#e8693a';
    c.lineWidth = s * 0.035;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(s * (-0.45 + i * 0.19), -s * 0.74);
      c.lineTo(s * (-0.41 + i * 0.19), -s * 0.5);
      c.stroke();
    }
    c.restore();
    hill(c, w, h, h * 0.8, h * 0.03, 7, '#22080f', t * 9);
    c.strokeStyle = '#22080f';
    c.lineWidth = h * 0.006;
    for (let i = 0; i < w / h * 60; i++) {
      const x = i * h / 60;
      const lean = Math.sin(t + i * 0.4) * h * 0.012;
      c.beginPath();
      c.moveTo(x, h);
      c.quadraticCurveTo(x, h * 0.88, x + lean + (rnd(i) - 0.5) * h * 0.05, h * (0.74 + rnd(i + 9) * 0.1));
      c.stroke();
    }
  },
};

export function drawArt(canvas, id, t = 8) {
  scenes[id]?.(canvas.getContext('2d'), canvas.width, canvas.height, t);
}
