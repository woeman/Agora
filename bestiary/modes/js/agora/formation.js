// Evaluate a field change without touching the player's units, pool or random stream.
import * as R from './rules.js';
import {TRAITS,byId} from '../../../js/data.js';
import {COLS,HALF,ROWS,tierOf,traitCounts} from '../../../js/sim.js';
import {emblem} from '../../../js/synergies.js';

export const squareName=(c,r,top=HALF)=>String.fromCharCode(65+c)+(r-top+1);
export function tierChanges(before,after) {
  const start=traitCounts(before), end=traitCounts(after);
  const changes=[];
  for (const k of new Set([...Object.keys(start),...Object.keys(end)])) {
    const a=tierOf(k,start[k]||0), b=tierOf(k,end[k]||0);
    if(a===b) continue;
    const T=TRAITS[k];
    changes.push({k, gain:b>a, name:T.name, from:T.th[a-1]||0, to:T.th[b-1]||0});
  }
  return changes.sort((a,b)=>Number(b.gain)-Number(a.gain));
}

export function previewMove(G,uid,c,r){
  const p=R.you(G), {u,there,reason}=R.placementAt(G,uid,c,r);
  if(reason) return {reason,changes:[]};
  if(p.board.includes(u))return {there,changes:[]};
  const after=p.board.filter(x=>x!==there).concat(u);
  return {there,changes:tierChanges(p.board,after)};
}

// Prefer the middle of the creature’s natural row.
function openSquares(G,ideal) {
  const p=R.you(G);
  const empty=[];
  for(let r=R.frontRow(G);r<ROWS;r++)for(let c=0;c<COLS;c++){
    if(R.solidAt(G,p,c,r) || p.board.some(x=>x.r===r && x.c===c))continue;
    empty.push({c,r,score:Math.abs(ideal-r)*COLS+Math.abs((COLS-1)/2-c)});
  }
  return empty.sort((a,b)=>a.score-b.score);
}
export function canField(G,u) {
  const cell=openSquares(G,R.frontRow(G))[0];
  return !!cell && !R.placementAt(G,u.uid,cell.c,cell.r).reason;
}
// Ask the same rule as a real placement about dragon slots and capacity.
export function destinations(G,uid){
  const p=R.you(G), u=p.bench.find(u=>u.uid===uid);
  if(!u)return [];
  const range=byId[u.cid].range, ideal=range>=3?ROWS-1:range===2?ROWS-2:R.frontRow(G);
  const first=openSquares(G,ideal)[0];
  return [first,...p.board].filter(Boolean).map(({c,r})=>({c,r,...previewMove(G,uid,c,r)}));
}

export function describeChanges(changes){
  return changes.map(x=>(x.gain?'+':'−')+x.name+(x.to?' '+x.to:'')).join(' · ');
}

export function changeList(changes){
  if(!changes.length)return '<span class="steady">No tier changes</span>';
  return changes.map(({k,gain,from,to,name})=>
    `<span class="shift ${gain?'rise':'fall'}">${emblem(k)}<span>${name}</span><b>${from||'Off'} → ${to||'Off'}</b></span>`
  ).join('');
}

export function moveOptions(G,uid){
  const p=R.you(G), u=p.bench.find(u=>u.uid===uid);
  if(!u)return '';
  const options=destinations(G,uid);
  return `<section class="moves"><h2>Field ${byId[u.cid].name}</h2>
    <p>Choose a square to place this creature. A swap sends the current occupant to your bench.</p>
    ${options.map(({c,r,there,reason,changes})=>{
      const occupant=there || p.board.find(x=>x.r===r && x.c===c);
      const label=occupant?'Swap with '+byId[occupant.cid].name+' '+'★'.repeat(occupant.star):'Empty square';
      return `<button type="button" data-move="${c},${r}" ${reason?'disabled':''}>
        <strong>${squareName(c,r,R.frontRow(G))} · ${label}</strong>
        ${reason?'<span>'+reason+'</span>':changeList(changes)}</button>`;
    }).join('')}</section>`;
}
