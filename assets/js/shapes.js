// Particle shapes. Every shape fills the same N slots with a position (xyz),
// a colour (rgba) and a meta pair: meta.x is a phase used for travelling
// light pulses, meta.y is how strongly that particle pulses (0 = steady).
// Coordinates live in a loose unit space, roughly [-2, 2] on the widest axis.

export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (r) => {
  let u = 0;
  while (u === 0) u = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
};

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export const PALETTE = {
  warm: hex('#ff5a1f'),
  amber: hex('#ffb066'),
  cream: hex('#fff1df'),
  cool: hex('#4f6bff'),
  ice: hex('#a9c6ff'),
  violet: hex('#8b5cff'),
  dim: hex('#2a3150'),
};
const P = PALETTE;

function alloc(N) {
  return { pos: new Float32Array(N * 3), col: new Float32Array(N * 4), meta: new Float32Array(N * 2) };
}

function put(S, i, x, y, z, c, a, phase, pulse) {
  S.pos[i * 3] = x; S.pos[i * 3 + 1] = y; S.pos[i * 3 + 2] = z;
  S.col[i * 4] = c[0]; S.col[i * 4 + 1] = c[1]; S.col[i * 4 + 2] = c[2]; S.col[i * 4 + 3] = a;
  S.meta[i * 2] = phase; S.meta[i * 2 + 1] = pulse;
}

// Spread `total` slots across weights, exact sum.
function split(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  const out = weights.map((w) => Math.floor((w / sum) * total));
  let rest = total - out.reduce((a, b) => a + b, 0);
  for (let i = 0; rest > 0; i = (i + 1) % out.length, rest--) out[i]++;
  return out;
}

// 1. Proton-proton collision: charged tracks curling in a magnetic field
//    along the beam axis (x), two incoming beams and a hot vertex.
export function collision(N) {
  const r = rng(7);
  const S = alloc(N);
  const nTracks = 150;
  const tracks = [];
  for (let t = 0; t < nTracks; t++) {
    const q = r() < 0.5 ? -1 : 1;
    const looper = r() < 0.12;
    const R = looper ? 0.08 + r() * 0.16 : 0.45 + Math.pow(r(), 1.6) * 5;
    const phi0 = r() * Math.PI * 2;
    const tanL = gauss(r) * 0.9;
    // Walk the helix until it leaves the "detector".
    const ds = 0.01;
    const rMax = 0.85 + r() * 0.45;
    let s = 0;
    const maxS = looper ? Math.PI * 2 * R * (1.5 + r() * 2.5) : 3.2;
    for (; s < maxS; s += ds) {
      const th = phi0 + (q * s) / R;
      const u = (R / q) * (Math.sin(th) - Math.sin(phi0));
      const v = (R / q) * (Math.cos(phi0) - Math.cos(th));
      const w = s * tanL;
      if (Math.hypot(u, v) > rMax || Math.abs(w) > 2.1) break;
    }
    tracks.push({ q, R, phi0, tanL, len: Math.max(s, 0.08) });
  }
  const nBeam = Math.floor(N * 0.07);
  const nCore = Math.floor(N * 0.04);
  const nTrack = N - nBeam - nCore;
  const counts = split(nTrack, tracks.map((t) => t.len));
  let i = 0;
  tracks.forEach((t, k) => {
    for (let j = 0; j < counts[k]; j++, i++) {
      const f = (j + r()) / counts[k];
      const s = f * t.len;
      const th = t.phi0 + (t.q * s) / t.R;
      const u = (t.R / t.q) * (Math.sin(th) - Math.sin(t.phi0));
      const v = (t.R / t.q) * (Math.cos(t.phi0) - Math.cos(th));
      const w = s * t.tanL;
      const jit = 0.004;
      const base = t.q > 0 ? mix(P.cream, P.warm, smooth(0, 0.7, f)) : mix(P.ice, P.cool, smooth(0, 0.7, f));
      put(S, i, w + gauss(r) * jit, u + gauss(r) * jit, v + gauss(r) * jit, base, 0.95 - f * 0.45, f * 2 + k * 0.13, 1);
    }
  });
  for (let j = 0; j < nBeam; j++, i++) {
    const side = j % 2 ? 1 : -1;
    const x = side * (0.03 + Math.pow(r(), 0.7) * 1.5);
    put(S, i, x, gauss(r) * 0.006, gauss(r) * 0.006, mix(P.ice, P.cream, r() * 0.5), 0.55, -Math.abs(x) * 0.8, 0.8);
  }
  for (let j = 0; j < nCore; j++, i++) {
    const s = 0.035 * Math.abs(gauss(r));
    const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1);
    put(S, i, s * Math.sin(b) * Math.cos(a), s * Math.sin(b) * Math.sin(a), s * Math.cos(b), P.cream, 1, r(), 0.4);
  }
  return S;
}

// 2. Portrait: the real photo, stippled. Flat and in true colours, so the
//    dots land exactly where the <img> that fades in on top of them sits.
export function portrait(N, img) {
  const r = rng(23);
  const S = alloc(N);
  const cw = 256, ch = Math.round((cw * img.naturalHeight) / img.naturalWidth);
  const cv = document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, cw, ch);
  const d = ctx.getImageData(0, 0, cw, ch).data;
  const lum = new Float32Array(cw * ch);
  for (let k = 0; k < cw * ch; k++) lum[k] = (0.299 * d[k * 4] + 0.587 * d[k * 4 + 1] + 0.114 * d[k * 4 + 2]) / 255;
  const edge = (x, y) => {
    const xm = Math.max(0, x - 1), xp = Math.min(cw - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(ch - 1, y + 1);
    return Math.min(1, Math.hypot(lum[y * cw + xp] - lum[y * cw + xm], lum[yp * cw + x] - lum[ym * cw + x]) * 3);
  };
  const H = 2.0, W = (H * cw) / ch;
  // More dots on edges (eyes, hair, collar); none on pure black borders.
  const wgt = new Float32Array(cw * ch);
  let total = 0;
  for (let py = 0; py < ch; py++)
    for (let px = 0; px < cw; px++) {
      const k = py * cw + px;
      wgt[k] = lum[k] < 0.035 ? 0 : 0.4 + 0.6 * edge(px, py);
      total += wgt[k];
    }
  const place = (i, k, px, py, jitter) => {
    const u = (px + 0.5 + (r() - 0.5) * jitter) / cw, v = (py + 0.5 + (r() - 0.5) * jitter) / ch;
    const c = [d[k * 4] / 255, d[k * 4 + 1] / 255, d[k * 4 + 2] / 255];
    put(S, i, (u - 0.5) * W, (0.5 - v) * H, gauss(r) * 0.004, c, 1, r(), 0);
  };
  // Error diffusion along rows: an even halftone whose density follows the weight.
  const scale = (N * 0.98) / Math.max(total, 1);
  let i = 0, acc = r();
  for (let py = 0; py < ch && i < N; py++)
    for (let px = 0; px < cw && i < N; px++) {
      const k = py * cw + px;
      acc += wgt[k] * scale;
      if (acc < 1) continue;
      acc -= 1;
      place(i++, k, px, py, 0.9);
    }
  let guard = 0;
  while (i < N && guard++ < N * 50) {
    const px = Math.floor(r() * cw), py = Math.floor(r() * ch), k = py * cw + px;
    if (wgt[k] > 0) place(i++, k, px, py, 1);
  }
  for (; i < N; i++) put(S, i, 0, 0, 0, P.dim, 0, r(), 0);
  return S;
}

// Placeholder while the photo loads: a flat square of grey dots.
export function veil(N) {
  const r = rng(5);
  const S = alloc(N);
  for (let i = 0; i < N; i++) put(S, i, (r() - 0.5) * 2, (r() - 0.5) * 2, 0, mix(P.dim, P.ice, r() * 0.5), 0.5, r(), 0);
  return S;
}

// 3. Embedding space: clusters of meaning, like a projected LLM embedding.
export function embeddings(N) {
  const r = rng(13);
  const S = alloc(N);
  const hues = [P.warm, P.amber, P.cream, P.cool, P.ice, P.violet, hex('#4fd1c5'), hex('#ff7a9a')];
  const centers = [];
  while (centers.length < 9) {
    const c = [gauss(r) * 0.7, gauss(r) * 0.5, gauss(r) * 0.6];
    if (Math.hypot(...c) > 1.3 || centers.some((o) => Math.hypot(c[0] - o.p[0], c[1] - o.p[1], c[2] - o.p[2]) < 0.55)) continue;
    centers.push({ p: c, s: 0.08 + r() * 0.12, ax: [0.6 + r() * 0.9, 0.6 + r() * 0.9, 0.6 + r() * 0.9], hue: hues[centers.length % hues.length] });
  }
  const [nClusters, nBridges, nNoise] = split(N, [0.82, 0.08, 0.1]);
  const counts = split(nClusters, centers.map(() => 0.6 + r() * 0.8));
  let i = 0;
  centers.forEach((c, k) => {
    for (let j = 0; j < counts[k]; j++, i++) {
      const g = [gauss(r), gauss(r), gauss(r)];
      const dist = Math.hypot(...g);
      put(S, i, c.p[0] + g[0] * c.s * c.ax[0], c.p[1] + g[1] * c.s * c.ax[1], c.p[2] + g[2] * c.s * c.ax[2], mix(c.hue, P.cream, Math.max(0, 0.5 - dist * 0.2)), 0.95 - Math.min(0.5, dist * 0.15), k * 0.13 + r() * 0.04, 0.6);
    }
  });
  // Faint bridges between neighbouring clusters: related meanings.
  const pairs = [];
  centers.forEach((a, x) => {
    const near = centers.map((b, y) => [y, Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2])]).filter(([y]) => y !== x).sort((m, n) => m[1] - n[1]);
    pairs.push([a, centers[near[0][0]]], [a, centers[near[1][0]]]);
  });
  for (let j = 0; j < nBridges; j++, i++) {
    const [a, b] = pairs[j % pairs.length];
    const t = r();
    put(S, i, a.p[0] + (b.p[0] - a.p[0]) * t + gauss(r) * 0.01, a.p[1] + (b.p[1] - a.p[1]) * t + gauss(r) * 0.01, a.p[2] + (b.p[2] - a.p[2]) * t + gauss(r) * 0.01, mix(a.hue, b.hue, t), 0.35, t, 1);
  }
  for (let j = 0; j < nNoise; j++, i++) {
    const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1), rad = Math.cbrt(r()) * 1.7;
    put(S, i, rad * Math.sin(b) * Math.cos(a), rad * Math.cos(b) * 0.8, rad * Math.sin(b) * Math.sin(a), mix(P.dim, P.ice, r() * 0.4), 0.3, r(), 0.2);
  }
  return S;
}

// 4. Neural network: nodes in layers, signal flowing along the edges.
export function network(N) {
  const r = rng(31);
  const S = alloc(N);
  const layers = [4, 7, 9, 7, 3];
  const nodes = layers.map((k, l) => {
    const x = -1.7 + (3.4 * l) / (layers.length - 1);
    return Array.from({ length: k }, (_, j) => [x, (j - (k - 1) / 2) * 0.33, gauss(r) * 0.12]);
  });
  const edges = [];
  for (let l = 0; l < layers.length - 1; l++)
    for (const a of nodes[l]) for (const b of nodes[l + 1]) edges.push([a, b, l]);
  const nNode = Math.floor(N * 0.2);
  const all = nodes.flatMap((ns, l) => ns.map((p) => [p, l]));
  let i = 0;
  for (let j = 0; j < nNode; j++, i++) {
    const [p, l] = all[j % all.length];
    const s = 0.045;
    put(S, i, p[0] + gauss(r) * s, p[1] + gauss(r) * s, p[2] + gauss(r) * s, mix(P.cream, P.amber, r() * 0.6), 0.9, l * 0.5, 0.7);
  }
  for (; i < N; i++) {
    const [a, b, l] = edges[Math.floor(r() * edges.length)];
    const t = r();
    const c = mix(P.cool, P.violet, (a[0] + 1.7) / 3.4);
    put(S, i, a[0] + (b[0] - a[0]) * t + gauss(r) * 0.004, a[1] + (b[1] - a[1]) * t + gauss(r) * 0.004, a[2] + (b[2] - a[2]) * t, mix(c, P.ice, 0.25), 0.5, (l + t) * 0.5, 1);
  }
  return S;
}

// 5. Loss landscape with a gradient-descent path rolling into the minimum.
const loss = (x, z) =>
  -0.62 * Math.exp(-((x - 0.45) ** 2 + (z + 0.15) ** 2) / 0.32) -
  0.32 * Math.exp(-((x + 0.85) ** 2 + (z - 0.55) ** 2) / 0.18) +
  0.5 * Math.exp(-((x + 0.3) ** 2 + (z + 0.85) ** 2) / 0.28) +
  0.38 * Math.exp(-((x - 1.05) ** 2 + (z - 0.95) ** 2) / 0.22) +
  0.05 * Math.sin(3.1 * x) * Math.cos(2.6 * z);

export function landscape(N) {
  const r = rng(41);
  const S = alloc(N);
  const nPath = Math.floor(N * 0.07);
  const G = Math.floor(Math.sqrt(N - nPath));
  let i = 0;
  for (let gx = 0; gx < G; gx++)
    for (let gz = 0; gz < G; gz++, i++) {
      const x = -1.6 + (3.2 * (gx + 0.5)) / G, z = -1.6 + (3.2 * (gz + 0.5)) / G;
      const y = loss(x, z);
      const h = clamp01((y + 0.62) / 1.05);
      const c = h < 0.25 ? mix(P.warm, P.violet, h / 0.25) : mix(P.cool, P.ice, (h - 0.25) / 0.75);
      put(S, i, x, y, z, c, 0.35 + 0.4 * (1 - h), (x + z) * 0.25, 0.15);
    }
  // Gradient descent with momentum from the slope of the big peak.
  const path = [];
  let x = -0.2, z = -0.7, vx = 0, vz = 0;
  for (let k = 0; k < 900; k++) {
    const e = 1e-3;
    const gx = (loss(x + e, z) - loss(x - e, z)) / (2 * e), gz = (loss(x, z + e) - loss(x, z - e)) / (2 * e);
    vx = 0.9 * vx - 0.012 * gx; vz = 0.9 * vz - 0.012 * gz;
    x += vx; z += vz;
    path.push([x, loss(x, z), z]);
  }
  for (let j = 0; i < N; j++, i++) {
    const f = Math.pow(j / nPath, 0.7);
    const p = path[Math.min(path.length - 1, Math.floor(f * (path.length - 1)))];
    const end = f > 0.97;
    const s = end ? 0.03 : 0.006;
    put(S, i, p[0] + gauss(r) * s, p[1] + 0.03 + Math.abs(gauss(r)) * s, p[2] + gauss(r) * s, end ? P.cream : mix(P.cream, P.warm, f), 1, f * 3, end ? 0.6 : 1);
  }
  return S;
}

// 6. Loose cloud, used behind the light "work" section (kept invisible).
export function cloud(N) {
  const r = rng(53);
  const S = alloc(N);
  for (let i = 0; i < N; i++) put(S, i, gauss(r) * 1.1, gauss(r) * 0.7, gauss(r) * 0.7, mix(P.dim, P.ice, r() * 0.4), 0.3, r(), 0);
  return S;
}

// 7. Globe with graticule and an antipode chord: Brescia to its opposite.
export function globe(N) {
  const r = rng(61);
  const S = alloc(N);
  const sph = (lat, lon, rad = 1) => [rad * Math.cos(lat) * Math.cos(lon), rad * Math.sin(lat), rad * Math.cos(lat) * Math.sin(lon)];
  const [nSurf, nGrid, nHalo, nChord] = split(N, [0.6, 0.22, 0.1, 0.08]);
  let i = 0;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let j = 0; j < nSurf; j++, i++) {
    const y = 1 - (2 * (j + 0.5)) / nSurf, rad = Math.sqrt(1 - y * y), th = golden * j;
    const lon = Math.atan2(Math.sin(th), Math.cos(th));
    put(S, i, Math.cos(th) * rad, y, Math.sin(th) * rad, mix(P.dim, P.cool, 0.5 + 0.5 * r()), 0.45, lon / (Math.PI * 2), 0.3);
  }
  for (let j = 0; j < nGrid; j++, i++) {
    const t = r() * Math.PI * 2;
    let p;
    if (j % 2) { const lat = (Math.floor(r() * 7) - 3) * (Math.PI / 8); p = sph(lat, t, 1.004); }
    else { const lon = Math.floor(r() * 12) * (Math.PI / 6); p = sph(t, lon, 1.004); }
    put(S, i, p[0], p[1], p[2], P.ice, 0.55, Math.atan2(p[2], p[0]) / (Math.PI * 2), 0.6);
  }
  for (let j = 0; j < nHalo; j++, i++) {
    const p = sph(Math.asin(2 * r() - 1), r() * Math.PI * 2, 1.05 + Math.abs(gauss(r)) * 0.08);
    put(S, i, p[0], p[1], p[2], P.cool, 0.18, r(), 0);
  }
  const deg = Math.PI / 180;
  const a = sph(45.54 * deg, 10.22 * deg, 1.01);
  for (let j = 0; j < nChord; j++, i++) {
    const end = j < nChord * 0.4;
    if (end) {
      const s = j % 2 ? 1 : -1, q = 0.035;
      put(S, i, s * a[0] + gauss(r) * q, s * a[1] + gauss(r) * q, s * a[2] + gauss(r) * q, P.cream, 1, r(), 0.5);
    } else {
      const t = r() * 2 - 1;
      put(S, i, a[0] * t, a[1] * t, a[2] * t, mix(P.warm, P.amber, Math.abs(t)), 0.85, t * 1.5, 1);
    }
  }
  return S;
}

// 8. Black-hole ring: accretion disk, photon ring and a few distant stars.
export function ring(N) {
  const r = rng(71);
  const S = alloc(N);
  const [nDisk, nPhoton, nStars] = split(N, [0.66, 0.24, 0.1]);
  let i = 0;
  for (let j = 0; j < nDisk; j++, i++) {
    const rad = 0.78 + 1.3 * Math.pow(r(), 1.9);
    const th = r() * Math.PI * 2;
    const f = (rad - 0.78) / 1.3;
    const c = f < 0.25 ? mix(P.cream, P.amber, f / 0.25) : mix(P.amber, P.warm, Math.min(1, (f - 0.25) / 0.5));
    put(S, i, Math.cos(th) * rad, gauss(r) * 0.012 * (1 + f * 3), Math.sin(th) * rad, f > 0.75 ? mix(c, P.violet, (f - 0.75) * 2) : c, 0.95 - f * 0.6, (th / (Math.PI * 2)) * 3 + rad * 0.6, 0.75);
  }
  // The photon ring faces the camera: pre-rotate against the layout tilt.
  const tilt = -0.55, ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let j = 0; j < nPhoton; j++, i++) {
    const th = r() * Math.PI * 2, rad = 0.66 + Math.abs(gauss(r)) * 0.012 + (r() < 0.15 ? Math.abs(gauss(r)) * 0.05 : 0);
    const x = Math.cos(th) * rad, y = Math.sin(th) * rad;
    put(S, i, x, ct * y, st * y, mix(P.cream, P.amber, r() * 0.4), 0.9, th / Math.PI, 0.5);
  }
  for (let j = 0; j < nStars; j++, i++) {
    // Stars stay behind the hole so none drifts close to the camera.
    const x = (r() - 0.5) * 9, y = (r() - 0.5) * 6, z = -2 - r() * 4;
    put(S, i, x, y, z, mix(P.ice, P.cream, r()), 0.25 + r() * 0.35, r() * 4, 0.4);
  }
  return S;
}
