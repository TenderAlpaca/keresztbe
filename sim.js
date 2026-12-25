/* Keresztbe: the simulation. Car physics, courses, brains and evolution. No drawing in here:
   the page, the background worker and the tests all run this same file. */
(function (root) {
'use strict';
function SIM() {
const S = {}, DT = 1 / 160, THINK = 8, clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2;
S.DT = DT; S.THINK = THINK; S.clamp = clamp;
S.rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---- the car ------------------------------------------------------------------
   m weight kg, kw power at the wheels, muF/muR tyre grip, diff 0 open .. 1 welded, lock steering angle (rad),
   sr how fast the wheels can be turned (rad/s), self how much the fronts swing into a slide by themselves,
   hand handbrake strength, sus seconds the weight needs to move over, cg height of the weight, brk brake force,
   bal share of braking at the front, gear the speed (m/s) where the gearing gives full power, heat how fast rear tyres overheat */
S.STOCK = { m: 1080, kw: 52, muF: .86, muR: .9, diff: 0, lock: .58, sr: 3.4, self: .35, hand: .3, sus: .2, cg: .54, brk: .8, bal: .68, gear: 16.5, heat: 1.15, a: 1.2, b: 1.3, tw: 1.45, iz: 1.45, mf: 1, cgf: 1, cs: 9, ce: 1.45 };
/* a, b: how far the front and rear wheels are from the middle, tw: how wide it stands, iz: how hard it is to turn round, cs / ce: shape of the grip curve, softer on gravel */
S.newCar = (x, y, h, v) => ({ x, y, h, vx: v, vy: 0, r: 0, st: 0, ax: 0, ay: 0, T: .5, u: 0, F: 0, sl: 0, sr: 0 });
/* the engine only gives full power near the speed its gears are cut for */
const band = (v, g) => { const q = Math.log((v < 3 ? 3 : v) / g) * 1.25; return 1 / (1 + q * q); }; S.band = band;
S.step = function (c, K, steer, thr, hand, dt) {
  const A = K.a, B = K.b, LW = A + B, TW = K.tw, cs0 = K.cs, ce = K.ce, m = K.m, W = m * 9.81, av = Math.abs(c.vx), v = av < 1.5 ? 1.5 : av;
  // front wheels: what the driver asks for, plus the pull of the road that swings them towards where the car is going
  const vf = Math.atan2(c.vy + A * c.r, v), want = clamp(steer * K.lock + vf * K.self, -K.lock, K.lock);
  c.st += clamp(want - c.st, -K.sr * dt, K.sr * dt);
  const F = thr > 0 ? thr * Math.min(m * 7, K.kw * 1120 * band(av, K.gear) / (av < 4 ? 4 : av)) : 0, Bk = thr < 0 ? -thr * m * 9 * K.brk * (c.vx > 0 ? 1 : -1) : 0;
  const lon = clamp(c.ax, -9, 9) * m * K.cg / LW, Wf = W * B / LW - lon, Wr = W * A / LW + lon, dW = clamp(c.ay * m * K.cg / TW * .52, -Wr * .46, Wr * .46);
  const muR = K.muR * (c.T > 1 ? 1 - .3 * (c.T - 1) : 1), zL = Wr / 2 - dW, zR = Wr / 2 + dW, DL = zL * muR, DR = zR * muR, lo = DL < DR ? DL : DR, all = Wr * muR, Df = Wf * K.muF, d = K.diff;
  // open: both wheels only get what the light one can hold, and the heavy one keeps its side grip. welded: they break loose together
  const half = F / 2, open = half < lo ? half : lo, wl = F / all, over = half / lo;
  const uL = (DL <= lo + 1 && over > 1 ? over : open / DL) * (1 - d) + wl * d, uR = (DR <= lo + 1 && over > 1 ? over : open / DR) * (1 - d) + wl * d;
  const fL = open * (1 - d) + Math.min(DL, DL * wl) * d, fR = open * (1 - d) + Math.min(DR, DR * wl) * d;
  const sL = uL < 1 ? Math.sqrt(1 - .8 * uL * uL) : Math.max(.2, .447 / uL), sR = uR < 1 ? Math.sqrt(1 - .8 * uR * uR) : Math.max(.2, .447 / uR);
  const af = c.st - vf, ar = -Math.atan2(c.vy - B * c.r, v);
  let brR = clamp(Bk * (1 - K.bal), -all, all), side = 1, Fxr = fL + fR, Fyr = Math.sin(ce * Math.atan(cs0 * ar)) * (DL * sL + DR * sR), spin = uL > uR ? uL : uR;
  if (hand > 0) { const q = K.hand * hand; brR = clamp(brR + q * 1.05 * all * (c.vx > 0 ? 1 : -1), -all, all); Fxr *= 1 - q; }
  if (brR) { const q = Math.abs(brR) / all; side = q < .98 ? Math.sqrt(1 - .85 * q * q) : .36; Fxr -= brR; Fyr *= side; }
  const lim = Df * .92, Fxf = -clamp(Bk * K.bal, -lim, lim), Fyf = Df * Math.sin(ce * Math.atan(cs0 * af)) * Math.sqrt(1 - (Fxf / Df) * (Fxf / Df)), cs = Math.cos(c.st), sn = Math.sin(c.st);
  // a locked axle wants to go straight: both wheels turn equally fast although the outer one has further to go
  const scrub = d * all * .16 * clamp(c.r * TW / v * 7, -1, 1) * (spin < 1 ? 1 - spin * .8 : .2 / spin) * TW * .5;
  const X = (Fxr + Fxf * cs - Fyf * sn - .9 * c.vx * av - 12 * c.vx) / m, Y = (Fyr + Fyf * cs + Fxf * sn) / m, k = dt / (K.sus + dt);
  c.ax += (X - c.ax) * k; c.ay += (Y - c.ay) * k;
  c.vx += (X + c.vy * c.r) * dt; c.vy += (Y - c.vx * c.r) * dt; c.r += (A * (Fyf * cs + Fxf * sn) - B * Fyr - scrub) / (m * K.iz) * dt;
  if (av < 1.5) { c.vy *= 1 - 6 * dt; c.r *= 1 - 6 * dt; }
  c.h += c.r * dt; const q = Math.cos(c.h), w = Math.sin(c.h); c.x += (c.vx * q - c.vy * w) * dt; c.y += (c.vx * w + c.vy * q) * dt;
  // how hard the rear tyres are being dragged over the road, for smoke, marks, sound and heat
  const lat = Math.abs(Math.sin(ar)) * v, sp = spin > 1 ? Math.min(9, (spin - 1) * 4) : 0, lock = side < .4 ? av : 0, sl = lat + sp + lock;
  c.sl = sl; c.u = spin; c.F = F; c.T += (clamp(sl * .085 * K.heat, 0, 1.9) + .35 - c.T) * dt * .22;
};

/* ---- courses -------------------------------------------------------------------- */
const RAY = [-1.2, -.7, -.3, 0, .3, .7, 1.2]; S.RAY = RAY;
function spline(P, step) { // closed smooth curve through [x, y, half width], cut into equal pieces
  const n = P.length, raw = []; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n]; for (let k = 0; k < 40; k++) { const t = k / 40, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); raw.push([f(0), f(1), b[2] + (c[2] - b[2]) * t]); } }
  let len = 0; const L = raw.map((p, i) => { const q = raw[(i + 1) % raw.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); len += l; return l; });
  const N = Math.round(len / step), out = []; let i = 0, s = 0; for (let k = 0; k < N; k++) { const at = k * len / N; while (s + L[i] < at) s += L[i++]; const t = (at - s) / L[i], a = raw[i], b = raw[(i + 1) % raw.length]; out.push([0, 1, 2].map(j => a[j] + (b[j] - a[j]) * t)); } return { C: out, len };
}
S.track = function (def) {
  const { C, len } = spline(def.pts, 2.5), N = C.length, CELL = 1.25, u = len / N; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of C) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } x0 -= 24; y0 -= 24; x1 += 24; y1 += 24;
  const w = Math.ceil((x1 - x0) / CELL) + 1, h = Math.ceil((y1 - y0) / CELL) + 1, g = new Float32Array(w * h).fill(-60);
  for (let k = 0; k < N; k++) { const a = C[k], b = C[(k + 1) % N], R = a[2] + 24, ex = b[0] - a[0], ey = b[1] - a[1], ee = ex * ex + ey * ey, i0 = Math.max(0, (a[0] - R - x0) / CELL | 0), i1 = Math.min(w - 1, (a[0] + R - x0) / CELL + 1 | 0), j0 = Math.max(0, (a[1] - R - y0) / CELL | 0), j1 = Math.min(h - 1, (a[1] + R - y0) / CELL + 1 | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + i * CELL, y = y0 + j * CELL, t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / ee, 0, 1), d = a[2] + (b[2] - a[2]) * t - Math.hypot(a[0] + ex * t - x, a[1] + ey * t - y), o = j * w + i; if (d > g[o]) g[o] = d; } }
  const tx = new Float32Array(N), ty = new Float32Array(N), hd = new Float32Array(N), cu = new Float32Array(N), zone = new Int16Array(N);
  for (let i = 0; i < N; i++) { const a = C[(i + N - 1) % N], b = C[(i + 1) % N]; hd[i] = Math.atan2(b[1] - a[1], b[0] - a[0]); tx[i] = Math.cos(hd[i]); ty[i] = Math.sin(hd[i]); }
  for (let i = 0; i < N; i++) { let q = 0; for (let k = -2; k < 2; k++) q += wrap(hd[(i + k + 1 + N) % N] - hd[(i + k + N) % N]); cu[i] = q / 4 / u; }
  // corners: stretches that bend the same way. each one is a separate link in a chain
  const lim = def.bend || 1 / 48, zones = []; let st = 0; while (st < N && Math.abs(cu[st]) > lim) st++;
  for (let k = 0, on = null; k <= N; k++) { const i = (st + k) % N, s = Math.abs(cu[i]) > lim && k < N ? Math.sign(cu[i]) : 0; if (on && s !== on.s) { if (on.n * u > 9) zones.push(on); on = null; } if (s && !on) on = { a: i, n: 0, s, turn: 0 }; if (on) { on.n++; on.turn += Math.abs(cu[i]) * u; } }
  const Z = zones.filter(z => z.turn > .35); Z.forEach((z, q) => { z.id = q + 1; for (let k = -3; k < z.n + 2; k++) zone[(z.a + k + N) % N] = q + 1; });
  const T = { def, id: def.id, C, N, len, u, x0, y0, x1: x0 + (w - 1) * CELL, y1: y0 + (h - 1) * CELL, w, h, g, CELL, tx, ty, hd, cu, zone, zones: Z, grip: def.grip || 1, wet: !!def.wet, surf: def.surf || '' };
  // patches: [from, to, what], as shares of a lap
  if (def.patch) { T.kinds = [T.surf || 'dry']; T.gk = [1]; T.under = new Uint8Array(N); for (const [f, t, n] of def.patch) { let k = T.kinds.indexOf(n); if (k < 0) { k = T.kinds.length; T.kinds.push(n); T.gk.push(SURF[n].g / SURF[T.surf || 'dry'].g); } for (let i = Math.floor(f * N); i < t * N; i++) T.under[(i + N) % N] = k; } }
  T.sd = (x, y) => { const i = clamp((x - x0) / CELL, 0, w - 1.01), j = clamp((y - y0) / CELL, 0, h - 1.01), a = i | 0, b = j | 0, p = i - a, q = j - b, k = b * w + a; return (g[k] * (1 - p) + g[k + 1] * p) * (1 - q) + (g[k + w] * (1 - p) + g[k + w + 1] * p) * q; };
  return T;
};
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }; S.wrap = wrap;

/* ---- brains -----------------------------------------------------------------------
   Left and right are mirror images, and the brain is built that way: signals that have a side (NA) steer, signals that
   don't (NS) work the pedals, hidden neurons see everything twice, once mirrored. So a left hander taught on the car
   park also works to the right. Weights: NA->steer, NS->throttle, NS->handbrake, hidden in, hidden out. */
const NA = 11, NS = 15, NHM = 12, NI = NA + NS, OA = 0, OT = NA, OB = NA + NS, OH = NA + NS * 2, OV = OH + NHM * NI, NW = OV + NHM * 5;
Object.assign(S, { NA, NS, NH: NHM, NW, NI });
/* side signals:  0-2 rays left minus right (outer, middle, inner) 3 sideways speed 4 yaw rate 5 steering 6 slide angle 7-9 pace notes 10 memory
   plain signals: 0 one 1 speed 2 ray ahead 3-5 rays both sides 6 slide angle 7 wheelspin 8 tyre heat 9 bend now 10 bend ahead 11 points at risk 12 memory 13 grip here 14 grip further on */
/* brains from before the crew could read the road had 13 plain signals. the new ones start at zero, so an old brain drives exactly as it did */
S.grow = o => { if (o.length === NW) return o; const w = new Float32Array(NW), n = 13, m = NA + n, cp = (a, b, k) => { for (let i = 0; i < k; i++) w[b + i] = o[a + i] || 0; }; cp(0, 0, NA); cp(NA, OT, n); cp(NA + n, OB, n); for (let j = 0; j < NHM; j++) { const q = NA + n * 2 + j * m; cp(q, OH + j * NI, NA); cp(q + NA, OH + j * NI + NA, n); cp(NA + n * 2 + NHM * m + j * 5, OV + j * 5, 5); } return w; };
S.think = function (w, D, nh) {
  const a = D.ia, s = D.is; let st = 0, th = w[OT] * .5, hb = w[OB] * .5 - .6, ma = 0, ms = 0;
  for (let i = 0; i < NA; i++) st += w[i] * a[i];
  for (let i = 1; i < NS; i++) { th += w[OT + i] * s[i]; hb += w[OB + i] * s[i]; }
  for (let j = 0; j < nh; j++) { const o = OH + j * NI, v = OV + j * 5; let x = 0, y = 0; for (let i = 0; i < NA; i++) x += w[o + i] * a[i]; for (let i = 0; i < NS; i++) y += w[o + NA + i] * s[i]; const p = Math.tanh(y + x), q = Math.tanh(y - x), d = p - q, e = p + q; st += w[v] * d; th += w[v + 1] * e; hb += w[v + 2] * e; ma += w[v + 3] * d; ms += w[v + 4] * e; }
  D.steer = Math.tanh(st); D.thr = clamp(Math.tanh(th) + .35, -1, 1); D.hand = Math.tanh(hb) > 0 ? 1 : 0;
  if (D.B.mem) { D.ma += (Math.tanh(ma) - D.ma) * .12; D.ms += (Math.tanh(ms) - D.ms) * .12; }
};
/* what a crew can sense: rays 0-2 (3, 5, 7 of them), far metres they see, eyes look where the car is going, notes 0-2, feel, mem, nh neurons */
S.SENSE = { rays: 0, far: 38, eyes: 0, notes: 0, feel: 0, mem: 0, read: 0, nh: 4 };

const LINE = [0, .07, .25, .66];
/* what a slide is worth by where it is on the road. d: metres left before it's a crash, h: half the road's width.
   double right at the edge, normal some way off it, half down the middle */
S.edge = (d, h) => { const n = Math.min(3.5, h * .45); return (1 + clamp((n - d) / (n - .4), 0, 1)) * (1 - .5 * clamp(((d + .85) / h - .55) / .33, 0, 1)); };
/* one driver in one run */
S.Driver = class {
  constructor(w, K, T, B, k0, lane, v0) {
    const a = T.C[k0]; this.w = w; this.K = K; this.T = T; this.B = B; this.c = S.newCar(a[0] - T.ty[k0] * (lane || 0), a[1] + T.tx[k0] * (lane || 0), T.hd[k0], v0 || 9);
    this.ia = new Float32Array(NA); this.is = new Float32Array(NS); this.is[0] = 1; this.steer = this.thr = this.hand = 0; this.ma = this.ms = 0; this.ray = new Float32Array(7);
    this.ci = k0; this.laps = 0; this.p0 = k0; this.p = 0; this.best = 0; this.n = 0; this.t = 0; this.out = 0; this.why = ''; this.stall = 0;
    this.pts = 0; this.pend = 0; this.chain = 0; this.top = 0; this.links = 0; this.calm = 9; this.dt = 0; this.ang = 0; this.fast = 0; this.long = 0; this.cur = 0; this.lz = 0; this.lp = -1e9; this.zt = 0; this.be = 0; this.dr = false; this.ev = null; this.spun = 0; this.bigBank = 0; this.lost = 0; this.hb = 0; this.raw = 0; this.rub = 0; this.side = 0; this.turns = 0; this.oz = 0; this.zig = false; this.zigs = 0; this.zigLost = 0; this.lk = 0; this.ef = 1; this.nr = 9; this.near = 9;
  }
  look() {
    const { c, T, B, ray, ia, is } = this, sp = Math.hypot(c.vx, c.vy), be = sp > 2 ? Math.atan2(c.vy, c.vx) : 0, o = c.h + (B.eyes ? be * .8 : 0), far = B.far;
    for (let k = 3 - (B.rays > 1 ? 3 : 2); k < 7; k += 1) { if (B.rays < 1 && (k === 2 || k === 4)) continue; if (B.rays < 2 && (k === 0 || k === 6)) continue; const a = o + RAY[k], dx = Math.cos(a), dy = Math.sin(a); let d = 1; for (let q = 0; q < 10 && d < far; q++) { const s = T.sd(c.x + dx * d, c.y + dy * d); if (s < .3) break; d += s < .8 ? .8 : s; } ray[k] = d < far ? (1 / (1 + d / 14) - 1 / (1 + far / 14)) * 1.3 : 0; }
    ia[0] = (ray[0] - ray[6]) * 2; ia[1] = (ray[1] - ray[5]) * 2; ia[2] = (ray[2] - ray[4]) * 2; ia[3] = c.vy / 8; ia[4] = c.r / 1.6; ia[5] = c.st / .7; ia[6] = clamp(be * 2, -1.5, 1.5);
    is[1] = c.vx / 15 - .6; is[2] = ray[3] * 1.5; is[3] = ray[0] + ray[6]; is[4] = ray[1] + ray[5]; is[5] = ray[2] + ray[4]; is[6] = Math.min(1.5, Math.abs(be) * 2);
    if (B.notes) { const dir = c.h + be, N = T.N, i = this.ci, h0 = wrap(T.hd[i] - dir), h1 = wrap(T.hd[(i + Math.round((7 + sp * .75) / T.u)) % N] - dir); ia[7] = h0; ia[8] = h1; is[9] = Math.abs(wrap(h1 - h0)); if (B.notes > 1) { const h2 = wrap(T.hd[(i + Math.round((14 + sp * 1.8) / T.u)) % N] - dir); ia[9] = h2 * .8; is[10] = Math.abs(wrap(h2 - h1)); } }
    if (B.feel) { is[7] = Math.min(1.6, c.u) - .5; is[8] = c.T - .8; is[11] = this.pend > 0 ? Math.min(1, this.chain * .25 + .3) : 0; }
    if (B.read && T.under) { const g = T.gk, u = T.under, i = this.ci, q = g[u[i]]; is[13] = (q - 1) * 1.6; is[14] = (g[u[(i + Math.round((6 + sp * .85) / T.u)) % T.N]] - q) * 1.6; }
    if (B.mem) { ia[10] = this.ma; is[12] = this.ms; }
  }
  /* one step of 1/160 s; the brain decides every eighth */
  tick() {
    if (this.out) return false; const { c, T } = this;
    if (this.n % THINK === 0) { if (this.K.on || this.K0) { if (!this.K0) this.K0 = this.K; this.K = this.K0.on[T.under[this.ci]]; } this.look(); S.think(this.w, this, this.B.nh); if (this.judge(THINK * DT)) return false; }
    const K = this.K; this.n++; this.t += DT; S.step(c, K, this.steer, this.thr, this.hand, DT); if (this.hand && K.hand > .05) this.hb += DT; if (c.sl > 1.5) this.rub += (c.sl - 1.5) * DT; /* rubber left on the road */ return true;
  }
  judge(dt) {
    const { c, T } = this, N = T.N, C = T.C, D = k => { const p = C[k]; return (p[0] - c.x) * (p[0] - c.x) + (p[1] - c.y) * (p[1] - c.y); }; let i = this.ci, q = 0, d = D(i);
    for (; q < 5; q++) { const j = i + 1 === N ? 0 : i + 1, e = D(j); if (e >= d) break; i = j; d = e; this.p++; } if (!q) for (; q < 3; q++) { const j = i ? i - 1 : N - 1, e = D(j); if (e >= d) break; i = j; d = e; this.p--; } this.ci = i;
    const pr = (this.p + clamp(((c.x - C[i][0]) * T.tx[i] + (c.y - C[i][1]) * T.ty[i]) / T.u, -.5, .5)) * T.u, gain = pr > this.best ? pr - this.best : 0; if (gain) this.best = pr; this.stall = gain > .02 ? 0 : this.stall + dt; this.laps = this.p / N;
    const sp = Math.hypot(c.vx, c.vy), be = sp > 2 ? Math.atan2(c.vy, c.vx) : 0, ab = Math.abs(be); this.be = be; this.sp = sp; const dr = ab > .21 && ab < 1.36 && sp > 5; this.dr = dr;
    this.fast += gain * sp / 14; if (ab > .15 && sp > 4) this.ang += dt * Math.min(1, Math.sin(Math.min(ab, 1.57)));
    // swinging across once takes you from one corner into the next. doing it again without a new corner is zigzagging: half the slide
    // and the whole multiplier are gone, and nothing counts until the next corner
    const zn = T.zone[i], sd = sp > 5 && ab < 1.5 ? be > .17 ? 1 : be < -.17 ? -1 : 0 : 0; if (zn && zn !== this.oz) { this.oz = zn; this.turns = 0; this.zig = false; }
    if (sd && sd !== this.side) { if (this.side && !(zn && sd === -T.zones[zn - 1].s) /* catching it back into the corner is a save */ && ++this.turns > 1) { const l = this.pend / 2; this.pend = l; this.chain = 0; this.zigs++; this.zigLost += l; this.zig = true; this.ev && this.ev('zig', this, l); } this.side = sd; }
    const s = T.sd(c.x, c.y), gap = s - .85; this.ef = S.edge(gap, C[i][2]);
    // a near miss: right along the edge, and away from it again in one piece
    if (dr && gap < .8 && gap > 0 && gap < this.nr) this.nr = gap; else if (this.nr < 9 && gap > 1.3) { this.near = Math.min(this.near, this.nr); this.ev && this.ev('near', this, this.nr); this.nr = 9; }
    if (dr) {
      this.dt += dt; this.cur += dt; if (this.cur > this.long) this.long = this.cur; this.calm = 0; const z = T.zone[i];
      if (z && z === this.zc) this.zt += dt; else { this.zc = z; this.zt = 0; }
      // a link is a new corner, further along the course, held for a moment. wiggling on the straight earns none
      if (z && this.zt > .3 && z !== this.lz || z && T.zones.length === 1 && this.zt > .3 && this.p - this.lp > N * .6) { if (this.lz) { this.chain++; this.links++; this.lk += this.chain; if (this.chain > this.top) this.top = this.chain; this.ev && this.ev('link', this); } this.lz = z; this.lp = this.p; }
      const q = this.zig ? 0 : gain * Math.sin(ab) * (sp / 9) * this.ef; this.raw += q; this.pend += q * (1 + .5 * Math.min(12, this.chain));
    } else { this.cur = 0; this.zt = 0; if ((this.calm += dt) > .6 && (this.pend || this.lz)) this.bank(); }
    if (s < .85) { this.stop('wall'); return true; } if (this.stall > 3) { this.stop('stall'); return true; } if (ab > 1.9 && sp > 2) this.spun = 1; return false;
  }
  bank() { if (this.pend > .5) { this.pts += this.pend; if (this.pend > this.bigBank) this.bigBank = this.pend; this.ev && this.ev('bank', this, this.pend); } this.pend = 0; this.chain = 0; this.lz = 0; }
  stop(why) { this.out = 1; this.why = why; if (why === 'time') { if (this.pend) this.bank(); return; } this.lost = this.pend; this.ev && this.ev('out', this, this.pend); this.pend = 0; }
  /* what the coach praises. P: line, angle, speed, points, safe, each 0..3. it is taken literally */
  praise(P) { const v = LINE[P.line | 0] * this.best + P.angle * this.ang * 7 + P.speed * this.fast * .3 + P.points * ((this.pts + this.lost * (P.safe ? 0 : 1)) * .8 + 26 * (1 - Math.exp(-this.raw / 26)) + 7 * Math.min(40, this.lk) /* linking is what they're here for, so a try that works counts even when it's still worth little, and a longer chain counts more */); return this.out && this.why !== 'time' ? v * (1 - .22 * P.safe) : v; }
};
S.LEARN = { line: 3, angle: 0, speed: 0, points: 0, safe: 1 }; S.SLIDE = { line: 1, angle: 0, speed: 0, points: 3, safe: 3 };
S.run = function (w, K, T, B, secs, k0, v0) { const d = new S.Driver(w, K, T, B, k0, 0, v0), n = secs / DT; for (let i = 0; i < n; i++) if (!d.tick()) break; if (!d.out) d.stop('time'); return d; };
/* the car on this course: rain and worn asphalt take grip away, and some tyres mind rain more than others */
/* what the road is made of: grip, and how sharply the tyres let go. some tyres are made for it */
const SURF = S.SURF = { dry: { g: 1 }, wet: { g: 1, key: 'wet', heat: .3 }, ice: { g: .40, key: 'ice', cs: 7.5, ce: 1.5, heat: .05 }, gravel: { g: .70, key: 'grav', cs: 5.5, ce: 1.2, heat: .5, k: 'loose' }, stone: { g: .9, key: 'stone', cs: 8 } };
S.lay = (K, g, name) => { const q = SURF[name], k = Object.assign({}, K); k.muF *= g * q.g * (q.key ? K[q.key + 'F'] || 1 : 1); k.muR *= g * q.g * (q.key ? K[q.key + 'R'] || 1 : 1); if (q.k && K[q.k]) { k.muF *= K[q.k]; k.muR *= K[q.k]; } if (q.heat) k.heat = K.heat * q.heat; if (q.cs) k.cs = q.cs; if (q.ce) k.ce = q.ce; return k; };
S.fit = (K, T) => { const base = T.surf || (T.wet ? 'wet' : 'dry'), k = S.lay(K, T.grip, base); if (T.under) { k.on = T.kinds.map(n => n === base ? k : S.lay(K, T.grip, n)); } return k; };

/* ---- evolution ----------------------------------------------------------------------- */
const gs = R => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(TAU * R());
S.baby = R => { const w = new Float32Array(NW); for (let i = 0; i < NW; i++) w[i] = i < OH ? gs(R) * .5 : i < OV ? gs(R) * .6 : 0; return w; };
/* which weights matter with these senses, so no change is wasted on a sense nobody has */
S.mask = B => { const a = [B.rays > 1, 1, B.rays > 0, 1, 1, 1, 1, B.notes > 0, B.notes > 0, B.notes > 1, B.mem], s = [1, 1, 1, B.rays > 1, 1, B.rays > 0, 1, B.feel, B.feel, B.notes > 0, B.notes > 1, B.feel, B.mem, B.read, B.read], on = []; a.forEach((v, i) => v && on.push(OA + i)); s.forEach((v, i) => v && on.push(OT + i, OB + i)); for (let j = 0; j < B.nh; j++) { a.forEach((v, i) => v && on.push(OH + j * NI + i)); s.forEach((v, i) => v && on.push(OH + j * NI + NA + i)); on.push(OV + j * 5, OV + j * 5 + 1, OV + j * 5 + 2); if (B.mem) on.push(OV + j * 5 + 3, OV + j * 5 + 4); } return on; };
S.child = function (a, b, R, on, wild) {
  const w = a.slice(); if (b && R() < .3) for (let i = 0; i < OH; i++) if (R() < .4) w[i] = b[i]; if (b && R() < .15) { const j = R() * NHM | 0; for (let i = 0; i < NI; i++) w[OH + j * NI + i] = b[OH + j * NI + i]; for (let i = 0; i < 5; i++) w[OV + j * 5 + i] = b[OV + j * 5 + i]; }
  const s = (R() < .5 ? .15 : R() < .8 ? .4 : .9) * (wild || 1), p = (R() < .5 ? 4 : 14) / on.length; let any = 0; for (const i of on) if (R() < p) { w[i] = clamp(w[i] + gs(R) * s, -6, 6); any = 1; } if (!any) { const i = on[R() * on.length | 0]; w[i] = clamp(w[i] + gs(R) * s, -6, 6); } return w;
};
/* one generation. P: [{w, s: score, a: age, seat}] in any order, returns the next population, best first */
S.generation = function (P, K, T, B, praise, R, o) { S.trial(P, K, T, B, praise, R, o); return S.breed(P, o.pop || P.length, B, R, o.wild); };
/* everybody drives, scores are averaged with what they did before, best first */
S.trial = function (P, K, T, B, praise, R, o) {
  const st = []; for (let i = 0; i < (o.starts || 2); i++) st.push([R() * T.N | 0, 7 + R() * 5]);
  for (const p of P) { let s = 0; for (const q of st) s += S.run(p.w, K, T, B, o.secs || 22, q[0], q[1]).praise(praise); s /= st.length; p.s = p.a ? p.s * .5 + s * .5 : s; p.a++; }
  return P.sort((a, b) => b.s - a.s);
};
S.breed = function (P, pop, B, R, wild) { const on = S.mask(B), k = Math.max(2, Math.round(pop * .16)), m = Math.max(3, Math.round(pop * .34)), Q = P.slice(0, k); while (Q.length < pop) { const a = P[Math.min(R() * m | 0, R() * m | 0)], b = P[R() * m | 0]; Q.push({ w: S.child(a.w, b.w, R, on, wild), s: 0, a: 0, seat: a.seat, id: 0 }); } return Q; };
S.exam = function (P, K, T, B, n = 3, secs = 40) { const r = []; for (const p of P.slice(0, n)) for (const f of [0, .2, .4, .6, .8]) r.push(S.run(p.w, K, T, B, secs, f * T.N | 0, 9)); const m = k => r.reduce((a, d) => a + (typeof k === 'function' ? k(d) : d[k]), 0) / r.length; return { pts: m('pts'), drift: m(d => d.dt / d.t), alive: m('t'), links: m('links'), top: Math.max(...r.map(d => d.top)), long: m('long'), laps: m('laps'), hb: m(d => d.hb / d.t), kmh: m(d => d.best / d.t * 3.6) }; };

/* ---- the skidpad: no AI, the same simple driver for every car ---------------------------
   start: turn in gently and floor it, does the back step out? hold: countersteer by a simple rule, how long does the slide last? */
S.kick = function (K, path) { let n = 0, k = 0; for (const v0 of [8, 11, 14]) for (const st of [.12, .2, .3]) { const c = S.newCar(0, 0, 0, v0); k++; for (let t = 0; t < 2.4; t += DT) { S.step(c, K, Math.min(1, st / K.lock), t < .5 ? .12 : 1, 0, DT); if (t > .5 && Math.hypot(c.vx, c.vy) > 5 && Math.abs(Math.atan2(c.vy, c.vx)) > .21) { n++; break; } } } return n / k; };
S.slideBy = function (K, g, v0, want, rec) {
  const c = S.newCar(0, 0, 0, v0); let on = false, held = 0; for (let t = 0, i = 0; t < 9.6; t += DT, i++) { const v = Math.hypot(c.vx, c.vy), be = Math.atan2(c.vy, Math.max(.1, c.vx)); if (rec && i % 5 === 0) rec.push([c.x, c.y, c.h, c.st, on ? 1 : 0, c.sl]);
    if (!on) { S.step(c, K, Math.min(1, .3 / K.lock), t > .25 ? 1 : .2, t > .25 && t < (K.hand > .5 ? .5 : .9) ? 1 : 0, DT); if (-be > want * .7) on = true; else if (t > 2.2) break; }
    else { const e = -be - want, de = c.r - v * .045; S.step(c, K, clamp((be * g[4] - e * g[0] - de * g[1]) / K.lock, -1, 1), clamp(g[2] - e * g[3], 0, 1), 0, DT); if (-be < .21 || -be > 1.25 || v < 5) break; held += DT; if (held >= 8) break; } } return held;
};
S.hold = function (K, tries = 90) { const R = S.rng(5); let b = null; for (let i = 0; i < tries; i++) { const g = i < tries * .65 || !b ? [R() * 3, R(), .2 + R() * .8, R() * 4, R() * 1.2] : b.g.map(v => v * (1 + (R() - .5) * .4)); let s = 0; for (const v0 of [10, 13, 16]) for (const w of [.35, .55]) s += S.slideBy(K, g, v0, w); s /= 6; if (!b || s > b.s) b = { s, g }; } return b; };

/* how far sideways can the car be and still be caught, with full countersteer? and how long does it need to swing from one side to the other? */
S.save = function (K) { let ok = 0; for (let b = .3; b < 1.5; b += .035) { const c = S.newCar(0, 0, 0, 0); c.vx = 13 * Math.cos(b); c.vy = -13 * Math.sin(b); c.r = 1.5; c.ay = 7; let good = 1; for (let t = 0; t < 2.5; t += DT) { const be = Math.atan2(c.vy, c.vx); if (be > -.2) break; if (be < -1.6 || c.vx < 1) { good = 0; break; } S.step(c, K, clamp((be * 1.1 - c.r * .1) / K.lock, -1, 1), .9, 0, DT); } if (!good) break; ok = b; } return ok * 57.3; };
S.flick = function (K) { let s = 0; for (const v of [11, 15]) { const c = S.newCar(0, 0, 0, 0), b = .5; c.vx = v * Math.cos(b); c.vy = v * Math.sin(b); c.r = -.5; c.ay = -7; c.st = Math.min(K.lock, .35); let t = 0; for (; t < 3; t += DT) { if (Math.atan2(c.vy, c.vx) < -.3) break; S.step(c, K, 1, .75, 0, DT); } s += t; } return s / 2; };

/* ---- background practice, run by the worker ------------------------------------------------ */
S.enc = w => { let s = ''; const q = new Int16Array(w.length); w.forEach((v, i) => q[i] = Math.round(v * 5000)); for (const v of new Uint8Array(q.buffer)) s += String.fromCharCode(v); return btoa(s); };
S.dec = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const q = new Int16Array(u.buffer), w = new Float32Array(q.length); for (let i = 0; i < q.length; i++) w[i] = q[i] / 5000; return S.grow(w); };
S.practice = function (m, tell) { // m: crew [{w,s,a,seat}], car, course, senses, praise, gens, pop
  const T = S.track(m.course), K = S.fit(m.car, T), R = S.rng(m.seed || 1); let P = m.crew.map(p => ({ w: p.w, s: p.s, a: p.a, seat: p.seat, id: p.id })); P.sort((a, b) => b.s - a.s); const H = []; for (const q of m.memory || []) P.push({ w: q.w, s: 0, a: 0, seat: q.seat, id: 0 }); // brains from the notebook have to prove themselves like everybody else
  if (P.length < m.pop) { const on = S.mask(m.senses), n = m.crew.length; while (P.length < m.pop) { const a = P[Math.min(R() * n | 0, R() * n | 0)]; P.push({ w: S.child(a.w, P[R() * n | 0].w, R, on, m.wild), s: 0, a: 0, seat: a.seat, id: 0 }); } }
  for (let g = 0; g < m.gens; g++) { if (g) P = S.breed(P, m.pop, m.senses, R, m.wild); S.trial(P, K, T, m.senses, m.praise, R, { starts: m.starts || 2, secs: m.secs || 22 }); H.push(P[0].s); if (tell) tell(g + 1, P[0].s); }
  return { P, hist: H };
};
return S;
}
const sim = SIM(); sim.source = () => '(' + SIM.toString() + ')';
if (typeof module !== 'undefined' && module.exports) module.exports = sim; else root.Sim = sim;
})(typeof self !== 'undefined' ? self : this);
