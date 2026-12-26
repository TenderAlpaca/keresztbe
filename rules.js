/* Keresztbe: the rules of the game. Parts, prices, crew, goals. No drawing, no sound: a test bot plays this same file. */
(function (root) {
'use strict';
const S = root.Sim || require('./sim.js'), COURSES = root.COURSES || require('./courses.js'), clamp = S.clamp;

/* ---- parts. every number goes straight into the physics ----------------------------------- */
const SLOTS = [['car', 'Car'], ['rear', 'Rear tyres'], ['engine', 'Engine'], ['diff', 'Differential'], ['front', 'Front tyres'], ['steer', 'Steering'], ['clutch', 'Clutch'], ['hand', 'Handbrake'], ['susp', 'Suspension'], ['brake', 'Gearing'], ['weight', 'Weight']];
/* at: the course where the shop starts to stock it. good / bad: what it does and the catch */
const PARTS = [
  { id: 'c0', slot: 'car', name: 'Lada 1300', k: { a: 1.2, b: 1.3, tw: 1.45, iz: 1.45, mf: 1, cgf: 1, lk: 1 }, good: 'You know it, they know it.', bad: 'Not the best at anything.' },
  { id: 'c1', slot: 'car', name: 'Szöcske coupé', at: 3, cost: 140000, k: { a: .98, b: 1.1, tw: 1.34, iz: 1.02, mf: .8, cgf: .92, lk: 1 }, good: 'Short and light. Flicks from one side to the other in no time.', bad: 'Spins as quickly as it slides.' },
  { id: 'c2', slot: 'car', name: 'Medve van', at: 5, cost: 700000, k: { a: 1.52, b: 1.42, tw: 1.66, iz: 1.85, mf: 1.2, cgf: 1.04, lk: 1.16 }, good: 'Long and heavy. Once it slides it stays sliding, calmly.', bad: 'Needs power, and time to change its mind.' },
  { id: 'r0', slot: 'rear', eat: 0.08, name: 'Tired old tyres', k: { muR: .90, heat: 1.15, wetR: .86 }, good: 'They came with the car.', bad: 'Average grip, and they cook quickly.' },
  { id: 'r1', slot: 'rear', eat: 0.03, name: 'Bald scrapyard pair', at: 0, cost: 60, k: { iceR: .85, gravR: .85, muR: .78, heat: 1.35, wetR: .70 }, good: 'Worse on purpose. Even a weak engine can break them loose.', bad: 'Little drive, overheats, hopeless in the rain.' },
  { id: 'r2', slot: 'rear', eat: 0.5, name: 'Kacsa Street', at: 1, cost: 2600, k: { muR: 1.00, heat: .95, wetR: 1.0 }, good: 'More drive out of a corner and more speed while sliding.', bad: 'A weak car with an open diff won’t slide on these.' },
  { id: 'r3', slot: 'rear', eat: 1.4, name: 'Kacsa Sport', at: 2, cost: 18000, k: { iceR: .85, gravR: .9, muR: 1.09, heat: .8, wetR: .94 }, good: 'Fast, strong slides, and they stay cool.', bad: 'Needs a locked diff and real power behind it.' },
  { id: 'r4', slot: 'rear', eat: 3.6, name: 'Semi-slicks', at: 3, cost: 110000, k: { iceR: .7, gravR: .74, muR: 1.21, heat: .65, wetR: .72 }, good: 'The most grip money can buy.', bad: 'Only the biggest engines can spin them. Useless in the wet.' },
  { id: 'r5', slot: 'rear', eat: 2.2, name: 'Deep rain tyres', at: 4, cost: 90000, k: { iceR: 1.1, gravR: 1.08, muR: .98, heat: 1.3, wetR: 1.24 }, good: 'They cut through water.', bad: 'Soft and hot on a dry road.' },
  { id: 'r6', slot: 'rear', eat: 4.5, name: 'Studded tyres', at: 6, cost: 950000, k: { muR: .86, heat: 1.2, wetR: 1, iceR: 1.85, gravR: 1.1 }, good: 'Steel studs. They bite into ice like nothing else.', bad: 'Tear themselves to pieces on dry road.' },
  { id: 'r7', slot: 'rear', eat: 4, name: 'Gravel tyres', at: 7, cost: 1700000, k: { muR: .92, heat: 1.1, wetR: 1.08, iceR: 1.15, gravR: 1.32 }, good: 'Big blocks that dig into loose stone.', bad: 'They squirm on hard road.' },
  { id: 'e0', slot: 'engine', name: '1.3, as found', k: { kw: 52 }, good: 'It starts. Usually.', bad: 'Barely turns the rear wheels.' },
  { id: 'e1', slot: 'engine', name: 'Tuned 1.3', at: 0, cost: 420, k: { kw: 74 }, good: 'Enough to keep a slow slide alive.', bad: 'Still not enough for good tyres.' },
  { id: 'e2', slot: 'engine', name: 'Twin-carb 1.6', at: 1, cost: 7000, k: { kw: 105 }, good: 'Breaks street tyres loose.', bad: 'Easier to spin on cheap ones.' },
  { id: 'e3', slot: 'engine', name: 'Two litre swap', at: 2, cost: 28000, k: { kw: 150 }, good: 'Pulls a slide up to speed.', bad: 'Too much for bald tyres.' },
  { id: 'e4', slot: 'engine', name: 'Turbo two litre', at: 3, cost: 160000, k: { kw: 215 }, good: 'Long, fast slides on the port road.', bad: 'Hardly helps on slow, tight roads.' },
  { id: 'e5', slot: 'engine', name: 'Straight six', at: 4, cost: 450000, k: { kw: 290 }, good: 'Lights up any tyre at any speed.', bad: 'Without grip it smokes everything and goes nowhere.' },
  { id: 'd0', slot: 'diff', name: 'Open diff', k: { diff: 0 }, good: 'Easy to turn.', bad: 'One wheel spins and the slide dies.' },
  { id: 'd1', slot: 'diff', name: 'Welded diff', at: 0, cost: 260, k: { diff: 1 }, good: 'Cheap and brutal. Both wheels always spin together.', bad: 'Pushes wide in tight, slow corners.' },
  { id: 'd2', slot: 'diff', name: 'Limited slip', at: 2, cost: 20000, k: { diff: .55 }, good: 'Both wheels spin, and it still turns in.', bad: 'Less lock than a welded one.' },
  { id: 'd3', slot: 'diff', name: 'Adjustable slip diff', at: 3, cost: 90000, k: { diff: .7 }, adj: ['diff', .3, 1, .05, 'Lock'], good: 'You set the lock yourself.', bad: 'Can be set up badly, too.' },
  { id: 'f0', slot: 'front', name: 'Tired old tyres', k: { muF: .86, wetF: .86 }, good: 'They came with the car.', bad: 'Slow to turn in.' },
  { id: 'f1', slot: 'front', name: 'Kacsa Street', at: 1, cost: 1900, k: { muF: .97, wetF: 1.0 }, good: 'Turns in, and catches a slide sooner.', bad: 'Too much front grip makes the car nervous.' },
  { id: 'f2', slot: 'front', name: 'Kacsa Sport', at: 2, cost: 13000, k: { iceF: .85, gravF: .9, muF: 1.08, wetF: .94 }, good: 'Sharp. Good with a lot of steering angle.', bad: 'Snaps round if the rear can’t keep up.' },
  { id: 'f3', slot: 'front', name: 'Semi-slicks', at: 3, cost: 80000, k: { iceF: .7, gravF: .74, muF: 1.20, wetF: .72 }, good: 'Bites instantly.', bad: 'Wants strong rear tyres too. Useless in the wet.' },
  { id: 'f4', slot: 'front', name: 'Deep rain tyres', at: 4, cost: 70000, k: { iceF: 1.1, gravF: 1.08, muF: .97, wetF: 1.24 }, good: 'Steers in standing water.', bad: 'Nothing special on a dry road.' },
  { id: 'f5', slot: 'front', name: 'Studded tyres', at: 6, cost: 700000, k: { muF: .84, wetF: 1, iceF: 1.85, gravF: 1.1 }, good: 'You can steer on ice again.', bad: 'Noisy and vague on dry road.' },
  { id: 'f6', slot: 'front', name: 'Gravel tyres', at: 7, cost: 1300000, k: { muF: .90, wetF: 1.08, iceF: 1.15, gravF: 1.32 }, good: 'They cut through to the hard ground underneath.', bad: 'Slow to answer on tarmac.' },
  { id: 's0', slot: 'steer', name: 'Standard steering', k: { lock: .58, sr: 3.4, self: .35 }, good: 'Quick from side to side.', bad: 'Big slides run out of steering and spin.' },
  { id: 's1', slot: 'steer', name: 'Cut knuckles', at: 1, cost: 4500, k: { lock: .78, sr: 3.2, self: .5 }, good: 'Bigger slides can still be saved.', bad: 'A bit slower to flick across.' },
  { id: 's2', slot: 'steer', name: 'Full angle kit', at: 3, cost: 100000, k: { lock: .98, sr: 2.9, self: .62 }, good: 'Saves slides that should be lost.', bad: 'Slowest to change direction.' },
  { id: 'h0', slot: 'hand', name: 'Worn cable', k: { hand: .3 }, good: 'Better than nothing.', bad: 'Only slows the rear wheels a little.' },
  { id: 'h1', slot: 'hand', name: 'New cable', at: 1, cost: 2600, k: { hand: .6 }, good: 'Helps to start a slide without power.', bad: 'Scrubs off speed.' },
  { id: 'h2', slot: 'hand', name: 'Hydraulic handbrake', at: 3, cost: 60000, k: { hand: 1 }, good: 'Locks the rear at any speed.', bad: 'Easy to lean on. It hides a car that’s set up badly.' },
  { id: 'u0', slot: 'susp', name: 'Tired springs', k: { sus: .2, cg: .54 }, good: 'Soft and forgiving.', bad: 'Slow to move its weight across.' },
  { id: 'u1', slot: 'susp', name: 'Short springs', at: 1, cost: 4500, k: { sus: .15, cg: .505 }, good: 'Reacts quicker, sits lower.', bad: 'Less warning before it goes.' },
  { id: 'u2', slot: 'susp', name: 'Coilovers', at: 2, cost: 24000, k: { sus: .1, cg: .475 }, good: 'Instant weight shift for corner after corner.', bad: 'Snappy. Mistakes happen fast.' },
  { id: 'u3', slot: 'susp', name: 'Long-travel springs', at: 7, cost: 2400000, k: { sus: .19, cg: .55, loose: 1.13 }, good: 'The wheels follow every hole, so they keep biting on gravel.', bad: 'Leans like a boat on a hard road.' },
  { id: 'w0', slot: 'weight', name: 'Full interior', k: { m: 1080 }, good: 'Ashtray, roof rack and suitcase included.', bad: 'Heavy to throw around.' },
  { id: 'w1', slot: 'weight', name: 'Stripped out', at: 1, cost: 3800, k: { m: 950 }, good: 'Everything reacts faster.', bad: 'Less weight pressing on the rear wheels.' },
  { id: 'w2', slot: 'weight', name: 'Fibreglass panels', at: 3, cost: 95000, k: { m: 810 }, good: 'Very light, very quick.', bad: 'Light rear, so it lets go sooner.' },
  { id: 'b0', slot: 'brake', name: 'Family car gears', k: { gear: 16.5 }, good: 'Second gear is good for most of town.', bad: 'Between gears it falls asleep.' },
  { id: 'b1', slot: 'brake', name: 'Short gears', at: 1, cost: 3500, k: { gear: 12.5 }, good: 'Second gear pulls hardest at 45 km/h. Wakes a weak engine up on tight roads.', bad: 'More changes, and every change is a moment without power. Runs out of gears at 115 km/h.' },
  { id: 'b3', slot: 'brake', name: 'Long gears', at: 3, cost: 55000, k: { gear: 23 }, good: 'Second gear pulls up to 95 km/h. Long slides without a single change.', bad: 'Falls asleep in every slow corner.' },
  { id: 'b2', slot: 'brake', name: 'Swap-in gear set', at: 4, cost: 150000, k: { gear: 16.5 }, adj: ['gear', 8, 26, .5, 'Second gear'], good: 'You choose the speed second gear pulls hardest at. The rest follow.', bad: 'Only as clever as whoever sets it.' },
  { id: 'k0', slot: 'clutch', name: 'Worn clutch', k: { clu: .35, shift: .2 }, good: 'Connects the engine to the wheels. Mostly.', bad: 'Slips when somebody kicks it.' },
  { id: 'k1', slot: 'clutch', name: 'Heavy clutch', at: 1, cost: 3000, k: { clu: .75, shift: .15 }, good: 'Kick it and the rear tyres let go, even with a small engine.', bad: 'Bites hard. Badly timed gear changes hurt too.' },
  { id: 'k2', slot: 'clutch', name: 'Race clutch', at: 3, cost: 65000, k: { clu: 1.1, shift: .09 }, good: 'Gears go in almost at once.', bad: 'It’s on or it’s off. Nothing in between.' },
];
/* front and rear tyres share brands, so say which end */
const label = p => p.slot === 'rear' || p.slot === 'front' ? /tyres|pair|slicks/i.test(p.name) ? `${p.name} (${p.slot})` : `${p.name} ${p.slot} tyres` : p.name;
const PART = Object.fromEntries(PARTS.map(p => [p.id, p]));

/* ---- what the crew can learn with. cost per level, at: course where it appears ---------------- */
const SKILLS = [
  { id: 'far', g: 'Senses', name: 'Look further ahead', at: 0, cost: [90, 2400, 40000, 3200000], from: [0, 0, 0, 8], text: ['They see 38 metres. This makes it 60.', 'From 60 metres to 85.', 'From 85 metres to 110.', 'From 110 metres to 150, for very fast places.'], full: 'They see as far as anybody can.' },
  { id: 'rays', g: 'Senses', name: 'Wider view', at: 1, cost: [1500, 14000], text: ['Five lines of sight instead of three.', 'Seven lines of sight, almost out of the side windows.'], full: 'Seven lines of sight.' },
  { id: 'eyes', g: 'Senses', name: 'Eyes on the road', at: 1, cost: [3800], text: ['In a slide they look where the car is going, not where the bonnet points.'], full: 'They look where the car is going.' },
  { id: 'notes', g: 'Senses', name: 'Know what’s next', at: 2, cost: [14000, 90000], text: ['They know which way the next corner goes.', 'They also know the corner after that.'], full: 'They know the next two corners.' },
  { id: 'mark', g: 'Senses', name: 'Look for the marks', at: 1, cost: [5200], text: ['They see where the next zone or cone is, and aim for it.'], full: 'They aim for the zones and cones.' },
  { id: 'ped', g: 'Senses', name: 'Left foot', at: 1, cost: [2200], text: ['They hear the revs and start using the clutch: kicking it, and choosing their own gears. Until then they only change when they have to.'], full: 'They kick the clutch and choose their gears.' },
  { id: 'feel', g: 'Senses', name: 'Seat of the pants', at: 3, cost: [80000], text: ['They feel wheelspin, hot tyres, and how much they stand to lose.'], full: 'They feel the tyres.' },
  { id: 'read', g: 'Senses', name: 'Read the road', at: 9, cost: [4000000], text: ['They see where the road changes, before they’re on it.'], full: 'They see where the road changes.' },
  { id: 'nh', g: 'Brain', name: 'Bigger brains', at: 1, cost: [2600, 19000, 200000], text: ['From 4 brain cells to 6.', 'From 6 brain cells to 9.', 'From 9 brain cells to 12.'], full: '12 brain cells each.' },
  { id: 'mem', g: 'Brain', name: 'Memory', at: 4, cost: [250000], text: ['They remember what they were doing a moment ago.'], full: 'They remember the last moment.' },
  { id: 'prac', g: 'Training', name: 'Practice', at: 0, cost: [60, 380, 3500, 42000, 250000, 2800000, 5000000], from: [0, 0, 0, 0, 0, 6, 9], text: ['Behind every run you see, they practise. From 2 hidden rounds to 3.', 'From 3 hidden rounds to 5.', 'From 5 hidden rounds to 8.', 'From 8 hidden rounds to 12.', 'From 12 hidden rounds to 17.', 'From 17 hidden rounds to 24.', 'From 24 hidden rounds to 34.'], full: '34 hidden rounds behind every run.' },
  { id: 'crew', g: 'Training', name: 'New drivers', at: 0, cost: [900, 10000, 180000], text: ['Two more join. 8 drivers become 10.', '10 drivers become 13.', '13 drivers become 16.'], full: '16 drivers.' },
  { id: 'shake', g: 'Training', name: 'Shake things up', at: 1, cost: [1800], text: ['A button for when they are stuck: for three runs everybody tries much stranger things.'], full: 'The button is at the top of this page.' },
];
/* ---- seasons. every new one changes something about all the roads, so what the last crew knew is only half right ------------
   bank, fast, link, hold: how much of the usual is possible under these conditions, measured with trained crews */
const FEST = 10, TWISTS = {
  winter: { name: 'Winter', on: 'in the snow', t: 'Snow on every road. There’s little more than half the grip, but Feri sells studded tyres early and cheap.', bank: .6, fast: .8, link: .9, hold: 1.2, shop: { r6: [1, 9000], f5: [1, 7000] } },
  back: { name: 'Wrong way round', on: 'the wrong way round', t: 'Every course runs backwards. Same roads, but no corner comes when they expect it.', bank: 1, fast: 1, link: 1, hold: 1 },
  rain: { name: 'A wet year', on: 'in the rain', t: 'It never stops raining. Slicks are useless, but Feri has rain tyres from the start.', bank: .75, fast: .9, link: 1, hold: 1, shop: { r5: [1, 6000], f4: [1, 5000] } },
  fog: { name: 'Fog', on: 'in the fog', t: 'Fog everywhere. They only see a bit more than half as far.', bank: .8, fast: .9, link: .9, hold: .9 },
  heat: { name: 'Heatwave', on: 'in the heat', t: 'Forty degrees in the shade. Tyres overheat quickly and wear out twice as fast.', bank: .9, fast: 1, link: 1, hold: 1 } };
/* the road as it is this season */
function defOf(k, tw) {
  const d0 = k === FEST ? COURSES.fest : COURSES[k]; if (!tw || !tw.length) return d0; const d = Object.assign({}, d0), has = n => tw.includes(n); d.tw = tw; d.base = d0;
  if (has('back')) { d.pts = d0.pts.slice().reverse(); if (d.patch) d.patch = d.patch.map(([a, b, n]) => [1 - b, 1 - a, n]); }
  if (has('winter')) { d.wet = false; if (d.surf !== 'ice') { d.surf = 'snow'; d.grip = Math.min(1, d0.grip < .9 ? 1 : d0.grip); } }
  if (has('rain')) { if (!d.surf) { if (!d0.wet) d.grip = d0.grip * .86; d.wet = true; } else d.grip = d0.grip * .88; d.pour = 1; }
  if (has('fog')) d.fog = 1; if (has('heat')) d.hot = 1.6; d.where = d0.where.replace(/, in the rain$/, '') + ', ' + tw.map(n => TWISTS[n].on).join(' and '); d.pay = d0.pay / tw.reduce((a, n) => a * TWISTS[n].bank, 1); return d;
}
const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s])), PRAC = [2, 3, 5, 8, 12, 17, 24, 34], CREW = [8, 10, 13, 16], FAR = [38, 60, 85, 110, 150], NHS = [4, 6, 9, 12];

/* ---- goals. all of a course's goals open the next one ----------------------------------------- */
const bb = r => Math.max(...r.D.map(d => d.bigBank));
const GOALS = [
  [{ id: 'lap', t: 'Get 4 cars round a full lap in one run', of: r => r.D.filter(d => d.laps >= 1).length, n: 4 }, { id: 'hold', t: 'Hold one slide for 3 seconds', of: r => Math.max(...r.D.map(d => d.long)), n: 3, u: 's' }, { id: 'both', t: 'Bank 45 points in one slide', of: r => Math.max(...r.D.map(d => d.bigBank)), n: 45 }],
  [{ id: 'link', t: 'Link 3 corners without straightening up', of: r => corners(r), n: 3 }, { id: 'bank', t: 'Bank 120 points at once', of: bb, n: 120 }, { id: 'all', t: 'Have 5 drivers link corners in the same run', of: r => r.D.filter(d => d.links).length, n: 5 }],
  [{ id: 'link', t: 'Link 6 corners', of: r => corners(r), n: 6 }, { id: 'hold', t: 'Bank 350 points at once', of: bb, n: 350 }, { id: 'home', t: 'Bring half the crew home after linking 3 corners each', of: r => r.D.filter(d => d.why === 'time' && d.top >= 2).length, n: 0, half: 1 }],
  [{ id: 'fast', t: 'Slide at 95 km/h', of: r => r.fast * 3.6, n: 95, u: ' km/h' }, { id: 'bank', t: 'Bank 1 100 points at once', of: bb, n: 1100 }, { id: 'link', t: 'Link 5 corners', of: r => corners(r), n: 5 }],
  [{ id: 'link', t: 'Link 7 corners in the rain', of: r => corners(r), n: 7 }, { id: 'bank', t: 'Bank 500 points at once', of: bb, n: 500 }, { id: 'home', t: 'Bring half the crew home after linking 4 corners each', of: r => r.D.filter(d => d.why === 'time' && d.top >= 3).length, n: 0, half: 1 }],
  [{ id: 'link', t: 'Link 7 corners', of: r => corners(r), n: 7 }, { id: 'bank', t: 'Bank 1 200 points at once', of: bb, n: 1200 }, { id: 'team', t: 'Have 8 drivers link 4 corners in the same run', of: r => r.D.filter(d => d.top >= 3).length, n: 8 }],
  // the second half
[{ id: 'hold', t: 'Hold one slide for 24 seconds', of: r => Math.max(...r.D.map(d => d.long)), n: 24, u: 's' }, { id: 'link', t: 'Link 8 corners on the ice', of: r => corners(r), n: 8 }, { id: 'bank', t: 'Have 8 drivers score 800 points in the same run', per: 800, of: (r, g) => over(r, g ? g.per({ per: 800 }) : 800), n: 8 }],
  [{ id: 'link', t: 'Link 9 corners', of: r => corners(r), n: 9 }, { id: 'bank', t: 'Bank 1 500 points at once', of: bb, n: 1500 }, { id: 'home', t: 'Have 8 drivers score 900 points in the same run', per: 900, of: (r, g) => over(r, g ? g.per({ per: 900 }) : 900), n: 8 }],
  [{ id: 'fast', t: 'Slide at 140 km/h', of: r => r.fast * 3.6, n: 140, u: ' km/h' }, { id: 'bank', t: 'Bank 4 200 points at once', of: bb, n: 4200 }, { id: 'team', t: 'Have 10 drivers score 2 400 points in the same run', per: 2400, of: (r, g) => over(r, g ? g.per({ per: 2400 }) : 2400), n: 10 }],
  [{ id: 'link', t: 'Link 8 corners, ice and all', of: r => corners(r), n: 8 }, { id: 'bank', t: 'Bank 1 500 points at once', of: bb, n: 1500 }, { id: 'team', t: 'Have 10 drivers score 900 points in the same run', per: 900, of: (r, g) => over(r, g ? g.per({ per: 900 }) : 900), n: 10 }]];
const over = (r, n) => r.D.filter(d => d.pts >= n).length;
const corners = r => { const m = Math.max(...r.D.map(d => d.top)); return m ? m + 1 : 0; };

/* ---- bets. somebody at the side of the road says it can't be done with that car. optional, one time, well paid ---- */
const home = (r, f) => r.D.filter(d => d.why === 'time' && f(d)).length;
const BETS = [
  [{ id: 'p1', who: 'Feri from the tyre shop', fit: { engine: 'e0', rear: 'r0', diff: 'd0' }, t: 'Hold a slide for 4 seconds in the car as you found it', of: r => Math.max(...r.D.map(d => d.long)), n: 4, u: 's', pay: 500 }, { id: 'p2', who: 'The night guard', fit: { rear: 'r1' }, t: 'Bring 8 cars home on bald tyres, each with 60 points or more', of: r => home(r, d => d.pts >= 60), n: 8, pay: 700 }],
  [{ id: 'e1', who: 'A forklift driver', fit: { diff: 'd0' }, t: 'Link 3 corners with an open diff', of: r => corners(r), n: 3, pay: 6000 }, { id: 'e2', who: 'Feri from the tyre shop', fit: { rear: 'r1', diff: 'd1' }, t: 'Bank 100 points on bald tyres with a welded diff', of: bb, n: 100, pay: 7000 }],
  [{ id: 'h1', who: 'Two hikers', fit: { steer: 's0' }, t: 'Link 6 corners with the standard steering', of: r => corners(r), n: 6, pay: 18000 }, { id: 'h2', who: 'The man from the lookout', fit: { engine: 'e0' }, t: 'Bank 150 points up here with the 1.3 as you found it', of: bb, n: 150, pay: 26000 }],
  [{ id: 'd1', who: 'A crane operator', fit: { brake: 'b1' }, t: 'Slide at 90 km/h with short gears', of: r => r.fast * 3.6, n: 90, u: ' km/h', pay: 60000 }, { id: 'd2', who: 'The harbour master', fit: { rear: 'r1' }, t: 'Bank 500 points on bald tyres', of: bb, n: 500, pay: 75000 }],
  [{ id: 'v1', who: 'The priest', fit: { rear: 'r4' }, t: 'Link 5 corners in the rain on semi-slicks', of: r => corners(r), n: 5, pay: 80000 }, { id: 'v2', who: 'Everybody at the Söröző', fit: { engine: 'e0' }, t: 'Link 5 corners in the rain with the 1.3 as you found it', of: r => corners(r), n: 5, pay: 100000 }],
  [{ id: 'k1', who: 'A tram driver', fit: { hand: 'h0' }, t: 'Bank 800 points with the worn handbrake cable', of: bb, n: 800, pay: 300000 }, { id: 'k2', who: 'Feri, one last time', fit: { rear: 'r1', engine: 'e5' }, t: 'Bank 350 points with the straight six on bald tyres', of: bb, n: 350, pay: 400000 }],
  [{ id: 'l1', who: 'An ice fisherman', fit: { rear: 'r1' }, t: 'Bank 450 points out here on bald tyres', of: bb, n: 450, pay: 500000 }, { id: 'l2', who: 'Feri, who said that was the last time', fit: { car: 'c2', rear: 'r4' }, t: 'Link 6 corners on the ice, in the van, on semi-slicks', of: r => corners(r), n: 6, pay: 700000 }],
  [{ id: 'q1', who: 'The digger driver', fit: { engine: 'e0' }, t: 'Link 8 corners on gravel with the 1.3 as you found it', of: r => corners(r), n: 8, pay: 700000 }, { id: 'q2', who: 'A geography teacher', fit: { car: 'c2', weight: 'w0' }, t: 'Bank 2 000 points in the van, with the full interior', of: bb, n: 2000, pay: 900000 }],
  [{ id: 'a1', who: 'A retired MiG mechanic', fit: { brake: 'b1' }, t: 'Slide at 108 km/h with short gears', of: r => r.fast * 3.6, n: 108, u: ' km/h', pay: 900000 }, { id: 'a2', who: 'The storks’ warden', fit: { car: 'c1', steer: 's0' }, t: 'Bank 2 200 points in the coupé with standard steering', of: bb, n: 2200, pay: 1100000 }],
  [{ id: 'z1', who: 'A tourist from Vienna', fit: { hand: 'h0' }, t: 'Link 9 corners with the worn handbrake cable', of: r => corners(r), n: 9, pay: 1200000 }, { id: 'z2', who: 'Feri, on his mother’s life the last one', fit: { rear: 'r1', car: 'c0' }, t: 'Bank 550 points in the Lada on bald tyres', of: bb, n: 550, pay: 1500000 }]];

/* ---- rivals. one crew per course, with a car of their own and a brain that came out of the same evolution ---- */
const RIVALS = [
  { crew: 'The Pizza Drivers', name: 'Dodi', col: '#e2483d', at: 'They only came for a parking space.', say: 'We do this every night with hot pizzas in the back.', lose: 'Fine. You can have the space.', pay: 900, fit: { clutch: 'k0', rear: 'r1', engine: 'e1', diff: 'd1' }, lv: { ped: 0, mark: 0, far: 1, rays: 0, eyes: 0, notes: 0, feel: 0, mem: 0, nh: 0 } },
  { crew: 'Barrier Down', name: 'Csilla', col: '#f2b63c', at: 'Three cousins with one key to every car park in town.', say: 'The barrier goes up when we say so.', lose: 'Keep the key. We’ve got two more.', pay: 9000, fit: { clutch: 'k0', rear: 'r1', engine: 'e2', diff: 'd1', steer: 's1', hand: 'h1' }, lv: { ped: 0, mark: 0, far: 2, rays: 1, eyes: 1, notes: 0, feel: 0, mem: 0, nh: 1 } },
  { crew: 'Hairpin Club', name: 'Bálint', col: '#5fb07a', at: 'They know every tree up here by name. Mostly from the insurance forms.', say: 'You’ll be waving at us from the ditch.', lose: 'Say hello to the big oak from us.', pay: 45000, fit: { clutch: 'k1', rear: 'r2', front: 'f2', engine: 'e3', diff: 'd2', steer: 's1', susp: 'u2', weight: 'w1', brake: 'b1' }, lv: { ped: 1, mark: 0, far: 2, rays: 1, eyes: 1, notes: 1, feel: 0, mem: 0, nh: 2 } },
  { crew: 'Night Shift', name: 'Rozi', col: '#4aa3df', at: 'Crane operators. Used to moving heavy things sideways.', say: 'We’re on till six. Take your time.', lose: 'Right. Back to the containers.', pay: 170000, fit: { clutch: 'k1', rear: 'r3', front: 'f2', engine: 'e4', diff: 'd2', steer: 's1', susp: 'u1', weight: 'w1', brake: 'b3' }, lv: { ped: 1, mark: 1, far: 3, rays: 1, eyes: 1, notes: 2, feel: 1, mem: 0, nh: 2 } },
  { crew: 'The Storks', name: 'Ilka', col: '#e9e4d8', at: 'Four sisters, one bakery van, no fear of water.', say: 'It’s only rain. You’ll dry.', lose: 'You’ve earned a lángos.', pay: 220000, fit: { clutch: 'k1', car: 'c2', rear: 'r5', front: 'f4', engine: 'e4', diff: 'd2', steer: 's1', susp: 'u1', weight: 'w1' }, lv: { ped: 1, mark: 1, far: 3, rays: 1, eyes: 1, notes: 2, feel: 1, mem: 0, nh: 2 } },
  { crew: 'Kettes–Hatos', name: 'Ferkó', col: '#ffd21f', at: 'Tram drivers on their day off. They’ve waited years to leave the rails.', say: 'Please hold on.', lose: 'This service terminates here.', pay: 900000, fit: { clutch: 'k2', car: 'c1', rear: 'r3', front: 'f2', engine: 'e4', diff: 'd2', steer: 's2', susp: 'u2', weight: 'w1', hand: 'h2' }, lv: { ped: 1, mark: 1, far: 3, rays: 2, eyes: 1, notes: 2, feel: 1, mem: 1, nh: 3 } },
  { crew: 'Thin Ice', name: 'Jenő', col: '#9fe0ef', at: 'They’ve been out here every winter since the ferry stopped.', say: 'Listen. If it cracks, turn the other way.', lose: 'The lake liked you better today.', pay: 1300000, fit: { clutch: 'k2', rear: 'r6', front: 'f5', car: 'c1', engine: 'e3', diff: 'd2', steer: 's2', susp: 'u1', weight: 'w1' }, lv: { ped: 1, mark: 1, far: 3, rays: 2, eyes: 1, notes: 2, feel: 1, mem: 1, nh: 3 } },
  { crew: 'Red Dust', name: 'Margó', col: '#d0562f', at: 'Their cars used to be white.', say: 'You’ll still be finding it in your ears at Easter.', lose: 'Take some dust home. We’ve got plenty.', pay: 1700000, fit: { clutch: 'k2', rear: 'r7', front: 'f6', car: 'c0', engine: 'e4', diff: 'd2', steer: 's2', susp: 'u3', weight: 'w1' }, lv: { ped: 1, mark: 1, far: 3, rays: 2, eyes: 1, notes: 2, feel: 1, mem: 1, nh: 3 } },
  { crew: 'Runway 12', name: 'Colonel Pista', col: '#8f9a5b', at: 'He was stationed here. Nobody told him to stop.', say: 'You are cleared for take-off. Try to stay on the ground.', lose: 'Permission to leave granted.', pay: 2200000, fit: { clutch: 'k2', rear: 'r3', front: 'f2', car: 'c2', engine: 'e5', diff: 'd2', steer: 's2', susp: 'u1', weight: 'w1', brake: 'b3' }, lv: { ped: 1, mark: 1, far: 4, rays: 2, eyes: 1, notes: 2, feel: 1, mem: 1, nh: 3 } },
  { crew: 'The Countess', name: 'The Countess', col: '#ea5c93', at: 'Nobody has seen her face. Everybody has seen her tail lights.', say: 'You found my street. How sweet.', lose: 'Happy new year, darling. It’s yours.', pay: 5000000, fit: { clutch: 'k2', rear: 'r6', front: 'f5', car: 'c1', engine: 'e4', diff: 'd2', steer: 's2', susp: 'u2', weight: 'w1', hand: 'h2' }, lv: { ped: 1, mark: 1, far: 3, rays: 2, eyes: 1, notes: 2, feel: 1, mem: 1, read: 1, nh: 3 } }];
/* what each of them scores on the festival course when they're in form */
const FESTAVG = [320, 320, 320, 320, 380, 430, 430, 460, 480, 700];
const stockFit = Object.fromEntries(PARTS.filter(p => !p.cost).map(p => [p.slot, p.id]));
/* a road like that one, but not the same: mirrored, the other way round, bent a little */
function like(d, R) { const m = R() < .5 ? -1 : 1, z = .9 + .25 * R(), p = d.pts.map(q => [(m * q[0] + (R() - .5) * 8) * z, (q[1] + (R() - .5) * 8) * z, q[2]]); if (R() < .5) p.reverse(); return Object.assign({}, d, { pts: p, patch: undefined }); }
/* a note in their own words. which of the three, and how strongly */
const SAYS = [{ '-1': 'much slower in', '-0.5': 'slower in', 0.5: 'faster in', 1: 'flat out in' }, { '-1': 'wait for it', '-0.5': 'turn in later', 0.5: 'throw it in', 1: 'throw it in hard' }, { '-1': 'hardly any gas', '-0.5': 'easy on the gas', 0.5: 'stay on the gas', 1: 'keep it floored' }];
const inWords = (k, v) => SAYS[k][v] || '';
function sensesOf(l) { return { rays: l.rays, far: FAR[l.far], eyes: l.eyes, notes: l.notes, feel: l.feel, mem: l.mem, read: l.read || 0, ped: l.ped || 0, mark: l.mark || 0, nh: NHS[l.nh] }; }
function carOf(fit, adj) { const K = Object.assign({}, S.STOCK); for (const [s] of SLOTS) { const p = PART[fit[s] || stockFit[s]]; Object.assign(K, p.k); if (p.adj && adj && adj[p.id] !== undefined) K[p.adj[0]] = adj[p.id]; } K.m *= K.mf; K.cg *= K.cgf; if (K.lk) K.lock = Math.min(1.12, K.lock * K.lk); return K; }
/* what one rival brings: car, senses and brain */
function rival(k) { const q = RIVALS[k], w = (root.RIVAL_BRAINS || (typeof require === 'function' ? require('./rivals.js') : []))[k]; return { q, fit: Object.assign({}, stockFit, q.fit), car: carOf(q.fit), B: sensesOf(q.lv), w: w ? S.dec(w.w) : null, avg: w ? w.e : 0 }; }
/* and what they learned for the festival */
const festBrain = k => (root.RIVAL_BRAINS || (typeof require === 'function' ? require('./rivals.js') : [])).fest[Math.max(3, k)];

/* ---- the crew ------------------------------------------------------------------------------------ */
const NAMES = ['Laci', 'Bence', 'Panni', 'Tibi', 'Réka', 'Marci', 'Öcsi', 'Lili', 'Gergő', 'Kata', 'Dénes', 'Nóri', 'Vili', 'Jázmin', 'Sanyi', 'Eszter'];
/* new people every season */
const MORE = [['Zoli', 'Dóri', 'Peti', 'Kinga', 'Ádám', 'Vera', 'Gyuri', 'Emese', 'Balázs', 'Zita', 'Miki', 'Hanga', 'Barni', 'Judit', 'Csabi', 'Luca'], ['Karcsi', 'Orsi', 'Ákos', 'Timi', 'Attila', 'Nusi', 'Geri', 'Ági', 'Samu', 'Boró', 'Andris', 'Virág', 'Misi', 'Fanni', 'Tomi', 'Édua']];
const namesOf = s => [NAMES, ...MORE][(s - 1) % 3];
const COLORS = ['#e8603c', '#7cc7b4', '#f0cf7a', '#6fa3d8', '#d98bb0', '#a9c46c', '#f2efe4', '#b38ce0', '#e09a4a', '#5fc6de', '#c96b6b', '#8fd694', '#c9b08a', '#ef7fa0', '#8d9fe8', '#d7e07a'];
const clean = n => Array.from(String(n || '').replace(/[<>&"`\\]/g, '').replace(/\s+/g, ' ').trim()).slice(0, 14).join('').trim();
const sp = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '), numbered = (t, n0, n) => n === n0 ? t : t.replace(/\d[\d ]*(?=\s)/, sp(n));
/* 'in the rain' means nothing when it snows */
const weather = (t, tw) => tw && tw.includes('winter') ? t.replace(/ in the rain/, ' in the snow') : t;
const ROAD = { road: 1, line: 3, angle: 0, speed: 0, points: 1, safe: 3 };
class Game {
  /* past: what you bring from the seasons before (see close) */
  constructor(seed, names, past) {
    this.season = 1; this.tw = []; this.coach = null; this.kept = []; this.old = []; this.past = []; this.ever = {}; this.gang = {}; this.owed = 0; this.dare = null; this.ideas = []; this.road = { c: 0, on: 0, n: 0, h: [], at: -99 }; this.fest = { r: 0, at: -9, won: false, lost: 0 }; if (past) Object.assign(this, past);
    this.names = names || {}; // the ones you gave them, by seat
    this.seed = seed || (Math.random() * 1e9 | 0); this.R = S.rng(this.seed); this.money = 0; this.total = 0; this.course = 0; this.top = 0; this.run = 0; this.time = 0; this.lv = Object.fromEntries(SKILLS.map(s => [s.id, 0])); this.own = {}; this.fit = {}; for (const p of PARTS) if (!p.cost) { this.own[p.id] = 1; this.fit[p.slot] = p.id; } for (const id of this.kept) this.own[id] = 1;
    this.adj = {}; this.praise = Object.assign({}, this.season > 1 ? S.SLIDE : S.LEARN); this.goals = {}; this.crew = []; for (let i = 0; i < CREW[0]; i++) this.hire(); this.first = { w: this.crew[0].w.slice(), seat: 0 }; this.hist = []; this.marks = []; this.hidden = 0; this.wild = 0; this.log = []; this.done = false; this.nid = 100; this.rate = 0; this.rub = 0; this.eaten = 0; this.bets = {}; this.notes = []; this.adapt = null; this.rec = {}; this.stat = { links: 0, best: 0, bank: 0, crashes: 0, slide: 0 }; this.builds = {}; this.duels = {}; this.homes = {}; this.hands = []; this.knack = null; this.pace = {}; this.fell = null; this.end = false; this.trial = null;
  }
  hire() { const seat = this.crew.length, c = this.crew, src = c.length >= CREW[0] ? c.slice().sort((a, b) => b.s - a.s)[seat % 3] : null; c.push({ seat, name: this.names[seat] || this.dfl(seat), w: src ? S.child(src.w, null, this.R, S.mask(this.senses()), 1.5) : this.taught(S.baby(this.R)), s: 0, a: 0, id: seat + 1, from: src ? src.seat : -1, best: 0, runs: 0, st: { hb: 0, dr: 0, kmh: 0, out: 0, pts: 0 } }); return c[seat]; }
  dfl(seat) { return namesOf(this.season)[seat]; }
  /* what a coach is worth: a third of everything a beginner does comes from them, the good and the bad */
  taught(w) { const c = this.coach; if (c) for (let i = 0; i < w.length; i++) w[i] = w[i] * .67 + c.w[i] * .33; return w; }
  car(sw) { return carOf(sw ? Object.assign({}, this.fit, sw) : this.fit, this.adj); }
  senses() { const B = sensesOf(this.lv); if (this.def.fog) B.far *= .6; return B; }
  get gens() { return PRAC[this.lv.prac]; } get def() { return this.defOf(this.course); } defOf(k) { const c = this._d || (this._d = {}), id = k + ':' + this.tw.join(); return c[id] || (c[id] = defOf(k, this.tw)); } get secs() { if (!this.course && this.tw.includes('winter')) return 36; /* a lap on snow takes longer than an ordinary run */ return [24, 26, 30, 30, 32, 34, 34, 34, 36, 40, 30][this.course]; }
  earn(pts) { const v = pts * this.def.pay; this.money += v; this.total += v; return v; }
  rename(seat, n) { n = clean(n); if (!n || n === this.dfl(seat)) delete this.names[seat]; else this.names[seat] = n; return this.crew[seat].name = this.names[seat] || this.dfl(seat); }
  /* rear tyres are used up by sliding. what a run costs: the rubber they really left on the road, times the price of that tyre. never more than half of what the run earned */
  rubber(D, pts) { const n = D.reduce((a, d) => a + d.rub, 0); this.rub = this.rub ? this.rub * .7 + n * .3 : n; return Math.min(n * PART[this.fit.rear].eat * (this.def.hot ? 2 : 1), pts * this.def.pay * .5); }
  /* a blown engine has to be put back together: a bit of what that engine costs, for each one. never more than a quarter of what the run earned */
  repair(D, pts) { const n = D.filter(d => d.why === 'engine').length; return Math.min(n * (2 + (PART[this.fit.engine].cost || 0) * .015), pts * this.def.pay * .25); }
  tyreCost(id) { return (this.rub || 0) * PART[id].eat * (this.def.hot ? 2 : 1); }
  /* some seasons the shop has other things, earlier */
  deal(id) { for (const t of this.tw) { const s = TWISTS[t].shop; if (s && s[id]) return s[id]; } return null; }
  /* buying and fitting */
  price(id) { const s = SKILL[id]; if (s) return this.lv[id] < s.cost.length ? s.cost[this.lv[id]] : Infinity; const o = this.deal(id); return this.own[id] ? 0 : o ? Math.min(o[1], PART[id].cost) : PART[id].cost; }
  stocked(id) { const s = SKILL[id]; const o = s ? null : this.deal(id); return (o ? Math.min(o[0], PART[id].at || 0) : (s || PART[id]).at || 0) <= this.top && !(s && s.from && s.from[this.lv[id]] > this.top); }
  can(id) { return this.stocked(id) && this.price(id) <= this.money + 1e-6 && (SKILL[id] ? true : !this.own[id]); }
  buy(id) { if (!this.can(id)) return false; this.money -= this.price(id); if (SKILL[id]) { this.lv[id]++; if (id === 'crew') { const h = []; while (this.crew.length < CREW[this.lv.crew]) h.push(this.hire()); return h; } if (SKILL[id].g !== 'Training') this.freshen(id); return true; } this.own[id] = 1; this.mount(id); return true; }
  /* a new sense starts at zero influence, so buying one never wrecks what they know */
  newSense(id, l) { return { A: { rays: l === 1 ? [2] : [0], notes: l === 1 ? [7, 8] : [9], mem: [10], mark: [11] }[id] || [], Z: { rays: l === 1 ? [5] : [3], notes: l === 1 ? [9] : [10], feel: [7, 8, 11], mem: [12], read: [13, 14], ped: [15, 16], mark: [17] }[id] || [], h0: id === 'nh' ? NHS[l - 1] : 0 }; }
  quiet(w, id, l) { const { A, Z, h0 } = this.newSense(id, l); for (const i of A) { w[i] = 0; for (let j = 0; j < S.NH; j++) w[S.OH + j * S.NI + i] = 0; } for (const i of Z) { w[S.OT + i] = w[S.OB + i] = w[S.OC + i] = w[S.OG + i] = 0; for (let j = 0; j < S.NH; j++) w[S.OH + j * S.NI + S.NA + i] = 0; } if (h0) for (let j = h0; j < S.NH; j++) for (let k = 0; k < S.NO; k++) w[S.OV + j * S.NO + k] = 0; }
  freshen(id) { this.hands = this.hands.map(h => { const w = S.dec(h); this.quiet(w, id, this.lv[id]); return S.enc(w); }); const { A, Z } = this.newSense(id, this.lv[id]); for (const c of this.crew) { const w = c.w; this.quiet(w, id, this.lv[id]);
      // the coach has done this before, and shows a few of them how
      const q = this.coach; if (q && c.seat % 4 === 1) { const f = (i, k) => { w[i] = q.w[i] * k; }; for (const i of A) { f(i, .6); for (let j = 0; j < S.NH; j++) f(S.OH + j * S.NI + i, .6); } for (const i of Z) { for (const o of [S.OT, S.OB, S.OC, S.OG]) f(o + i, .6); for (let j = 0; j < S.NH; j++) f(S.OH + j * S.NI + S.NA + i, .6); } } } this.stale(); }
  mount(id) { const p = PART[id]; if (!p || !this.own[id] || this.fit[p.slot] === id) return false; const t = this.trial; if (t) { const b = BETS.flat().find(b => b.id === t.id); if (b && b.fit[p.slot]) { this.undoBet(); if (this.fit[p.slot] === id) return true; } else t.fit[p.slot] = id; } this.watchPart(p); this.fit[p.slot] = id; if (this.trial) this.adapt = null; this.marks.push({ r: this.run, id }); if (this.marks.length > 60) this.marks.shift(); this.stale(); return true; }
  /* how good were they before this part? so you can see the dip and whether they get it back */
  recent(n = 5) { const H = this.hist.slice(-n).filter(h => h.c === this.course); return H.length ? H.reduce((a, h) => a + h.p, 0) / H.length : 0; }
  /* the notebook: the best brains for every car they've known, so an experiment never costs what they had learned */
  remember() { const p = this.recent(4); if (p < 3) return; const fit = Object.assign({}, this.fit), key = this.course + ':' + SLOTS.map(s => fit[s[0]]).join(), o = this.notes.find(n => n.key === key); if (o && o.p > p * 1.1) return; const w = this.crew.slice().sort((a, b) => b.s - a.s).slice(0, 4).map(c => ({ w: c.w.slice(), seat: c.seat })), n = { key, c: this.course, fit, p, w, r: this.run }; if (o) Object.assign(o, n); else this.notes.push(n); if (this.notes.length > 9) { const old = this.notes.filter(q => q !== n).sort((a, b) => a.r - b.r)[0]; this.notes.splice(this.notes.indexOf(old), 1); } }
  recall() { const like = n => (n.c === this.course ? 4 : 0) + SLOTS.reduce((a, s) => a + (n.fit[s[0]] === this.fit[s[0]] ? (s[0] === 'diff' || s[0] === 'rear' || s[0] === 'engine' ? 2 : 1) : 0), 0); return this.notes.slice().sort((a, b) => like(b) - like(a)).slice(0, 2).flatMap(n => n.w); }
  watchPart(p) { this.remember(); const o = this.adapt, base = o && !o.end && o.c === this.course ? o.base : this.recent(); const known = this.hist.slice(-8).filter(h => h.c === this.course && h.p > base * .4).length; /* a crew that has only just started has no 'before' worth comparing with */ this.adapt = base > 12 && known > 5 ? { id: p.id, base, r: this.run, c: this.course, v: [], more: o && !o.end && o.c === this.course ? o.more + 1 : 0 } : null; }
  /* 0..: share of what they scored before. end: 'got' it, or 'worse' when it never came back */
  adapting(p) { const o = this.adapt; if (!o || o.end || o.c !== this.course) return null; o.v.push(p); const m = o.v.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, o.v.length); o.q = m / o.base; if (o.v.length >= 4 && o.q >= 1.03 || o.v.length >= 2 && o.q >= 1.6) o.end = 'got'; else if (o.v.length >= 16) o.end = o.q > .85 ? 'same' : 'worse'; return o; }
  bet(k) { return BETS[k === undefined ? this.course : k] || []; }
  /* bets here that could be won with what's in the garage right now */
  get betsOn() { return this.course > 0 || this.top > 0 || this.run > 8; }
  openBets() { return !this.betsOn ? [] : this.bet().filter(b => !this.bets[b.id] && Object.values(b.fit).every(p => this.own[p])); }
  suits(b) { for (const s in b.fit) if (this.fit[s] !== b.fit[s]) return false; return true; }
  /* one on one. they turn up once every goal on a course is done, and after losing you need three runs before they'll do it again */
  met(k) { const g = this.goals[k]; if (k === FEST) return this.festOpen && !this.fest.won; return !!g && GOALS[k].every(q => g[q.id]); }
  beaten(k) { const d = this.duels[k]; return !!(d && d.w); }
  wait(k) { if (k === FEST) return Math.max(0, 3 - (this.run - this.fest.at)); const d = this.duels[k]; return d && !d.w && d.at !== undefined ? Math.max(0, 3 - (this.run - d.at)) : 0; }
  duelEnd(k, won) { if (this.course === FEST) return this.festEnd(k, won); if (won) this.ever[k] = 1; const d = this.duels[k] || (this.duels[k] = { w: 0, l: 0 }), q = RIVALS[k], r = { k, won, pay: 0, first: false }; if (won) { d.w++; if (d.w === 1) { r.first = true; r.pay = q.pay; this.money += q.pay; this.total += q.pay; const v = this.rival(k); this.notes.push({ key: 'rival' + k, c: k, fit: v.fit, p: 0, w: [{ w: v.w, seat: 0 }], r: this.run }); if (this.notes.length > 9) this.notes.shift(); if (k === COURSES.length - 1 && !this.end) { this.end = true; r.finale = true; } } } else { d.l++; d.at = this.run; } return r; }
  /* a bet wants a certain car. its parts go on for now, and your own are remembered */
  swaps(b) { return Object.values(b.fit).filter(p => this.fit[PART[p].slot] !== p); }
  tryBet(b) { if (!Object.values(b.fit).every(p => this.own[p])) return false; if (this.trial) this.undoBet(); this.remember(); this.trial = { id: b.id, fit: Object.assign({}, this.fit), adj: Object.assign({}, this.adj), w: this.crew.map(c => S.enc(c.w)) }; for (const s in b.fit) this.fit[s] = b.fit[s]; this.adapt = null; this.marks.push({ r: this.run, id: Object.values(b.fit)[0] }); this.stale(); return true; }
  undoBet() { const t = this.trial; if (!t) return false; this.remember(); for (const s in t.fit) if (this.own[t.fit[s]]) this.fit[s] = t.fit[s]; Object.assign(this.adj, t.adj); (t.w || []).forEach((w, i) => { const c = this.crew[i]; if (c) { c.w = S.dec(w); c.id = ++this.nid; } }); this.trial = null; this.adapt = null; this.marks.push({ r: this.run, id: this.fit.rear }); this.stale(); return true; }
  tune(id, v) { this.adj[id] = v; this.stale(); }
  stale() { for (const c of this.crew) c.a = 0; } // old scores say nothing about a new car
  setPraise(p) { this.praise = Object.assign({}, p); this.stale(); }
  /* every road keeps the brains that learned it, so nobody starts from nothing when they come back. always as they were when they left */
  leave() { this.homes[this.course] = { fit: Object.assign({}, this.fit), adj: Object.assign({}, this.adj), lv: Object.assign({}, this.lv), crew: this.crew.slice().sort((a, b) => b.s - a.s).slice(0, 8).map(c => ({ w: S.enc(c.w), seat: c.seat })) }; }
  sameCar(o) { return !o || SLOTS.every(s => o.fit[s[0]] === this.fit[s[0]] || !this.own[o.fit[s[0]]]); }
  /* back on a road they've driven. in the car from last time everybody gets their own old brain back. in today's car they all have a go,
     with what they knew then and what they know now, and whoever copes best shows the others */
  settle(then) {
    const h = this.homes[this.course], old = h ? h.crew.map(q => ({ w: S.dec(q.w), seat: q.seat })) : []; for (const q of old) for (const s of SKILLS) if (s.g !== 'Training') for (let l = (h.lv[s.id] || 0) + 1; l <= this.lv[s.id]; l++) this.quiet(q.w, s.id, l);
    const on = S.mask(this.senses()), put = (c, q) => { c.w = q.seat === c.seat && q.old ? q.w.slice() : S.child(q.w, null, this.R, on, .5); c.id = ++this.nid; c.a = 0; c.s = 0; delete c.try; }; for (const q of old) q.old = 1;
    // the hands are always among them. they've been improving on every road since
    const T = S.track(this.def), K = S.fit(this.car(), T), B = this.senses(); T.pn = this.pn; const H = this.hands.map(w => ({ w: S.dec(w), seat: -1 })), go = q => { q.v = 0; for (const f of [.1, .43, .77]) q.v += S.run(q.w, K, T, B, 20, f * T.N | 0, 9).praise(this.best); };
    if (then && old.length) { this.crew.forEach((c, i) => put(c, old.find(q => q.seat === c.seat) || old[i % old.length])); if (H.length) { [...old, ...H].forEach(go); H.sort((a, b) => b.v - a.v); const o = old.slice().sort((a, b) => b.v - a.v); if (H[0].v > o[0].v) { const w = o[o.length - 1], c = this.crew.find(c => c.seat === w.seat); if (c) put(c, H[0]); } } return; }
    const P = [...old, ...H, ...this.notes.filter(n => n.c === this.course && !/^rival/.test(n.key)).flatMap(n => n.w).slice(0, 8), ...this.crew.map(c => ({ w: c.w.slice(), seat: c.seat, old: 1 }))];
    P.forEach(go); P.sort((a, b) => b.v - a.v); const best = P.slice(0, 4); this.crew.forEach((c, i) => put(c, best.find(q => q.seat === c.seat) || best[i % best.length]));
  }
  visit(k, now) { if ((k === FEST ? !this.festOpen : k > this.top) || k === this.course) return false; if (this.trial) this.undoBet(); this.remember(); this.leave(); const been = this.builds[k] || this.homes[k]; this.builds[this.course] = { fit: Object.assign({}, this.fit), adj: Object.assign({}, this.adj) }; this.course = k; for (const c of this.crew) delete c.st.pts; /* what they average there says nothing about here */ const o = this.builds[k]; if (o && !now) { for (const s in o.fit) if (this.own[o.fit[s]]) this.fit[s] = o.fit[s]; Object.assign(this.adj, o.adj); } this.adapt = null; this.stale(); this.newRoad(); this.back = 0; if (been) { const kept = this.homes[k], then = this.sameCar(this.homes[k]); this.settle(then); this.back = !kept ? 0 : then ? 2 : 1; } else if (this.hands.length) this.settle(false); if (!been || this.back < 2) this.wild = Math.max(this.wild, 1); this.marks.push({ r: this.run, id: '>' + k }); return true; }
  /* no real progress in the last ten runs on this course? then they try bolder changes by themselves */
  stuck() { const H = this.hist.slice(-26).filter(h => h.c === this.course); if (H.length < 20) return false; const m = a => a.reduce((x, h) => x + h.p, 0) / a.length; return m(H.slice(-10)) < m(H.slice(0, -10)) * 1.08; }
  /* roads for the hands: the ones they know, in the car they had there or in today's, the one they're on, and two that only look like them */
  elsewhere() { const L = [], c = this.car(); if (this.road.on || !(this.praise.points > 0)) return L; for (let k = 0; k <= FEST; k++) { const o = this.builds[k]; if (!o || k === this.course) continue; const d = this.defOf(k); L.push({ course: d, car: d.surf || this.def.surf || this.R() < .5 ? carOf(o.fit, o.adj) : c }); }
    if (!L.length) return L; while (L.length > 3) L.splice(this.R() * L.length | 0, 1); L.push({ course: this.def, car: c }); for (let i = 0; i < 2; i++) { const q = L[this.R() * L.length | 0]; L.push({ course: like(q.course, this.R), car: q.car }); } return L; }
  strange() { const L = Object.keys(this.builds).map(Number).filter(k => k <= FEST).concat(this.course); return [0, 1].map(() => { const k = L[this.R() * L.length | 0], o = this.builds[k], d = this.defOf(k); return { course: like(d, this.R), car: k !== this.course && o ? carOf(o.fit, o.adj) : this.car() }; }); }
  /* the drivers' notes for this road. they start with the second one */
  get noting() { return this.top > 0 && this.praise.points > 0; } get pn() { const p = this.pace[this.course]; return p ? p.n : null; }
  /* everything written down for this road: [{z, k, v, who}], corner by corner */
  get written() { const p = this.pace[this.course]; return !p ? [] : Object.keys(p.by).map(q => { const [z, k] = q.split(':').map(Number); return { z, k, v: p.by[q].v, who: p.by[q].who }; }).sort((a, b) => a.z - b.z || a.k - b.k); }
  wrote(x, news) { if (!x || !x.said || !x.said.length) return; const p = this.pace[this.course] = this.pace[this.course] || { n: [], by: {} }; p.n = x.n; const f = this.fell && this.fell.c === this.course ? this.fell.z : {}; for (const s of x.said) { const k = s.z + ':' + s.k, who = f[s.z] !== undefined ? f[s.z] : s.seat, was = p.by[k]; if (!s.v) delete p.by[k]; else p.by[k] = { who, r: this.run, v: s.v }; if (news) news.push({ z: s.z, k: s.k, v: s.v, who: (this.crew[who] || this.crew[0]).name, fell: f[s.z] !== undefined, was: was ? was.v : 0 }); } }
  job() { const f = this.fell && this.fell.c === this.course ? Object.keys(this.fell.z).map(Number) : []; return { pn: this.noting ? this.pn : null, study: this.noting ? 1 : 0, focus: f, roads: this.elsewhere(), strange: this.strange(), hands: this.hands.map(S.dec), crew: this.crew.map(c => ({ w: c.w, s: c.s, a: c.a, seat: c.seat, id: c.id, m: c.m })), car: this.car(), course: this.def, senses: this.senses(), praise: this.best, gens: this.gens, pop: this.curious ? 34 : 40, dare: this.curious ? this.dare && this.dare.c === this.course ? { id: this.dare.id, g: this.dare.g, seat: this.dare.seat, P: this.dare.P.map(S.dec) } : {} : null, memory: (this.run - (this.marks.length ? this.marks[this.marks.length - 1].r : -99) < 9 ? this.recall() : []).concat(this.hands.slice(0, 1).map(h => ({ w: S.dec(h), seat: 0 }))) /* what the hands have learned elsewhere has to prove itself here too */, wild: this.wild ? 1.8 : this.stuck() ? 1.35 : 1, seed: this.R() * 1e9 | 0 }; }
  /* first things first: on a new road they learn the way round before anybody counts slides, and if nearly everybody ends in the wall they go back to that */
  get best() { return this.road.on && this.praise.points > 0 ? ROAD : this.praise; }
  roadCheck(D) { const o = this.road; if (o.c !== this.course) this.newRoad(); const h = D.filter(d => d.why === 'time').length / D.length; o.h.push(h); if (o.h.length > 3) o.h.shift(); o.n++; const m = o.h.reduce((a, b) => a + b, 0) / o.h.length; this.homeRate = m; if (!(this.praise.points > 0)) return ''; if (o.on) { if (h >= .7 && o.n > 1 || o.n > 4) { o.on = 0; o.at = this.run; o.h = []; for (const c of this.crew) c.a = 0; return 'know'; } } else if (o.h.length > 2 && m < .34 && this.run - o.at > 12) { o.on = 1; o.n = 0; for (const c of this.crew) c.a = 0; return 'back'; } return ''; }
  newRoad() { const k = this.course, seen = this.hist.some(h => h.c === k); this.road = { c: k, on: seen || k === 0 && this.season < 2 ? 0 : 1, n: 0, h: [], at: -99 }; }
  /* once they can slide, somebody is always trying to find a better way */
  get curious() { return this.praise.points > 0 && !this.road.on && this.run > 5; }
  tried(x, news) { if (x && x.hands) { this.hands = x.hands.map(S.enc); if (x.knack !== null && x.knack !== undefined) { const o = this.knack; this.knack = o ? { v: o.v * .85 + x.knack * .15, n: o.n + 1 } : { v: x.knack, n: 1 }; } } if (!x || !x.dare) return; const nm = s => (this.crew[s] || this.crew[0]).name; for (const t of x.tried || []) { const o = { id: t.id, who: nm(t.seat), ok: t.ok, by: Math.round((t.by - 1) * 100), r: this.run, c: this.course }; this.ideas.push(o); if (t.ok && news) news.push(o); } if (this.ideas.length > 12) this.ideas = this.ideas.slice(-12); const d = x.dare; this.dare = { id: d.id, g: d.g, seat: d.seat, c: this.course, P: d.P.map(S.enc) };
    // and you can watch it: the weakest driver of the crew takes the new idea out on the road
    for (const c of this.crew) delete c.try; if (d.g > 7 && this.crew.length > 7) { const c = this.crew.reduce((a, b) => b.s < a.s ? b : a); c.w = d.P[0].slice(); c.id = ++this.nid; c.a = 0; c.s = 0; c.try = d.id; c.from = d.seat; } }
  /* the run is over. D: one Driver per crew member, P: what practice came up with (or null). who drives what next? */
  endRun(D, P, fast, x) {
    this.run++; if (this.wild) this.wild--; const r = { D, fast: fast || 0, pts: 0, news: [], got: [] }; r.zig = r.halt = 0; r.fresh = []; for (const d of D) { r.pts += d.pts; r.zig += d.zigLost || 0; r.halt += d.stopLost || 0; } r.tyres = this.rubber(D, r.pts); this.money = Math.max(0, this.money - r.tyres); this.eaten += r.tyres; r.blown = D.filter(d => d.why === 'engine').length; r.fix = Math.min(this.money, this.repair(D, r.pts)); this.money -= r.fix;
    this.crew.forEach((c, i) => { const d = D[i], v = d.praise(this.best); c.s = c.a ? c.s * .5 + v * .5 : v; c.a++; c.runs++; c.last = d.pts; if (d.pts > c.best) c.best = d.pts; const e = (k, x) => c.st[k] = k === 'pts' && c.st.pts === undefined ? x : (c.st[k] || 0) + (x - (c.st[k] || 0)) * (k === 'pts' ? .34 : .15); e('hb', d.hb / Math.max(1, d.t)); e('dr', d.dt / Math.max(1, d.t)); e('kmh', d.best / Math.max(1, d.t) * 3.6); e('out', d.why === 'time' ? 0 : 1); e('pts', d.pts); e('zig', d.zigs || 0); e('stop', d.stops || 0); e('near', d.near < 9 ? 1 : 0); this.stat.links += d.links; this.stat.best = Math.max(this.stat.best, d.top); this.stat.bank = Math.max(this.stat.bank, d.bigBank); e('hot', d.cook + (d.why === 'engine' ? 1 : 0)); if (d.why === 'engine') this.stat.blown = (this.stat.blown || 0) + 1; if (d.why === 'wall') this.stat.crashes++; this.stat.slide += d.dt; });
    this.hist.push({ p: Math.round(r.pts / D.length * 10) / 10, c: this.course, d: Math.round(D.reduce((a, d) => a + d.dt / Math.max(1, d.t), 0) / D.length * 100) }); if (this.hist.length > 400) this.hist.shift();
    // goals
    const G = GOALS[this.course] || [], g = this.goals[this.course] || (this.goals[this.course] = {}); for (const q of G) { const v = q.of(r, this) || 0, n = this.need(q); g[q.id + '_b'] = Math.max(g[q.id + '_b'] || 0, v); if (!g[q.id] && v >= n) { g[q.id] = 1; r.got.push(q); } } if (this.course === this.top && G.every(q => g[q.id])) { if (this.top < COURSES.length - 1) { this.top++; r.open = this.top; if (this.top === 6) { this.done = true; r.half = true; } } }
    if (r.got.length && G.every(q => g[q.id])) r.rival = this.course;
    r.won = []; if (this.betsOn) for (const b of this.bet()) if (!this.bets[b.id] && this.suits(b) && (b.of(r) || 0) >= this.betNeed(b)) { this.bets[b.id] = this.run; this.money += b.pay; this.total += b.pay; r.won.push(b); if (this.trial && this.trial.id === b.id) r.back = true; }
    r.adapt = this.adapting(r.pts / D.length);
    r.road = this.roadCheck(D);
    // brains: practice results and the run you saw count together
    let N; if (P) { for (const p of P) { const c = p.id && this.crew.find(c => c.id === p.id); if (c) p.s = p.s * .6 + c.s * .4; } N = P.sort((a, b) => b.s - a.s); this.hidden += x && x.n || this.gens; } else { N = this.crew.map(c => ({ w: c.w, s: c.s, a: c.a, seat: c.seat, id: c.id })).sort((a, b) => b.s - a.s); N = S.breed(N, this.crew.length, this.senses(), this.R, this.wild ? 1.8 : 1); }
    this.seatAll(N, r.news); this.tried(x, r.fresh); r.wrote = []; if (x) this.wrote(x.pace, r.wrote); { const z = {}; D.forEach((d, i) => { if ((d.why === 'wall' || d.why === 'stall') && d.T && d.T.sec) z[d.T.sec[d.ci]] = i; }); this.fell = { c: this.course, z }; } if (r.back) this.undoBet();
    return r;
  }
  seatAll(N, news) {
    // the best brains stay, whoever drove them. who still has one of their own family keeps it, the others copy a better driver
    const n = this.crew.length, top = N.slice(0, n), free = top.slice(), left = [], give = (c, b) => { free.splice(free.indexOf(b), 1); if (b.seat !== c.seat) { c.from = b.seat; news.push([c.seat, b.seat]); } if (!b.id || b.id !== c.id) { c.w = b.w; c.id = ++this.nid; } c.s = b.s; c.a = b.a; c.m = b.m; };
    for (const c of this.crew) { const b = free.find(b => b.seat === c.seat); if (b) give(c, b); else left.push(c); } for (const c of left) give(c, free[0]);
  }
  /* ---- the end of a season: a festival, then a new crew ---- */
  get festOpen() { return this.done || this.top >= 6; }
  /* the three toughest crews you met this year come to the festival, the best one last */
  festRivals() { const a = []; for (let k = 9; k >= 0 && a.length < 3; k--) if (this.met(k)) a.push(k); for (let k = 5; k >= 0 && a.length < 3; k--) if (!a.includes(k)) a.push(k); return a.sort((x, y) => x - y); }
  /* who is waiting on this course, or in this round of the festival */
  foe() { if (this.course !== FEST) return this.course; if (!this.fest.list) this.fest.list = this.festRivals(); return this.fest.list[Math.min(2, this.fest.r)]; }
  festEnd(k, won) { const f = this.fest, r = { k, won, pay: 0, first: false, fest: true, round: f.r }; if (won) { f.r++; r.first = true; r.pay = [1500000, 2500000, 4000000][Math.min(2, f.r - 1)] / 10; this.money += r.pay; this.total += r.pay; if (f.r >= 3) { f.won = true; r.champ = true; } } else { f.lost++; f.at = this.run; } return r; }
  /* the same rivals, but they've had time to practise: on this road, in this weather, and with whoever they could hire from your last crew */
  gangKey(k) { return this.course === FEST ? 'f' + k : '' + k; }
  rival(k) { const v = rival(k), g = this.gang[this.gangKey(k)]; if (this.tw.length || this.course === FEST) { const d = this.def; if (d.surf === 'snow') { v.fit.rear = 'r6'; v.fit.front = 'f5'; } else if (d.wet && !d.surf && k > 0) { v.fit.rear = 'r5'; v.fit.front = 'f4'; } else if (this.course === FEST && !d.surf) { if (v.fit.rear > 'r4') v.fit.rear = 'r3'; if (v.fit.front > 'f3') v.fit.front = 'f2'; if (v.fit.susp === 'u3') v.fit.susp = 'u2'; } v.car = carOf(v.fit); if (d.fog) v.B.far *= .6; } if (this.course === FEST) { const w = festBrain(k); if (w) { v.w = S.dec(w.w); v.avg = w.e; } } if (g && g.w) { v.w = S.dec(g.w[0]); v.avg = g.e; const o = g.seat >= 100 && this.old[g.seat - 100]; if (o) v.hired = o.name; } return v; }
  /* how good they want to be before they're happy */
  aim(k) { const y = 1 + .1 * (this.season - 1), b = this.tw.reduce((a, n) => a * TWISTS[n].bank, 1); return (this.course === FEST ? FESTAVG[k] * (1 + .06 * this.fest.r) : rival(k).avg) * y * b; }
  /* a few rounds of practice for the rivals of this course, while you do your own. null when they have nothing to do */
  gangJob() { const c = this.course; if (this.season < 2 && c !== FEST) return null; const k = this.foe(), key = this.gangKey(k), g = this.gang[key]; if (c === FEST ? this.fest.won : this.beaten(k)) return null; if (g && (g.g >= 110 || g.e >= this.aim(k))) return null;
    const v = this.rival(k), P = g && g.w ? g.w.map((w, i) => ({ w: S.dec(w), s: 0, a: 0, seat: i ? g.seats[i] : g.seat, id: 0 })) : [{ w: v.w, s: 0, a: 0, seat: 0, id: 0 }, ...this.old.map((o, i) => ({ w: S.dec(o.w), s: 0, a: 0, seat: 100 + i, id: 0 }))];
    return { key, k, gens: 5, job: { crew: P, car: v.car, course: this.def, senses: v.B, praise: Object.assign({}, S.SLIDE), gens: 5, pop: 36, wild: g && g.g > 40 ? 1.2 : 1, seed: this.R() * 1e9 | 0 }, secs: this.secs, aim: this.aim(k) }; }
  gangDone(key, r, gens) { const g = this.gang[key] || (this.gang[key] = { g: 0, e: 0 }); g.g += gens; if (r.e >= g.e * .97 || !g.w) { g.e = r.e; g.w = r.w; g.seat = r.seats[0]; g.seats = r.seats; } }
  /* what could next year bring? always two to choose from */
  nextYears() { const R = S.rng(this.seed * 31 + this.season * 977 | 0), one = Object.keys(TWISTS), used = this.past.map(p => p.tw.join()).concat(this.tw.join()), pairs = [['winter', 'back'], ['rain', 'back'], ['fog', 'back'], ['heat', 'back'], ['fog', 'rain'], ['winter', 'fog'], ['heat', 'fog']]; const pool = (this.season < 4 ? one.map(t => [t]) : pairs), fresh = pool.filter(t => !used.includes(t.join())), a = (fresh.length > 1 ? fresh : pool.filter(t => t.join() !== this.tw.join())).slice(), o = []; while (o.length < 2) o.push(a.splice(R() * a.length | 0, 1)[0]); return o; }
  keepable() { return PARTS.filter(p => p.cost && this.own[p.id] && !this.kept.includes(p.id)); }
  /* the season is over. seat: who stays as the coach, keep: parts that stay in the garage, tw: what next year is like */
  close(o) {
    if (this.trial) this.undoBet(); const c = this.crew[o.seat], b = this.crew.slice().sort((a, b) => (b.st.pts || 0) - (a.st.pts || 0)), n = this.season;
    const past = { season: n + 1, tw: o.tw.slice(), coach: { w: c.w.slice(), name: c.name, seat: c.seat, season: n, runs: c.runs, best: c.best }, kept: this.kept.concat(o.keep.filter(id => PART[id] && this.own[id] && !this.kept.includes(id)).slice(0, this.fest.won ? 2 : 1)), old: b.filter(x => x !== c).slice(0, 6).map(x => ({ w: S.enc(x.w), name: x.name })), past: this.past.concat({ n, tw: this.tw.slice(), time: this.time, runs: this.run, hidden: this.hidden, top: this.top, beat: RIVALS.filter((q, i) => this.beaten(i)).length, fest: this.fest.won, coach: c.name, best: this.stat.bank, links: this.stat.best }), ever: Object.assign({}, this.ever) };
    for (let k = 0; k < RIVALS.length; k++) if (this.beaten(k)) past.ever[k] = 1; return new Game(0, {}, past);
  }
  /* what being away is worth. money: a head start, never a shortcut, it stops growing after four hours. practice: about 13 runs' worth in four hours, 20 in ten */
  idle(sec) { const k = Math.min(1, sec / 14400); return { money: this.rate * 90 * k, rounds: Math.min(480, Math.round(Math.max(5, this.gens) * 20 * Math.sqrt(Math.min(1, sec / 36000)))), full: k === 1 }; }
  /* practice that happened while nobody was watching */
  absorb(P, n, x) { const news = []; P.sort((a, b) => b.s - a.s); this.seatAll(P, news); this.tried(x, null); if (x) this.wrote(x.pace, null); this.hidden += n; return news; }
  /* nobody gets stuck for good: after a while on a course what's left there slowly gets easier, down to half */
  get ease() { let n = 0; for (let i = this.hist.length - 1; i >= 0; i--) if (this.hist[i].c === this.course) n++; n = Math.max(0, n - (this.course > 1 ? 18 : 12)); return Math.max(.25, n > 25 ? .5 - .01 * (n - 25) : 1 - .02 * n); }
  /* what a goal is worth asking for this season: a bit more every year, and only what the weather allows */
  hard(q) { if (this.season < 2) return 1; if (GOALS[0].includes(q)) return q.id === 'lap' ? 1.5 : 1.7; /* with a coach the first car park is a warm-up */ const y = 1 + Math.min(.5, .08 * (this.season - 1)), t = { bank: 'bank', link: 'link', fast: 'fast' }[q.kind] || (q.of === bb ? 'bank' : q.u === 's' ? 'hold' : q.u ? 'fast' : /^Link/.test(q.t) ? 'link' : ''); return t ? this.tw.reduce((a, n) => a * TWISTS[n][t], t === 'bank' ? y * y : t === 'link' ? y : 1) : 1; }
  full(q) { if (q.half) return q.n; const v = q.n * this.hard(q); return v === q.n ? v : q.u === 's' ? Math.round(v * 2) / 2 : q.n >= 100 ? Math.round(v / 10) * 10 : q.n > 20 && !q.u ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v)); }
  betNeed(b) { const h = this.hard(b), v = b.n * Math.min(1, h); return v === b.n ? v : b.u === 's' ? Math.round(v * 2) / 2 : b.n >= 100 ? Math.round(v / 10) * 10 : Math.max(2, Math.round(v)); }
  betText(b) { return weather(numbered(b.t, b.n, this.betNeed(b)), this.tw); }
  need(q) { if (q.half) return Math.ceil(this.crew.length / 2 * this.ease); const v = this.full(q) * this.ease; return q.u === 's' ? Math.round(v * 10) / 10 : q.n >= 100 ? Math.ceil(v / 10) * 10 : Math.ceil(v); }
  text(q, k) { const d = this.goals[k] && this.goals[k][q.id]; const n = k !== this.course || d ? this.full(q) : this.need(q); let t = q.half && k === this.course && !d ? q.t.replace('half the crew', n + ' drivers') : q.half ? q.t : numbered(q.t, q.n, n); if (q.per) t = t.replace(/score [\d ]+ points/, `score ${sp(this.per(q))} points`); return weather(t, this.tw); }
  per(q) { return this.season < 2 ? q.per : Math.round(q.per * this.hard({ kind: 'bank' }) / 10) * 10; }
  pack() { const B = S.enc; const { rub, eaten, names, seed, money, total, course, top, run, time, lv, own, fit, adj, praise, goals, hist, marks, hidden, wild, log, done, nid, rate, stat, builds, bets, adapt, rec, duels, end, trial, season, tw, kept, old, past, ever, gang, fest, dare, ideas, road, owed, homes, hands, knack, pace, fell } = this; return { v: 1, rub, eaten, names, seed, money, total, course, top, run, time, lv, own, fit, adj, praise, goals, hist, marks, hidden, wild, log, done, nid, rate, stat, builds, bets, adapt, rec, duels, end, trial, season, tw, kept, old, past, ever, gang, fest, dare, ideas, road, owed, homes, hands, knack, pace, fell, eng: 1, coach: this.coach && Object.assign({}, this.coach, { w: B(this.coach.w) }), notes: this.notes.map(n => Object.assign({}, n, { w: n.w.map(q => ({ w: B(q.w), seat: q.seat })) })), first: { w: B(this.first.w), seat: this.first.seat }, crew: this.crew.map(c => Object.assign({}, c, { w: B(c.w) })) }; }
  static unpack(d) { if (!d || !Array.isArray(d.crew) || !d.crew.length) throw new Error('damaged save'); const U = S.dec; const nm = {}; for (const k in d.names || {}) { const n = clean(d.names[k]); if (n && NAMES[k]) nm[k] = n; } const g = new Game(d.seed, nm, { season: d.season || 1, tw: (d.tw || []).filter(t => TWISTS[t]) }); for (const k of Object.keys(d)) if (k in g && k !== 'crew' && k !== 'first' && k !== 'notes' && k !== 'names' && k !== 'lv' && k !== 'fit' && k !== 'own' && k !== 'coach' && k !== 'tw' && k !== 'season') g[k] = d[k]; if (d.coach) g.coach = Object.assign({}, d.coach, { w: U(d.coach.w) }); for (const k in g.duels) if (g.beaten(k)) g.ever[k] = 1; if (g.adj.b2 < 5) delete g.adj.b2; /* first version: this slot used to be brake balance */ if (g.adapt && !(g.adapt.base > 12)) g.adapt = null; Object.assign(g.lv, d.lv); if (g.done && g.top === 5) g.top = 6; /* finished before there was a second half */ Object.assign(g.own, d.own); for (const s in d.fit) if (PART[d.fit[s]]) g.fit[s] = d.fit[s]; g.first = { w: U(d.first.w), seat: d.first.seat }; g.notes = (d.notes || []).map(n => Object.assign({}, n, { w: n.w.map(q => ({ w: U(q.w), seat: q.seat })) })); g.crew = d.crew.map((c, i) => Object.assign({ st: {} }, c, { w: U(c.w), name: nm[i] || g.dfl(i) })); for (const c of g.crew) for (const v of c.w) if (!isFinite(v)) throw new Error('damaged save'); g.R = S.rng(d.seed + d.run * 7919 | 0); return g; }
}

/* ---- the skidpad, and why ------------------------------------------------------------------------- */
function pad(K, T) { T = T || { grip: 1 }; const k = S.fit(K, T), h = S.hold(k, 70), path = []; let best = null; for (const v0 of [13, 16, 10]) { const p = [], s = S.slideBy(k, h.g, v0, .45, p); if (!best || s > best.s) best = { s, p }; if (s > 3) break; } return { start: S.kick(k), hold: h.s, save: S.save(k), flick: S.flick(k), path: best.p, push: push(k) }; }
/* can the engine break the rear tyres loose? measured at 40 km/h in a normal corner, in kilos of push */
function push(K) {
  const m = K.m, pull = v => S.pull(K, v), v = 11, F = pull(v), Wr = m * 9.81 * K.a / (K.a + K.b) + m * 3 * K.cg / (K.a + K.b), dW = Math.min(Wr * .46, 5 * m * K.cg / K.tw * .52), lo = (Wr / 2 - dW) * K.muR, one = lo * 2, all = Wr * K.muR, need = one + (all - one) * K.diff; let u = 83; while (u > 3 && pull(u) < need) u -= .25;
  return { F: F / 9.81, need: need / 9.81, r: F / need, bal: K.muF / K.muR, upto: u * 3.6, at85: pull(23.6) / 9.81 };
}
function why(K0, K1, a, b, slot, T, kmh, left) {
  const surf = T && T.surf; if (slot === 'car') return `${K1.m < K0.m ? 'Lighter' : K1.m > K0.m ? 'Heavier' : 'Same weight'}: ${Math.round(K1.m)} kg. The wheels stand ${(K1.a + K1.b).toFixed(1)} m apart instead of ${(K0.a + K0.b).toFixed(1)}. It takes ${b.flick.toFixed(2)} s to swing from one side to the other, before it was ${a.flick.toFixed(2)}.`;
  if ((slot === 'rear' || slot === 'front') && surf) { const q = S.SURF[surf], e = slot === 'rear' ? 'R' : 'F', g = K => K['mu' + e] * q.g * (K[q.key + e] || 1), u = g(K1), v = g(K0), n = { ice: 'the ice', gravel: 'gravel', stone: 'cobbles' }[surf]; return `On ${n} these hold ${Math.round(u * 100)} kg for every 100 kg that presses on them${Math.abs(u - v) < .01 ? '' : `, before it was ${Math.round(v * 100)}`}. On a good dry road it would be ${Math.round(K1['mu' + e] * 100)}.`; }
  const p = b.push, kg = v => Math.round(v / 10) * 10, U = Math.round(p.upto / 5) * 5, U0 = Math.round(a.push.upto / 5) * 5, open = K1.diff < .3;
  if (slot === 'rear' || slot === 'engine' || slot === 'diff') {
    if (slot === 'diff' && U < 30 && U < U0 - 15) return `Both wheels have to let go together now, and this engine is too weak for that above ${U} km/h. A slide still starts if they throw the car in, but it wants more power.`;
    const T = U >= 250 ? 'This engine can spin these tyres at any speed.' : `This engine can spin these tyres up to ${U} km/h${U === U0 ? '' : `, before it was ${U0 >= 250 ? 'any speed' : U0}`}.`;
    if (b.start < .5) return `${T} ${open ? 'And with an open diff only the light wheel spins. The heavy one keeps gripping and holds the car straight.' : 'That isn’t enough for the throttle to start a slide.'}`;
    if (slot === 'diff' && a.push.need < p.need) return `${K1.diff > .85 ? 'Both wheels are locked together, so they let go together and a slide keeps going. In tight, slow corners the car would rather go straight on.' : 'Both wheels share the work, and the car still turns in.'}`;
    if (b.hold < a.hold - .6 && slot === 'rear' && K1.muR > K0.muR) return `${T} It still starts a slide, but the extra grip pulls it straight again sooner.`;
    if (p.r > 2.4 && K1.muR < 1) return `${T} It slides at once, and spins round just as easily.`;
    if (slot === 'engine' && K1.kw < K0.kw) return `${T} Less to spin with, but calmer.`;
    if (slot === 'engine' && a.push.r >= 1.4 && b.hold - a.hold < .8) return `${T} On a slow course you’ll hardly notice. On a fast one it’s everything.`;
    return T;
  }
  if (slot === 'front') return p.bal > 1.08 ? 'Now the front grips more than the rear. It turns in hard and wants to swap ends.' : p.bal < .9 ? 'The rear still grips more than the front, so it runs wide before it slides.' : 'Front and rear grip match well.';
  if (slot === 'steer') return `The front wheels turn ${Math.round(K1.lock * 57.3)}° instead of ${Math.round(K0.lock * 57.3)}°. That’s how far a slide can go and still be caught.`;
  if (slot === 'hand') return K1.hand > .9 ? 'It locks the rear wheels completely.' : 'It slows the rear wheels, but doesn’t quite lock them.';
  if (slot === 'susp') return `The weight takes ${Math.round(K1.sus * 1000)} ms to move across, instead of ${Math.round(K0.sus * 1000)}.`;
  if (slot === 'weight') return `${Math.abs(Math.round(K0.m - K1.m))} kg ${K1.m < K0.m ? 'lighter' : 'heavier'}. The rear tyres now let go at ${kg(p.need)} kg of push, before it was ${kg(a.push.need)}.`;
  if (slot === 'brake') return `Second gear now pulls hardest at ${Math.round(K1.gear * 3.6)} km/h, before it was ${Math.round(K0.gear * 3.6)}. ${tops(K1)} At 40 km/h it pushes with ${kg(p.F)} kg instead of ${kg(a.push.F)}, at 85 km/h with ${kg(p.at85)} instead of ${kg(a.push.at85)}.${kmh ? ` Your crew averages ${Math.round(kmh)} km/h here.` : ''}`;
  if (slot === 'clutch') return `A gear change takes ${K1.shift.toFixed(2)} s, before it was ${K0.shift.toFixed(2)}. A kick throws ${K1.clu > K0.clu ? 'more' : 'less'} at the rear tyres.${left ? '' : ' Your crew doesn’t use the clutch yet: that’s Left foot, in School.'}`;
  return '';
}
const tops = K => { const v = [0, 1, 2, 3].map(g => Math.round(S.red(K, g) * 3.6 / 5) * 5); return `The gears run out at ${v[0]}, ${v[1]}, ${v[2]} and ${v[3]} km/h.`; };
/* who are they? only from what they really do */
function trait(c, crew) { const m = k => crew.reduce((a, x) => a + (x.st[k] || 0), 0) / crew.length, s = c.st; if (c.runs < 6) return 'Still finding the pedals'; const L = [[s.out > .3 ? (s.out - m('out')) * 2.2 : 0, 'Finds every wall'], [s.out < .25 ? (m('out') - s.out) * 2 : 0, 'Always brings the car home'], [(s.dr - m('dr')) * 3.5, 'Would rather go sideways'], [(m('dr') - s.dr) * 3, 'Prefers driving straight'], [(s.hb - m('hb')) * 3.5, 'Lives on the handbrake'], [((s.hot || 0) - m('hot')) * 1.6, 'Loves the red line'], [((s.stop || 0) - m('stop')) * .8 + ((s.stop || 0) > 1.2 ? .2 : 0), 'Stops to think in every corner'], [(s.kmh - m('kmh')) / 14, 'Always in a hurry'], [(m('kmh') - s.kmh) / 14, 'Takes it slowly'], [((s.pts || 0) - m('pts')) / (m('pts') + 20) * 1.1, 'The judges’ favourite'], [(s.zig || 0) > .8 ? ((s.zig || 0) - m('zig')) * .8 : 0, 'Can’t stop zigzagging'], [((s.near || 0) - m('near')) * 1.5, 'Shaves the walls']].sort((a, b) => b[0] - a[0])[0]; return L[0] > .22 ? L[1] : 'Steady hands'; }
const IDEA = { fast: 'to drive faster', flow: 'to keep every slide rolling', angle: 'to slide at bigger angles', marks: 'to hit every zone and cone', chain: 'to link more corners', wild: 'something nobody understands yet', fresh: 'to forget half of it and start again' };
const Rules = { inWords, IDEA, label, RIVALS, rival, carOf, sensesOf, BETS, SLOTS, PARTS, PART, SKILLS, SKILL, GOALS, NAMES, COLORS, PRAC, CREW, FAR, NHS, FEST, TWISTS, defOf, Game, pad, push, why, trait, COURSES };
if (typeof module !== 'undefined' && module.exports) module.exports = Rules; else root.Rules = Rules;
})(typeof self !== 'undefined' ? self : this);
