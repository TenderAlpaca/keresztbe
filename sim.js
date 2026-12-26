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
   bal share of braking at the front, gear the speed (m/s) where second gear pulls hardest, clu how hard the clutch bites, shift seconds a gear change takes, heat how fast rear tyres overheat */
S.STOCK = { m: 1080, kw: 52, muF: .86, muR: .9, diff: 0, lock: .58, sr: 3.4, self: .35, hand: .3, sus: .2, cg: .54, brk: .8, bal: .68, gear: 16.5, clu: .35, shift: .2, heat: 1.15, a: 1.2, b: 1.3, tw: 1.45, iz: 1.45, mf: 1, cgf: 1, cs: 9, ce: 1.45 };
/* a, b: how far the front and rear wheels are from the middle, tw: how wide it stands, iz: how hard it is to turn round, cs / ce: shape of the grip curve, softer on gravel */
S.newCar = (x, y, h, v) => ({ x, y, h, vx: v, vy: 0, r: 0, st: 0, ax: 0, ay: 0, T: .5, u: 0, F: 0, sl: 0, sr: 0, g: 0, n: .6, vw: v, cl: 0, cd: 0, ck: 0, sh: 0, to: 0, lk: 1, kn: 0, gn: 0, us: 0, eh: 0 });
/* the gearbox. each gear runs out of revs at RAT x gear x 1.15 m/s. n is the engine speed, 1 = the red line. an engine is
   strongest just below it, and has little to give at low revs */
const RAT = [.6, 1, 1.55, 2.2], red = (K, g) => RAT[g] * K.gear * 1.15, power = n => { const x = n / .87; return x < 1 ? Math.pow(x < .1 ? .1 : x, .62) : n < 1 ? 1 - .6 * (n - .87) : n < 1.04 ? .5 : 0; }; S.RAT = RAT; S.red = red; S.power = power;
/* the gear somebody would normally be in at this speed, and what the engine can push with there */
S.gearAt = (K, v) => { let g = 0; while (g < 3 && v > red(K, g) * .985) g++; return g; };
S.pull = (K, v) => Math.min(K.m * 7, K.kw * 1120 * power(v / red(K, S.gearAt(K, v))) / (v < 4 ? 4 : v));
const KICK = .15, FLY = 130000;
/* an engine that sits at the red line gets hot. a gear change or one kick does it no harm, but a few seconds of it and it loses power,
   and in the end it's gone. eh: 0 is cool, 1 is a hole in the block. revs above the red line hurt a lot more */
const HOT = .95; S.heat = (c, dt) => { c.eh = c.n > HOT ? c.eh + (.13 + 1.2 * (c.n - HOT)) * dt : Math.max(0, c.eh - (c.n < .85 ? .11 : .05) * dt); return c.eh; };
/* clutch, gears and revs. gives the push of the engine at the rear wheels. a flywheel that turns faster than the wheels when the
   clutch bites throws all of that at the tyres at once: that's a clutch kick. turning slower, it drags on them */
const drive = (c, K, thr, hand, av, dt) => {
  if (!c.g) c.g = S.gearAt(K, av) + 1; if (c.cd > 0) c.cd -= dt; const spin = Math.min(14, c.us * 9); c.vw += (av + spin - c.vw) * Math.min(1, dt * 22);
  if (c.cl > 0) { // clutch in
    c.cl -= dt; if (c.to) { const q = c.vw / red(K, c.to - 1); c.n += ((c.to < c.g ? q * .86 : q) - c.n) * Math.min(1, dt * 9); if (c.cl <= 0) { c.g = c.to; c.to = 0; c.cd = .3; c.gn++; } } else c.n += 4.6 * Math.max(.7, thr) * dt; /* a kick: foot stays down, revs fly up */ c.n = clamp(c.n, .13, 1.45); c.lk = 0; return 0;
  }
  const R = red(K, c.g - 1), nw = Math.max(.13, c.vw / R), a = av / R;
  if (hand && K.hand > .25) { c.n += (.3 + .55 * Math.max(0, thr) - c.n) * dt * 4; c.lk = 0; return 0; } // nobody pulls the handbrake with the clutch still out
  if (c.cd <= 0) {
    if (c.ck) { c.cl = KICK; c.cd = .6; c.kn++; return 0; }
    // change up at the red line, down when it starts to struggle. what the driver has learned moves both points
    if (c.g < 4 && thr > 0 && c.n > .99 - .32 * Math.max(0, c.sh) && a > .8 - .25 * Math.max(0, c.sh) - (c.eh > .18 ? .5 * (1 + Math.min(0, c.sh)) : 0)) { /* wheelspin alone is no reason to change up, until the engine starts to cook. only the stubborn ones hold the gear then */ c.to = c.g + 1; c.cl = K.shift; return 0; }
    if (c.g > 1 && c.eh < .12 && a < .34 + .22 * Math.max(0, -c.sh) - .08 * Math.max(0, c.sh) && av / red(K, c.g - 2) < .95) { c.to = c.g - 1; c.cl = K.shift; return 0; }
  }
  let X = 0; if (c.lk) c.n = nw; else { const M = FLY / R, cap = (2500 + 11500 * K.clu) * 19 / R, d = c.n - nw; X = clamp(d * M * 16, -cap, cap); c.n -= X / M * dt; if (Math.abs(c.n - nw) < .012) c.lk = 1; }
  return (thr > 0 ? thr * (c.eh > .35 ? 1 - .7 * (c.eh - .35) : 1) * Math.min(K.m * 7, K.kw * 1120 * power(c.lk ? c.n : Math.min(c.n, .9)) / (av < 4 ? 4 : av)) : 0) + X;
};
S.step = function (c, K, steer, thr, hand, dt) {
  const A = K.a, B = K.b, LW = A + B, TW = K.tw, cs0 = K.cs, ce = K.ce, m = K.m, W = m * 9.81, av = Math.abs(c.vx), v = av < 1.5 ? 1.5 : av;
  // front wheels: what the driver asks for, plus the pull of the road that swings them towards where the car is going
  const vf = Math.atan2(c.vy + A * c.r, v), want = clamp(steer * K.lock + vf * K.self, -K.lock, K.lock);
  c.st += clamp(want - c.st, -K.sr * dt, K.sr * dt);
  const F0 = drive(c, K, thr, hand, av, dt), F = F0 > 0 ? F0 : 0, Bk = thr < 0 ? -thr * m * 9 * K.brk * (c.vx > 0 ? 1 : -1) : 0;
  const lon = clamp(c.ax, -9, 9) * m * K.cg / LW, Wf = W * B / LW - lon, Wr = W * A / LW + lon, dW = clamp(c.ay * m * K.cg / TW * .52, -Wr * .46, Wr * .46);
  const muR = K.muR * (c.T > 1 ? 1 - .3 * (c.T - 1) : 1), zL = Wr / 2 - dW, zR = Wr / 2 + dW, DL = zL * muR, DR = zR * muR, lo = DL < DR ? DL : DR, all = Wr * muR, Df = Wf * K.muF, d = K.diff;
  // open: both wheels only get what the light one can hold, and the heavy one keeps its side grip. welded: they break loose together
  const half = F / 2, open = half < lo ? half : lo, wl = F / all, over = half / lo;
  const uL = (DL <= lo + 1 && over > 1 ? over : open / DL) * (1 - d) + wl * d, uR = (DR <= lo + 1 && over > 1 ? over : open / DR) * (1 - d) + wl * d;
  const fL = open * (1 - d) + Math.min(DL, DL * wl) * d, fR = open * (1 - d) + Math.min(DR, DR * wl) * d;
  const sL = uL < 1 ? Math.sqrt(1 - .8 * uL * uL) : Math.max(.2, .447 / uL), sR = uR < 1 ? Math.sqrt(1 - .8 * uR * uR) : Math.max(.2, .447 / uR);
  const af = c.st - vf, ar = -Math.atan2(c.vy - B * c.r, v);
  let brR = clamp(Bk * (1 - K.bal) + (F0 < 0 ? -F0 : 0), -all, all), side = 1, Fxr = fL + fR, Fyr = Math.sin(ce * Math.atan(cs0 * ar)) * (DL * sL + DR * sR), spin = uL > uR ? uL : uR;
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
  c.sl = sl; c.u = spin; c.us = ((uL > 1 ? uL - 1 : 0) + (uR > 1 ? uR - 1 : 0)) / 2; c.F = F; c.T += (clamp(sl * .085 * K.heat, 0, 1.9) + .35 - c.T) * dt * .22;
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
  const T = { def, id: def.id, C, N, len, u, x0, y0, x1: x0 + (w - 1) * CELL, y1: y0 + (h - 1) * CELL, w, h, g, CELL, tx, ty, hd, cu, zone, zones: Z, grip: def.grip || 1, wet: !!def.wet, surf: def.surf || '', hot: def.hot || 0 };
  // which corner this bit of road belongs to, and how many metres are left before it starts
  T.sec = new Int16Array(N); T.to = new Float32Array(N); for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) { const z = zone[(i + k) % N]; if (z) { T.sec[i] = z; T.to[i] = k * u; break; } }
  // which way the next corner goes, for the last 30 m before it. it can start in the last 10 m of the corner they're in
  T.next = new Int8Array(N); for (let i = 0; i < N; i++) { const o = zone[i]; for (let k = 1; k * u < 30; k++) { const z = zone[(i + k) % N]; if (o && z === o && k * u > 10) break; if (z && z !== o) { T.next[i] = Z[z - 1].s; break; } } }
  // marks: what the judges want to see in each corner. an outer zone the tail should be in, a cone on the inside to brush past, or both in a long one
  let lk = 'clip'; const M = T.marks = [], off = (i, o) => [C[i][0] - ty[i] * o, C[i][1] + tx[i] * o]; T.mk = new Uint8Array(N); T.nx = new Uint8Array(N);
  Z.forEach((z, q) => { const L = z.n * u, zn = (from, to) => { const a = Math.round(z.a + z.n * from), n = Math.max(4, Math.round(z.n * (to - from))), h = C[(a + (n >> 1)) % N][2], big = h > 11, f0 = big ? -.24 : 1 - clamp(h * .44, 2.5, 4.6) / h, f1 = big ? .3 : 1; M.push({ z: q + 1, k: 'zone', a, n, s: -z.s, f0, f1, len: n * u, t: -z.s * h * (big ? -.06 : f0 + (1 - f0) * .45 - 1 / h) }); }, cl = f => { const i = (Math.round(z.a + z.n * f) + N) % N, h = C[i][2], in0 = h > 11 ? 3.6 : .25, p = off(i, z.s * (h - in0)); M.push({ z: q + 1, k: 'clip', a: i - Math.round(6 / u), n: Math.round(12 / u) + 1, i, s: z.s, x: p[0], y: p[1], h0: in0, t: z.s * (h - 1.85 - in0) }); };
    if (L > 62) { cl(.2); zn(.98 - clamp(34 / L, .25, .45), .98); } else if (L > 23 && lk === 'clip') zn(Math.max(.05, .98 - 27 / L), .98); else cl(.3); lk = M[M.length - 1].k; });
  M.forEach((m, q) => { m.id = q + 1; for (let k = 0; k < m.n; k++) T.mk[(m.a + k + N) % N] = q + 1; }); if (M.length) for (let i = 0; i < N; i++) { let k = 0; while (k < N && !T.mk[(i + k) % N]) k++; T.nx[i] = T.mk[(i + k) % N]; }
  // patches: [from, to, what], as shares of a lap
  if (def.patch) { T.kinds = [T.surf || 'dry']; T.gk = [1]; T.under = new Uint8Array(N); for (const [f, t, n] of def.patch) { let k = T.kinds.indexOf(n); if (k < 0) { k = T.kinds.length; T.kinds.push(n); T.gk.push(SURF[n].g / SURF[T.surf || 'dry'].g); } for (let i = Math.floor(f * N); i < t * N; i++) T.under[(i + N) % N] = k; } }
  T.sd = (x, y) => { const i = clamp((x - x0) / CELL, 0, w - 1.01), j = clamp((y - y0) / CELL, 0, h - 1.01), a = i | 0, b = j | 0, p = i - a, q = j - b, k = b * w + a; return (g[k] * (1 - p) + g[k + 1] * p) * (1 - q) + (g[k + w] * (1 - p) + g[k + w + 1] * p) * q; };
  return T;
};
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }; S.wrap = wrap;

/* ---- brains -----------------------------------------------------------------------
   Left and right are mirror images, and the brain is built that way: signals that have a side (NA) steer, signals that
   don't (NS) work the pedals and the gears, hidden neurons see everything twice, once mirrored. So a left hander taught on the car
   park also works to the right. Weights: NA->steer, NS->throttle, NS->handbrake, NS->clutch, NS->gears, hidden in, hidden out. */
const NA = 14, NS = 20, NHM = 12, NO = 7, NI = NA + NS, OA = 0, OT = NA, OB = NA + NS, OC = NA + NS * 2, OG = NA + NS * 3, OH = NA + NS * 4, OV = OH + NHM * NI, NW = OV + NHM * NO;
Object.assign(S, { NA, NS, NH: NHM, NW, NI, NO, OT, OB, OC, OG, OH, OV });
/* side signals:  0-2 rays left minus right (outer, middle, inner) 3 sideways speed 4 yaw rate 5 steering 6 slide angle 7-9 pace notes 10 memory 11 the next mark 12 the car they chase 13 how sideways it is
   plain signals: 0 one 1 speed 2 ray ahead 3-5 rays both sides 6 slide angle 7 wheelspin 8 tyre heat 9 bend now 10 bend ahead 11 points at risk 12 memory 13 grip here 14 grip further on 15 revs 16 gear 17 how soon the next mark comes 18 how close the other car is 19 how far ahead it is */
/* brains from older versions had fewer signals (13 or 15 plain ones, 11 with a side) and no clutch. what's new starts at zero, so an old brain drives as it did */
S.grow = o => { if (o.length === NW) return o; const w = new Float32Array(NW), n = o.length === 385 ? 13 : 15, A = 11, m = A + n, cp = (a, b, k) => { for (let i = 0; i < k; i++) w[b + i] = o[a + i] || 0; }; cp(0, 0, A); cp(A, OT, n); cp(A + n, OB, n); for (let j = 0; j < NHM; j++) { const q = A + n * 2 + j * m; cp(q, OH + j * NI, A); cp(q + A, OH + j * NI + NA, n); cp(A + n * 2 + NHM * m + j * 5, OV + j * NO, 5); } return w; };
const SAY = [0, 0, 0]; S.think = function (w, D, nh) {
  const a = D.ia, s = D.is, ped = D.B.ped; let st = 0, th = w[OT] * .5, hb = w[OB] * .5 - .6, ck = w[OC] * .5 - .8, gr = w[OG] * .5, ma = 0, ms = 0;
  for (let i = 0; i < NA; i++) st += w[i] * a[i];
  for (let i = 1; i < NS; i++) { const q = s[i]; if (q) { th += w[OT + i] * q; hb += w[OB + i] * q; if (ped) { ck += w[OC + i] * q; gr += w[OG + i] * q; } } }
  for (let j = 0; j < nh; j++) { const o = OH + j * NI, v = OV + j * NO; let x = 0, y = 0; for (let i = 0; i < NA; i++) x += w[o + i] * a[i]; for (let i = 0; i < NS; i++) y += w[o + NA + i] * s[i]; const p = Math.tanh(y + x), q = Math.tanh(y - x), d = p - q, e = p + q; st += w[v] * d; th += w[v + 1] * e; hb += w[v + 2] * e; ma += w[v + 3] * d; ms += w[v + 4] * e; if (ped) { ck += w[v + 5] * e; gr += w[v + 6] * e; } }
  if (D.pn) { const q = D.say(); st += q[0]; th += q[1]; hb += q[2]; }
  D.steer = Math.tanh(st); D.thr = clamp(Math.tanh(th) + .35, -1, 1); D.hand = Math.tanh(hb) > 0 ? 1 : 0; D.c.ck = ped && ck > 0 ? 1 : 0; D.c.sh = ped ? Math.tanh(gr) : 0;
  if (D.B.mem) { D.ma += (Math.tanh(ma) - D.ma) * .12; D.ms += (Math.tanh(ms) - D.ms) * .12; }
};
/* what a crew can sense: rays 0-2 (3, 5, 7 of them), far metres they see, eyes look where the car is going, notes 0-2, feel, mem, nh neurons,
   ped: they use the clutch and pick their gears, mark: they look for zones and cones, tan: they can follow another car */
S.SENSE = { rays: 0, far: 38, eyes: 0, notes: 0, feel: 0, mem: 0, read: 0, ped: 0, mark: 0, tan: 0, nh: 4 };

const FADE = 3.2;
/* what an angle is worth: more is better up to about 45 degrees. beyond that the car isn't sliding along the road any more, it's just turning round */
const worth = S.worth = ab => ab < .8 ? Math.sin(ab) : Math.max(.08, .717 * (1 - (ab - .8) / .46));
const LINE = [0, .07, .25, .66];
/* what a slide is worth by where it is on the road, away from the marks. d: metres left before it's a crash, h: half the road's width */
S.edge = (d, h) => { const n = Math.min(3.5, h * .45); return (1 + .2 * clamp((n - d) / (n - .4), 0, 1)) * (1 - .3 * clamp(((d + .85) / h - .55) / .33, 0, 1)); };
/* how far is a point from the bodywork? 0 when the car is on top of it */
S.gapTo = (c, K, x, y) => { const q = Math.cos(c.h), w = Math.sin(c.h), dx = x - c.x, dy = y - c.y, l = dx * q + dy * w - (K.a - K.b) / 2, m = dy * q - dx * w; return Math.hypot(Math.max(0, Math.abs(l) - (K.a + K.b) / 2 - .72), Math.max(0, Math.abs(m) - .8)); };
/* two cars as two circles each: how close are they? below 0 they touch */
const ends = (c, e) => [c.x + Math.cos(c.h) * e, c.y + Math.sin(c.h) * e]; S.between = (a, b) => { let d = 1e9; for (const e of [1.1, -1.1]) { const p = ends(a, e); for (const f of [1.1, -1.1]) { const q = ends(b, f); d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1]) - 1.84); } } return d; };
/* and when they do: push them apart and pass the knock on */
S.touch = (a, b) => { let hit = false; for (const e of [1.1, -1.1]) for (const f of [1.1, -1.1]) { const p = ends(a, e), q = ends(b, f), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || .01, o = 1.84 - l; if (o <= 0) continue; hit = true; const nx = dx / l, ny = dy / l, W = c => { const u = Math.cos(c.h), v = Math.sin(c.h); return [c.vx * u - c.vy * v, c.vx * v + c.vy * u]; }, va = W(a), vb = W(b), rel = (vb[0] - va[0]) * nx + (vb[1] - va[1]) * ny, J = rel < 0 ? -rel * .6 : 0; for (const [c, sg, g] of [[a, -1, e], [b, 1, f]]) { c.x += nx * o / 2 * sg; c.y += ny * o / 2 * sg; const u = Math.cos(c.h), v = Math.sin(c.h), jx = nx * J * sg, jy = ny * J * sg, side = jy * u - jx * v; c.vx += jx * u + jy * v; c.vy += side; c.r += side * g * .35; } } return hit; };
/* a run written down, for others to chase */
S.ghost = (w, K, T, B, k0, v0, secs) => { const d = new S.Driver(w, K, T, B, k0, 0, v0), R = []; for (let i = 0; i < secs / DT; i++) { if (i % THINK === 0) { const c = d.c; R.push([c.x, c.y, c.h, c.vx, c.vy, d.ci]); } if (!d.tick()) break; } return R; };

/* one driver in one run */
S.Driver = class {
  constructor(w, K, T, B, k0, lane, v0) {
    const a = T.C[k0]; this.w = w; this.K = K; this.T = T; this.B = B; this.c = S.newCar(a[0] - T.ty[k0] * (lane || 0), a[1] + T.tx[k0] * (lane || 0), T.hd[k0], v0 || 9);
    this.ia = new Float32Array(NA); this.is = new Float32Array(NS); this.is[0] = 1; this.steer = this.thr = this.hand = 0; this.ma = this.ms = 0; this.ray = new Float32Array(7);
    this.ci = k0; this.laps = 0; this.p0 = k0; this.p = 0; this.best = 0; this.n = 0; this.t = 0; this.out = 0; this.why = ''; this.stall = 0;
    this.pts = 0; this.pend = 0; this.chain = 0; this.top = 0; this.links = 0; this.calm = 9; this.dt = 0; this.ang = 0; this.fast = 0; this.long = 0; this.cur = 0; this.lz = 0; this.lp = -1e9; this.zt = 0; this.be = 0; this.dr = false; this.ev = null; this.spun = 0; this.bigBank = 0; this.lost = 0; this.hb = 0; this.raw = 0; this.rub = 0; this.side = 0; this.turns = 0; this.oz = 0; this.zig = false; this.zigs = 0; this.zigLost = 0; this.lk = 0; this.ef = 1; this.nr = 9; this.near = 9; this.mk = 0; this.fl = 0; this.cg = 9; this.fill = 0; this.clips = 0; this.cones = 0; this.seen = 0; this.good = 0; this.inz = false; this.L = null; this.G = null; this.cf = 1; this.gl = 0; this.gd = 0; this.hc = 0; this.hits = 0; this.pk = 0; this.flow = 1; this.slow = false; this.stops = 0; this.stopLost = 0; this.pull = 0; this.cook = 0; this.pn = T.pn && T.pn.length === T.zones.length * 3 ? T.pn : null;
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
    if (B.mark && T.marks.length) { const N = T.N, i = this.ci, q = T.marks[T.nx[i] - 1], go = ((q.a - i) % N + N) % N, m = go > N - q.n ? 0 : go * T.u, near = 1 / (1 + m / 18), at = (c.y - T.C[i][1]) * T.tx[i] - (c.x - T.C[i][0]) * T.ty[i]; ia[11] = clamp((q.t - at) / 5, -1.6, 1.6) * near * Math.cos(clamp(wrap(T.hd[i] - c.h), -1.2, 1.2)); is[17] = near; }
    const L = this.L; if (L && !L.out && B.tan) { const q = Math.cos(c.h), w = Math.sin(c.h), dx = L.x - c.x, dy = L.y - c.y, l = dx * q + dy * w, m = dy * q - dx * w, d = Math.hypot(l, m), n = d < 45 ? 1 / (1 + d / 9) : 0; ia[12] = m / (d + 2) * n * 2; ia[13] = clamp(wrap(L.h - c.h), -1.2, 1.2) * n * 1.5; is[18] = n; is[19] = clamp(l / 12, -1, 1.5) * n; } else { ia[12] = ia[13] = is[18] = is[19] = 0; }
    if (B.ped) { is[15] = c.n * 1.4 - .9 + c.eh * .7; /* you can hear it suffer */ is[16] = c.g * .4 - .9; }
  }
  /* pace notes, three for every corner: how much gas on the way in, when to throw it in, how much gas in the corner. they don't drive,
     they only lean on what the brain was going to do anyway */
  say() { const T = this.T, i = this.ci, z = T.sec[i], q = SAY; q[0] = q[1] = q[2] = 0; if (!z) return q; const o = (z - 1) * 3, n = this.pn, m = T.to[i];
    if (m > 0) { if (m < 32) q[1] = n[o] * 1.1; if (m < 9) { q[0] = n[o + 1] * T.zones[z - 1].s * .5; q[2] = n[o + 1] * .5; } } else q[1] = n[o + 2] * .9; return q; }
  /* one step of 1/160 s; the brain decides every eighth */
  tick() {
    if (this.out) return false; const { c, T } = this;
    if (this.n % THINK === 0) { const g = this.G; if (g) { const q = g[Math.min(g.length - 1, this.n / THINK)], L = this.L || (this.L = {}); L.x = q[0]; L.y = q[1]; L.h = q[2]; L.vx = q[3]; L.vy = q[4]; L.ci = q[5]; L.out = this.n / THINK >= g.length; } if (this.K.on || this.K0) { if (!this.K0) this.K0 = this.K; this.K = this.K0.on[T.under[this.ci]]; } this.look(); S.think(this.w, this, this.B.nh); if (this.judge(THINK * DT)) return false; }
    const K = this.K; this.n++; this.t += DT; S.step(c, K, this.steer, this.thr, this.hand, DT); if (S.heat(c, DT) > .3) { if (this.ev && c.eh > .45 && !this.warm) { this.warm = true; this.ev('hot', this, 0); } this.cook += (c.eh - .3) * DT; if (c.eh >= 1) { this.stop('engine'); return false; } } if (this.hand && K.hand > .05) this.hb += DT; if (c.sl > 1.5) this.rub += (c.sl - 1.5) * DT; /* rubber left on the road */ return true;
  }
  judge(dt) {
    const { c, T } = this, N = T.N, C = T.C, D = k => { const p = C[k]; return (p[0] - c.x) * (p[0] - c.x) + (p[1] - c.y) * (p[1] - c.y); }; let i = this.ci, q = 0, d = D(i);
    for (; q < 5; q++) { const j = i + 1 === N ? 0 : i + 1, e = D(j); if (e >= d) break; i = j; d = e; this.p++; } if (!q) for (; q < 3; q++) { const j = i ? i - 1 : N - 1, e = D(j); if (e >= d) break; i = j; d = e; this.p--; } this.ci = i;
    const pr = (this.p + clamp(((c.x - C[i][0]) * T.tx[i] + (c.y - C[i][1]) * T.ty[i]) / T.u, -.5, .5)) * T.u, gain = pr > this.best ? pr - this.best : 0; if (gain) this.best = pr; this.stall = gain > .02 ? 0 : this.stall + dt; this.laps = this.p / N;
    const sp = Math.hypot(c.vx, c.vy), be = sp > 2 ? Math.atan2(c.vy, c.vx) : 0, ab = Math.abs(be); this.be = be; this.sp = sp; const dr = ab > .21 && ab < 1.36 && sp > 5; this.dr = dr;
    this.fast += gain * sp / 14; if (ab > .15 && sp > 4) this.ang += dt * Math.min(1, Math.sin(Math.min(ab, 1.57)));
    // speed has to be carried through. pk is how fast they were a moment ago, and it only forgets as quickly as a car slows down when
    // it's driven properly. scrub off much more than that and the slide earns less and less, come nearly to a stop and half of it is gone
    this.pull = this.hand && this.K.hand > .05 ? this.pull + dt : Math.max(0, this.pull - dt * 3);
    this.pk = Math.max(sp, this.pk - FADE * dt); this.flow = clamp((sp / Math.max(6, this.pk) - .5) / .3, 0, 1);
    if (this.t > 2 && !this.slow && sp < Math.max(6.4, this.pk * .48)) { this.slow = true; this.stops++; if (this.pend || this.lz) { const l = this.pend / 2; this.pend = l; this.chain = 0; this.stopLost += l; if (this.calm > .3) this.bank(); this.ev && this.ev('slow', this, l); } } else if (this.slow && sp > 8) this.slow = false;
    // swinging across once takes you from one corner into the next. doing it again without a new corner is zigzagging: half the slide
    // and the whole multiplier are gone, and nothing counts until the next corner
    const zn = T.zone[i], sd = sp > 5 && ab < 1.5 ? be > .17 ? 1 : be < -.17 ? -1 : 0 : 0; if (zn && zn !== this.oz) { this.oz = zn; this.turns = 0; this.zig = false; }
    if (sd && sd !== this.side) { if (this.side && !(zn && sd === -T.zones[zn - 1].s) /* catching it back into the corner is a save */ && !(T.next[i] === -sd) /* and throwing it into the next corner is how it's done */ && ++this.turns > 1) { const l = this.pend / 2; this.pend = l; this.chain = 0; this.zigs++; this.zigLost += l; this.zig = true; this.ev && this.ev('zig', this, l); } this.side = sd; }
    const s = T.sd(c.x, c.y), gap = s - .85; this.ef = S.edge(gap, C[i][2]);
    // behind another car: the closer they stay and the more they copy it, the more everything is worth. a touch costs half the slide
    const L = this.L; this.cf = 1; if (L && !L.out) { const dx = L.x - c.x, dy = L.y - c.y, e = Math.hypot(dx, dy), ah = (((L.ci - i) % N + N * 1.5) % N - N / 2) * T.u, lb = Math.atan2(L.vy, Math.max(2, L.vx)), px = clamp((19 - e) / 14.5, 0, 1), same = Math.abs(lb) < .2 || Math.sign(lb) === Math.sign(be) && ab > .2; this.cf = ah < -3.5 ? .4 : (.5 + 1.5 * px) * (same ? 1 : .65); this.gl += gain * px; this.gd += gain; if (this.hc > 0) this.hc -= dt; else if (e < 4.2 && S.between(c, L) < .02) { this.hc = 1; this.hits++; this.pend *= .5; this.ev && this.ev('touch', this); } }
    // the marks: how much of the zone did the tail fill, how close did the car get to the cone?
    const m1 = T.mk[i]; this.inz = false; if (m1 !== this.mk) { const q = this.mk && T.marks[this.mk - 1]; if (q && q.k === 'zone' && this.fl >= 0) { const f = Math.min(1, this.fl / (q.len * .85)); this.seen++; this.fill += f; if (f > .6) this.good++; if (f > .3) this.bonus(f > .9 ? 12 : 0, ab, sp); this.ev && this.ev('zone', this, f, q); } else if (q && q.k === 'clip' && this.cg < 90) { const g = this.cg; this.seen++; if (g > 0 && g < 3) { this.clips++; if (g < 1.5) this.good++; this.bonus(16 * (1 - Math.max(0, g - .4) / 2.6), this.ca, sp); } if (g < 3) this.ev && this.ev(g > 0 ? 'clip' : 'cone', this, g, q); if (!g) this.cones++; } this.mk = m1; this.fl = m1 && (this.n || 0) > 8 ? 0 : -1e9; this.cg = m1 ? 9 : 99; }
    if (m1 && dr) { const q = T.marks[m1 - 1]; if (q.k === 'zone') { const b = this.K.b + .75, x = c.x - Math.cos(c.h) * b, y = c.y - Math.sin(c.h) * b, o = ((y - C[i][1]) * T.tx[i] - (x - C[i][0]) * T.ty[i]) * q.s; const h = C[i][2], u = Math.max(h * q.f0 - o, q.f1 < 1 ? o - h * q.f1 : 0); if (u <= 0) { this.inz = true; this.fl += gain; } this.ef = u <= 0 ? 2.3 : clamp(2 - u / h * 1.7, .5, 2); } else { const g = S.gapTo(c, this.K, q.x, q.y); if (g < this.cg) { this.cg = g; this.ca = ab; } const o = ((c.y - C[i][1]) * T.tx[i] - (c.x - C[i][0]) * T.ty[i]) * q.s, h = C[i][2]; this.ef = clamp(2 - Math.abs(h - 1.65 - q.h0 - o) / h * 1.6, .5, 2); } }
    // a near miss: right along the edge, and away from it again in one piece
    if (dr && gap < .8 && gap > 0 && gap < this.nr) this.nr = gap; else if (this.nr < 9 && gap > 1.3) { this.near = Math.min(this.near, this.nr); this.ev && this.ev('near', this, this.nr); this.nr = 9; }
    if (dr) {
      this.dt += dt; this.cur += dt; if (this.cur > this.long) this.long = this.cur; this.calm = 0; const z = T.zone[i];
      if (z && z === this.zc) this.zt += dt; else { this.zc = z; this.zt = 0; }
      // a link is a new corner, further along the course, held for a moment. wiggling on the straight earns none
      if (z && this.zt > .3 && z !== this.lz || z && T.zones.length === 1 && this.zt > .3 && this.p - this.lp > N * .6) { if (this.lz) { this.chain++; this.links++; this.lk += this.chain; if (this.chain > this.top) this.top = this.chain; this.ev && this.ev('link', this); } this.lz = z; this.lp = this.p; }
      const q = this.zig || this.slow ? 0 : this.flow * (this.pull > .55 ? .2 : 1) /* the handbrake starts a slide. dragging it all the way round isn't drifting */ * gain * worth(ab) * (sp / 9) * this.ef * this.cf; this.raw += q; this.pend += q * (1 + .5 * Math.min(12, this.chain));
    } else { this.cur = 0; this.zt = 0; if ((this.calm += dt) > .6 && (this.pend || this.lz)) this.bank(); }
    if (s < .85) { this.stop('wall'); return true; } if (this.stall > 3) { this.stop('stall'); return true; } if (ab > 1.9 && sp > 2) this.spun = 1; return false;
  }
  /* the engine is gone and the car rolls out. only for the eye, nothing counts any more */
  coast() { const c = this.c, v = Math.hypot(c.vx, c.vy); if (v < .4) return; if (this.T.sd(c.x, c.y) < .9) { c.vx = c.vy = c.r = 0; return; } S.step(c, this.K, this.steer * .5, -.22, 0, DT); this.sp = v; }
  /* what a mark is worth on top, as if they had slid that many metres more */
  bonus(v, ab, sp) { if (this.zig || !v || !this.lz && !this.pend) return; const q = v * worth(ab) * (sp / 9) * this.cf; this.raw += q; this.pend += q * (1 + .5 * Math.min(12, this.chain)); }
  bank() { if (this.pend > .5) { this.pts += this.pend; if (this.pend > this.bigBank) this.bigBank = this.pend; this.ev && this.ev('bank', this, this.pend); } this.pend = 0; this.chain = 0; this.lz = 0; }
  stop(why) { this.out = 1; this.why = why; if (why === 'time') { if (this.pend) this.bank(); return; } this.lost = this.pend; this.ev && this.ev('out', this, this.pend); this.pend = 0; }
  /* what the coach praises. P: line, angle, speed, points, safe, each 0..3. it is taken literally */
  praise(P) { if (P.of) return P.of(this) * (this.out && this.why !== 'time' ? .5 : 1); if (P.road) return 60 * Math.min(1, this.t / 20) + (this.why === 'time' ? 45 : 0) + .14 * this.best + .12 * (this.pts + this.lost * .5) - 6 * this.stops; /* the way round first: get home, get far, and don't forget how to slide */ const v = LINE[P.line | 0] * this.best + P.angle * this.ang * 7 + P.speed * this.fast * .3 + P.points * ((this.pts + this.lost * (P.safe ? 0 : 1)) * .8 + 26 * (1 - Math.exp(-this.raw / 26)) + 7 * Math.min(40, this.lk) /* linking is what they're here for, so a try that works counts even when it's still worth little, and a longer chain counts more */); const f = P.points ? v / (1 + .4 * this.stops + .35 * this.cook + .4 * this.zigs) : v; /* nobody wants to see them stop and start again */ return this.out && this.why !== 'time' ? f * (1 - .22 * P.safe) : f; }
};
S.LEARN = { line: 3, angle: 0, speed: 0, points: 0, safe: 1 }; S.SLIDE = { line: 1, angle: 0, speed: 0, points: 3, safe: 3 };
S.run = function (w, K, T, B, secs, k0, v0, ghost) { const d = new S.Driver(w, K, T, B, k0, 0, v0), n = secs / DT; if (ghost) d.G = ghost; for (let i = 0; i < n; i++) if (!d.tick()) break; if (!d.out) d.stop('time'); return d; };
/* the car on this course: rain and worn asphalt take grip away, and some tyres mind rain more than others */
/* what the road is made of: grip, and how sharply the tyres let go. some tyres are made for it */
const SURF = S.SURF = { dry: { g: 1 }, wet: { g: 1, key: 'wet', heat: .3 }, ice: { g: .40, key: 'ice', cs: 7.5, ce: 1.5, heat: .05 }, gravel: { g: .70, key: 'grav', cs: 5.5, ce: 1.2, heat: .5, k: 'loose' }, stone: { g: .9, key: 'stone', cs: 8 }, /* packed snow: studs and rain tyres bite, slicks don't */ snow: { g: .58, key: 'snow', cs: 7, ce: 1.4, heat: .05 } };
S.lay = (K, g, name) => { const q = SURF[name], k = Object.assign({}, K); if (name === 'snow') { const f = v => 1 + ((v || 1) - 1) * .62; K = Object.assign({}, K, { snowF: f(K.iceF), snowR: f(K.iceR) }); } k.muF *= g * q.g * (q.key ? K[q.key + 'F'] || 1 : 1); k.muR *= g * q.g * (q.key ? K[q.key + 'R'] || 1 : 1); if (q.k && K[q.k]) { k.muF *= K[q.k]; k.muR *= K[q.k]; } if (q.heat) k.heat = K.heat * q.heat; if (q.cs) k.cs = q.cs; if (q.ce) k.ce = q.ce; return k; };
S.fit = (K, T) => { const base = T.surf || (T.wet ? 'wet' : 'dry'), k = S.lay(K, T.grip, base); if (T.hot) k.heat *= T.hot; if (T.under) { k.on = T.kinds.map(n => n === base ? k : S.lay(K, T.grip, n)); } return k; };

/* ---- evolution ----------------------------------------------------------------------- */
const gs = R => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(TAU * R());
S.baby = R => { const w = new Float32Array(NW); for (let i = 0; i < NW; i++) w[i] = i < OC ? gs(R) * .5 : i < OH ? 0 : i < OV ? gs(R) * .6 : 0; return w; };
/* which weights matter with these senses, so no change is wasted on a sense nobody has */
const PED = [0, 1, 2, 6, 10, 15, 16]; // the clutch only listens to what matters for it, or learning everything else gets slower
S.mask = B => { const a = [B.rays > 1, 1, B.rays > 0, 1, 1, 1, 1, B.notes > 0, B.notes > 0, B.notes > 1, B.mem, B.mark, B.tan, B.tan], s = [1, 1, 1, B.rays > 1, 1, B.rays > 0, 1, B.feel, B.feel, B.notes > 0, B.notes > 1, B.feel, B.mem, B.read, B.read, B.ped, B.ped, B.mark, B.tan, B.tan], on = []; a.forEach((v, i) => v && on.push(OA + i)); s.forEach((v, i) => { if (!v) return; if (i < 15 || i > 16) on.push(OT + i, OB + i); if (B.ped && PED.includes(i)) on.push(OC + i); if (B.ped && (i < 2 || i === 15)) on.push(OG + i); }); for (let j = 0; j < B.nh; j++) { const v = OV + j * NO; a.forEach((q, i) => q && on.push(OH + j * NI + i)); s.forEach((q, i) => q && (i < 15 || i > 16) && on.push(OH + j * NI + NA + i)); on.push(v, v + 1, v + 2); if (B.mem) on.push(v + 3, v + 4); if (B.ped && j < 3) on.push(v + 5); } return on; };
S.child = function (a, b, R, on, wild) {
  const w = a.slice(); if (b && R() < .3) for (let i = 0; i < OH; i++) if (R() < .4) w[i] = b[i]; if (b && R() < .15) { const j = R() * NHM | 0; for (let i = 0; i < NI; i++) w[OH + j * NI + i] = b[OH + j * NI + i]; for (let i = 0; i < NO; i++) w[OV + j * NO + i] = b[OV + j * NO + i]; }
  const s = (R() < .5 ? .15 : R() < .8 ? .4 : .9) * (wild || 1), p = (R() < .5 ? 4 : 14) / on.length; let any = 0; for (const i of on) if (R() < p) { w[i] = clamp(w[i] + gs(R) * s, -6, 6); any = 1; } if (!any) { const i = on[R() * on.length | 0]; w[i] = clamp(w[i] + gs(R) * s, -6, 6); } return w;
};
/* learning the notes for a road, one corner at a time: stop the clock just before it, and drive the same few seconds again and again,
   with a note changed and without. only what's better in most of the tries gets written down. notes: 3 a corner, -1..1 */
S.copy = d => { const e = Object.assign(Object.create(Object.getPrototypeOf(d)), d); e.c = Object.assign({}, d.c); for (const k of ['ia', 'is', 'ray']) e[k] = d[k].slice(); e.ev = null; return e; };
S.study = function (ws, K, T, B, pn, R, o) {
  const Z = T.zones.length, n = pn ? pn.slice() : new Float32Array(Z * 3), said = []; if (!Z) return { n, said };
  // moments: the last 34 m before each corner, from real laps with the notes so far
  const M = Array.from({ length: Z }, () => []), order = []; let raw = 0, time = 0;
  for (let i = 0; i < o.laps; i++) { const wi = i % ws.length, d = new S.Driver(ws[wi], K, T, B, R() * T.N | 0, 0, 7 + R() * 5); d.pn = n; d.wi = wi; let was = 0; for (let t = 0; t < o.secs / DT; t++) { if (d.n % THINK === 0) { const z = T.sec[d.ci], to = T.to[d.ci]; if (z !== was && to < 34) { was = z; if (d.t > .8 && M[z - 1].length < o.snaps) M[z - 1].push(S.copy(d)); } } if (!d.tick()) break; } raw += d.raw; time += d.t; }
  const rate = raw / Math.max(1, time), end = (d0, pn) => { const d = S.copy(d0); d.pn = pn; const a = d.raw, z0 = T.sec[d.ci]; let far = 0; for (let t = 0; t < o.look / DT; t++) { if (!d.tick()) break; if (T.sec[d.ci] !== z0 && T.to[d.ci] <= 0 && ++far > (o.after || .8) / DT) break; } const dead = d.out && d.why !== 'time'; return { v: d.raw - a - (dead ? rate * o.pain + (d0.pend + d.raw - a) * .5 : 0) - (o.haste || 0) * rate * (d.t - d0.t), dead }; };
  for (let z = 0; z < Z; z++) order.push(z); for (let z = 0; z < Z; z++) order[z] = [R() - (o.focus && o.focus.includes(z + 1) ? 1 : 0), z]; order.sort((a, b) => a[0] - b[0]);
  for (const [, z] of order.slice(0, o.corners || Z)) { const L = M[z]; if (L.length < 4) continue; const base = L.map(d => end(d, n)); let best = null;
    const tryk = R() * 3 | 0, C = []; for (let k = 0; k < 3; k++) { if (k === tryk) C.push([k, 1], [k, -1]); else if (n[z * 3 + k]) C.push([k, 0]); }
    for (const [k, sg] of C) { const q = n.slice(), i = z * 3 + k; q[i] = sg ? clamp(q[i] + sg * o.step, -1, 1) : 0; if (q[i] === n[i]) continue; /* crossing one out is easier than writing one: they get better, and old notes get in the way */ const rub = Math.abs(q[i]) < Math.abs(n[i]); const df = L.map((d, j) => { const e = end(d, q); return { d: e.v - base[j].v, s: base[j].dead - e.dead, w: d.wi }; }), m = df.reduce((a, x) => a + x.d, 0) / df.length, se = Math.sqrt(df.reduce((a, x) => a + (x.d - m) * (x.d - m), 0) / df.length / df.length) + 1e-6, sc = m / se; if ((rub ? sc > -.2 : m > 0 && sc > o.sure) && (!best || m > best.m)) best = { m, k, sg, v: q[i], s: df.reduce((a, x) => a + x.s, 0) / df.length, w: df.reduce((a, x) => x.d > a.d ? x : a).w }; }
    if (best) { n[z * 3 + best.k] = best.v; said.push({ z: z + 1, k: best.k, v: best.v, up: best.sg, s: best.s, w: best.w }); } }
  return { n, said };
};
/* one generation. P: [{w, s: score, a: age, seat}] in any order, returns the next population, best first */
S.generation = function (P, K, T, B, praise, R, o) { S.trial(P, K, T, B, praise, R, o); return S.breed(P, o.pop || P.length, B, R, o.wild); };
/* everybody drives, scores are averaged with what they did before, best first */
const MEM = 4, LUCK = .12;
S.trial = function (P, K, T, B, praise, R, o) {
  const st = []; for (let i = 0; i < (o.starts || 2); i++) st.push([R() * T.N | 0, 7 + R() * 5]);
  for (const p of P) { let s = 0; for (const q of st) s += S.run(p.w, K, T, B, o.secs || 22, q[0], q[1]).praise(praise); s /= st.length; const n = Math.min(MEM, p.a || 0); p.s = n ? (p.s * n + s) / (n + 1) : s; p.a++; }
  // one lucky lap doesn't make a champion: the fewer times somebody has done it, the less it counts
  for (const p of P) p.r = p.s - LUCK * Math.abs(p.s) / Math.sqrt(Math.min(MEM + 1, p.a)); return P.sort((a, b) => b.r - a.r);
};
/* the hands: what a driver can do on any road. a small group that never gets to settle down on one of them. every round is on two roads,
   out of the ones they know and some that only look like them, and every road counts the same */
const HANDS = 14; S.handRound = function (H, L, B, praise, R, secs) {
  const t = []; for (let i = 0; i < 2; i++) { const q = L[R() * L.length | 0]; t.push([q, R() * q.T.N | 0, 7 + R() * 5]); } const V = H.map(() => 0);
  for (const [q, k0, v0] of t) { const W = H.map(p => { const d = S.run(p.w, q.K, q.T, B, secs, k0, v0); return [d.praise(praise), d.why === 'time' ? .25 : 0]; }), s = W.map(x => x[0]).sort((a, b) => b - a), m = Math.max(4, (s[0] + s[1] + s[2]) / 3); q.top = q.top ? q.top * .8 + m * .2 : m; W.forEach((x, i) => V[i] += Math.min(1.6, x[0] / q.top) + x[1]); }
  H.forEach((p, i) => { const s = V[i] * 50, n = Math.min(6, p.a); p.s = n ? (p.s * n + s) / (n + 1) : s; p.a++; }); for (const p of H) p.r = p.s - .2 * Math.abs(p.s) / Math.sqrt(Math.min(7, p.a)); return H.sort((a, b) => b.r - a.r);
};
S.breed = function (P, pop, B, R, wild) { const on = S.mask(B), k = Math.max(2, Math.round(pop * .16)), m = Math.max(3, Math.round(pop * .34)), Q = P.slice(0, k); while (Q.length < pop) { const a = P[Math.min(R() * m | 0, R() * m | 0)], b = P[R() * m | 0]; const sg = clamp((a.m || 1) * Math.exp(gs(R) * .35), .12, 2); /* how boldly to change is inherited too, so fine work gets finer */ Q.push({ w: S.child(a.w, b.w, R, on, (wild || 1) * sg), s: 0, a: 0, seat: a.seat, id: 0, m: sg }); } return Q; };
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
/* never satisfied. next to the normal practice a small group always tries to do it another way. for a while they are only judged on that one idea,
   then on the real thing like everybody else, and only then are they compared. better? then the whole crew learns from it. no better? next idea */
const IDEAS = S.IDEAS = { fast: d => d.fast * 1.1 + (d.pts + d.pend) * .12 - 4 * d.stops, flow: d => d.dt * 5 * (1 - .16 * Math.min(6, d.stops)) + d.best * .12, angle: d => d.ang * 14 + d.best * .08, marks: d => 40 * (d.fill + d.clips) + d.pts * .3, chain: d => 12 * d.lk + 25 * d.top + d.best * .06, wild: null, fresh: null };
const DARE = 12, HEAD = 16, LIFE = 44;
S.newTry = function (P, R, on, T, B) { const k = Object.keys(IDEAS).filter(q => q !== 'marks' || T.marks.length), id = k[R() * k.length | 0], a = P[Math.min(R() * P.length | 0, R() * P.length | 0)], Q = []; while (Q.length < DARE) { let w = a.w.slice(); if (id === 'fresh') { const b = S.baby(R); for (const i of on) if (R() < .5) w[i] = w[i] * .4 + b[i] * .6; } for (let j = id === 'wild' || id === 'fresh' ? 4 : 1; j > 0; j--) w = S.child(w, null, R, on, 1.7); Q.push({ w, s: 0, a: 0, seat: a.seat, id: 0 }); } return { id, g: 0, seat: a.seat, P: Q }; };
S.practice = function (m, tell) { // m: crew [{w,s,a,seat}], car, course, senses, praise, gens, pop
  const T = S.track(m.course), K = S.fit(m.car, T), R = S.rng(m.seed || 1); T.pn = m.pn && m.pn.length === T.zones.length * 3 ? Float32Array.from(m.pn) : null; let P = m.crew.map(p => ({ m: p.m || 1, w: p.w, s: p.s, a: p.a, seat: p.seat, id: p.id })); P.sort((a, b) => b.s - a.s); const H = []; for (const q of m.memory || []) P.push({ w: q.w, s: 0, a: 0, seat: q.seat, id: 0 }); // brains from the notebook have to prove themselves like everybody else
  if (P.length < m.pop) { const on = S.mask(m.senses), n = m.crew.length; while (P.length < m.pop) { const a = P[Math.min(R() * n | 0, R() * n | 0)]; P.push({ w: S.child(a.w, P[R() * n | 0].w, R, on, m.wild), s: 0, a: 0, seat: a.seat, id: 0 }); } }
  const on = S.mask(m.senses), dare = m.dare ? m.dare.P ? { id: m.dare.id, g: m.dare.g, seat: m.dare.seat, P: m.dare.P.map(w => ({ w, s: 0, a: 0, seat: m.dare.seat, id: 0 })) } : S.newTry(P.slice(0, m.crew.length), R, on, T, m.senses) : null, tried = []; let Y = dare; if (Y) while (Y.P.length < DARE) Y.P.push({ w: S.child(Y.P[R() * Math.min(3, Y.P.length) | 0].w, null, R, on, 1.2), s: 0, a: 0, seat: Y.seat, id: 0 });
  const o = { starts: m.starts || 2, secs: m.secs || 22 };
  const L = (m.roads || []).map(q => { const t = q.course === m.course ? Object.assign({}, T, { pn: null }) : S.track(q.course); return { T: t, K: S.fit(q.car, t) }; }); let A = L.length ? (m.hands || []).map(w => ({ w, s: 0, a: 0, seat: 0, id: 0 })) : null;
  if (A) { const first = !A.length; for (const p of P.slice(0, first ? 8 : 2)) A.push({ w: p.w.slice(), s: 0, a: 0, seat: 0, id: 0 }); const n = A.length; while (A.length < HANDS) A.push({ w: S.child(A[R() * n | 0].w, A[R() * n | 0].w, R, on, 1), s: 0, a: 0, seat: 0, id: 0 }); }
  for (let g = 0; g < m.gens; g++) {
    if (g) P = S.breed(P, m.pop, m.senses, R, m.wild); S.trial(P, K, T, m.senses, m.praise, R, o); H.push(P[0].s);
    if (Y) { const f = Y.g < HEAD && IDEAS[Y.id]; if (Y.g === HEAD) for (const p of Y.P) p.a = 0; S.trial(Y.P, K, T, m.senses, f ? { of: f } : m.praise, R, o); Y.g++;
      if (Y.g >= LIFE || Y.g > HEAD + 6 && Y.g % 6 === 0) { const st = [.08, .25, .42, .58, .75, .92], ex = p => st.reduce((a, q) => a + S.run(p.w, K, T, m.senses, o.secs + 4, q * T.N | 0, 9).praise(m.praise), 0) / st.length, best = L => L.slice(0, 3).map(p => [ex(p), p]).sort((a, b) => b[0] - a[0])[0], a = best(P), b = best(Y.P);
        if (b[0] > a[0] * 1.02) { tried.push({ id: Y.id, seat: Y.seat, ok: true, by: b[0] / Math.max(1, a[0]) }); const t = Y.P.slice(0, 5); t.forEach((p, i) => { p.s = P[0].s * (1.02 - i * .02); p.a = 1; p.id = 0; }); P = t.concat(P).slice(0, m.pop); Y = S.newTry(P.slice(0, 8), R, on, T, m.senses); } else if (Y.g >= LIFE) { tried.push({ id: Y.id, seat: Y.seat, ok: false, by: b[0] / Math.max(1, a[0]) }); Y = S.newTry(P.slice(0, 8), R, on, T, m.senses); } }
      else Y.P = S.breed(Y.P, DARE, m.senses, R, Y.g < HEAD ? 1.3 : 1); }
    if (A) { if (g) A = S.breed(A, HANDS, m.senses, R, 1); S.handRound(A, L, m.senses, m.praise, R, o.secs); }
    if (tell) tell(g + 1, P[0].s);
  }
  // and the notes: a few corners a round, first the ones somebody just crashed in
  let pace = null; if (m.study) { let n = T.pn; const said = [], ws = P.slice(0, 8); for (let i = 0; i < m.study; i++) { const old = n, q = S.study(ws.map(p => p.w), K, T, m.senses, n, R, { laps: 14, secs: 24, snaps: 16, look: 11, after: 3, pain: 12, step: .5, sure: 1.2, corners: Math.min(4, 1 + (m.focus || []).length), focus: m.focus }); if (!q.said.length) continue;
      // and then whole laps, with the old notes and with the new ones. only if that's no worse it stays
      let a = 0, b = 0; for (let j = 0; j < 12; j++) { const w = ws[j % ws.length].w, k0 = (j + R()) / 12 * T.N | 0; T.pn = old; a += S.run(w, K, T, m.senses, 26, k0, 9).praise(m.praise); T.pn = q.n; b += S.run(w, K, T, m.senses, 26, k0, 9).praise(m.praise); } T.pn = n = b >= a ? q.n : old; if (b < a) continue; for (const x of q.said) said.push(Object.assign(x, { seat: ws[x.w].seat })); } pace = { n: n ? Array.from(n) : [], said }; }
  // how good are the hands? a few tries on roads nobody has practised on
  let knack = null; if (A && m.strange) { let n = 0, h = 0; for (const q of m.strange) { const t = S.track(q.course), k = S.fit(q.car, t); for (const p of A.slice(0, 2)) for (const f of [.2, .7]) { n++; h += S.run(p.w, k, t, m.senses, o.secs, f * t.N | 0, 9).why === 'time'; } } knack = h / n; }
  return { P, hist: H, tried, dare: Y && { id: Y.id, g: Y.g, seat: Y.seat, P: Y.P.slice(0, 4).map(p => p.w) }, hands: A && A.slice(0, 5).map(p => p.w), knack, pace };
};
/* a rival crew practising: a few generations, then an honest look at what the best of them score alone here */
/* what a crew really averages on a road, with nothing kept from practice */
S.average = function (m) { const T = S.track(m.course); T.pn = m.pn || null; const K = S.fit(m.car, T), q = m.w.length > 12 ? 4 : 7; let s = 0; for (const w of m.w) for (let i = 0; i < q; i++) s += S.run(w, K, T, m.senses, m.secs, (i + .35) / q * T.N | 0, 9).pts; return s / q / m.w.length; };
S.gang = function (m) { const r = S.practice(m.job), T = S.track(m.job.course), K = S.fit(m.job.car, T), n = 8, Q = r.P.slice(0, 5).map(p => { let s = 0; for (let i = 0; i < n; i++) s += S.run(p.w, K, T, m.job.senses, m.secs, i / n * T.N | 0, 9).pts / n; return { p, s }; }).sort((a, b) => b.s - a.s); return { e: Q[0].s, w: Q.map(q => S.enc(q.p.w)), seats: Q.map(q => q.p.seat) }; };
/* a lesson in chasing. only what they do about the other car can change, so they drive alone exactly as before.
   m: w the pupil, car, senses, course, lead [{w, car, senses}] who drives in front, gens */
/* only the bits that listen to another car */
const tans = () => { const on = []; for (const i of [12, 13]) { on.push(OA + i); for (let j = 0; j < NHM; j++) on.push(OH + j * NI + i); } for (const i of [18, 19]) { on.push(OT + i, OB + i, OC + i); for (let j = 0; j < NHM; j++) on.push(OH + j * NI + NA + i); } return on; };
S.tan = w => { const q = tans(), t = new Float32Array(q.length); q.forEach((i, k) => t[k] = w[i]); return t; };
S.graft = (w, t) => { const v = w.slice(); if (t) tans().forEach((i, k) => v[i] = t[k]); return v; };
/* a whole duel without anybody watching, both ways round. a and b: {w, K, B, pn} */
S.pair = function (a, b, T, k0, secs) {
  let A = 0, C = 0; const gap = Math.round(10 / T.u), tan = x => Object.assign({}, x, { tan: 1 }); for (const first of [true, false]) {
    const p = new S.Driver(a.w, a.K, T, first ? a.B : tan(a.B), (k0 + (first ? gap : 0)) % T.N, 0, 9), q = new S.Driver(b.w, b.K, T, first ? tan(b.B) : b.B, (k0 + (first ? 0 : gap)) % T.N, 0, 9), f = first ? p : q, c = first ? q : p; p.pn = a.pn && a.pn.length === T.zones.length * 3 ? a.pn : null; q.pn = null;
    for (let i = 0; i < secs / DT; i++) { if (f.n % THINK === 0 || !c.L) c.L = f.out ? { out: true } : { x: f.c.x, y: f.c.y, h: f.c.h, vx: f.c.vx, vy: f.c.vy, ci: f.ci, out: false }; if (!p.out && !q.out && Math.abs(p.c.x - q.c.x) < 4.2 && Math.abs(p.c.y - q.c.y) < 4.2) S.touch(p.c, q.c); const x = p.tick(), y = q.tick(); if (!x && !y) break; }
    for (const d of [p, q]) if (!d.out) d.stop('time'); A += p.pts; C += q.pts; } return A > C ? 1 : 0;
};
S.odds = function (m) { const T = S.track(m.course), a = { w: m.w, K: S.fit(m.car, T), B: m.senses, pn: m.pn }, b = { w: m.foe.w, K: S.fit(m.foe.car, T), B: m.foe.senses }; let n = 0; for (let i = 0; i < m.n; i++) n += S.pair(a, b, T, ((i + (m.at || .37)) / m.n * T.N | 0) % T.N, m.secs); return n; };
S.lesson = function (m, tell) {
  const T = S.track(m.course), K = S.fit(m.car, T), B = Object.assign({}, m.senses, { tan: 1 }), R = S.rng(m.seed || 1), on = [], pop = m.pop || 26, T0 = Object.assign({}, T); T.pn = m.pn || null; const L = m.lead.map(q => ({ w: q.w, T: q.own ? T : T0, K: S.fit(q.car, T), B: q.senses }));
  for (const i of [12, 13]) { on.push(OA + i); for (let j = 0; j < B.nh; j++) on.push(OH + j * NI + i); } for (const i of [18, 19]) { on.push(OT + i, OB + i); if (B.ped) on.push(OC + i); for (let j = 0; j < B.nh; j++) on.push(OH + j * NI + NA + i); }
  const behind = (w, q) => S.run(w, K, T, B, 22, q[0], q[1], q[2]), start = (k, at, v, gap) => [at, v, S.ghost(L[k].w, L[k].K, L[k].T, L[k].B, (at + Math.round(gap / T.u)) % T.N, v, 22)];
  const test = []; for (let i = 0; i < 6; i++) test.push(start(i % L.length, (i + .5) / 6 * T.N | 0, 9, 9)); const exam = w => { let c = 0, v = 0; for (const q of test) { const d = behind(w, q); c += d.gl / Math.max(1, d.gd) / 6; v += d.praise(S.SLIDE) / 6; } return [v, c]; };
  let P = [{ w: m.w, s: 0, a: 0 }], best = exam(m.w), w0 = m.w; const was = best[1]; while (P.length < pop) P.push({ w: S.child(m.w, null, R, on, 1.4), s: 0, a: 0 });
  for (let g = 1; g <= m.gens; g++) { const st = [0, 1, 2].map(() => start(R() * L.length | 0, R() * T.N | 0, 8 + R() * 3, 7 + R() * 5)); for (const p of P) { let s = 0; for (const q of st) s += behind(p.w, q).praise(S.SLIDE) / 3; p.s = p.a ? p.s * .5 + s * .5 : s; p.a++; } P.sort((a, b) => b.s - a.s); if (g % 4 === 0 || g === m.gens) for (const p of P.slice(0, 2)) { const e = exam(p.w); if (e[0] > best[0]) { best = e; w0 = p.w; } } const Q = P.slice(0, 5); while (Q.length < pop) { const a = P[Math.min(R() * 9 | 0, R() * 9 | 0)]; Q.push({ w: S.child(a.w, null, R, on, 1), s: 0, a: 0 }); } P = Q; if (tell) tell(g); }
  return { w: w0, was, close: best[1] };
};
return S;
}
const sim = SIM(); sim.source = () => '(' + SIM.toString() + ')';
if (typeof module !== 'undefined' && module.exports) module.exports = sim; else root.Sim = sim;
})(typeof self !== 'undefined' ? self : this);
