import {STAR} from './data.js';
const num = n => String(+n.toFixed(2));
const percent = n => num(100*n) + '%';

export function ability(u) {
  const a = u.d.ab;
  return a.name ? '<p><b>'+a.name+'</b> · '+(a.txt||'').replaceAll('{p}', num((a.p || 0)*STAR.ab[u.star]))+'</p>' : '';
}

// These values are measured before target-specific modifiers, buffs, crit rolls and shields.
export function metrics(u) {
  const through = 100 / (100+Math.max(0,u.arm));
  return [
    ['Health',num(u.maxhp)],['Shield',num(u.shield)],
    ['Attack',num(u.atk*u.atkMul*u.dmgMul)],['Attacks / sec',num(u.as*u.asMul)],
    ['Range',u.range+(u.range===1?' tile':' tiles')],['Critical ×2',percent(Math.min(1,u.crit))],
    ['Splash',percent(u.splash)],['Dodge',percent(Math.min(1,u.dodge))],
    ['Armour',num(u.arm)],['Attack block',percent(1-through)],
    ['Magic ward',percent(1-u.abTaken)],['Power block',percent(1-through*u.abTaken)],
    ['Power damage',percent(u.abMul*u.dmgMul)],['Starting power',num(Math.min(u.mana,u.maxMana))+' / '+u.maxMana],
    ['Per attack','+'+num(10*u.manaMul)],['When hit','+'+num(4*u.manaMul)],
    ['Attack steal',percent(u.steal)],['All leech',percent(u.leech)],
    ['Heal / sec',num(u.regen*u.maxhp)],['Revive',percent(u.revive)]
  ];
}

export function attributes(u, before=null, field=false, expanded=false) {
  const base = before && metrics(before);
  const rows = metrics(u).map(([label,val],i)=>{
    const changed = base && base[i][1] !== val;
    return '<div'+(changed?' class="delta"':'')+'><dt>'+label+'</dt><dd>'+
      (changed?'<small>'+base[i][1]+' → </small>':'')+val+'</dd></div>';
  });
  return '<details class="attributes"'+(expanded?' open':'')+'><summary>Combat stats · '+(field?'formation':'individual')+'</summary>'+
    '<dl>'+rows.join('')+'</dl><p>Armour reduces attacks and powers. Magic ward reduces the remaining power damage. Poison bypasses both.</p>'+
    '<p>'+(field?'Includes your opening formation and equipment.':'Before formation bonuses.')+' Opponents and temporary effects can change these values.</p></details>';
}
