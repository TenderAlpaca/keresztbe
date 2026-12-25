// node test/check.js : the rules and the physics without a screen
const assert = require('assert'), S = require('../sim.js'), R = require('../rules.js');
for (const c of R.COURSES) { const T = S.track(c); assert(T.zones.length > 1, c.id + ' has corners'); }
for (const list of [...R.BETS.flat(), ...R.RIVALS]) for (const s in list.fit) assert(R.PART[list.fit[s]] && R.PART[list.fit[s]].slot === s, 'part ' + list.fit[s]);
R.RIVALS.forEach((q, k) => { const v = R.rival(k), T = S.track(R.COURSES[k]), d = S.run(v.w, S.fit(v.car, T), T, v.B, 30, 0, 9); assert(d.pts > 0, q.name + ' can drift'); });
const g = new R.Game(7), T = S.track(g.def), score = P => { const e = S.exam(P, S.fit(g.car(), T), T, g.senses(), 4, 20); return e.laps; }, before = score(g.crew);
const P = S.practice(Object.assign(g.job(), { gens: 12 })).P; assert(score(P) > before, 'practice makes them better'); g.absorb(P, 12);
const h = R.Game.unpack(JSON.parse(JSON.stringify(g.pack()))); assert.strictEqual(h.crew.length, g.crew.length); assert(h.crew.every((c, i) => c.w.every((w, j) => Math.abs(w - g.crew[i].w[j]) < 2e-4)), 'a save keeps the brains');
console.log('All good: ' + R.COURSES.length + ' courses, ' + R.RIVALS.length + ' rivals, laps ' + before.toFixed(2) + ' -> ' + score(P).toFixed(2));
// a bet borrows your car and gives it back
{ const h = new R.Game(5), b = R.BETS[0][0]; for (const p of ['r1', 'e1', 'd1']) { h.own[p] = 1; h.fit[R.PART[p].slot] = p; } const mine = JSON.stringify(h.fit); h.tryBet(b); assert(h.suits(b)); h.undoBet(); assert.strictEqual(JSON.stringify(h.fit), mine, 'your own parts come back after a bet'); }
// the end of a season: a coach and a part stay, everything else starts again, and it all survives a save
{ const g = new R.Game(9); g.done = true; g.top = 6; g.own.e2 = 1; g.money = 5e5; const name = g.crew[2].name, n = R.Game.unpack(JSON.parse(JSON.stringify(g.close({ seat: 2, keep: ['e2'], tw: ['winter'] }).pack()))); assert.strictEqual(n.season, 2); assert.strictEqual(n.coach.name, name); assert(n.own.e2 && n.money === 0 && n.top === 0); assert.strictEqual(n.def.surf, 'snow'); }
for (const t of Object.keys(R.TWISTS)) for (let k = 0; k <= R.FEST; k++) { const T = S.track(R.defOf(k, [t])); assert(T.zones.length > 1, k + ' ' + t); }
// stopping in the middle of a slide costs half of it, and turning too far round is worth less than a proper angle
assert(S.worth(.75) > S.worth(1.1));
console.log('Seasons too');
