/* Keresztbe: sound. Night-drive music from the first tap, an engine and tyres that follow the car you watch,
   and a note for every corner somebody links, so a skilled crew plays along. */
(function (root) {
'use strict';
const VOL = 3, mtof = n => 440 * Math.pow(2, (n - 69) / 12);
/* per course: tempo, root, four chords (semitones above the root), melody scale */
const SONG = [
  { bpm: 82, r: 50, ch: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]], sc: [0, 3, 5, 7, 10], cut: 900 },
  { bpm: 92, r: 52, ch: [[0, 3, 7, 10], [5, 8, 12, 15], [-4, 0, 3, 7], [-2, 2, 5, 10]], sc: [0, 2, 3, 7, 10], cut: 1100 },
  { bpm: 100, r: 48, ch: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [-5, 2, 7, 11]], sc: [0, 2, 4, 7, 9], cut: 1500 },
  { bpm: 104, r: 49, ch: [[0, 3, 7, 14], [-2, 5, 10, 12], [-4, 3, 8, 12], [-5, 2, 7, 10]], sc: [0, 3, 5, 7, 10], cut: 1200 },
  { bpm: 78, r: 51, ch: [[0, 3, 7, 12], [-5, 2, 8, 11], [-4, 3, 7, 12], [-2, 5, 8, 14]], sc: [0, 2, 3, 7, 8], cut: 850 },
  { bpm: 108, r: 50, ch: [[0, 3, 7, 10], [3, 7, 10, 14], [-4, 3, 8, 12], [-5, 2, 7, 11]], sc: [0, 2, 3, 7, 10], cut: 1600 },
  { bpm: 74, r: 53, ch: [[0, 4, 7, 14], [-3, 4, 7, 12], [-7, 0, 5, 9], [-5, 2, 7, 9]], sc: [0, 2, 4, 7, 9], cut: 1300 },
  { bpm: 112, r: 45, ch: [[0, 3, 7, 10], [0, 5, 8, 12], [-2, 3, 7, 10], [-4, 0, 3, 8]], sc: [0, 3, 5, 6, 10], cut: 1500 },
  { bpm: 118, r: 47, ch: [[0, 7, 10, 14], [-4, 3, 7, 12], [-2, 5, 10, 14], [-5, 2, 5, 10]], sc: [0, 2, 3, 7, 10], cut: 1700 },
  { bpm: 96, r: 50, ch: [[0, 3, 7, 14], [-4, 3, 7, 12], [5, 8, 12, 15], [-5, 2, 7, 11]], sc: [0, 2, 3, 7, 8], cut: 1500 },
  { bpm: 110, r: 48, ch: [[0, 4, 7, 9], [5, 9, 12, 16], [-3, 0, 4, 9], [-5, 2, 5, 11]], sc: [0, 2, 4, 7, 9], cut: 1600 }];
class Sound {
  constructor() {
    this.on = true; this.mus = .7; this.sfx = .8; this.z = 0; this.live = 0; this.bad = 0; this.clock = -1; this.tapped = -1e9; this.heat = 0; this.step = 0;
    /* iPhones: sound may only start when a finger lifts, silent mode mutes synthesised sound unless the page counts as media, and after a
       trip to another app the engine can come back frozen while still claiming to run. So: listen for lifts, loop a silent clip,
       check the clock twice a second, and let the next tap swap a dead engine for a new one. */
    for (const e of ['touchend', 'pointerup', 'click', 'keydown']) root.addEventListener(e, () => this.unlock(), { capture: true, passive: true });
    setInterval(() => { const c = this.c; if (!c || document.hidden || !this.on) return; const t = c.currentTime; this.bad = t === this.clock ? this.bad + 1 : 0; this.clock = t; }, 500);
    setInterval(() => this.play(), 60);
  }
  media() {
    try { if (navigator.audioSession) navigator.audioSession.type = this.on ? 'playback' : 'auto'; } catch (e) {}
    if (!(/iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)) return;
    if (!this.clip) { const n = 8000, b = new DataView(new ArrayBuffer(44 + n * 2)), w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, n, true); b.setUint32(28, n * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true);
      const e = this.clip = document.createElement('audio'); e.loop = true; e.preload = 'auto'; e.disableRemotePlayback = true; e.setAttribute('playsinline', ''); e.setAttribute('x-webkit-airplay', 'deny'); e.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
    if (!this.on || document.hidden) this.clip.pause(); else if (this.clip.paused) this.clip.play().catch(() => {});
  }
  unlock() { this.tapped = performance.now(); this.media(); if (!this.on) return; if (this.c && (this.bad > 1 || this.c.state === 'closed')) this.scrap(); this.start(); }
  scrap() { const c = this.c; this.c = this.m = this.car = null; this.live = 0; this.bad = 0; try { c.close().catch(() => {}); } catch (e) {} }
  start() { if (this.c) { if (this.c.state !== 'running') this.c.resume().catch(() => {}); return; } const C = root.AudioContext || root.webkitAudioContext; if (!C) return; let c; try { c = new C(); } catch (e) { return; } this.clock = -1; this.bad = 0; if (c.state !== 'running') c.resume().catch(() => {}); this.build(c); }
  build(c) {
    this.c = c; const m = this.m = c.createGain(); m.gain.value = this.on ? VOL : 0; const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 5; k.attack.value = .005; k.release.value = .2; m.connect(k); const out = c.createGain(); out.gain.value = .82; k.connect(out); out.connect(c.destination);
    const n = c.sampleRate * 2.2 | 0, b = c.createBuffer(2, n, c.sampleRate); for (let h = 0; h < 2; h++) { const d = b.getChannelData(h); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (.45 - .36 * t); d[i] = lp * Math.pow(1 - t, 2.8); } } const v = c.createConvolver(); v.buffer = b; this.wet = c.createGain(); this.wet.gain.value = .55; this.wet.connect(v); v.connect(m);
    const bus = (g, w) => { const b = c.createGain(), x = c.createGain(); b.gain.value = g; x.gain.value = w; b.connect(m); b.connect(x); x.connect(this.wet); return b; }; this.dry = bus(this.sfx / .8, .5); this.mb = bus(this.mus / .7, .5); this.cb = c.createGain(); this.cb.gain.value = 0; this.cb.connect(this.dry);
    const nz = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nz = nz;
    // engine: three detuned strings of pulses through a soft clipper and an exhaust-pipe resonance
    const e = this.car = { o: [] }, sh = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 2.6); } sh.curve = cv; const pre = c.createGain(); pre.gain.value = .5; for (const [t, g] of [['sawtooth', .5], ['sawtooth', .34], ['triangle', .5]]) { const o = c.createOscillator(), q = c.createGain(); o.type = t; q.gain.value = g; o.connect(q); q.connect(pre); o.start(); e.o.push(o); } pre.connect(sh); const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 520; pk.gain.value = 9; pk.Q.value = 1; const lp = e.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = .8; e.g = c.createGain(); e.g.gain.value = 0; sh.connect(pk); pk.connect(lp); lp.connect(e.g); e.g.connect(this.cb);
    // tyres: rubber sings a low, wavering note; the noise around it is narrow so it never turns into hiss
    e.tg = c.createGain(); e.tg.gain.value = 0; e.tg.connect(this.cb); const ns = c.createBufferSource(); ns.buffer = nz; ns.loop = true; ns.start(); e.b1 = c.createBiquadFilter(); e.b1.type = 'bandpass'; e.b1.Q.value = 7; e.b2 = c.createBiquadFilter(); e.b2.type = 'bandpass'; e.b2.Q.value = 9; const g1 = c.createGain(), g2 = c.createGain(); g1.gain.value = 1.5; g2.gain.value = .8; ns.connect(e.b1); ns.connect(e.b2); e.b1.connect(g1); e.b2.connect(g2); g1.connect(e.tg); g2.connect(e.tg); e.to = c.createOscillator(); e.to.type = 'triangle'; const w = c.createBiquadFilter(), wg = c.createGain(); w.type = 'lowpass'; w.frequency.value = 26; wg.gain.value = 420; ns.connect(w); w.connect(wg); wg.connect(e.to.frequency); const tq = e.tq = c.createGain(); tq.gain.value = .16; e.to.connect(tq); tq.connect(e.tg); e.to.start();
    this.next = c.currentTime + .08; this.step = 0;
  }
  get ok() { return !!this.c && this.on && (this.c.state === 'running' || performance.now() - this.tapped < 400); }
  levels(mus, sfx) { this.mus = mus; this.sfx = sfx; const on = mus > 0 || sfx > 0; if (on !== this.on) this.mute(on); if (this.c && this.mb) { const t = this.c.currentTime; this.mb.gain.setTargetAtTime(mus / .7, t, .05); this.dry.gain.setTargetAtTime(sfx / .8, t, .05); } }
  mute(on) { this.on = on; this.media(); if (this.m) this.m.gain.setTargetAtTime(on ? VOL : 0, this.c.currentTime, .05); }
  hush(h) { this.media(); this.clock = -1; if (this.c) (h ? this.c.suspend() : this.c.resume()).catch(() => {}); }
  place(z) { this.z = z; this.step = 0; }
  /* the car you watch. rpm 800..7500, load 0..1, slip in m/s, vol 0..1 */
  drive(rpm, load, slip, vol, on) { const c = this.c, e = this.car; if (!c || !e) return; const t = c.currentTime, f = rpm / 60 * 2, T = (p, v, k = .04) => p.setTargetAtTime(v, t, k); T(e.o[0].frequency, f); T(e.o[1].frequency, f * .5 * 1.004); T(e.o[2].frequency, f * 2.01); T(e.lp.frequency, 500 + rpm * .16 + load * 900); T(e.g.gain, .024 + .025 * load + rpm / 7500 * .013); const s = Math.max(0, Math.min(1, (slip - 1.6) / 9)); const ice = on === 'ice', gr = on === 'gravel'; /* rubber sings on tarmac, hisses softly on ice and rattles on gravel */ T(e.tg.gain, Math.pow(s, .8) * (ice ? .10 : gr ? .30 : .17), .05); T(e.tq.gain, ice || gr ? 0 : .16, .05); const p = ice ? 760 + slip * 14 : gr ? 620 + Math.random() * 160 : 430 + slip * 16; T(e.b1.frequency, p, .08); T(e.b2.frequency, p * 1.62, .08); T(e.to.frequency, p * .98, .08); T(this.cb.gain, vol, .15); }
  tone(f, t, len, g, type, o = {}) { const c = this.c, s = c.createOscillator(), a = c.createGain(); s.type = type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.in || len)); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + (o.at || .006)); a.gain.exponentialRampToValueAtTime(.0001, t + len); if (o.mod) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f * o.mod; mg.gain.setValueAtTime(f * (o.md || 1.2), t); mg.gain.exponentialRampToValueAtTime(.01, t + len * .4); m.connect(mg); mg.connect(s.frequency); m.start(t); m.stop(t + len); } let x = a; if (o.cut) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.cut; a.connect(q); x = q; } if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, o.pan)); x.connect(p); x = p; } x.connect(o.bus || this.dry); s.connect(a); if (!o.bus) { this.live++; s.onended = () => this.live--; } s.start(t); s.stop(t + len + .02); }
  noise(t, len, g, f, q, bus) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nz; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b); b.connect(a); a.connect(bus || this.dry); s.start(t, Math.random() * .8, len + .02); }
  /* the music: sixteenth notes, written a moment ahead. more of the band joins in the better the crew slides */
  play() {
    if (!this.c || !this.on || this.c.state !== 'running' || document.hidden || !this.mus) return; const c = this.c, G = SONG[this.z], d = 60 / G.bpm / 4; if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .22) { this.beat(this.step, this.next + (this.step & 1 ? d * .14 : 0), d, G); this.next += d; this.step++; }
  }
  beat(n, t, d, G) {
    const s = n % 16, bar = n / 16 | 0, C = G.ch[bar % 4], b = this.mb, h = this.heat, r = G.r;
    if (s === 0 || s === 10) C.forEach((q, i) => this.tone(mtof(r + 12 + q), t + i * .012, s ? 1.2 : 2.6, .085, 'sine', { mod: 1, md: 1.3, bus: b, pan: i * .3 - .45, cut: G.cut * 2.4 }));
    if (s === 0) C.forEach((q, i) => i && this.tone(mtof(r + 12 + q), t, d * 16, .034, 'sawtooth', { at: d * 5, bus: b, cut: G.cut * 1.25, pan: i % 2 ? .4 : -.4 }));
    if ([0, 3, 6, 10, 13].includes(s)) { const q = s === 13 ? C[1] : C[0]; this.tone(mtof(r - 12 + q), t, d * 2.6, .085, 'triangle', { bus: b, cut: 700 }); this.tone(mtof(r + q), t, d * 1.8, .075, 'square', { bus: b, cut: 900 }); }
    if (h > .06) { if (s === 0 || s === 8 && bar % 2 || s === 7 && h > .4) { this.tone(150, t, .2, .20, 'sine', { to: 50, in: .1, bus: b }); this.noise(t, .03, .16, 900, 1, b); }; if (s === 4 || s === 12) { this.noise(t, .16, .34, 1300, .8, b); this.tone(330, t, .09, .10, 'triangle', { to: 160, bus: b }); } if (h > .22 && s % 2 === 0) this.noise(t, .04, s % 4 ? .075 : .05, 3600, 1.6, b); }
    if (h > .45 && [0, 3, 5, 8, 11, 14].includes(s) && bar % 4 !== 3) { const q = G.sc[(n * 7 + bar * 3) % 5]; this.tone(mtof(r + 24 + q), t, .5, .07, 'triangle', { bus: b, mod: 2, md: .5, pan: Math.sin(n) * .6 }); }
  }
  scale(i) { const G = SONG[this.z], k = Math.max(0, i); return mtof(G.r + 12 + G.sc[k % 5] + 12 * (k / 5 | 0)); }
  link(n, near, pan) { if (!this.ok || this.live > 18) return; const t = this.c.currentTime, f = this.scale(4 + Math.min(9, n)); this.tone(f, t, .7, .17 * near, 'triangle', { mod: 2, md: .8, pan }); this.tone(f * 1.5, t + .06, .6, .09 * near, 'sine', { pan }); }
  bank(v, near, pan) { if (!this.ok || this.live > 18) return; const t = this.c.currentTime, k = v > 300 ? 5 : v > 60 ? 3 : 1; for (let i = 0; i < k; i++) this.tone(this.scale(5 + i * 2), t + i * .065, .8, .13 * near, 'sine', { mod: 3, md: .4, pan }); }
  crash(near) { if (!this.ok || this.live > 18) return; const t = this.c.currentTime; this.tone(190, t, .34, .42 * near, 'triangle', { to: 60, in: .2 }); this.noise(t, .24, .9 * near, 520, 1.1); this.noise(t + .03, .35, .5 * near, 950, 3); }
  tap() { if (!this.ok) return; this.tone(this.scale(5), this.c.currentTime, .09, .035, 'triangle'); }
  /* a mark hit, a cone knocked over, and a clutch kick: the engine barks for a moment */
  mark(near, pan) { if (!this.ok || this.live > 18) return; const t = this.c.currentTime; this.tone(this.scale(9), t, .28, .10 * near, 'triangle', { pan }); this.tone(this.scale(11), t + .07, .34, .08 * near, 'sine', { pan }); }
  /* an engine letting go: a hard metal bang, bits falling, then a long hiss */
  blow(near) { if (!this.ok || this.live > 18) return; const t = this.c.currentTime; this.tone(240, t, .3, .34 * near, 'triangle', { to: 80, in: .16 }); this.noise(t, .16, .9 * near, 900, 1.2); for (let i = 0; i < 4; i++) this.noise(t + .1 + i * .07, .05, .4 * near, 1500 + i * 260, 3); this.noise(t + .15, 1.5, .28 * near, 2100, .8); }
  knock(near) { if (!this.ok || this.live > 18) return; const t = this.c.currentTime; this.tone(320, t, .12, .22 * near, 'triangle', { to: 170 }); this.noise(t, .09, .35 * near, 1100, 2); }
  kick(near) { if (!this.ok || this.live > 18) return; this.noise(this.c.currentTime + .14, .10, .30 * near, 420, 1.6); }
  no() { if (!this.ok) return; this.tone(196, this.c.currentTime, .14, .08, 'triangle', { to: 165 }); }
  ratchet(big) { if (!this.ok) return; const t = this.c.currentTime; for (let i = 0; i < 6; i++) { this.noise(t + i * .055, .035, .5, 1500, 3); this.tone(420, t + i * .055, .03, .05, 'square', { cut: 1400 }); } this.tone(170, t + .38, .2, .22, 'triangle', { to: 90 }); (big ? [0, 2, 4, 5] : [0, 2]).forEach((q, i) => this.tone(this.scale(5 + q), t + .44 + i * .09, 1.1, .07, 'sine', { mod: 2, md: .6 })); }
  go() { if (!this.ok) return; const t = this.c.currentTime; [0, 1, 2].forEach(i => this.tone(this.scale(i === 2 ? 7 : 5), t + i * .16, i === 2 ? .6 : .12, .06, 'triangle')); }
  /* people. mostly breath, with a few voices going up */
  cheer(g) { if (!this.ok) return; const t = this.c.currentTime, c = this.c; for (const [f, q, v, l] of [[620, 1.2, .34, 1.7], [1050, 1.6, .22, 1.4], [1500, 2, .08, 1.1]]) { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nz; s.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f * .8, t); b.frequency.linearRampToValueAtTime(f, t + .3); b.Q.value = q; a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(v * g, t + .22); a.gain.exponentialRampToValueAtTime(.0001, t + l); s.connect(b); b.connect(a); a.connect(this.dry); s.start(t, Math.random()); s.stop(t + l + .05); } for (let i = 0; i < 6; i++) this.tone(210 + Math.random() * 130, t + Math.random() * .25, .55 + Math.random() * .3, .035 * g, 'triangle', { to: 330 + Math.random() * 120, in: .25, at: .08, cut: 1500, pan: Math.random() * 1.4 - .7 }); }
  /* far away, low, more of a thump than a bang */
  boom(g) { if (!this.ok || this.live > 14) return; const t = this.c.currentTime; this.tone(150, t, .5, .16 * g, 'sine', { to: 62, in: .3 }); this.noise(t, .5, .20 * g, 420, .8); for (let i = 0; i < 4; i++) this.noise(t + .35 + Math.random() * .5, .05, .10 * g, 1500, 2); }
  fanfare(end) { if (!this.ok) return; const t = this.c.currentTime; for (let i = 0; i < (end ? 14 : 7); i++) this.tone(this.scale(3 + i), t + i * (end ? .2 : .11), end ? 2.6 : 1.5, .08, 'sine', { mod: 2, md: .7, pan: Math.sin(i) * .6 }); }
}
root.Sound = Sound;
})(self);
