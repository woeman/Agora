// The ranks of one champion are separate model files, and most of the pictures in them are the same pictures again.
// Some are even shared between champions. Each file used to decode and upload its own copies: 40% of all the picture
// memory in the models (measured Dec 25). Here every picture is known by a fingerprint of its bytes, so the board
// decodes it once and keeps one copy on the graphics card, whichever models use it.
import * as T from 'three';
import {freeJoined} from './joined-parts.js';

// Everything about a texture that changes how it is read. Two that agree on all of it can be one texture.
const READ=['wrapS','wrapT','magFilter','minFilter','anisotropy','colorSpace','channel','flipY','generateMipmaps',
  'premultiplyAlpha','unpackAlignment','rotation'];
const sameRead=t=>t.source.uuid+READ.map(k=>t[k])+[t.offset,t.repeat,t.center].map(v=>v.x+'/'+v.y);

async function fingerprint(bytes){
  return Array.from(new Uint32Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(36)).join('.');
}
// A new texture over a picture that may already be on the graphics card. Texture.clone and needsUpdate would mark the
// picture itself as changed and send it again.
function over({source,mimeType}){
  const t=new T.Texture();t.source=source;t.version=1;t.userData.mimeType=mimeType;return t;
}

// Teach a GLTFLoader to share. What it loads carries a `kit`: the pictures and shapes the file brought, for retire() below.
export function sharePictures(loader){
  const pictures=new Map(),faces=new Map();  // fingerprint → decoded picture, reading → texture; both only while in use
  loader.register(parser=>{
    const load=parser.loadImageSource,mine=[],asked=new Map();
    async function picture(index,how){
      const def=parser.json.images[index],mark=await fingerprint(await parser.getDependency('bufferView',def.bufferView));
      let p=pictures.get(mark);
      if(!p){
        p={users:0,ready:load.call(parser,index,how).then(t=>({source:t.source,mimeType:def.mimeType}))};
        pictures.set(mark,p);
        p.ready.catch(()=>pictures.delete(mark));
      }
      p.users++;mine.push([mark,p]);
      return p.ready;
    }
    // Without a secure page there is no fingerprint: every file keeps its own pictures, as before.
    if(globalThis.crypto?.subtle)parser.loadImageSource=(index,how)=>{
      if(parser.json.images[index].bufferView===undefined)return load.call(parser,index,how);
      if(!asked.has(index))asked.set(index,picture(index,how));
      return asked.get(index).then(over);
    };
    return {name:'agora-shared-pictures',afterRoot(result){
      const used=new Set(),shapes=new Set();
      for(const scene of result.scenes)scene.traverse(o=>{
        if(o.geometry)shapes.add(o.geometry);
        for(const m of [o.material].flat())if(m)for(const [slot,t] of Object.entries(m)){
          if(!t?.isTexture)continue;
          const key=sameRead(t);
          if(!faces.has(key))faces.set(key,{texture:t,users:0});
          m[slot]=faces.get(key).texture;used.add(key);
        }
      });
      for(const key of used)faces.get(key).users++;
      result.kit={
        shapes,textures:[...used].map(key=>faces.get(key).texture),
        // The model is gone: free its shapes, and every picture no other model uses.
        release(){
          for(const g of shapes)g.dispose();
          for(const key of used){const f=faces.get(key);if(!--f.users){f.texture.dispose();faces.delete(key)}}
          for(const [mark,p] of mine)if(!--p.users && pictures.get(mark)===p)pictures.delete(mark);
        }
      };
    }};
  });
  return loader;
}

// A long match meets most of the bestiary at three ranks each, and every model used to stay for ever (up to 1.6 GB).
// Once the pictures pass ROOM, let go of the model that has gone unwanted for longest. Board.model stamps `wanted` each
// time a champion is asked for, and while you plan that is every one on the board, your bench, the shop and the
// rivals' armies. One goes at a time, only between fights, and never one that was wanted in the last three minutes: a
// champion that comes back later loads out of sight, as it did the first time.
const ROOM=420e6,ROOM_LITE=240e6,REST=180e3;
const weight=pictures=>{let n=0;for(const {data} of pictures)n+=(data?.width||0)*(data?.height||0)*16/3;return n}; // with mipmaps
export function retire(board,now=performance.now()){
  if(board.battle || board.pods || board.backstage?.busy)return null;
  const {models}=board,kept=new Set();
  for(const m of Object.values(models))for(const t of m.kit?.textures||[])kept.add(t.source);
  if(weight(kept)<=(board.lite?ROOM_LITE:ROOM))return null;
  const standing=new Set([...board.figs.values()].map(f=>f.modelKey));
  let oldest=null,since=now-REST;
  for(const [key,m] of Object.entries(models)){
    // A philosopher is asked for once and then sits there. An echo is only asked for by its owner's fights.
    if(m.state!=='ok' || !m.kit || key.startsWith('ph-') || standing.has(key))continue;
    const wanted=Math.max(m.wanted||0,models[key.replace(/-echo$/,'')]?.wanted||0);
    if(wanted<since){since=wanted;oldest=key}
  }
  if(!oldest)return null;
  const m=models[oldest];
  delete models[oldest];
  m.kit.release();
  for(const list of m.detail?.levels.values()||[])for(const g of list)g.dispose();
  m.detail?.shade?.geometry.dispose();
  freeJoined(m);
  return oldest;
}
