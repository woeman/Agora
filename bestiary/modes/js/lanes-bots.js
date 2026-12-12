// =====================================================================
// AGORA · BESTIARY · THREE LANES — the bots. Each bot creature has a role (top, mid, bot, a second bot, or the
// jungler who clears the Wilds) and a small state machine: walk to its lane, keep behind its own Swarm, strike
// what comes into reach, use its skills when they are ready and something worth hitting is near, fall back to
// the fountain under about 30% health and come back. Bots only press a Watchtower when their Swarm covers them.
//
// A bot answers with the same intent a player's thumbs or keys make ({mx, mz, moveTo, target, attack, skills,
// recall}), so the arena treats every creature alike — and a future online player is just another intent source.
// `A` is the arena's helper kit (distances, lanes, towers); see API in lanes.js.
// =====================================================================

export const blank = () => ({mx: 0, mz: 0, moveTo: null, target: null, attack: false, skills: [false, false, false], recall: false, dir: null});
export const LANE_OF = {top: 0, mid: 1, bot: 2, bot2: 2, jungle: 1};

export function makeAI(role, easy) {
  return {role, lane: LANE_OF[role], mode: role === 'jungle' ? 'jungle' : 'lane', easy, flee: easy ? .4 : .3, next: 0, keep: null,
    ox: (Math.random() - .5) * 2.2, oz: (Math.random() - .5) * 2.2};
}

// Called every arena tick; thinks a few times a second and holds its last plan in between.
export function botIntent(G, h, A) {
  const ai = h.ai;
  if (G.t < ai.next && ai.keep) return ai.keep;
  ai.next = G.t + (ai.easy ? .6 : .25);
  const I = think(G, h, A, ai);
  ai.keep = {...I, skills: [false, false, false], recall: false, dir: null};   // skills and recall fire once
  return I;
}

function think(G, h, A, ai) {
  const I = blank(), hp = h.hp / h.maxhp, F = A.fountain(h.team);
  if (h.recallT > 0) return I;                                    // channelling the recall: hold still
  if (ai.mode === 'retreat') {
    if (A.atFountain(h) && hp > .92) ai.mode = ai.role === 'jungle' ? 'jungle' : 'lane';
    else {
      const near = A.foes(h, 8), dF = Math.hypot(h.x - F.x, h.z - F.z);
      if (!near.length && dF > 14) { I.recall = true; return I; }
      if (near.some(e => e.kind === 'hero')) {
        if (h.cds[1] <= 0) { I.skills[1] = true; I.dir = {x: F.x - h.x, z: F.z - h.z}; }
        if (h.lvl >= 4 && h.cds[2] <= 0 && ['deathless', 'trickster', 'guardian'].includes(h.d.kinds[0])) I.skills[2] = true;
      }
      I.moveTo = {x: F.x, z: F.z}; return I;
    }
  }
  if (hp < ai.flee) { ai.mode = 'retreat'; I.moveTo = {x: F.x, z: F.z}; return I; }
  // the team has called for the Ancient
  const anc = G.ancient;
  if (G.call[h.team] > G.t && anc.alive && hp > .5) {
    const foe = A.foes(h, 7).find(e => e.kind === 'hero');
    if (foe) return engage(G, h, A, I, foe, ai);
    if (A.dist(h, anc) < 9) return engage(G, h, A, I, anc, ai);
    I.moveTo = {x: anc.hx + (h.team ? 2 : -2), z: anc.hz + (h.team ? -2 : 2)}; return I;
  }
  if (ai.role === 'jungle') return jungle(G, h, A, ai, I);
  return lane(G, h, A, ai, I, ai.lane);
}

// the jungler: clear the nearest camp (its own side first), and pounce on a weak rival who wanders close
function jungle(G, h, A, ai, I) {
  const prey = G.heroes.find(e => e.alive && e.team !== h.team && A.seen(e, h) && e.hp / e.maxhp < .45 && A.dist(h, e) < 13 && !A.underFoeTower(e, h.team));
  if (prey && h.hp / h.maxhp > .5) return engage(G, h, A, I, prey, ai);
  const foe = A.foes(h, 6).find(e => e.kind === 'hero');
  if (foe) return engage(G, h, A, I, foe, ai);
  const camps = G.wilds.filter(w => w.alive && !w.big).sort((a, b) => cost(h, a, A) - cost(h, b, A));
  const c = camps[0];
  if (!c) return lane(G, h, A, ai, I, 1);
  if (A.dist(h, c) < 6.5) return engage(G, h, A, I, c, ai);
  I.moveTo = {x: c.hx, z: c.hz}; return I;
}
const cost = (h, w, A) => A.dist(h, w) + (A.sideOf(w) !== h.team ? 9 : 0);

// a laner: stand just behind the foremost of our Swarm, never inside a bare rival tower's reach
function lane(G, h, A, ai, I, L) {
  const front = A.front(h.team, L), tw = A.nextFoeStruct(h.team, L);
  const covered = tw && A.covered(tw.e, h.team);
  let hold = front != null ? front - 1.8 : A.ownTowerS(h.team, L) + 1.5;
  if (tw && !covered) hold = Math.min(hold, tw.s - tw.e.rng - 2.5);
  hold = Math.max(hold, 3);
  const t = choose(G, h, A, covered);
  if (t) return engage(G, h, A, I, t, ai);
  const [x, z] = A.lanePoint(h.team, L, hold);
  I.moveTo = {x: x + ai.ox, z: z + ai.oz};
  return I;
}

// what is worth hitting from here: weak rival creatures first, then last hits on the Swarm, towers only with cover
function choose(G, h, A, covered) {
  let best = null, bs = 1e9; const R = h.rng + 4.5, hp = h.hp / h.maxhp;
  for (const e of A.foes(h, R + 2)) {
    const d = A.dist(h, e) - e.r; if (d > R) continue;
    const struct = e.kind === 'tower' || e.kind === 'core';
    if (struct && (!covered || A.warded(e))) continue;
    if (!struct && !covered && A.underFoeTower(e, h.team) && !(e.kind === 'hero' && e.hp / e.maxhp < .2 && hp > .6)) continue;
    let s = d;
    if (e.kind === 'hero') s -= (hp > e.hp / e.maxhp ? 3 : .5) + (e.hp / e.maxhp < .3 ? 3 : 0);
    if (e.kind === 'swarm' && e.hp < h.atk * 1.2) s -= 1.5;
    if (struct) s += 1;
    if (s < bs) { bs = s; best = e; }
  }
  return best;
}

function engage(G, h, A, I, t, ai) {
  I.target = t.id; I.attack = true;
  if (!ai.easy || Math.random() < .5) useSkills(G, h, A, I, t);
  return I;
}

function useSkills(G, h, A, I, t) {
  const hp = h.hp / h.maxhp, d = A.dist(h, t), fam = h.pw.fam, foeHero = t.kind === 'hero', big = t.kind === 'wild';
  const crowd = A.foesAround(t, 3.2, h.team).length;
  if (h.cds[0] <= 0) {
    if ((fam === 'hurt' && d < 6 && (foeHero || big || Math.random() < .12)) ||
        (fam === 'burst' && d < 6 && (foeHero || big || crowd >= 3)) ||
        (fam === 'mend' && (hp < .75 || A.allies(h, 7).some(a => a.hp / a.maxhp < .6))) ||
        (fam === 'rally' && d < h.rng + 2 && (foeHero || big || crowd >= 3))) I.skills[0] = true;
  }
  if (h.cds[1] <= 0 && foeHero && d > h.rng + 1 && d < 7 && t.hp / t.maxhp < .4 && hp > .5) { I.skills[1] = true; I.dir = {x: t.x - h.x, z: t.z - h.z}; }
  if (h.lvl >= 4 && h.cds[2] <= 0 && ((foeHero && d < 8) || t.big)) {
    const k = h.d.kinds[0];
    if (k === 'deathless' ? hp < .45 : k === 'trickster' ? (hp < .5 || t.hp / t.maxhp < .5) : true) I.skills[2] = true;
  }
}
