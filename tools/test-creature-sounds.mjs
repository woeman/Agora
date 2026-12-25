// node tools/test-creature-sounds.mjs
// Every creature has its own sounds, its file is there, a spell's landing meets the fight's contact, and the player
// (bestiary/js/creature-voices.js) stays silent when muted, falls back when it can't play, and never piles up voices.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SOUNDS} from '../bestiary/js/creature-sounds.js';
import {createVoices,meet,hasVoice} from '../bestiary/js/creature-voices.js';
import {RIGGED} from '../bestiary/js/roster.js';

const dir=new URL('../bestiary/sounds/',import.meta.url),rigged=[...RIGGED].filter(id=>!id.startsWith('ph-'));
const roster=rigged.filter(hasVoice),silent=rigged.filter(id=>!hasVoice(id));
assert(roster.length>=28,'a creature has lost its sounds');
if(silent.length)console.log('Still on the shared sounds: '+silent.join(', ')+'. Add them in tools/audio/creatures.');
const LONGEST={strike:.76,hit:.56,cast:2.11,death:2.11},PARTS=['strike0','strike1','hit0','hit1','cast','death'];
const files=new Set();let bytes=0;
for(const id of roster){
  const s=SOUNDS[id];
  const data=readFileSync(new URL(id+'.mp3',dir));bytes+=data.length;files.add(createHash('sha1').update(data).digest('hex'));
  let end=0;
  for(const part of PARTS){
    const [at,long]=s[part];
    assert(at>=end+.04,`${id} ${part} runs into the sound before it`);end=at+long;
    assert(long>.08 && long<=LONGEST[part.replace(/\d/,'')],`${id} ${part} lasts ${long}s`);
  }
  assert(s.lands>.2 && s.lands<s.cast[1],`${id}: its spell never lands`);
  assert(Math.abs(data.length*8/64000-end)<.4,`${id}: the file and the index disagree; run build.py`);
}
assert.equal(files.size,roster.length,'two creatures share a file');
assert(bytes<3.2e6,`the sounds weigh ${bytes} bytes`);
for(const f of readdirSync(dir))assert(SOUNDS[f.replace('.mp3','')],`${f} is not in the index`);

assert.deepEqual(meet(.6,.4),{offset:.6-.4,wait:0});assert.deepEqual(meet(.4,.6),{offset:0,wait:.6-.4});

// a stand-in for the browser's audio
const started=[];let state='running',vol=1,clock=10;
const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
const node=o=>({connect(x){return x},disconnect(){},...o});
const ctx={get currentTime(){return clock},get state(){return state},destination:node(),
  decodeAudioData:async()=>({}),createGain:()=>node({gain:param()}),createStereoPanner:()=>node({pan:param()}),
  createDynamicsCompressor:()=>node({threshold:param(),ratio:param(),attack:param(),release:param()}),
  createBufferSource(){const n=node({playbackRate:param(),start(at,from){n.at=at;n.from=from;started.push(n)},stop(at){n.end=at}});return n}};
let fetched=0;
globalThis.fetch=async url=>{fetched++;return {ok:!url.includes('peri'),arrayBuffer:async()=>new ArrayBuffer(8)}};
const settle=()=>new Promise(r=>setTimeout(r,20));
const v=createVoices({context:()=>ctx,level:()=>vol});
assert.equal(v.play('roc','strike'),false,'a sound that is not loaded falls back');
v.ready(['roc','roc','djinn','minotaur']);await settle();
assert.equal(fetched,2,'each file is fetched once');
assert.equal(v.play('minotaur','hit'),false);assert(!hasVoice('minotaur'));
assert.equal(v.play('roc','strike'),true);assert.equal(started.length,1);
v.play('roc','strike');assert.equal(started.length,1,'the same blow does not double');
for(const contact of [.33,.6,1.2]){ // the landing is heard at the contact, whatever the fight's timing
  clock+=5;v.play('djinn','cast',{contact});
  const n=started.at(-1),rate=n.playbackRate.value;
  assert(Math.abs(n.at+(SOUNDS.djinn.cast[0]+SOUNDS.djinn.lands-n.from)/rate-(clock+contact))<.002,'spell off its mark at '+contact);
}
clock+=5;v.hush();const before=started.length;
v.ready(roster);await settle();
for(const id of roster)v.play(id,'hit');
assert.equal(v.sounding,7,'hits give way in a crowd');
for(const id of roster)v.play(id,'strike');
assert.equal(v.sounding,14,'too many at once: '+v.sounding);
v.play('roc','death');assert(v.sounding<=14);assert(started.at(-1).from===SOUNDS.roc.death[0],'a death is always heard');
assert.equal(v.loaded('peri'),false);
vol=0;clock+=5;const quiet=started.length;assert.equal(v.play('roc','death'),true);assert.equal(started.length,quiet,'muted is silent');
vol=1;state='suspended';assert.equal(v.play('roc','death'),false);
console.log(`Creature sounds: ${roster.length} creatures, ${roster.length*PARTS.length} sounds, ${(bytes/1e6).toFixed(2)} MB, on the mark, at most 14 at once.`);
